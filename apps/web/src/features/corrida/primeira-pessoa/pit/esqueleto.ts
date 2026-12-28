// Pit stop em 3D: o esqueleto dos mecânicos e a conta que leva mãos e pés até os alvos.
//
// Pose de repouso (a do bind): em pé, olhando para +x, braços para baixo, todos os giros zero.
// Cada osso de braço e perna aponta para o próximo em -y. Direita = +z.
import * as THREE from 'three';
import { cl, giro } from './contas';
import type { Ponto } from './pontos';

/** Nome, pai e posição no pai (m). Os pais vêm sempre antes dos filhos. */
const TABELA = [
  ['quadril', '', 0, 0.94, 0],
  ['coluna', 'quadril', 0, 0.12, 0],
  ['peito', 'coluna', 0, 0.2, 0],
  ['pescoco', 'peito', 0, 0.27, 0],
  ['cabeca', 'pescoco', 0, 0.08, 0],
  ['bracoE', 'peito', 0, 0.2, -0.2],
  ['antebracoE', 'bracoE', 0, -0.29, 0],
  ['maoE', 'antebracoE', 0, -0.26, 0],
  ['bracoD', 'peito', 0, 0.2, 0.2],
  ['antebracoD', 'bracoD', 0, -0.29, 0],
  ['maoD', 'antebracoD', 0, -0.26, 0],
  ['coxaE', 'quadril', 0, 0, -0.1],
  ['canelaE', 'coxaE', 0, -0.44, 0],
  ['peE', 'canelaE', 0, -0.42, 0],
  ['coxaD', 'quadril', 0, 0, 0.1],
  ['canelaD', 'coxaD', 0, -0.44, 0],
  ['peD', 'canelaD', 0, -0.42, 0],
] as const;
export type Osso = (typeof TABELA)[number][0];
export const OSSOS = TABELA.map(([nome]) => nome) as readonly Osso[];
export const osso = (nome: Osso) => OSSOS.indexOf(nome);
const NO_PAI = TABELA.map(([, , x, y, z]) => new THREE.Vector3(x, y, z));
const PAI = TABELA.map(([, pai]) => OSSOS.indexOf(pai as Osso));
/** Altura do tornozelo com o pé no chão e do pulso até o meio da palma. */
export const TORNOZELO = 0.08;
export const PALMA = 0.08;
const COXA = 0.44;
const CANELA = 0.42;
const BRACO = 0.29;
const ANTEBRACO = 0.26 + PALMA;

/** Onde cada osso está na pose de repouso (para modelar o corpo em volta). */
export const NO_REPOUSO: readonly THREE.Vector3[] = (() => {
  const lista: THREE.Vector3[] = [];
  TABELA.forEach(([, , x, y, z], i) => {
    const pai = lista[PAI[i] ?? -1];
    lista.push(new THREE.Vector3(x, y, z).add(pai ?? new THREE.Vector3()));
  });
  return lista;
})();

export function criarOssos() {
  const ossos = TABELA.map(([nome, , x, y, z]) => {
    const b = new THREE.Bone();
    b.name = nome;
    b.position.set(x, y, z);
    return b;
  });
  ossos.forEach((b, i) => ossos[PAI[i] ?? -1]?.add(b));
  return ossos;
}

/** O que uma pessoa faz agora, no quadro do box. Mãos e pés são alvos; o resto é o tronco. */
export interface Pose {
  /** O quadril e para onde o corpo aponta (rotation.y). */
  x: number;
  y: number;
  z: number;
  rumo: number;
  /** Tronco para a frente, girado para a direita e tombado para a direita (rad). */
  inclina: number;
  torce: number;
  tomba: number;
  olha: Ponto;
  maoE: Ponto;
  maoD: Ponto;
  /** O tornozelo de cada pé e quanto a ponta está para baixo (rad). */
  peE: Ponto;
  peD: Ponto;
  pontaE: number;
  pontaD: number;
  /** Para onde cada pé aponta (rotation.y): o corpo vira por cima dele, sem arrastar. */
  rumoPeE: number;
  rumoPeD: number;
  pegaE: Pega;
  pegaD: Pega;
}
/**
 * O giro do pulso. Os dedos seguem o antebraço, e o eixo diz o resto: para onde a palma olha, ou
 * para onde aponta o lado do polegar (barra, punho). `k` 0 = a mão vai reta com o antebraço.
 */
export interface Pega {
  k: number;
  modo: 'palma' | 'polegar';
  eixo: Ponto;
  /** Quanto a palma da malha está virada para o corpo no repouso (VIRA_DA_MAO). */
  vira: number;
}
const ponto = (): Ponto => ({ x: 0, y: 0, z: 0 });
const pega = (): Pega => ({ k: 0, modo: 'palma', eixo: ponto(), vira: 0 });
export const criarPose = (): Pose => ({
  x: 0,
  y: 0.93,
  z: 0,
  rumo: 0,
  inclina: 0,
  torce: 0,
  tomba: 0,
  olha: ponto(),
  maoE: ponto(),
  maoD: ponto(),
  peE: ponto(),
  peD: ponto(),
  pontaE: 0,
  pontaD: 0,
  rumoPeE: 0,
  rumoPeD: 0,
  pegaE: pega(),
  pegaD: pega(),
});

const giroDoBox = TABELA.map(() => new THREE.Quaternion());
const noBox = TABELA.map(() => new THREE.Vector3());
const eixoX = new THREE.Vector3();
const eixoY = new THREE.Vector3();
const eixoZ = new THREE.Vector3();
const alvo = new THREE.Vector3();
const meio = new THREE.Vector3();
const polo = new THREE.Vector3();
const inverso = new THREE.Quaternion();
const passo = new THREE.Quaternion();
const base = new THREE.Matrix4();
const euler = new THREE.Euler(0, 0, 0, 'YZX');

const Q = (i: number) => giroDoBox[i] as THREE.Quaternion;
const P = (i: number) => noBox[i] as THREE.Vector3;

/** Guarda o giro (no quadro do box) e escreve no osso o giro em relação ao pai. */
function girar(ossos: readonly THREE.Bone[], i: number, giro: THREE.Quaternion) {
  Q(i).copy(giro);
  const b = ossos[i];
  const pai = PAI[i] ?? -1;
  if (b) b.quaternion.copy(pai < 0 ? giro : inverso.copy(Q(pai)).invert().multiply(giro));
}
/** Põe o osso no lugar que o pai manda. */
function posicionar(i: number) {
  const pai = PAI[i] ?? -1;
  P(i)
    .copy(NO_PAI[i] ?? (NO_PAI[0] as THREE.Vector3))
    .applyQuaternion(Q(pai))
    .add(P(pai));
}
/** O giro que deita -y em `de`→`ate`, com +x o mais perto possível de `frente`. */
function deitar(de: THREE.Vector3, ate: THREE.Vector3, frente: THREE.Vector3) {
  eixoY.subVectors(de, ate).normalize();
  eixoX.copy(frente).addScaledVector(eixoY, -frente.dot(eixoY));
  if (eixoX.lengthSq() < 1e-6) eixoX.set(eixoY.y, -eixoY.x, 0);
  eixoX.normalize();
  eixoZ.crossVectors(eixoX, eixoY);
  return passo.setFromRotationMatrix(base.makeBasis(eixoX, eixoY, eixoZ));
}

/**
 * Dois ossos até o alvo, dobrando para o lado de `polo`. Devolve quanto faltou (m): o membro
 * nunca estica.
 */
function dobrar(
  ossos: readonly THREE.Bone[],
  i: number,
  l1: number,
  l2: number,
  para: Ponto,
  dobraParaTras: boolean,
) {
  posicionar(i);
  alvo.set(para.x, para.y, para.z).sub(P(i));
  const longe = alvo.length();
  const d = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, longe));
  if (longe < 1e-5) alvo.set(0, -1, 0);
  else alvo.divideScalar(longe);
  polo.addScaledVector(alvo, -polo.dot(alvo)).normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  // O cotovelo ou o joelho, e a ponta.
  meio.copy(P(i)).addScaledVector(alvo, a).addScaledVector(polo, h);
  alvo.multiplyScalar(d).add(P(i));
  // A frente do osso: o joelho dobra para +x, o cotovelo para -x.
  if (dobraParaTras) polo.negate();
  girar(ossos, i, deitar(P(i), meio, polo));
  P(i + 1).copy(meio);
  girar(ossos, i + 1, deitar(meio, alvo, polo));
  posicionar(i + 2);
  return Math.max(0, longe - d);
}

const alcance = { maoE: 0, maoD: 0, peE: 0, peD: 0 };
export type Falta = Readonly<typeof alcance>;

function tronco(ossos: readonly THREE.Bone[], i: number, parte: number, p: Pose) {
  posicionar(i);
  euler.set(p.tomba * parte, p.rumo - p.torce * parte, -p.inclina * parte);
  girar(ossos, i, passo.setFromEuler(euler));
}
const dedos = new THREE.Vector3();
const palma = new THREE.Vector3();
const polegar = new THREE.Vector3();
const giroDaMao = new THREE.Quaternion();
const torcao = new THREE.Quaternion();
const pulso = new THREE.Vector3();
/** Até onde o pulso dobra (rad). */
const PULSO = 1.15;

/** Quanto dá para confiar no último giro de `virarMao` (0 a 1). */
let firme = 1;
/** O giro da mão que pega como `g` pede, com o antebraço como está em `Q(i)`. */
function virarMao(i: number, g: Pega, s: 1 | -1) {
  const antebraco = Q(i);
  dedos.set(0, -1, 0).applyQuaternion(antebraco);
  const eixo = g.modo === 'palma' ? palma : polegar;
  eixo.set(g.eixo.x, g.eixo.y, g.eixo.z);
  // Eixo sumindo (trocando de lado) ou antebraço em cima dele: não há giro certo, a mão solta.
  firme = Math.min(1, eixo.length() / 0.95);
  eixo.normalize();
  dedos.addScaledVector(eixo, -dedos.dot(eixo));
  firme *= Math.min(1, dedos.length() / 0.55);
  if (firme < 1e-3) return giroDaMao.copy(antebraco);
  dedos.normalize();
  if (g.modo === 'polegar') palma.crossVectors(polegar, dedos).multiplyScalar(s);
  // No repouso: dedos em -y e palma em (a, 0, c).
  const a = -Math.cos(g.vira);
  const c = -s * Math.sin(g.vira);
  eixoY.copy(dedos).negate();
  polegar.crossVectors(eixoY, palma);
  eixoX.copy(palma).multiplyScalar(a).addScaledVector(polegar, c);
  eixoZ.copy(palma).multiplyScalar(c).addScaledVector(polegar, -a);
  giroDaMao.setFromRotationMatrix(base.makeBasis(eixoX, eixoY, eixoZ));
  // O pulso tem limite: separa a dobra da torção em volta do antebraço e corta só a dobra.
  passo.copy(antebraco).invert().multiply(giroDaMao);
  const t = Math.hypot(passo.y, passo.w) || 1;
  torcao.set(0, passo.y / t, 0, passo.w / t);
  // Perto de meia volta o braço tanto faz girar para um lado ou para o outro: também solta.
  firme *= Math.min(1, (2 * Math.asin(Math.min(1, Math.abs(passo.w) / t))) / 1.4);
  inverso.copy(torcao).invert();
  passo.multiply(inverso);
  if (passo.w < 0) passo.set(-passo.x, -passo.y, -passo.z, -passo.w);
  const dobra = 2 * Math.acos(Math.min(1, passo.w));
  if (dobra > PULSO) passo.slerp(inverso.identity(), 1 - PULSO / dobra);
  giroDaMao.copy(antebraco).multiply(passo).multiply(torcao);
  return giroDaMao;
}

function braco(ossos: readonly THREE.Bone[], i: number, mao: Ponto, g: Pega, s: 1 | -1) {
  // Cotovelo para baixo, para trás e um pouco para fora.
  polo.set(-0.45, -1, s * 0.55).applyQuaternion(Q(2));
  const falta = dobrar(ossos, i, BRACO, ANTEBRACO, mao, true);
  // A mão segue o antebraço.
  if (g.k <= 0) {
    girar(ossos, i + 2, Q(i + 1));
    return falta;
  }
  // Com a mão virada o pulso muda de lugar: o meio da palma continua no alvo.
  const vira = virarMao(i + 1, g, s);
  const k = g.k * firme;
  if (k < 1) vira.slerp(Q(i + 1), 1 - k);
  pulso.set(0, PALMA, 0).applyQuaternion(vira);
  pulso.x += mao.x;
  pulso.y += mao.y;
  pulso.z += mao.z;
  polo.set(-0.45, -1, s * 0.55).applyQuaternion(Q(2));
  const faltou = dobrar(ossos, i, BRACO, ANTEBRACO - PALMA, pulso, true);
  // Metade da torção é do antebraço: a manga gira junto em vez de estrangular no pulso.
  passo
    .copy(Q(i + 1))
    .invert()
    .multiply(vira);
  const t = 2 * Math.atan2(passo.y, passo.w);
  const meia = Math.atan2(Math.sin(t), Math.cos(t)) / 2;
  torcao.set(0, Math.sin(meia / 2), 0, Math.cos(meia / 2));
  girar(ossos, i + 1, passo.copy(Q(i + 1)).multiply(torcao));
  girar(ossos, i + 2, vira);
  return faltou;
}
function perna(
  ossos: readonly THREE.Bone[],
  i: number,
  pe: Ponto,
  ponta: number,
  s: 1 | -1,
  rumo: number,
) {
  // Joelho para a frente e um pouco para fora.
  polo.set(1, 0.2, s * 0.22).applyQuaternion(Q(0));
  const falta = dobrar(ossos, i, COXA, CANELA, pe, false);
  girar(ossos, i + 2, passo.setFromEuler(euler.set(0, rumo - s * 0.12, -ponta)));
  return falta;
}

const ombro = new THREE.Vector3();
/** Quanto o corpo tem de ir até a mão que não alcançou. */
function puxar(i: number, mao: Ponto, falta: number) {
  if (falta <= 0) return;
  ombro.set(mao.x, mao.y, mao.z).sub(P(i)).normalize();
  puxao.addScaledVector(ombro, falta * 0.75);
}
const puxao = new THREE.Vector3();

/**
 * Leva os ossos à pose. Devolve quanto faltou para cada alvo (sempre o mesmo objeto). O braço não
 * estica: quando a mão não chega, é o corpo que é puxado por ela, como com um peso de verdade.
 */
export function aplicarPose(ossos: readonly THREE.Bone[], p: Pose): Falta {
  const raiz = ossos[0];
  if (!raiz) return alcance;
  raiz.position.set(p.x, p.y, p.z);
  for (let vez = 0; vez < 4; vez += 1) {
    corpoEBracos(ossos, raiz, p);
    if (alcance.maoE + alcance.maoD < 2e-3) break;
    puxar(5, p.maoE, alcance.maoE);
    puxar(8, p.maoD, alcance.maoD);
    // As pernas dobram, mas não crescem.
    raiz.position.x += puxao.x;
    raiz.position.y += Math.min(0, puxao.y);
    raiz.position.z += puxao.z;
    puxao.set(0, 0, 0);
  }
  alcance.peE = perna(ossos, 11, p.peE, p.pontaE, -1, p.rumoPeE);
  alcance.peD = perna(ossos, 14, p.peD, p.pontaD, 1, p.rumoPeD);
  return alcance;
}
function corpoEBracos(ossos: readonly THREE.Bone[], raiz: THREE.Bone, p: Pose) {
  P(0).copy(raiz.position);
  girar(ossos, 0, passo.setFromEuler(euler.set(p.tomba * 0.3, p.rumo, -p.inclina * 0.25)));
  tronco(ossos, 1, 0.6, p);
  tronco(ossos, 2, 1, p);
  // Pescoço no meio do caminho e a cabeça olhando para o alvo, até onde o pescoço deixa.
  posicionar(3);
  const rumoDoPeito = p.rumo - p.torce;
  const dx = p.olha.x - P(3).x;
  const dz = p.olha.z - P(3).z;
  const lado = Math.atan2(-dz, dx) - rumoDoPeito;
  const vira = Math.max(-1.2, Math.min(1.2, Math.atan2(Math.sin(lado), Math.cos(lado))));
  const sobe = Math.atan2(p.olha.y - P(3).y - 0.15, Math.max(0.2, Math.hypot(dx, dz)));
  const arfa = Math.max(-p.inclina - 0.7, Math.min(0.5, sobe));
  passo.setFromEuler(euler.set(p.tomba * 0.5, rumoDoPeito + vira * 0.4, (arfa - p.inclina) * 0.5));
  girar(ossos, 3, passo);
  posicionar(4);
  girar(ossos, 4, passo.setFromEuler(euler.set(0, rumoDoPeito + vira, arfa)));

  alcance.maoE = braco(ossos, 5, p.maoE, p.pegaE, -1);
  alcance.maoD = braco(ossos, 8, p.maoD, p.pegaD, 1);
}

const misturaPonto = (a: Ponto, b: Ponto, k: number) => {
  a.x += (b.x - a.x) * k;
  a.y += (b.y - a.y) * k;
  a.z += (b.z - a.z) * k;
};
/** Pesos somados: quem larga a ferramenta no meio do caminho desfaz o giro aos poucos. */
function misturaPega(a: Pega, b: Pega, k: number) {
  if (b.k > 0 && (a.k <= 0 || (k > 0.5 && a.modo !== b.modo))) {
    a.modo = b.modo;
    a.eixo.x = b.eixo.x;
    a.eixo.y = b.eixo.y;
    a.eixo.z = b.eixo.z;
  } else if (b.k > 0) misturaPonto(a.eixo, b.eixo, k);
  a.k += (b.k - a.k) * k;
}
/** Leva a pose `a` até `b` (0 = fica, 1 = vira b). */
export function misturarPose(a: Pose, b: Pose, quanto: number) {
  const k = cl(quanto);
  if (k <= 0) return a;
  misturaPonto(a, b, k);
  a.rumo += Math.atan2(Math.sin(b.rumo - a.rumo), Math.cos(b.rumo - a.rumo)) * k;
  a.inclina += (b.inclina - a.inclina) * k;
  a.torce += (b.torce - a.torce) * k;
  a.tomba += (b.tomba - a.tomba) * k;
  a.pontaE += (b.pontaE - a.pontaE) * k;
  a.pontaD += (b.pontaD - a.pontaD) * k;
  misturaPonto(a.olha, b.olha, k);
  misturaPonto(a.maoE, b.maoE, k);
  misturaPonto(a.maoD, b.maoD, k);
  misturaPonto(a.peE, b.peE, k);
  misturaPonto(a.peD, b.peD, k);
  a.rumoPeE = giro(a.rumoPeE, b.rumoPeE, k);
  a.rumoPeD = giro(a.rumoPeD, b.rumoPeD, k);
  misturaPega(a.pegaE, b.pegaE, k);
  misturaPega(a.pegaD, b.pegaD, k);
  return a;
}
