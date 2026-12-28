// Pit stop em 3D: onde se encosta no carro e onde se segura cada ferramenta.
// Medido em 7 dos 11 modelos de 2026: eixo da frente em x = 1,85, o de trás em -1,65, com até
// 1 cm de diferença; bico em 3,10 a 3,25; traseira em -2,34 a -2,45; asa da frente até x = 3,0 e
// |z| = 1,0; meio do carro até |z| = 0,93.
import type { ObjetoNoBox } from './tipos';

export interface Ponto {
  x: number;
  y: number;
  z: number;
}

/** No quadro do box, com o carro no chão (z sem lado: multiplicar por 1 ou -1). */
export const NO_CARRO = {
  /** Onde o copo do macaco pega: embaixo do bico e da estrutura de trás. */
  macacoFrente: { x: 2.95, y: 0.14, z: 0 },
  macacoTras: { x: -2.3, y: 0.28, z: 0 },
  /** Onde o estabilizador segura (duas mãos, dos dois lados de x). */
  estabiliza: { x: -0.1, y: 0.88, z: 0.42 },
  /** O ajuste do flap da asa da frente. */
  flap: { x: 2.72, y: 0.36, z: 0.62 },
} as const satisfies Record<string, Ponto>;
/** A porca fica para dentro da face de fora da roda. */
export const PORCA_PARA_DENTRO = 0.08;

/**
 * Onde as mãos pegam, no eixo do próprio objeto.
 * - pistola: origem na ponta do soquete, +x para a porca, corpo para -x.
 * - macaco: origem no chão embaixo do copo, +x para o carro, cabo para -x.
 */
export const NA_PISTOLA: readonly [Ponto, Ponto] = [
  { x: -0.3, y: -0.06, z: 0.02 },
  { x: -0.17, y: 0.02, z: -0.04 },
];
/** O cabo do macaco desce de `alto` (esperando) para `baixo` (carro no alto). */
export const CABO_DO_MACACO = { x: -1.15, alto: 1.08, baixo: 0.72, z: 0.2 } as const;
/** Pneu: origem no meio, eixo em z, face de fora em +z. Ângulo das mãos na banda (rad). */
export const NO_PNEU = [1.25, 0.4] as const;

/** Um ponto do objeto no quadro do box. */
export function pontoDo(o: ObjetoNoBox, p: Ponto, saida: Ponto) {
  direcaoDo(o, p, saida);
  saida.x += o.x;
  saida.y += o.y;
  saida.z += o.z;
  return saida;
}
/** Uma direção do objeto (rotação YXZ: arfa, tomba, rumo) no quadro do box. */
export function direcaoDo(o: ObjetoNoBox, p: Ponto, saida: Ponto) {
  const c = Math.cos(o.arfa);
  const s = Math.sin(o.arfa);
  const x = p.x * c - p.y * s;
  const alto = p.x * s + p.y * c;
  const t = o.tomba ?? 0;
  const y = alto * Math.cos(t) - p.z * Math.sin(t);
  const z = alto * Math.sin(t) + p.z * Math.cos(t);
  const cr = Math.cos(o.rumo);
  const sr = Math.sin(o.rumo);
  saida.x = x * cr + z * sr;
  saida.y = y;
  saida.z = z * cr - x * sr;
  return saida;
}
