import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { KITS } from '@drs/contracts';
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
import { montarKit } from '../src/features/garagem/kit';
import { criarBracos, GIRO_MAXIMO, OSSOS_POR_LADO } from '../src/features/garagem/piloto/bracos';
import { lugarDaCabeca } from '../src/features/garagem/piloto/lugar';
import { porPiloto } from '../src/features/garagem/piloto/no-carro';
import { limparATela, montarVolante } from '../src/features/garagem/piloto/volante';
import { lerModelo } from './modelo-do-disco';

const PASTA = join(import.meta.dirname, '../public/modelos');
/** Os dois que vieram sem volante nenhum no arquivo. */
const SEM_VOLANTE = ['mcl39', 'mp44'];
const MODELOS = readdirSync(PASTA);
const ler = (modelo: string, qual: RegExp) =>
  lerModelo(
    join(PASTA, modelo, readdirSync(join(PASTA, modelo)).find((nome) => qual.test(nome)) ?? ''),
  );
const cabecaDo = lugarDaCabeca;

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
  const material = new THREE.MeshStandardMaterial();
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
        const [braco, antebraco, , , , , dedos] = bones.slice(i * OSSOS_POR_LADO);
        if (!braco || !antebraco || !dedos) throw new Error('faltou osso');
        const noAro = volante.giro.localToWorld(pega.centro.clone());
        const daMao = new THREE.Vector3().setFromMatrixPosition(dedos.matrixWorld);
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

describe('a malha dos braços', () => {
  it.each(['leve', 'completo'] as const)(
    'fica inteira com o volante todo virado (%s)',
    (detalhe) => {
      const giro = new THREE.Group();
      const pivo = new THREE.Group().add(giro);
      pivo.position.set(0.6, 0.6, 0);
      const pega = (lado: number) => ({
        centro: new THREE.Vector3(0, 0, 0.12 * lado),
        raio: 0.018,
      });
      const material = new THREE.MeshStandardMaterial();
      const { malha, mover } = criarBracos({
        volante: { pivo, giro, pegas: [pega(-1), pega(1)] },
        ombros: [new THREE.Vector3(0.1, 0.62, -0.165), new THREE.Vector3(0.1, 0.62, 0.165)],
        macacao: material,
        luva: material,
        detalhe,
      });
      const { index, groups } = malha.geometry;
      const peso = malha.geometry.getAttribute('skinWeight');
      for (let i = 0; i < peso.count; i += 7) {
        expect(peso.getX(i) + peso.getY(i) + peso.getZ(i) + peso.getW(i)).toBeCloseTo(1, 5);
      }
      // Manga e luva, cada uma com o seu material, e leves o bastante de longe.
      expect(groups.map(({ materialIndex }) => materialIndex)).toEqual([0, 1]);
      if (detalhe === 'leve') expect((index?.count ?? 0) / 3).toBeLessThan(3000);
      const p = new THREE.Vector3();
      for (const a of [-GIRO_MAXIMO, 0, GIRO_MAXIMO]) {
        giro.rotation.x = a;
        mover();
        const mudou = { esticada: 0 };
        for (let t = 0; t < (index?.count ?? 0); t += 3) {
          const cantos = [0, 1, 2].map((k) => {
            const i = index?.getX(t + k) ?? 0;
            p.fromBufferAttribute(malha.geometry.getAttribute('position'), i);
            return malha.applyBoneTransform(i, p).clone();
          });
          const lado = cantos[0]?.distanceTo(cantos[1] ?? p) ?? 0;
          mudou.esticada = Math.max(mudou.esticada, lado);
        }
        expect(mudou.esticada).toBeLessThan(0.09);
      }
    },
  );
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
    const raiz = new THREE.Group();
    const sentado = porPiloto(raiz, { modelo: 'kart' }, 'leve');
    const maos = porAsMaos(sentado);
    return { raiz, volante: sentado.volante.giro, maos, esterco: 0 };
  }

  it('com menos movimento, só acompanha a curva', () => {
    const c = carro();
    girarVolante(c, embalo({ gLat: 4, zebra: 1, calmo: true }));
    expect(c.volante.rotation.x).toBeCloseTo(0);
    expect(c.maos.cabeca.rotation.x).toBe(0);
  });

  it('tem um par de braços só e puxa a borboleta certa na troca de marcha', () => {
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

it('a tela do volante fica livre: o pino solto na frente dela sai, a moldura não', () => {
  const caixa = (x: number, y: number, z: number, lado: number) => {
    const g = new THREE.BoxGeometry(0.01, lado, lado);
    return g.translate(x, y, z);
  };
  const tela = new THREE.Box3(
    new THREE.Vector3(0, -0.03, -0.05),
    new THREE.Vector3(0.002, 0.03, 0.05),
  );
  const pino = new THREE.Mesh(caixa(-0.05, 0, 0, 0.01));
  const botao = new THREE.Mesh(caixa(-0.05, 0, 0.09, 0.01));
  const atras = new THREE.Mesh(caixa(0.05, 0, 0, 0.01));
  const no = new THREE.Group().add(pino, botao, atras);
  no.updateMatrixWorld(true);
  limparATela(no, tela, new THREE.Matrix4());
  expect([pino, botao, atras].map(triangulos)).toEqual([0, 12, 12]);
});
