// 1ª pessoa: a câmera da beira da pista (o replay) e o espaço que o drone tem para voar.
// As duas precisam saber onde estão os muros.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { N, NX, NZ, PASSO, X, Z, alturaEm, linhaEm, meia, noTracado } from './contexto';
import { ATE, TEM_MURO, muroEm } from './tracado3d';
import { noTunel } from './marcos';
import { idx } from './piloto';
import type { EspacoDoDrone } from './drone';

const volta = (i: number) => ((i % N) + N) % N;
/** Até onde dá para ir de lado sem entrar no muro (m a partir do meio da pista). */
function limite(l: 1 | -1, i: number) {
  const ate = Math.min(ATE[l][i]!, meia(i) + 14);
  return TEM_MURO[l][i] ? Math.min(ate, muroEm(l, i)) : ate;
}
/** A amostra da pista mais perto do ponto, perto de `i0`, e o lado dele. */
function amostraPerto(x: number, z: number, i0: number, raio: number) {
  let melhor = i0;
  let menor = Infinity;
  for (let k = -raio; k <= raio; k += 1) {
    const i = volta(i0 + k);
    const d = (x - X[i]!) ** 2 + (z - Z[i]!) ** 2;
    if (d < menor) {
      menor = d;
      melhor = i;
    }
  }
  return { i: melhor, lado: (x - X[melhor]!) * NX(melhor) + (z - Z[melhor]!) * NZ(melhor) };
}

const RAIO = Math.ceil(14 / PASSO);
/** O espaço do drone em volta de um carro que está em `s`. No pit lane ele voa solto. */
export function espacoDoDrone(
  s: number,
  noPit: boolean,
  carros: readonly { x: number; z: number }[],
): EspacoDoDrone {
  const i0 = idx(s);
  return {
    livre(x, z) {
      const { i, lado } = amostraPerto(x, z, i0, RAIO);
      const chao = alturaEm(i * PASSO);
      const teto = noTunel(i * PASSO) ? chao + 3 : Infinity;
      if (noPit) return { x, z, chao, teto };
      const l = lado < 0 ? -1 : 1;
      const sobra = Math.abs(lado) - Math.max(0, limite(l, i) - 0.7);
      if (sobra <= 0) return { x, z, chao, teto };
      return { x: x - NX(i) * l * sobra, z: z - NZ(i) * l * sobra, chao, teto };
    },
    carroPerto: (x, z) => carros.some((c) => (c.x - x) ** 2 + (c.z - z) ** 2 < 25),
  };
}

/** O trecho que a câmera da beira tem de enxergar (m antes e depois dela). */
const VE = { de: -130, ate: 90, passo: 20 };
/** Quanto do trecho se vê deste ponto: a linha até o carro não pode sair por cima do muro. */
function enxerga(p: THREE.Vector3, s: number) {
  let ve = 0;
  for (let d = VE.de; d <= VE.ate; d += VE.passo) {
    const carro = noTracado(s + d, linhaEm(s + d));
    let livre = true;
    for (let k = 1; k < 8 && livre; k += 1) {
      const x = p.x + ((carro.x - p.x) * k) / 8;
      const z = p.z + ((carro.z - p.z) * k) / 8;
      const { i, lado } = amostraPerto(x, z, idx(s + d * (k / 8)), Math.ceil(50 / PASSO));
      livre = Math.abs(lado) <= limite(lado < 0 ? -1 : 1, i);
    }
    if (livre) ve += 1;
  }
  return ve;
}
/** Onde fincar a câmera para ver o carro passar por `s`: do lado e no ponto com mais visão. */
export function lugarNaBeira(s: number) {
  let melhor: { p: THREE.Vector3; ve: number } | null = null;
  for (const adiante of [18, 40, -5])
    for (const l of [1, -1] as const) {
      const onde = s + adiante;
      const i = idx(onde);
      const lado = l * Math.max(meia(i) + 0.5, Math.min(meia(i) + 4.5, limite(l, i) - 0.8));
      const p = noTracado(onde, lado);
      p.y = alturaEm(onde) + 1.5;
      const ve = enxerga(p, s);
      if (!melhor || ve > melhor.ve) melhor = { p, ve };
    }
  return melhor!.p;
}
/** A lente fecha quando o carro está longe e abre quando ele passa: ele ocupa ~1/3 da tela. */
export function lenteDaBeira(distancia: number, aspecto: number) {
  const largura = 13 / Math.min(1.78, Math.max(0.8, aspecto));
  const fov = 2 * Math.atan(largura / 2 / Math.max(3, distancia));
  return Math.max(8, Math.min(58, THREE.MathUtils.radToDeg(fov)));
}
