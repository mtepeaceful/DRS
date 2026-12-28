import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  ancoraDe,
  CATEGORIAS,
  encaixarDecalques,
  suaPinturaParaTexto,
  VEICULO_PADRAO,
  veiculoPronto,
  VEICULOS,
  VEICULOS_IDS,
} from '@drs/contracts';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  arrumarCarros,
  COMPRIMENTO_NA_FILA,
  LARGURA_DO_CARRO,
  novoEstadoDosLados,
} from '../src/features/corrida/ao-vivo/semSobrepor';
import {
  aproximacaoDaProva,
  ESCALA_DO_CARRO,
  medidas2d,
  porteDaProva,
} from '../src/features/corrida/ao-vivo/veiculo2d';
import { montarRoda, rolar } from '../src/features/corrida/primeira-pessoa/rodas';
import { MODELOS_ESPECIAIS, modeloDoCarro, modeloDoVeiculo } from '../src/features/garagem/modelos';
import { pilotoSentado } from '../src/features/corrida/primeira-pessoa/piloto-sentado';
import type { Paleta } from '../src/features/garagem/paleta';
import { paletaDaPintura, paletaDoCarro } from '../src/features/garagem/paleta';
import { mapearMateriais, materiaisDe, padraoDo, papelDo } from '../src/features/garagem/papeis';
import { pintarVeiculo } from '../src/features/garagem/pintura-do-veiculo';
import { profundidade } from '../src/features/garagem/projecao';
import { suaPinturaInicial, tintaDoCarro } from '../src/features/garagem/sua-pintura';
import { ACABAMENTOS } from '../src/features/garagem/tintas';
import { conferirModelo, padronizar } from '../src/features/garagem/veiculo3d';
import { receitaDo, veiculoDoModelo } from '../src/features/garagem/veiculos-do-site';
import { kartDeProva, RECEITA_DO_KART } from './kart-de-prova';
import { lerModelo } from './modelo-do-disco';

const F1 = VEICULOS['f1-2026'];
const KART = VEICULOS['kart-padrao'];
const PASTA = join(import.meta.dirname, '../public/modelos');
const MODELOS = readdirSync(PASTA).map((modelo) => {
  const leve = readdirSync(join(PASTA, modelo)).find((arquivo) => arquivo.includes('-leve.'));
  return { modelo, caminho: join(PASTA, modelo, leve ?? '') };
});
const kartNoPadrao = () =>
  padronizar(kartDeProva(), { veiculo: 'kart-padrao', importado: RECEITA_DO_KART });

describe.each(VEICULOS_IDS)('a ficha do %s', (id) => {
  const spec = VEICULOS[id];
  const { dimensoes, rodas, camera } = spec;

  it('fecha com ela mesma', () => {
    expect(spec.id).toBe(id);
    expect(CATEGORIAS).toContain(spec.categoria);
    expect(rodas.dianteira.x - rodas.traseira.x).toBeCloseTo(dimensoes.entreEixos);
    for (const roda of [rodas.dianteira, rodas.traseira]) {
      expect(roda.z + roda.largura / 2).toBeLessThanOrEqual(dimensoes.largura / 2 + 0.001);
      expect(roda.x + roda.raio).toBeLessThan(dimensoes.frente);
      expect(roda.x - roda.raio).toBeGreaterThan(dimensoes.frente - dimensoes.comprimento);
    }
    expect(camera.showroom.minima).toBeLessThan(camera.showroom.distancia);
    expect(camera.showroom.distancia).toBeLessThan(camera.showroom.maxima);
  });

  it('põe os adesivos dentro do carro, um por lugar', () => {
    const slots = spec.ancorasDeDecalque.map(({ slot }) => slot);
    expect(new Set(slots).size).toBe(slots.length);
    for (const { ponto, normal } of spec.ancorasDeDecalque) {
      expect(ponto[0]).toBeLessThanOrEqual(dimensoes.frente);
      expect(ponto[0]).toBeGreaterThanOrEqual(dimensoes.frente - dimensoes.comprimento);
      expect(Math.abs(ponto[2])).toBeLessThanOrEqual(dimensoes.largura / 2);
      expect(Math.hypot(...normal)).toBeCloseTo(1, 1);
    }
  });
});

describe('categorias diferentes', () => {
  it('o kart tem a câmera mais baixa e mais perto que a F1', () => {
    expect(KART.camera.showroom.distancia).toBeLessThan(F1.camera.showroom.distancia);
    expect(KART.camera.corrida.chase.pos[1]).toBeLessThan(F1.camera.corrida.chase.pos[1]);
    expect(KART.camera.corrida.chase.pos[0]).toBeGreaterThan(F1.camera.corrida.chase.pos[0]);
    expect(KART.camera.corrida.halo).toBeUndefined();
  });

  it('ignora o adesivo de um lugar que o chassi não tem', () => {
    const decalques = [
      { slot: 'rear_wing', tamanho: 0.3 },
      { slot: 'nose', tamanho: 5 },
    ] as const;
    expect(ancoraDe(KART, 'rear_wing')).toBeNull();
    const noKart = encaixarDecalques(KART, decalques);
    expect(noKart.map(({ slot }) => slot)).toEqual(['nose']);
    expect(noKart[0]?.tamanho).toBe(ancoraDe(KART, 'nose')?.tamanhoMaximo);
    expect(encaixarDecalques(F1, decalques)).toHaveLength(2);
  });

  it('só aparece para o jogador o que tem modelo 3D', () => {
    const comModelo = new Set(MODELOS.map(({ modelo }) => receitaDo(modelo).veiculo));
    for (const id of VEICULOS_IDS) expect(veiculoPronto(id), id).toBe(comModelo.has(id));
    expect(veiculoPronto('nao-existe')).toBe(false);
  });
});

describe.each(MODELOS)('o $modelo no padrão', ({ modelo, caminho }) => {
  it('bate com a ficha, e os adesivos caem na carroceria', async () => {
    const cru = await lerModelo(caminho);
    const raiz = padronizar(cru, receitaDo(modelo));
    // Já veio pronto: nada muda nele.
    expect(raiz).toBe(cru);
    const spec = veiculoDoModelo(modelo);
    expect(conferirModelo(raiz, spec)).toEqual([]);

    const recebe: THREE.Mesh[] = [];
    raiz.traverse((objeto) => {
      if (!(objeto instanceof THREE.Mesh)) return;
      const material = objeto.material as THREE.MeshStandardMaterial;
      material.side = THREE.DoubleSide;
      const papel = papelDo(material);
      if (papel !== null && papel !== 'rodas') recebe.push(objeto);
    });
    const raio = new THREE.Raycaster();
    for (const { slot, ponto, normal, tamanhoMaximo } of spec.ancorasDeDecalque) {
      const fora = new THREE.Vector3(...normal).normalize();
      const alcance = profundidade(tamanhoMaximo);
      raio.set(new THREE.Vector3(...ponto).addScaledVector(fora, alcance), fora.negate());
      raio.far = alcance * 2;
      const [toque] = raio.intersectObjects(recebe, false);
      expect(toque, `${slot} não encosta em nada`).toBeDefined();
    }
  });
});

describe('os veículos especiais na corrida', () => {
  it('trocam o carro da equipe, e um id que não existe não troca', () => {
    for (const [modelo, veiculo] of Object.entries(MODELOS_ESPECIAIS)) {
      expect(modeloDoVeiculo(veiculo)).toBe(modelo);
      expect(modeloDoCarro({ equipe: 'ferrari', veiculo })).toBe(modelo);
    }
    for (const veiculo of [undefined, 'f1-2026', 'nao-existe'])
      expect(modeloDoCarro({ equipe: 'ferrari', veiculo })).toBe('sf26');
  });

  it('usam as cores de fábrica no 2D, ou as da pintura', () => {
    const fw16 = { equipe: 'ferrari', veiculo: 'senna-fw16' };
    expect(paletaDoCarro(fw16)).toMatchObject({ primaria: '#001992', secundaria: '#ffffff' });
  });

  it.each(Object.values(MODELOS_ESPECIAIS))('o piloto do %s senta dentro do carro', (id) => {
    const spec = VEICULOS[id];
    const piloto = pilotoSentado(spec, null);
    const caixa = new THREE.Box3().setFromObject(piloto ?? new THREE.Group());
    const { frente, comprimento, largura } = spec.dimensoes;
    expect(caixa.max.x).toBeLessThan(frente);
    expect(caixa.min.x).toBeGreaterThan(frente - comprimento);
    expect(caixa.min.y).toBeGreaterThan(0);
    expect(caixa.max.z).toBeLessThan(largura / 2);
    expect(pilotoSentado(F1, null)).toBeNull();
  });
});

describe('um modelo cru do Sketchfab', () => {
  it('sai em metros, no chão, de frente para +x e com as rodas no lugar da ficha', () => {
    const raiz = kartNoPadrao();
    expect(conferirModelo(raiz, KART)).toEqual([]);
    const caixa = new THREE.Box3().setFromObject(raiz, true);
    expect(caixa.min.y).toBeGreaterThan(-0.01);
    expect(caixa.max.x).toBeCloseTo(KART.dimensoes.frente, 1);
    expect((raiz.getObjectByName('rodaFE')?.userData.eixo as number[])[2]).toBeGreaterThan(0);
    expect((raiz.getObjectByName('rodaFD')?.userData.eixo as number[])[2]).toBeLessThan(0);
  });

  it('não estica nada: a escala é a mesma nos três lados', () => {
    const { x, y, z } = kartNoPadrao().getObjectByName('ajuste')?.scale ?? new THREE.Vector3();
    expect(x).toBeCloseTo(0.01, 4);
    expect([y, z]).toEqual([x, x]);
  });

  it('gira cada roda no próprio eixo, esterçada ou não', () => {
    const raiz = kartNoPadrao();
    for (const nome of ['rodaFE', 'rodaFD', 'rodaTE', 'rodaTD']) {
      const peca = raiz.getObjectByName(nome);
      if (!peca) throw new Error(nome);
      const { pivo, giro, raio } = montarRoda(raiz, peca);
      const ficha = nome.startsWith('rodaF') ? KART.rodas.dianteira : KART.rodas.traseira;
      expect(raio).toBeCloseTo(ficha.raio, 2);
      expect(pivo.children).toContain(giro);
      const centro = () => {
        pivo.updateMatrixWorld(true);
        return new THREE.Box3().setFromObject(giro, true).getCenter(new THREE.Vector3());
      };
      const parada = centro();
      for (const esterco of [0, 0.3]) {
        pivo.rotation.y = esterco;
        for (let k = 1; k <= 12; k += 1) {
          rolar(giro, k * 0.7);
          expect(centro().distanceTo(parada), `${nome} saiu do lugar`).toBeLessThan(0.001);
        }
      }
    }
  });

  it('avisa quando falta alguma coisa', () => {
    expect(mapearMateriais(kartDeProva())).toEqual(
      expect.arrayContaining(['Karosserie_Rot', 'Gummi']),
    );
    expect(() =>
      padronizar(kartDeProva(), {
        veiculo: 'kart-padrao',
        importado: { ...RECEITA_DO_KART, rodas: ['a', 'b', 'c', 'd'] },
      }),
    ).toThrow(/roda "a"/);
    expect(conferirModelo(kartDeProva(), KART).length).toBeGreaterThan(0);
  });
});

describe('pintura em qualquer categoria', () => {
  const pintado = (paleta: Paleta) => {
    const raiz = kartNoPadrao();
    pintarVeiculo(raiz, { paleta });
    const de = (padrao: string) =>
      materiaisDe(raiz).find((m) => padraoDo(m) === padrao) as THREE.MeshPhysicalMaterial;
    return {
      corpo: de('MAT_BODY_PRIMARY'),
      segunda: de('MAT_BODY_SECONDARY'),
      trim: de('MAT_TRIM'),
    };
  };
  const CORES = { primaria: '#2255ee', secundaria: '#ffcc00', detalhes: '#101010' };

  it.each(['fosco', 'acetinado', 'metalico', 'cromado'] as const)('%s no kart', (acabamento) => {
    const { corpo, segunda, trim } = pintado({ ...CORES, acabamento });
    expect(`#${corpo.color.getHexString()}`).toBe(CORES.primaria);
    expect(`#${segunda.color.getHexString()}`).toBe(CORES.secundaria);
    expect(`#${trim.color.getHexString()}`).toBe(CORES.detalhes);
    expect(corpo.roughness).toBe(ACABAMENTOS[acabamento].aspereza);
    expect(corpo.metalness).toBe(ACABAMENTOS[acabamento].metal);
  });

  it('com as cores na textura, troca cor por cor e não apaga o desenho', () => {
    const raiz = kartNoPadrao();
    const corpo = () =>
      materiaisDe(raiz).find(
        (m) => padraoDo(m) === 'MAT_BODY_PRIMARY',
      ) as THREE.MeshStandardMaterial;
    const textura = new THREE.Texture();
    corpo().map = textura;
    const codigo = suaPinturaParaTexto({ ...suaPinturaInicial('#2255ee', '#ffcc00') });
    pintarVeiculo(raiz, { tinta: tintaDoCarro(codigo, 'fw16'), paleta: paletaDaPintura(codigo) });
    expect(corpo().map).toBe(textura);
  });

  it('não mexe no modelo guardado', () => {
    const original = kartNoPadrao();
    const copia = original.clone(true);
    pintarVeiculo(copia, { paleta: { ...CORES, acabamento: 'cromado' } });
    const nomes = (raiz: THREE.Object3D) =>
      materiaisDe(raiz).map((m) => (m as THREE.MeshStandardMaterial).color.getHexString());
    expect(nomes(original)).toContain('c01010');
    expect(nomes(copia)).not.toContain('c01010');
  });

  it('sem pintura, o carro fica com as cores da equipe', () => {
    expect(paletaDaPintura(null)).toBeNull();
    expect(paletaDoCarro({ equipe: 'mclaren' }).primaria).toMatch(/^#/);
  });
});

describe('o 2D usa a mesma ficha', () => {
  it('a F1 fica exatamente do tamanho de antes', () => {
    expect(medidas2d(F1).comprimento).toBeCloseTo(44);
    expect(ESCALA_DO_CARRO).toBe(0.41);
    expect([COMPRIMENTO_NA_FILA, LARGURA_DO_CARRO]).toEqual([23, 8.4]);
    expect(porteDaProva([{}])).toEqual({ comprimento: 23, largura: 8.4 });
    expect(aproximacaoDaProva([{ veiculo: F1 }])).toBe(1);
    expect(aproximacaoDaProva([{ veiculo: KART }])).toBeGreaterThan(1.5);
    expect(VEICULO_PADRAO).toBe('f1-2026');
  });

  it('o kart guarda a proporção que tem no 3D', () => {
    const [kart, f1] = [medidas2d(KART), medidas2d(F1)];
    expect(kart.comprimento / f1.comprimento).toBeCloseTo(1.96 / 5.6);
    expect(kart.largura / f1.largura).toBeCloseTo(1.4 / 2);
    expect(porteDaProva([{ veiculo: KART }]).comprimento).toBeLessThan(9);
  });

  it('as rodas do desenho estão onde estão as do modelo', () => {
    const raiz = kartNoPadrao();
    const { comprimento, frente, largura } = KART.dimensoes;
    ['rodaFE', 'rodaFD', 'rodaTE', 'rodaTD'].forEach((nome, i) => {
      const [x, , z] = raiz.getObjectByName(nome)?.userData.eixo as [number, number, number];
      const [x0 = 0, x1 = 0, y0 = 0, y1 = 0] = medidas2d(KART).rodas[i] ?? [];
      expect(((x0 + x1) / 2) * comprimento + frente - comprimento).toBeCloseTo(x, 2);
      expect(((y0 + y1) / 2 - 0.5) * largura).toBeCloseTo(z, 2);
    });
  });

  it('karts em fila ficam mais juntos que os F1', () => {
    const distancia = (porte?: { comprimento: number; largura: number }) => {
      const volta = 4000;
      const carros = arrumarCarros(
        [0.5, 0.5].map((progresso, indice) => ({
          indice,
          progresso,
          ideal: 0,
          limites: [0, 0] as const,
        })),
        { volta, largura: 40, estado: novoEstadoDosLados(), ...(porte ? { porte } : {}) },
      );
      return Math.abs((carros.get(0)?.recuo ?? 0) - (carros.get(1)?.recuo ?? 0)) * volta;
    };
    expect(distancia()).toBeCloseTo(23);
    expect(distancia(medidas2d(KART).porte)).toBeCloseTo(medidas2d(KART).porte.comprimento);
  });
});
