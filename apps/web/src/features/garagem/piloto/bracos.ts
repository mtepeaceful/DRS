import * as THREE from 'three';
import luvas from './luva-molde.json';
import { COTOVELO, fazerManga, type Molde, PULSO } from './manga';
import { vestirBracos } from './pano-dos-bracos';
import type { Volante } from './volante';

/**
 * Os braços do piloto, com as mãos presas no volante: giram com ele, e os cotovelos se acertam
 * sozinhos. Uma malha só por piloto (macacão e luvas), com os ossos calculados no quadro do
 * carro: longe da origem do circuito a mão não treme por arredondamento.
 *
 * Serve parado (garagem: chame `mover()` uma vez) e na corrida (a cada quadro).
 */
export interface PedidoDosBracos {
  volante: Volante;
  /** As pontas dos ombros em metros do carro: esquerda (z negativo) e direita. */
  ombros: readonly [THREE.Vector3, THREE.Vector3];
  macacao: THREE.MeshStandardMaterial;
  luva: THREE.MeshStandardMaterial;
  /** A segunda cor da roupa: a faixa da manga e os vivos da luva. */
  enfeite?: string;
  detalhe?: 'leve' | 'completo';
}
export interface Bracos {
  malha: THREE.SkinnedMesh;
  /** Leva braços e mãos para onde o volante está. `puxa`: 0 a 1 em cada borboleta (esq., dir.). */
  mover(puxa?: readonly [number, number]): void;
}

/** O quanto o volante pode girar sem a mão largar (rad). */
export const GIRO_MAXIMO = 2.5;

// O braço desenhado, esticado em +x a partir do ombro (m). O de cada piloto estica no osso.
const BRACO = COTOVELO;
const ANTEBRACO = PULSO - COTOVELO;
/** Do meio do que a mão segura até o pulso, na mão direita: para trás, para baixo e para fora. */
const PULSO_DA_PEGA = new THREE.Vector3(-0.07, -0.016, 0.027);
/** Em volta de que grossura a mão foi desenhada. */
const RAIO_DA_PEGA = 0.016;
/** Braço, antebraço, antebraço torcido pela metade, punho, mão, os dois dedos de cima e os outros. */
export const OSSOS_POR_LADO = 7;

/** A luva vem pronta de scripts/gerar-luva.mjs, em números curtos. */
function abrirLuva(guardada: (typeof luvas)['leve']): Molde {
  const bytes = (texto: string) => Uint8Array.from(atob(texto), (letra) => letra.charCodeAt(0));
  const curtos = (texto: string, escala: number) =>
    Float32Array.from(new Int16Array(bytes(texto).buffer), (v) => v / escala);
  return {
    posicao: curtos(guardada.posicao, 40000),
    normal: Float32Array.from(new Int8Array(bytes(guardada.normal).buffer), (v) => v / 127),
    uv: curtos(guardada.uv, 40000),
    desenho: curtos(guardada.desenho, 20000),
    sombra: Float32Array.from(bytes(guardada.sombra), (v) => v / 255),
    osso: bytes(guardada.osso),
    peso: Float32Array.from(bytes(guardada.peso), (v) => v / 255),
    indice: new Uint16Array(bytes(guardada.indice).buffer),
  };
}

function moldar(detalhe: 'leve' | 'completo') {
  const pecas = [
    detalhe === 'completo' ? fazerManga(110, 52) : fazerManga(24, 12),
    abrirLuva(luvas[detalhe]),
  ];
  const [posicao, normal, uv, desenho, cor, osso, peso, indice]: number[][] = [
    ...Array.from({ length: 8 }, () => []),
  ];
  const g = new THREE.BufferGeometry();
  let base = 0;
  pecas.forEach((peca, material) => {
    const comeco = indice?.length ?? 0;
    for (const lado of [-1, 1]) {
      const primeiro = lado < 0 ? 0 : OSSOS_POR_LADO;
      const quantos = peca.sombra.length;
      for (let i = 0; i < quantos; i += 1) {
        const em = (lista: ArrayLike<number>, j: number) => lista[j] ?? 0;
        posicao?.push(em(peca.posicao, i * 3), em(peca.posicao, i * 3 + 1));
        posicao?.push(em(peca.posicao, i * 3 + 2) * lado);
        normal?.push(em(peca.normal, i * 3), em(peca.normal, i * 3 + 1));
        normal?.push(em(peca.normal, i * 3 + 2) * lado);
        uv?.push(em(peca.uv, i * 2), em(peca.uv, i * 2 + 1));
        desenho?.push(em(peca.desenho, i * 2), em(peca.desenho, i * 2 + 1));
        const luz = em(peca.sombra, i);
        cor?.push(luz, luz, luz);
        // Arredondado, o peso não soma 1 exato, e o vértice sairia do lugar.
        const total = [0, 1, 2, 3].reduce((soma, j) => soma + em(peca.peso, i * 4 + j), 0);
        for (let j = i * 4; j < i * 4 + 4; j += 1) {
          osso?.push(primeiro + em(peca.osso, j));
          peso?.push(em(peca.peso, j) / total);
        }
      }
      for (let t = 0; t + 2 < peca.indice.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((j) => base + (peca.indice[t + j] ?? 0)) as Triangulo;
        // No lado esquerdo a peça é o espelho: a ordem dos cantos troca com ela.
        indice?.push(a, ...(lado > 0 ? [b, c] : [c, b]));
      }
      base += quantos;
    }
    g.addGroup(comeco, (indice?.length ?? 0) - comeco, material);
  });
  const por = (nome: string, lista: number[] | undefined, n: number) =>
    g.setAttribute(nome, new THREE.Float32BufferAttribute(lista ?? [], n));
  por('position', posicao, 3);
  por('normal', normal, 3);
  por('uv', uv, 2);
  por('uv1', desenho, 2);
  por('color', cor, 3);
  por('skinWeight', peso, 4);
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(osso ?? [], 4));
  g.setIndex(indice ?? []);
  g.normalizeNormals();
  return g;
}
type Triangulo = [number, number, number];

/** A mesma malha para todos os pilotos: o que muda de um para o outro são os ossos. */
const moldes = new Map<string, THREE.BufferGeometry>();
function moldeDos(detalhe: 'leve' | 'completo') {
  const g = moldes.get(detalhe) ?? moldar(detalhe);
  moldes.set(detalhe, g);
  return g;
}

/** Do desenho para o osso: cada osso nasce no seu ponto do braço esticado. */
const PARADOS = [-1, 1].flatMap((lado) => {
  const noCotovelo = new THREE.Matrix4().makeTranslation(-BRACO, 0, 0);
  const naPega = new THREE.Matrix4().makeTranslation(
    PULSO_DA_PEGA.x - PULSO,
    PULSO_DA_PEGA.y,
    PULSO_DA_PEGA.z * lado,
  );
  return [
    new THREE.Matrix4(),
    ...[noCotovelo, noCotovelo, noCotovelo, naPega, naPega, naPega].map((m) => m.clone()),
  ];
});

const eixoX = new THREE.Vector3();
const eixoY = new THREE.Vector3();
const eixoZ = new THREE.Vector3();

/** Um osso de `de` até `ate`, esticado de `medida` para a distância entre os dois. */
function deitar(
  osso: THREE.Matrix4,
  de: THREE.Vector3,
  ate: THREE.Vector3,
  medida: number,
  polo: THREE.Vector3,
) {
  eixoX.subVectors(ate, de);
  const tamanho = Math.max(1e-6, eixoX.length());
  eixoX.divideScalar(tamanho);
  // O cotovelo cai para o lado do polo: o alto da manga é o contrário.
  eixoZ.crossVectors(polo, eixoX).normalize();
  eixoY.crossVectors(eixoZ, eixoX);
  osso.makeBasis(eixoX, eixoY, eixoZ).setPosition(de);
  return osso.scale(eixoZ.set(tamanho / medida, 1, 1));
}

export function criarBracos({
  volante: { pivo, giro, pegas },
  ombros,
  macacao,
  luva,
  enfeite = '#d8dade',
  detalhe = 'leve',
}: PedidoDosBracos): Bracos {
  const ossos = PARADOS.map(() => {
    const osso = new THREE.Bone();
    osso.matrixWorldAutoUpdate = false;
    return osso;
  });
  const malha = new THREE.SkinnedMesh(moldeDos(detalhe), [...vestirBracos(macacao, luva, enfeite)]);
  malha.name = 'bracos';
  malha.castShadow = true;
  malha.receiveShadow = true;
  // "Solta" da cena: os ossos já estão no quadro do carro.
  malha.bindMode = THREE.DetachedBindMode;
  malha.bind(new THREE.Skeleton(ossos, PARADOS), new THREE.Matrix4());
  pivo.updateMatrix();

  const doPivo = new THREE.Matrix4();
  const daMao = new THREE.Matrix4();
  const pulso = new THREE.Vector3();
  const cotovelo = new THREE.Vector3();
  const direcao = new THREE.Vector3();
  const polo = new THREE.Vector3();

  const pulsoEm = (i: number, alvo: THREE.Vector3) => {
    const pega = pegas[i];
    if (!pega) return alvo;
    return alvo
      .set(PULSO_DA_PEGA.x, PULSO_DA_PEGA.y, PULSO_DA_PEGA.z * (i ? 1 : -1))
      .add(pega.centro)
      .applyMatrix4(doPivo);
  };
  const lerVolante = (angulo: number) => doPivo.makeRotationX(angulo).premultiply(pivo.matrix);

  // O braço alcança o volante em qualquer giro: o comprimento sai do lugar mais longe.
  let longe = 0;
  for (let a = -GIRO_MAXIMO; a <= GIRO_MAXIMO; a += GIRO_MAXIMO / 8) {
    lerVolante(a);
    ombros.forEach((ombro, i) => {
      longe = Math.max(longe, pulsoEm(i, pulso).distanceTo(ombro));
    });
  }
  const total = THREE.MathUtils.clamp(longe * 1.015, 0.44, 0.9);
  const acima = (total * BRACO) / PULSO;
  const abaixo = total - acima;

  malha.boundingSphere = new THREE.Sphere(
    ombros[0].clone().add(ombros[1]).multiplyScalar(0.5).lerp(pivo.position, 0.5),
    0.75,
  );

  const mover = (puxa: readonly [number, number] = [0, 0]) => {
    lerVolante(giro.rotation.x);
    ombros.forEach((ombro, i) => {
      const lado = i ? 1 : -1;
      const [braco, antebraco, meio, punho, mao, dedos, outros] = ossos.slice(i * OSSOS_POR_LADO);
      const pega = pegas[i];
      if (!braco || !antebraco || !meio || !punho || !mao || !dedos || !outros || !pega) return;
      pulsoEm(i, pulso);
      const d = Math.min(direcao.subVectors(pulso, ombro).length(), total * 0.9999);
      direcao.normalize();
      const ate = (acima * acima - abaixo * abaixo + d * d) / (2 * d);
      // O cotovelo cai para baixo e um pouco para fora, como cabe no cockpit.
      // e sobe um pouco com o giro, junto da mão.
      polo.set(0, -1, 0.38 * lado).applyAxisAngle(FRENTE, giro.rotation.x * 0.22);
      polo.addScaledVector(direcao, -polo.dot(direcao));
      polo.normalize();
      cotovelo
        .copy(ombro)
        .addScaledVector(direcao, ate)
        .addScaledVector(polo, Math.sqrt(Math.max(0, acima * acima - ate * ate)));
      deitar(braco.matrixWorld, ombro, cotovelo, BRACO, polo);
      deitar(antebraco.matrixWorld, cotovelo, pulso, ANTEBRACO, polo);
      const grosso = pega.raio / RAIO_DA_PEGA;
      daMao.makeTranslation(pega.centro).premultiply(doPivo);
      // A mão torce o antebraço: metade no meio dele, quase tudo no punho.
      eixoX.setFromMatrixColumn(antebraco.matrixWorld, 0).normalize();
      eixoY.setFromMatrixColumn(antebraco.matrixWorld, 1);
      eixoZ.setFromMatrixColumn(antebraco.matrixWorld, 2);
      altoDaMao.setFromMatrixColumn(daMao, 1);
      const torcao = Math.atan2(altoDaMao.dot(eixoZ), altoDaMao.dot(eixoY));
      meio.matrixWorld.copy(antebraco.matrixWorld).multiply(TORCIDO.makeRotationX(torcao * 0.5));
      punho.matrixWorld.copy(antebraco.matrixWorld).multiply(TORCIDO.makeRotationX(torcao * 0.95));
      // A palma encosta no punho deste volante, os dedos fecham nele e puxam a borboleta.
      mao.matrixWorld
        .copy(daMao)
        .multiply(PUXADO.makeTranslation(0, 0, (pega.raio - RAIO_DA_PEGA) * lado));
      GROSSO.set(grosso, 1, grosso);
      dedos.matrixWorld
        .copy(daMao)
        .multiply(PUXADO.makeTranslation(-0.006 * (puxa[i] ?? 0), 0, 0))
        .scale(GROSSO);
      outros.matrixWorld.copy(daMao).scale(GROSSO);
    });
  };
  mover();
  return { malha, mover };
}
const FRENTE = new THREE.Vector3(1, 0, 0);
const altoDaMao = new THREE.Vector3();
const TORCIDO = new THREE.Matrix4();
const PUXADO = new THREE.Matrix4();
const GROSSO = new THREE.Vector3();
