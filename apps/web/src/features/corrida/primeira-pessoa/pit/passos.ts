// Pit stop em 3D: os pés. Uma pessoa vai de um apoio a outro dando passos: um pé fica cravado no
// chão enquanto o outro anda. Conta pura de `u`: cada mudança parte do que a anterior deixou na
// pose, e a que ainda não começou não muda nada.
import { cl, entre, giro, lerp, suave } from './contas';
import { type Pose, TORNOZELO } from './esqueleto';
import type { Ponto } from './pontos';

export const EM_PE = 0.93;

/** Um ponto em relação ao corpo: `frente` e `direita` metros do quadril, na altura `y`. */
export function doCorpo(p: Pose, frente: number, y: number, direita: number, saida: Ponto) {
  const c = Math.cos(p.rumo);
  const s = Math.sin(p.rumo);
  saida.x = p.x + frente * c + direita * s;
  saida.y = y;
  saida.z = p.z - frente * s + direita * c;
}

/** Zera o tronco e põe os dois pés no chão, abertos; `avanco` põe o esquerdo à frente. */
export function pisar(p: Pose, x: number, z: number, rumo: number, abre = 0.15, avanco = 0) {
  p.x = x;
  p.y = EM_PE;
  p.z = z;
  p.rumo = p.rumoPeE = p.rumoPeD = rumo;
  p.inclina = p.torce = p.tomba = p.pontaE = p.pontaD = 0;
  doCorpo(p, avanco, TORNOZELO, -abre, p.peE);
  doCorpo(p, -avanco, TORNOZELO, abre, p.peD);
}

/** Quanto do caminho o pé já fez, e quanto ele está no ar (-1 a 1: subindo e descendo a ponta). */
const pe = { k: 0, ar: 0, ponta: 0 };
/** Os passos se alternam: este pé dá os de número `primeiro`, `primeiro` + 2... de `n`. */
function andarOPe(quanto: number, n: number, primeiro: 0 | 1) {
  const w = quanto * n;
  let de = 0;
  pe.k = pe.ar = pe.ponta = 0;
  for (let j: number = primeiro; j < n; j += 2) {
    const ate = j + 2 >= n ? 1 : (j + 1.5) / n;
    const t = cl((w - Math.max(0, j - 0.12)) / (Math.min(n, j + 1.12) - Math.max(0, j - 0.12)));
    pe.k += (ate - de) * suave(t);
    if (t > 0 && t < 1) {
      pe.ar = Math.sin(Math.PI * t);
      pe.ponta = Math.sin(2 * Math.PI * t);
    }
    de = ate;
  }
}

const novo: Ponto = { x: 0, y: 0, z: 0 };
function levarOPe(p: Pose, onde: Ponto, direito: boolean, rumo: number, rumoDoPe: number) {
  const longe = Math.hypot(novo.x - onde.x, novo.z - onde.z);
  const vira = Math.abs(Math.atan2(Math.sin(rumo - rumoDoPe), Math.cos(rumo - rumoDoPe)));
  // Passo comprido sobe mais o pé; quem já está no lugar não levanta o pé à toa.
  const sobe = pe.ar * Math.min(0.13, 0.22 * longe + 0.05 * vira);
  onde.x = lerp(onde.x, novo.x, pe.k);
  onde.y = lerp(onde.y, TORNOZELO, pe.k) + sobe;
  onde.z = lerp(onde.z, novo.z, pe.k);
  const ponta = pe.ponta * Math.min(0.45, longe) * (pe.ponta > 0 ? 1 : 0.35);
  if (direito) {
    p.rumoPeD = giro(rumoDoPe, rumo, pe.k);
    p.pontaD = p.pontaD * (1 - pe.k) + ponta;
  } else {
    p.rumoPeE = giro(rumoDoPe, rumo, pe.k);
    p.pontaE = p.pontaE * (1 - pe.k) + ponta;
  }
}

/** Como pisar: a abertura e o avanço dos pés, em quantos passos, e qual pé sai primeiro. */
export interface Jeito {
  abre: number;
  avanco: number;
  n: number;
  direito: boolean;
}
const ali = { x: 0, y: 0, z: 0, rumo: 0 } as Pose;

/** Muda de apoio em `n` passos, de `t0` a `t1`. */
export function passos(
  p: Pose,
  u: number,
  t0: number,
  t1: number,
  x: number,
  z: number,
  rumo: number,
  { abre, avanco, n, direito }: Jeito,
) {
  if (u <= t0) return;
  const k = cl((u - t0) / Math.max(1e-4, t1 - t0));
  ali.x = x;
  ali.z = z;
  ali.rumo = rumo;
  andarOPe(k, n, direito ? 1 : 0);
  doCorpo(ali, avanco, TORNOZELO, -abre, novo);
  levarOPe(p, p.peE, false, rumo, p.rumoPeE);
  andarOPe(k, n, direito ? 0 : 1);
  doCorpo(ali, -avanco, TORNOZELO, abre, novo);
  levarOPe(p, p.peD, true, rumo, p.rumoPeD);
  const c = suave(k);
  p.x = lerp(p.x, x, c);
  p.z = lerp(p.z, z, c);
  p.rumo = giro(p.rumo, rumo, c);
}

/** Joga o quadril (o peso) para a frente e para a direita sem tirar os pés do lugar. */
export function jogar(p: Pose, frente: number, direita = 0) {
  const c = Math.cos(p.rumo);
  const s = Math.sin(p.rumo);
  p.x += frente * c + direita * s;
  p.z += direita * c - frente * s;
}

/** Quem ajoelha: pé esquerdo à frente, ponta do direito no chão atrás, joelho direito no chão. */
const PE_ATRAS = { frente: -0.4, y: 0.187, ponta: 1.1 };
const JOELHO = { frente: 0.0, y: 0.068 };
const COXA = 0.44;
/** Em pé antes de ajoelhar: o pé esquerdo já está no lugar dele. */
const DE_PE = { quadril: 0.2, direito: 0.1 };
/**
 * Ajoelha em volta de (x, z). `k` de 0 (em pé) a 1; `peso` joga o quadril para a frente por cima
 * do joelho, que não sai do chão.
 */
export function ajoelhar(p: Pose, x: number, z: number, rumo: number, k: number, peso = 0) {
  pisar(p, x, z, rumo);
  doCorpo(p, 0.3, TORNOZELO, -0.16, p.peE);
  // O pé de trás recua primeiro; o quadril desce por cima dele.
  const recua = entre(k, 0, 0.62);
  const vira = entre(k, 0.3, 0.75);
  doCorpo(
    p,
    lerp(DE_PE.direito, PE_ATRAS.frente, recua),
    lerp(TORNOZELO, PE_ATRAS.y, vira) + 0.07 * Math.sin(Math.PI * recua),
    0.14,
    p.peD,
  );
  p.pontaD = PE_ATRAS.ponta * vira;
  const desce = entre(k, 0.12, 1);
  const frente = lerp(DE_PE.quadril, 0, desce) + peso * k;
  const dx = frente - JOELHO.frente;
  p.y = lerp(EM_PE, JOELHO.y + Math.sqrt(Math.max(0.05, COXA * COXA - dx * dx)), desce);
  jogar(p, frente);
}

/** O quadril nunca fica mais alto do que as pernas alcançam: quem abre o passo, desce. */
export function assentar(p: Pose) {
  const c = Math.cos(p.rumo);
  const s = Math.sin(p.rumo);
  const PERNA = 0.852;
  for (let i = 0; i < 2; i += 1) {
    const lado = i ? 0.1 : -0.1;
    const o = i ? p.peD : p.peE;
    const longe = Math.min(0.75, Math.hypot(o.x - p.x - lado * s, o.z - p.z - lado * c));
    p.y = Math.min(p.y, o.y + Math.sqrt(PERNA * PERNA - longe * longe));
  }
}
