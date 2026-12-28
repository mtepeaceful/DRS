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
// Os quatro pontos em volta do carro. Sempre os mesmos dois arranjos: isto roda umas cem vezes
// por quadro.
const PX = new Float64Array(4);
const PZ = new Float64Array(4);
function curva(p: Float64Array, t: number) {
  const p0 = p[0]!,
    p1 = p[1]!,
    p2 = p[2]!,
    p3 = p[3]!;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t)
  );
}
/** A direção da curva no mesmo ponto. */
function rampa(p: Float64Array, t: number) {
  const p0 = p[0]!,
    p1 = p[1]!,
    p2 = p[2]!,
    p3 = p[3]!;
  return (
    0.5 *
    (-p0 + p2 + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t + 3 * (-p0 + 3 * p1 - 3 * p2 + p3) * t * t)
  );
}
/** `solto`: num erro o carro pode sair do asfalto. */
export function noCaminho(s: number, lado: number, solto = false) {
  const f = (((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO) / PASSO;
  const i = Math.floor(f);
  const t = f - i;
  // O desvio de lado nunca tira o carro do asfalto (antes, na chicane, rival ia parar na brita).
  for (let j = 0; j < 4; j += 1) {
    const k = i - 1 + j;
    const linha = em(LINHA_LISA, k);
    // (Onde a linha ideal já pisa na zebra, vale ela.)
    const limite = Math.max(meia(k) - 1.3, Math.abs(linha));
    const ok = solto ? lado : Math.max(-limite, Math.min(limite, linha + lado)) - linha;
    PX[j] = em(LXs, k) + NX(k) * ok;
    PZ[j] = em(LZs, k) + NZ(k) * ok;
  }
  return { x: curva(PX, t), z: curva(PZ, t), rumo: -Math.atan2(rampa(PZ, t), rampa(PX, t)) };
}
