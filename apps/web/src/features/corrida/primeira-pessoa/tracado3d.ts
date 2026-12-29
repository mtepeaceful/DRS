// 1ª pessoa: Espaço livre, curvas do 2D, zebras, brita, pit lane e muros (só números).
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import {
  ID,
  N,
  NX,
  NOVO,
  NZ,
  PASSO,
  TX,
  TZ,
  X,
  Z,
  circuito,
  curvaLisa,
  dados,
  em,
  kmhEm,
  meia,
  pista,
  suavizar,
} from './contexto';
import { dentroDoPit, NA_BORDA, pitDaPista } from '../ao-vivo/pit-lane';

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

// ---------- pit lane (o mesmo do 2D: pit-lane.ts) ----------
/** As linhas, a rampa e os boxes, em metros a partir da linha de chegada. */
export const LANE = pitDaPista(pista, circuito);
export const PIT_L: 1 | -1 = LANE.lado;
/** Metros da amostra até a linha de chegada (antes dela, negativos). */
export const metroDoPit = (i: number) => {
  const k = ((i % N) + N) % N;
  return (k > N / 2 ? k - N : k) * PASSO;
};
/** A amostra que fica a `m` metros da linha de chegada. */
export const amostraDoPit = (m: number) => ((Math.round(m / PASSO) % N) + N) % N;
const PIT_COMECA = LANE.liga - LANE.rampa;
const PIT_ACABA = LANE.desliga + LANE.rampa;
/** Meia largura do asfalto do pit lane e distância dele até a frente das garagens (m). */
export const MEIA_DO_PIT_LANE = 5.5;
const ATE_AS_GARAGENS = 16;
/** Do meio da pista até o meio do pit lane, de lado: sai da borda do asfalto e abre em rampa. */
const PIT_D = (() => {
  const d = new Float64Array(N);
  for (let k = 0; k < N; k += 1) d[k] = meia(k) - NA_BORDA + 18 * dentroDoPit(LANE, metroDoPit(k));
  const cabe = Float64Array.from(d, (x, k) =>
    Math.min(x, Math.max(meia(k) - NA_BORDA, em(ATE[PIT_L], k) - MEIA_DO_PIT_LANE - 1)),
  );
  return cabe.some((x, k) => x < d[k]! - 0.1) ? suavizar(cabe, 6, 3) : d;
})();
const noPit = (i: number) => {
  const m = metroDoPit(i);
  return m >= PIT_COMECA && m <= PIT_ACABA;
};
/** Distância do meio da pit lane até o meio da pista (null fora do pit lane). */
export const pitDist = (i: number) => (noPit(i) ? em(PIT_D, i) : null);
/** O mesmo, em qualquer ponto `s` (m) da volta e sem degrau (fora do pit lane: a borda da pista). */
export const pitDistEm = (s: number) => {
  const f = s / PASSO;
  const i = Math.floor(f);
  return em(PIT_D, i) * (1 - f + i) + em(PIT_D, i + 1) * (f - i);
};
/** Já existe o muro dos boxes entre a pista e o pit lane (na rampa os dois são um asfalto só). */
export const pitSeparado = (i: number) =>
  noPit(i) && em(PIT_D, i) - MEIA_DO_PIT_LANE >= meia(i) + 3.5;
/** Na altura das garagens. */
export const naGaragem = (i: number) => {
  const m = metroDoPit(i);
  return m >= LANE.primeiroBox - 8 && m <= LANE.ultimoBox + 8;
};
/** Na frente dos prédios dos boxes, da primeira à última vaga: ali não há muro de fora. */
export const naFrenteDosBoxes = (i: number) => {
  const m = metroDoPit(i);
  const meiaVaga = (LANE.ultimoBox - LANE.primeiroBox) / 42;
  return m > LANE.primeiroBox - meiaVaga && m < LANE.ultimoBox + meiaVaga;
};
/** Onde a garagem não cabe, a baia rasa entra isto (m): até o muro do trecho vizinho. */
export const FUNDO_DA_BAIA = 1.5;
/** Cabe garagem deste lado (outro trecho da pista pode estar perto demais). */
export const cabeGaragem = (i: number) => em(PIT_D, i) + 22 <= ateLado(PIT_L, i) - 4;
/** A borda de fora do pit lane: colada na faixa e aberta na frente das garagens. */
export const pitFora = (i: number) => {
  const m = metroDoPit(i);
  const perto = Math.min(
    1,
    Math.max(0, Math.min(m - LANE.primeiroBox + 38, LANE.ultimoBox + 38 - m) / 30),
  );
  const abre = perto * perto * (3 - 2 * perto);
  return Math.min(
    em(PIT_D, i) + MEIA_DO_PIT_LANE + (ATE_AS_GARAGENS - MEIA_DO_PIT_LANE) * abre,
    Math.max(em(PIT_D, i) + MEIA_DO_PIT_LANE, ateLado(PIT_L, i) - 1),
  );
};
// O pit lane e as garagens são obra: nada de árvore, prédio ou placa em cima deles.
for (let k = 0; k < N; k += 2) {
  const eixo = pitDist(k);
  if (eixo === null) continue;
  const fundo = naGaragem(k) && cabeGaragem(k) ? pitFora(k) + 13 : pitFora(k) + 3;
  const p = ponto(k, (PIT_L * (eixo - 6 + fundo)) / 2);
  ocupado.push({ x: p.x, z: p.z, r: (fundo - eixo + 6) / 2 });
}
// Ao lado do pit lane não tem brita (é asfalto e muro).
for (let k = 0; k < N; k += 1) if (noPit(k)) BRITA[PIT_L][k] = 0;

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
    else if (NOVO)
      // Grama de sobra na reta e, na curva, mais fundo depois da brita (cabem os pneus).
      desejo[k] = Math.max(meia(k) + 7.5, meia(k) + 3 + em(BRITA[l], k) * 1.1 + 6);
    else desejo[k] = Math.max(meia(k) + 6, meia(k) + 3 + em(BRITA[l], k) + 4);
  }
  const liso = suavizar(desejo, 6, 2);
  for (let k = 0; k < N; k += 1) {
    const doPit = l === PIT_L && noPit(k);
    const d = doPit
      ? // Entre a pista e o pit lane, o muro dos boxes; na rampa ele abre: o muro é o de fora.
        pitSeparado(k)
        ? meia(k) + 3
        : Math.max(Math.min(liso[k]!, ateLado(l, k) - 1.2), em(PIT_D, k) + MEIA_DO_PIT_LANE)
      : Math.min(liso[k]!, ateLado(l, k) - 1.2);
    MURO[l][k] = d;
    // A ponta do muro dos boxes não encosta no de fora: é por ali que o carro entra e sai.
    const ponta = l === PIT_L && pitSeparado(k) !== pitSeparado(k + 1);
    TEM_MURO[l][k] = d >= meia(k) + 1.2 && !ponta ? 1 : 0;
  }
}
export const muroEm = (l: 1 | -1, i: number) => em(MURO[l], i);
