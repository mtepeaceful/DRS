import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { KITS, type Ponto3 } from '@drs/contracts';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  anguloDoVolante,
  contraEsterco,
  correcao,
  type Embalo,
  girarVolante,
  moverMaos,
  porAsMaos,
} from '../src/features/corrida/primeira-pessoa/maos';
import { pilotoSentado } from '../src/features/corrida/primeira-pessoa/piloto-sentado';
import { montarKit } from '../src/features/garagem/kit';
import { criarBracos, GIRO_MAXIMO } from '../src/features/garagem/piloto/bracos';
import { montarVolante } from '../src/features/garagem/piloto/volante';
import { veiculoDoModelo } from '../src/features/garagem/veiculos-do-site';
import { lerModelo } from './modelo-do-disco';

const PASTA = join(import.meta.dirname, '../public/modelos');
const CABECA: Ponto3 = [0.36, 0.84, 0];
/** Os dois que vieram sem volante nenhum no arquivo. */
const SEM_VOLANTE = ['mcl39', 'mp44'];
const MODELOS = readdirSync(PASTA);
const ler = (modelo: string, qual: RegExp) =>
  lerModelo(
    join(PASTA, modelo, readdirSync(join(PASTA, modelo)).find((nome) => qual.test(nome)) ?? ''),
  );
const cabecaDo = (modelo: string) => veiculoDoModelo(modelo).piloto?.cabeca ?? CABECA;

function triangulos(raiz: THREE.Object3D) {
  let total = 0;
  raiz.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      const g = o.geometry as THREE.BufferGeometry;
      total += (g.index?.count ?? g.getAttribute('position').count) / 3;
    }
  });
  return total;
}
/** Onde cada osso das mãos está, com o meio da pega que ele segura. */
function maosEm(raiz: THREE.Object3D, modelo: string) {
  const [x, y] = cabecaDo(modelo);
  const volante = montarVolante(raiz, cabecaDo(modelo));
  const material = new THREE.MeshBasicMaterial();
  const ombros = [
    new THREE.Vector3(x, y - 0.22, -0.17),
    new THREE.Vector3(x, y - 0.22, 0.17),
  ] as const;
  const bracos = criarBracos({ volante, ombros, macacao: material, luva: material });
  return { volante, bracos, ombros };
}

describe.each(MODELOS)('o volante do %s', (modelo) => {
  it('sai do cockpit inteiro, com as duas mãos no aro', async () => {
    for (const qual of [/-leve\./, /^(?!.*(leve|volante)).*\.gl(b|tf)$/]) {
      const raiz = await ler(modelo, qual);
      const antes = triangulos(raiz);
      const { pivo, giro, pegas } = montarVolante(raiz, cabecaDo(modelo));
      if (!SEM_VOLANTE.includes(modelo)) expect(triangulos(raiz)).toBe(antes);
      expect(triangulos(giro)).toBeGreaterThanOrEqual(60);
      const [x, y] = cabecaDo(modelo);
      expect(pivo.position.x - x).toBeGreaterThan(0.2);
      expect(pivo.position.x - x).toBeLessThan(0.75);
      expect(y - pivo.position.y).toBeGreaterThan(0.1);
      expect(Math.abs(pivo.position.z)).toBeLessThan(0.03);
      const [esquerda, direita] = pegas;
      expect(esquerda.centro.z).toBeLessThan(-0.07);
      expect(direita.centro.z).toBeGreaterThan(0.07);
      expect(direita.centro.z).toBeLessThan(0.16);
      expect(direita.centro.z + esquerda.centro.z).toBeCloseTo(0, 1);
    }
  }, 30_000);

  it('gira de ponta a ponta sem a mão largar nem o braço esticar', async () => {
    const { volante, bracos } = maosEm(await ler(modelo, /-leve\./), modelo);
    const { bones } = bracos.malha.skeleton;
    const medidas = new Set<string>();
    for (let a = -GIRO_MAXIMO; a <= GIRO_MAXIMO; a += 0.25) {
      volante.giro.rotation.x = a;
      volante.pivo.updateMatrixWorld(true);
      bracos.mover();
      volante.pegas.forEach((pega, i) => {
        const [braco, antebraco, mao] = bones.slice(i * 4);
        if (!braco || !antebraco || !mao) throw new Error('faltou osso');
        const noAro = volante.giro.localToWorld(pega.centro.clone());
        const daMao = new THREE.Vector3().setFromMatrixPosition(mao.matrixWorld);
        expect(daMao.distanceTo(noAro)).toBeLessThan(0.001);
        const comprimento = (osso: THREE.Object3D) =>
          new THREE.Vector3().setFromMatrixColumn(osso.matrixWorld, 0).length().toFixed(3);
        medidas.add(`${comprimento(braco)} ${comprimento(antebraco)}`);
        for (const v of [...braco.matrixWorld.elements, ...antebraco.matrixWorld.elements])
          expect(Number.isFinite(v)).toBe(true);
      });
    }
    expect(medidas.size).toBeLessThanOrEqual(2);
  });
});

describe('os volantes do kart', () => {
  const opcoes = KITS['kart-padrao']?.find(({ id }) => id === 'volante')?.opcoes ?? [];
  it.each(opcoes)('as mãos servem no %s', async (opcao) => {
    const raiz = await ler('kart', /-leve\./);
    montarKit(raiz, 'kart-padrao', `volante-${opcao}`);
    const { pivo, pegas } = montarVolante(raiz, cabecaDo('kart'));
    expect(-pivo.rotation.z).toBeGreaterThan(0.5);
    expect(pegas[1].centro.z).toBeGreaterThan(0.1);
  });
});

describe('o movimento', () => {
  const embalo = (mudou: Partial<Embalo> = {}): Embalo => ({
    dt: 1 / 60,
    kmh: 200,
    gLat: 0,
    gLong: 0,
    zebra: 0,
    calmo: false,
    ...mudou,
  });

  it('vira para o lado da curva, mais que a roda, e nunca além do alcance das mãos', () => {
    expect(anguloDoVolante(0)).toBe(0);
    expect(anguloDoVolante(0.1)).toBeGreaterThan(0.6);
    expect(anguloDoVolante(-0.1)).toBe(-anguloDoVolante(0.1));
    expect(anguloDoVolante(9)).toBeLessThanOrEqual(GIRO_MAXIMO);
    expect(anguloDoVolante(0.1, 'KART')).toBeLessThan(anguloDoVolante(0.1));
  });

  it('a traseira que escapa pede volante para o outro lado', () => {
    expect(contraEsterco(0)).toBeCloseTo(0);
    expect(contraEsterco(0.4)).toBeLessThan(-0.1);
    expect(contraEsterco(-0.4)).toBeGreaterThan(0.1);
    // Na rodada completa o piloto já não corrige nada.
    expect(contraEsterco(Math.PI)).toBeCloseTo(0);
  });

  it('as correções são pequenas, crescem na curva e param com o carro', () => {
    const maior = (e: Embalo) =>
      Math.max(...Array.from({ length: 600 }, (_, i) => Math.abs(correcao(i / 60, e))));
    expect(maior(embalo())).toBeLessThan(0.01);
    expect(maior(embalo({ gLat: 4 }))).toBeGreaterThan(maior(embalo()));
    expect(maior(embalo({ gLat: 4, zebra: 1 }))).toBeLessThan(0.08);
    expect(maior(embalo({ kmh: 0, gLat: 4, zebra: 1 }))).toBe(0);
  });

  function carro() {
    const spec = veiculoDoModelo('kart');
    const raiz = new THREE.Group();
    const volante = montarVolante(raiz, cabecaDo('kart'), true);
    const piloto = pilotoSentado(spec, null);
    if (!piloto) throw new Error('faltou o piloto');
    raiz.add(piloto);
    const maos = porAsMaos(raiz, piloto, volante, 'leve');
    if (!maos) throw new Error('faltaram as mãos');
    return { raiz, volante: volante.giro, maos, esterco: 0 };
  }

  it('com menos movimento, só acompanha a curva', () => {
    const c = carro();
    girarVolante(c, embalo({ gLat: 4, zebra: 1, calmo: true }));
    expect(c.volante.rotation.x).toBeCloseTo(0);
    expect(c.maos.cabeca?.rotation.x).toBe(0);
  });

  it('tira os braços parados e puxa a borboleta certa na troca de marcha', () => {
    const c = carro();
    const nomes: string[] = [];
    c.raiz.traverse((o) => nomes.push(o.name));
    expect(nomes.filter((nome) => nome === 'bracos')).toHaveLength(1);
    const perto = new THREE.Vector3(1, 1, 0);
    moverMaos(c, perto, 0.02, 4);
    expect(c.maos.puxao).toEqual([0, 0]);
    moverMaos(c, perto, 0.02, 5);
    expect(c.maos.puxao[1]).toBeGreaterThan(0);
    moverMaos(c, perto, 1, 4);
    moverMaos(c, perto, 0.02, 3);
    expect(c.maos.puxao[0]).toBeGreaterThan(0);
    expect(c.maos.puxao[1]).toBe(0);
  });

  it('de longe os braços não são desenhados', () => {
    const c = carro();
    moverMaos(c, new THREE.Vector3(200, 0, 0), 0.02);
    expect(c.maos.bracos.malha.visible).toBe(false);
    moverMaos(c, new THREE.Vector3(5, 1, 0), 0.02);
    expect(c.maos.bracos.malha.visible).toBe(true);
  });
});
