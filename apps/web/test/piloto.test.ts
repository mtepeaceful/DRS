import { COSMETICOS, gridDeReserva, TOKENS } from '@drs/contracts';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { carroDaEquipe, MODELOS_ESPECIAIS } from '../src/features/garagem/modelos';
import { capaceteDeCima } from '../src/features/corrida/ao-vivo/capacete-de-cima';
import { medidas2d } from '../src/features/corrida/ao-vivo/veiculo2d';
import folha from '../src/features/garagem/piloto/capacetes-de-cima.json';
import { lugarDaCabeca } from '../src/features/garagem/piloto/lugar';
import { DOS_PILOTOS, DOS_VEICULOS, SKINS } from '../src/features/garagem/piloto/capacetes';
import { porPiloto } from '../src/features/garagem/piloto/no-carro';
import { capaceteNoCarro } from '../src/features/garagem/piloto/quem-pilota';
import { roupaNoCarro } from '../src/features/garagem/piloto/roupa';
import { recebeAdesivo } from '../src/features/garagem/tinta';
import { veiculoDoModelo } from '../src/features/garagem/veiculos-do-site';

const DE_2026 = [...new Set(gridDeReserva().equipes.map(({ id }) => carroDaEquipe(id)))];
const TODOS = [...DE_2026, ...Object.keys(MODELOS_ESPECIAIS)];

describe('o piloto no carro', () => {
  it('tem os 11 carros de 2026 e todos os de coleção', () => {
    expect(DE_2026).toHaveLength(11);
  });

  it.each(TODOS)('o do %s senta dentro do carro, com um capacete dele', (modelo) => {
    const carro = new THREE.Group();
    const { piloto, cabeca, bracos } = porPiloto(carro, { modelo });
    const caixa = new THREE.Box3().setFromObject(piloto);
    const { frente, comprimento, largura, altura } = veiculoDoModelo(modelo).dimensoes;
    expect(caixa.max.x).toBeLessThan(frente);
    expect(caixa.min.x).toBeGreaterThan(frente - comprimento);
    expect(caixa.min.y).toBeGreaterThan(0);
    expect(caixa.max.z).toBeLessThan(largura / 2);
    // Num fórmula a cabeça fica abaixo da entrada de ar.
    if (modelo !== 'kart') expect(caixa.max.y).toBeLessThan(altura + 0.12);
    expect(cabeca.parent).toBe(piloto);
    expect(bracos.malha.parent).toBe(carro);
  });

  it('não é carroceria: não recebe pintura nem adesivo, e não é liberado com o carro', () => {
    const { piloto, bracos } = porPiloto(new THREE.Group(), { modelo: 'mcl40' });
    piloto.add(bracos.malha);
    piloto.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const material of [o.material].flat() as THREE.Material[])
        expect(recebeAdesivo(material), o.name).toBe(false);
      expect(o.userData.compartilhado).toBe(true);
    });
  });

  it('usa a mesma forma nos dois carros da equipe', () => {
    const forma = (piloto: string) =>
      (
        porPiloto(new THREE.Group(), { modelo: 'mcl40', piloto }).piloto.getObjectByName(
          'tronco',
        ) as THREE.Mesh
      ).geometry;
    expect(forma('norris')).toBe(forma('piastri'));
  });
});

describe('o piloto no mapa', () => {
  it('todo capacete está na folha de cima, e a cabeça cai dentro do carro', () => {
    for (const modelo of TODOS) {
      const { rodas, dimensoes } = {
        rodas: medidas2d(veiculoDoModelo(modelo)).rodas,
        dimensoes: veiculoDoModelo(modelo).dimensoes,
      };
      const capacete = capaceteDeCima({ modelo }, rodas);
      const metros = ((capacete?.cabeca ?? 0) - 1) * dimensoes.comprimento + dimensoes.frente;
      expect(metros, modelo).toBeCloseTo(lugarDaCabeca(modelo)[0], 1);
    }
    expect([...folha.nomes].sort()).toEqual(
      Object.keys({ ...DOS_VEICULOS, ...DOS_PILOTOS, ...SKINS }).sort(),
    );
  });
});

describe('o capacete', () => {
  it('existe para cada piloto do grid, da roleta e dos baús', () => {
    for (const { id, equipe } of gridDeReserva().pilotos)
      expect(capaceteNoCarro({ modelo: carroDaEquipe(equipe), piloto: id }).chave).toBe(id);
    expect(capaceteNoCarro({ modelo: 'mcl40', piloto: 'arvid_lindblad' }).chave).toBe('lindblad');
    // O Novato corre com o capacete da equipe.
    for (const { id } of TOKENS.filter(({ inicial }) => !inicial)) {
      const { desenho } = capaceteNoCarro({ modelo: 'kart', capacete: id });
      expect([...Object.values(DOS_PILOTOS), SKINS.senna], id).toContain(desenho);
    }
    const dosBaus = COSMETICOS.filter(({ classe }) => classe === 'capacete');
    expect(dosBaus.map(({ id }) => id.replace('capacete:', '')).sort()).toEqual(
      Object.keys(SKINS).sort(),
    );
  });

  it('é o do jogador, depois o do piloto e por fim o de quem corria com o carro', () => {
    const quem = { modelo: 'fw16', piloto: 'albon', capacete: 'galaxia' };
    expect(capaceteNoCarro(quem).chave).toBe('galaxia');
    expect(capaceteNoCarro({ ...quem, capacete: 'nao-existe' }).chave).toBe('albon');
    expect(capaceteNoCarro({ modelo: 'fw16' }).desenho).toBe(SKINS.senna);
    expect(capaceteNoCarro({ modelo: 'sf26' }).chave).toBe('hamilton');
    expect(capaceteNoCarro({ modelo: 'kart', capacete: 'constructor' }).chave).toBe('bandeirada');
  });

  it('o macacão é da equipe, ou da cor da pintura do jogador', () => {
    expect(roupaNoCarro({ modelo: 'sf26' }).macacao).toBe('#cf0a12');
    const sua = roupaNoCarro({ modelo: 'sf26', pintura: 'sua.00aa55.111114.101014.x.p.x.ffffff' });
    expect(sua.macacao.toLowerCase()).toBe('#00aa55');
  });
});
