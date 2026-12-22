// 1ª pessoa: O caminho do carro: linha ideal lisa.
import { COMPRIMENTO, LINHA_LISA, N, NX, NZ, PASSO, X, Z, em, meia, suavizar } from './contexto';
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */

// ---------- o caminho do carro: linha ideal lisa (curva de Catmull-Rom) ----------
// Antes: reta entre pontos a cada 2,5 m e a direção olhando 3 m à frente.
// A direção mudava aos trancos a cada ponto (os "mini teleportes").
export const LX = new Float64Array(N);
export const LZ = new Float64Array(N);
for (let i = 0; i < N; i += 1) {
  LX[i] = X[i]! + NX(i) * LINHA_LISA[i]!;
  LZ[i] = Z[i]! + NZ(i) * LINHA_LISA[i]!;
}
export const LXs = suavizar(LX as Float64Array, 2, 2);
export const LZs = suavizar(LZ as Float64Array, 2, 2);
/** `solto`: num erro o carro pode sair do asfalto. */
export function noCaminho(s: number, lado: number, solto = false) {
  const f = (((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO) / PASSO;
  const i = Math.floor(f);
  const t = f - i;
  // O desvio de lado nunca tira o carro do asfalto (antes, na chicane, rival ia parar na brita).
  const P = (k: number) => {
    const linha = em(LINHA_LISA, k);
    // (Onde a linha ideal já pisa na zebra, vale ela.)
    const limite = Math.max(meia(k) - 1.3, Math.abs(linha));
    const ok = solto ? lado : Math.max(-limite, Math.min(limite, linha + lado)) - linha;
    return [em(LXs, k) + NX(k) * ok, em(LZs, k) + NZ(k) * ok] as const;
  };
  const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
  const cr = (p0: number, p1: number, p2: number, p3: number) =>
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  const dcr = (p0: number, p1: number, p2: number, p3: number) =>
    0.5 *
    (-p0 + p2 + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t + 3 * (-p0 + 3 * p1 - 3 * p2 + p3) * t * t);
  return {
    x: cr(a[0], b[0], c[0], d[0]),
    z: cr(a[1], b[1], c[1], d[1]),
    rumo: -Math.atan2(dcr(a[1], b[1], c[1], d[1]), dcr(a[0], b[0], c[0], d[0])),
  };
}
