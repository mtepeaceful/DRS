// Pit stop em 3D: o esqueleto dos mecânicos e a conta que leva mãos e pés até os alvos.
//
// Pose de repouso (a do bind): em pé, olhando para +x, braços para baixo, todos os giros zero.
// Cada osso de braço e perna aponta para o próximo em -y. Direita = +z.
import * as THREE from 'three';
import { cl } from './contas';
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
}
const ponto = (): Ponto => ({ x: 0, y: 0, z: 0 });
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
function braco(ossos: readonly THREE.Bone[], i: number, mao: Ponto, s: 1 | -1) {
  // Cotovelo para baixo, para trás e um pouco para fora.
  polo.set(-0.45, -1, s * 0.55).applyQuaternion(Q(2));
  const falta = dobrar(ossos, i, BRACO, ANTEBRACO, mao, true);
  // A mão segue o antebraço.
  girar(ossos, i + 2, Q(i + 1));
  return falta;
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

/** Leva os ossos à pose. Devolve quanto faltou para cada alvo (sempre o mesmo objeto). */
export function aplicarPose(ossos: readonly THREE.Bone[], p: Pose): Falta {
  const raiz = ossos[0];
  if (!raiz) return alcance;
  raiz.position.set(p.x, p.y, p.z);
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

  alcance.maoE = braco(ossos, 5, p.maoE, -1);
  alcance.maoD = braco(ossos, 8, p.maoD, 1);
  alcance.peE = perna(ossos, 11, p.peE, p.pontaE, -1, p.rumo);
  alcance.peD = perna(ossos, 14, p.peD, p.pontaD, 1, p.rumo);
  return alcance;
}

const misturaPonto = (a: Ponto, b: Ponto, k: number) => {
  a.x += (b.x - a.x) * k;
  a.y += (b.y - a.y) * k;
  a.z += (b.z - a.z) * k;
};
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
  return a;
}
