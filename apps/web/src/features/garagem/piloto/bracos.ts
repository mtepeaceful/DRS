import * as THREE from 'three';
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
  macacao: THREE.Material;
  luva: THREE.Material;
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
const BRACO = 0.28;
const ANTEBRACO = 0.25;
const PUNHO = BRACO + ANTEBRACO;
/** Do meio do que a mão segura até o pulso, na mão direita: para trás, para baixo e para fora. */
const PULSO = new THREE.Vector3(-0.062, -0.034, 0.012);
/** Em volta de que grossura a mão foi desenhada. */
const RAIO_DA_PEGA = 0.016;
const OSSOS_POR_LADO = 4;
const [OMBRO, COTOVELO, MAO, DEDOS] = [0, 1, 2, 3] as const;

/** Raio do braço ao longo dele: ombro, bíceps, cotovelo, antebraço e punho. */
const GROSSURA = [
  [-0.03, 0.03],
  [0, 0.056],
  [0.06, 0.057],
  [0.16, 0.052],
  [0.24, 0.047],
  [BRACO, 0.047],
  [0.32, 0.046],
  [0.38, 0.043],
  [0.46, 0.035],
  [PUNHO - 0.045, 0.0325],
] as const;
const PUNHO_DA_LUVA = [
  [PUNHO - 0.055, 0.0375],
  [PUNHO - 0.05, 0.039],
  [PUNHO - 0.012, 0.033],
  [PUNHO + 0.012, 0.028],
  [PUNHO + 0.036, 0.025],
] as const;

type Peso = readonly [osso: number, outro: number, quantoDoOutro: number];

/** Junta as partes numa geometria com pesos de osso. */
class Molde {
  readonly posicao: number[] = [];
  readonly normal: number[] = [];
  readonly uv: number[] = [];
  readonly osso: number[] = [];
  readonly peso: number[] = [];
  readonly indice: number[] = [];

  por(
    g: THREE.BufferGeometry,
    lado: 1 | -1,
    pesoEm: (p: THREE.Vector3) => Peso,
    primeiroOsso: number,
  ) {
    const base = this.posicao.length / 3;
    const p = new THREE.Vector3();
    const [pos, nor, uv] = ['position', 'normal', 'uv'].map((nome) => g.getAttribute(nome));
    if (!pos || !nor) return;
    for (let i = 0; i < pos.count; i += 1) {
      p.fromBufferAttribute(pos, i);
      const [a, b, quanto] = pesoEm(p);
      this.posicao.push(p.x, p.y, p.z * lado);
      this.normal.push(nor.getX(i), nor.getY(i), nor.getZ(i) * lado);
      this.uv.push(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0);
      this.osso.push(primeiroOsso + a, primeiroOsso + b, 0, 0);
      this.peso.push(1 - quanto, quanto, 0, 0);
    }
    const indice = g.index?.array ?? [];
    for (let t = 0; t + 2 < indice.length; t += 3) {
      const [a, b, c] = [indice[t] ?? 0, indice[t + 1] ?? 0, indice[t + 2] ?? 0];
      // No lado esquerdo a peça é o espelho: a ordem dos cantos troca com ela.
      this.indice.push(base + a, base + (lado > 0 ? b : c), base + (lado > 0 ? c : b));
    }
    g.dispose();
  }
}

/** Um tubo em +x com o raio de cada ponto. */
function manga(perfil: readonly (readonly [number, number])[], gomos: number) {
  return new THREE.LatheGeometry(
    perfil.map(([x, r]) => new THREE.Vector2(r, x)),
    gomos,
  ).rotateZ(-Math.PI / 2);
}

/** O dedo em volta do punho do volante, de fora, pela frente, até o lado de dentro. */
class Curva extends THREE.Curve<THREE.Vector3> {
  constructor(
    private readonly y: number,
    private readonly ate: number,
  ) {
    super();
  }
  override getPoint(t: number, alvo = new THREE.Vector3()) {
    const a = 2.35 + (this.ate - 2.35) * t;
    const r = RAIO_DA_PEGA + 0.0105;
    return alvo.set(Math.cos(a) * r * 1.08, this.y - 0.004 * t, Math.sin(a) * r);
  }
}
const entre = (v: number, de: number, ate: number) => THREE.MathUtils.smoothstep(v, de, ate);

function moldar(detalhe: 'leve' | 'completo') {
  const fino = detalhe === 'completo';
  const gomos = fino ? 16 : 8;
  const molde = new Molde();
  // O pulso do desenho fica em PUNHO: o meio da pega sai daí.
  const naPega = new THREE.Vector3(PUNHO, 0, 0).sub(PULSO);
  const lados = [-1, 1] as const;

  lados.forEach((lado, i) =>
    molde.por(
      manga(GROSSURA, gomos),
      lado,
      ({ x }) => [OMBRO, COTOVELO, entre(x, BRACO - 0.05, BRACO + 0.05)],
      i * OSSOS_POR_LADO,
    ),
  );
  const doMacacao = molde.indice.length;
  lados.forEach((lado, i) => {
    const osso = i * OSSOS_POR_LADO;
    const naMao = (g: THREE.BufferGeometry, peso: Peso = [MAO, MAO, 0]) =>
      molde.por(g.translate(naPega.x, naPega.y, naPega.z), lado, () => peso, osso);
    molde.por(
      manga(PUNHO_DA_LUVA, gomos),
      lado,
      ({ x }) => [COTOVELO, MAO, entre(x, PUNHO - 0.035, PUNHO + 0.015)],
      osso,
    );
    // A palma: do pulso até a parte de trás do punho do volante.
    const palma = new THREE.SphereGeometry(1, fino ? 16 : 8, fino ? 12 : 6)
      .scale(0.044, 0.03, 0.019)
      .rotateZ(0.42);
    naMao(palma.translate(-0.034, -0.01, 0.015));
    [0.029, 0.0095, -0.01, -0.028].forEach((y, dedo) => {
      const curva = new Curva(y, dedo === 3 ? -1.35 : -1.75);
      const tubo = new THREE.TubeGeometry(
        curva,
        fino ? 12 : 6,
        dedo === 3 ? 0.0088 : 0.01,
        fino ? 8 : 5,
      );
      // Só o indicador e o médio puxam a borboleta.
      naMao(tubo, dedo < 2 ? [DEDOS, DEDOS, 0] : [MAO, MAO, 0]);
      const ponta = new THREE.SphereGeometry(dedo === 3 ? 0.0088 : 0.01, fino ? 8 : 5, 5);
      const fim = curva.getPoint(1);
      naMao(ponta.translate(fim.x, fim.y, fim.z), dedo < 2 ? [DEDOS, DEDOS, 0] : [MAO, MAO, 0]);
    });
    // O polegar deitado no volante, do lado do piloto.
    const polegar = new THREE.CapsuleGeometry(0.0108, 0.036, 4, fino ? 10 : 6);
    naMao(polegar.rotateX(-0.75).rotateZ(-0.12).translate(-0.027, 0.02, 0.002));
  });

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(molde.posicao, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(molde.normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(molde.uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(molde.osso, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(molde.peso, 4));
  g.setIndex(molde.indice);
  g.addGroup(0, doMacacao, 0);
  g.addGroup(doMacacao, molde.indice.length - doMacacao, 1);
  return g;
}
/** A mesma malha para todos os pilotos: o que muda de um para o outro são os ossos. */
const moldes = new Map<string, THREE.BufferGeometry>();
function moldeDos(detalhe: 'leve' | 'completo') {
  const g = moldes.get(detalhe) ?? moldar(detalhe);
  moldes.set(detalhe, g);
  return g;
}

/** Do desenho para o osso: cada osso nasce no seu ponto do braço esticado. */
const PARADOS = [-1, 1].flatMap((lado) => {
  const pega = new THREE.Vector3(PUNHO - PULSO.x, -PULSO.y, -PULSO.z * lado);
  const naPega = new THREE.Matrix4().makeTranslation(pega).invert();
  return [
    new THREE.Matrix4(),
    new THREE.Matrix4().makeTranslation(-BRACO, 0, 0),
    naPega,
    naPega.clone(),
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
  eixoZ.crossVectors(eixoX, polo).normalize();
  eixoY.crossVectors(eixoZ, eixoX);
  osso.makeBasis(eixoX, eixoY, eixoZ).setPosition(de);
  return osso.scale(eixoZ.set(tamanho / medida, 1, 1));
}

export function criarBracos({
  volante: { pivo, giro, pegas },
  ombros,
  macacao,
  luva,
  detalhe = 'leve',
}: PedidoDosBracos): Bracos {
  const ossos = PARADOS.map(() => {
    const osso = new THREE.Bone();
    osso.matrixWorldAutoUpdate = false;
    return osso;
  });
  const malha = new THREE.SkinnedMesh(moldeDos(detalhe), [macacao, luva]);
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
      .set(PULSO.x, PULSO.y, PULSO.z * (i ? 1 : -1))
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
  const acima = (total * BRACO) / PUNHO;
  const abaixo = total - acima;

  malha.boundingSphere = new THREE.Sphere(
    ombros[0].clone().add(ombros[1]).multiplyScalar(0.5).lerp(pivo.position, 0.5),
    0.75,
  );

  const mover = (puxa: readonly [number, number] = [0, 0]) => {
    lerVolante(giro.rotation.x);
    ombros.forEach((ombro, i) => {
      const lado = i ? 1 : -1;
      const [braco, antebraco, mao, dedos] = ossos.slice(i * OSSOS_POR_LADO);
      const pega = pegas[i];
      if (!braco || !antebraco || !mao || !dedos || !pega) return;
      pulsoEm(i, pulso);
      const d = Math.min(direcao.subVectors(pulso, ombro).length(), total * 0.9999);
      direcao.normalize();
      const ate = (acima * acima - abaixo * abaixo + d * d) / (2 * d);
      // O cotovelo cai para baixo e um pouco para fora, como cabe no cockpit.
      polo.set(0, -1, 0.38 * lado).addScaledVector(direcao, direcao.y - 0.38 * lado * direcao.z);
      polo.normalize();
      cotovelo
        .copy(ombro)
        .addScaledVector(direcao, ate)
        .addScaledVector(polo, Math.sqrt(Math.max(0, acima * acima - ate * ate)));
      deitar(braco.matrixWorld, ombro, cotovelo, BRACO, polo);
      deitar(antebraco.matrixWorld, cotovelo, pulso, ANTEBRACO, polo);
      const grosso = pega.raio / RAIO_DA_PEGA;
      daMao.makeTranslation(pega.centro).premultiply(doPivo);
      mao.matrixWorld.copy(daMao);
      // Os dedos fecham no punho deste volante e puxam a borboleta para perto do piloto.
      dedos.matrixWorld
        .copy(daMao)
        .multiply(PUXADO.makeTranslation(-0.007 * (puxa[i] ?? 0), 0, 0))
        .scale(GROSSO.set(grosso, 1, grosso));
    });
  };
  mover();
  return { malha, mover };
}
const PUXADO = new THREE.Matrix4();
const GROSSO = new THREE.Vector3();
