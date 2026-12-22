// 1ª pessoa: Espaço livre, curvas do 2D, zebras, brita, pit lane e muros (só números).
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import {
  ID,
  N,
  NX,
  NZ,
  PASSO,
  REAL,
  TX,
  TZ,
  X,
  Z,
  curvaLisa,
  dados,
  em,
  kmhEm,
  meia,
  pista,
  suavizar,
} from './contexto';

// =====================================================================
// v3 (revisão): o cenário segue as mesmas regras do 2D (cenario.ts) e nada
// pode ficar em cima da pista. Tudo que fica ao lado passa pelo "espaço livre".
// =====================================================================

// ---------- tipo de circuito (dados reais) ----------
// Circuitos de rua de verdade: muro colado na pista, sem brita nem grama.
export const RUA = ['monaco', 'baku', 'marina_bay', 'jeddah', 'vegas', 'madring'].includes(ID);
export const MARCA = dados.marca;
export const FLORESTA = MARCA === 'floresta';
export const AREIA = MARCA === 'deserto' || MARCA === 'dunas';

// ---------- espaço livre: distância de qualquer ponto até o eixo da pista ----------
export const LIVRE = (() => {
  const CEL = 2;
  const R = 120;
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity;
  for (let i = 0; i < N; i += 1) {
    x0 = Math.min(x0, X[i]!);
    x1 = Math.max(x1, X[i]!);
    z0 = Math.min(z0, Z[i]!);
    z1 = Math.max(z1, Z[i]!);
  }
  x0 -= R;
  z0 -= R;
  x1 += R;
  z1 += R;
  const W = Math.ceil((x1 - x0) / CEL) + 1;
  const H = Math.ceil((z1 - z0) / CEL) + 1;
  const campo = new Float32Array(W * H).fill(R);
  const raio = Math.ceil(R / CEL);
  for (let i = 0; i < N; i += 1) {
    const gx = Math.round((X[i]! - x0) / CEL);
    const gz = Math.round((Z[i]! - z0) / CEL);
    for (let a = -raio; a <= raio; a += 1) {
      const zz = gz + a;
      if (zz < 0 || zz >= H) continue;
      const pz = z0 + zz * CEL - Z[i]!;
      for (let b = -raio; b <= raio; b += 1) {
        const xx = gx + b;
        if (xx < 0 || xx >= W) continue;
        const d = Math.hypot(x0 + xx * CEL - X[i]!, pz);
        const k = zz * W + xx;
        if (d < campo[k]!) campo[k] = d;
      }
    }
  }
  return (x: number, z: number) => {
    const fx = (x - x0) / CEL;
    const fz = (z - z0) / CEL;
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix >= W - 1 || iz >= H - 1) return R;
    const tx = fx - ix;
    const tz = fz - iz;
    const k = iz * W + ix;
    return (
      (campo[k]! * (1 - tx) + campo[k + 1]! * tx) * (1 - tz) +
      (campo[k + W]! * (1 - tx) + campo[k + W + 1]! * tx) * tz
    );
  };
})();
/** Até onde dá para ir de lado (l = 1 esquerda, -1 direita) sem chegar mais perto de outro trecho da pista. */
export const ATE = { 1: new Float64Array(N), [-1]: new Float64Array(N) } as Record<
  1 | -1,
  Float64Array
>;
for (const l of [1, -1] as const)
  for (let i = 0; i < N; i += 1) {
    let d = meia(i);
    while (d < 220) {
      const px = X[i]! + NX(i) * l * d;
      const pz = Z[i]! + NZ(i) * l * d;
      if (LIVRE(px, pz) < d - 1.5) break;
      d += 1;
    }
    // O meio do caminho até o outro trecho (ou o lado de dentro de um grampo).
    ATE[l][i] = d - 1;
  }
export const ateLado = (l: 1 | -1, i: number) => em(ATE[l], i);
export const ponto = (i: number, d: number) =>
  new THREE.Vector3(em(X, i) + NX(i) * d, 0, em(Z, i) + NZ(i) * d);
export const anguloDa = (i: number) => -Math.atan2(em(TZ, i), em(TX, i));

// Coisas grandes já colocadas (arquibancadas, prédios, água): árvores e prédios não encostam nelas.
export const ocupado: { x: number; z: number; r: number }[] = [];
export const livreDeObra = (x: number, z: number, r: number) =>
  ocupado.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r);

// ---------- as mesmas curvas do 2D (720 amostras, cenario.ts) ----------
export const A2 = 720;
export const DOIS = (() => {
  const x = new Float64Array(A2),
    y = new Float64Array(A2),
    tx = new Float64Array(A2),
    ty = new Float64Array(A2);
  for (let i = 0; i < A2; i += 1) [x[i], y[i]] = pista.pontoEm(i / A2);
  const e2 = (l: ArrayLike<number>, i: number) => l[((i % A2) + A2) % A2]!;
  for (let i = 0; i < A2; i += 1) {
    const dx = e2(x, i + 1) - e2(x, i - 1),
      dy = e2(y, i + 1) - e2(y, i - 1);
    const t = Math.hypot(dx, dy) || 1;
    tx[i] = dx / t;
    ty[i] = dy / t;
  }
  const curva = new Float64Array(A2);
  for (let i = 0; i < A2; i += 1) {
    let soma = 0;
    for (let j = -3; j <= 3; j += 1) {
      let g =
        Math.atan2(e2(ty, i + j + 1), e2(tx, i + j + 1)) - Math.atan2(e2(ty, i + j), e2(tx, i + j));
      while (g > Math.PI) g -= Math.PI * 2;
      while (g < -Math.PI) g += Math.PI * 2;
      soma += g;
    }
    curva[i] = soma / 7;
  }
  const vel = new Float64Array(A2);
  for (let i = 0; i < A2; i += 1) vel[i] = (pista.velocidadeEm(i / A2) - 80) / 250;
  const lenta = (i: number) => e2(vel, i) < 0.6;
  let partida = 0;
  while (partida < A2 && lenta(partida)) partida += 1;
  const trechos: { inicio: number; fim: number; apice: number }[] = [];
  for (let p = 0; p < A2; p += 1) {
    const i = partida + p;
    if (!lenta(i) || lenta(i - 1)) continue;
    let fim = i;
    while (fim - i < A2 && lenta(fim + 1)) fim += 1;
    let apice = i;
    for (let j = i; j <= fim; j += 1) if (e2(vel, j) < e2(vel, apice)) apice = j;
    trechos.push({ inicio: i, fim, apice });
  }
  return { curva: (i: number) => e2(curva, i), vel: (i: number) => e2(vel, i), trechos };
})();
/** Amostra do 2D (0..720) para a amostra do 3D. */
export const de2 = (j: number) => Math.round((j / A2) * N);
/** Lado de fora da curva no 3D (a normal do 2D aponta para o lado contrário da do 3D). */
export const foraDa = (j: number) => (Math.sign(DOIS.curva(j)) || 1) as 1 | -1;
/** Lado "fora do traçado" (para longe do centro), como sinalDoLado do 2D. */
export let mx = 0,
  mz = 0;
for (let i = 0; i < N; i += 1) {
  mx += X[i]!;
  mz += Z[i]!;
}
mx /= N;
mz /= N;
export const ladoQueSai = (i: number) =>
  (NX(i) * (em(X, i) - mx) + NZ(i) * (em(Z, i) - mz) >= 0 ? 1 : -1) as 1 | -1;

// Faixas de amostras do 3D marcadas por curva (zebras, brita).
export const ZEBRA = { 1: new Uint8Array(N), [-1]: new Uint8Array(N) } as Record<
  1 | -1,
  Uint8Array
>;
export const BRITA = { 1: new Float64Array(N), [-1]: new Float64Array(N) } as Record<
  1 | -1,
  Float64Array
>;
for (const t of DOIS.trechos) {
  if (Math.abs(DOIS.curva(t.apice)) < 0.02) continue;
  const fora = foraDa(t.apice);
  const dentro = -fora as 1 | -1;
  for (let i = de2(t.apice - 9); i <= de2(t.apice + 6); i += 1)
    ZEBRA[dentro][((i % N) + N) % N] = 1;
  for (let i = de2(t.apice + 3); i <= de2(t.apice + 15); i += 1) ZEBRA[fora][((i % N) + N) % N] = 1;
  if (RUA) continue;
  const ini = de2(Math.max(t.inicio - 4, t.apice - 16));
  const fim = de2(Math.min(t.fim + 8, t.apice + 22));
  for (let i = ini; i <= fim; i += 1) {
    const k = ((i % N) + N) % N;
    BRITA[fora][k] = Math.max(
      BRITA[fora][k]!,
      8 + 40 * Math.sin(((i - ini) / Math.max(1, fim - ini)) * Math.PI),
    );
  }
}

// Curvas que o 2D não marca (no 2D a média de 7 amostras apaga as chicanes, como a primeira de Monza):
// toda curva fechada e lenta do 3D também ganha zebra e, fora da rua, brita.
for (let i = 0; i < N; i += 1) {
  const c = em(curvaLisa, i);
  if (Math.abs(c) < 0.012 || kmhEm(i * PASSO) > 230) continue;
  const dentro = (Math.sign(c) || 1) as 1 | -1;
  ZEBRA[dentro][i] = 1;
  for (let k = 6; k <= 14; k += 1) ZEBRA[-dentro as 1 | -1][(i + k) % N] = 1;
  if (!RUA && kmhEm(i * PASSO) < 200)
    for (let k = -6; k <= 14; k += 1) {
      const j = (((i + k) % N) + N) % N;
      BRITA[-dentro as 1 | -1][j] = Math.max(BRITA[-dentro as 1 | -1][j]!, 22);
    }
}
{
  // Brita lisa nas pontas (sem degrau).
  for (const l of [1, -1] as const) BRITA[l] = suavizar(BRITA[l], 4, 2);
}

// ---------- pit lane (lado dos boxes do 2D = direita no 3D) ----------
// Lado do pit lane: o real do circuito; sem dados, a direita (o lado dos boxes do 2D).
export const PIT_L: 1 | -1 = REAL?.pit === 'esquerda' ? 1 : -1;
export const PIT_MEIA = Math.round(N * 0.035);
export const naReta = (i: number) => {
  const k = ((i % N) + N) % N;
  return k <= PIT_MEIA ? k : k >= N - PIT_MEIA ? k - N : null;
};
/** Distância do meio da pit lane até o meio da pista (entra e sai em rampa, como no 2D). */
export const pitDist = (i: number) => {
  const k = naReta(i);
  if (k === null) return null;
  const parte = Math.abs(k) / PIT_MEIA;
  return parte > 0.8 ? meia(i) + 3 + 12 * ((1 - parte) / 0.2) : meia(i) + 15;
};

// ---------- muros ----------
export const MURO = { 1: new Float64Array(N), [-1]: new Float64Array(N) } as Record<
  1 | -1,
  Float64Array
>;
export const TEM_MURO = { 1: new Uint8Array(N), [-1]: new Uint8Array(N) } as Record<
  1 | -1,
  Uint8Array
>;
for (const l of [1, -1] as const) {
  const desejo = new Float64Array(N);
  for (let k = 0; k < N; k += 1) {
    if (RUA) desejo[k] = meia(k) + 2.2 + (ZEBRA[l][k] ? 1.2 : 0);
    // Muro perto da pista (o que dá a sensação de velocidade): 6 m nas retas, logo depois da brita nas curvas.
    else desejo[k] = Math.max(meia(k) + 6, meia(k) + 3 + em(BRITA[l], k) + 4);
    const pd = l === PIT_L ? pitDist(k) : null;
    // Na reta dos boxes o muro deste lado é o muro dos boxes (entre a pista e a pit lane).
    if (pd !== null && Math.abs(naReta(k)!) / PIT_MEIA <= 0.8) desejo[k] = meia(k) + 3;
  }
  const liso = suavizar(desejo, 6, 2);
  for (let k = 0; k < N; k += 1) {
    const d = Math.min(liso[k]!, ateLado(l, k) - 1.2);
    MURO[l][k] = d;
    TEM_MURO[l][k] = d >= meia(k) + 1.2 ? 1 : 0;
  }
}
export const muroEm = (l: 1 | -1, i: number) => em(MURO[l], i);
