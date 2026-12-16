/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas: os índices são sempre válidos */
// ---------- relevo: subidas e descidas de verdade ----------
// O site não tem a altura das pistas. Aqui vai o relevo real de cada circuito
// (aproximado, em metros, a partir da linha de chegada), preso às curvas
// famosas que o cenário do 2D já marca. Pistas planas ficam planas.
// Suzuka: o cruzamento do "8" vira uma ponte (a reta de trás passa por cima).

/** [fração da volta, metros acima da linha de chegada]. */
export const RELEVO: Record<string, [number, number][]> = {
  // Spa: 102 m de desnível. Desce da La Source até o fundo da Eau Rouge, sobe o Raidillon e a Kemmel até Les Combes, desce até Stavelot.
  spa: [
    [0, 0],
    [0.03, 3],
    [0.085, -28],
    [0.11, 4],
    [0.2, 45],
    [0.3, 72],
    [0.34, 66],
    [0.4, 46],
    [0.48, 30],
    [0.55, 14],
    [0.62, 2],
    [0.72, -26],
    [0.8, -18],
    [0.86, -6],
    [0.95, 0],
    [1, 0],
  ],
  // Suzuka: ~40 m. Sobe dos S até a Dunlop, desce até o grampo, sobe até a Spoon e a reta de trás.
  suzuka: [
    [0, 0],
    [0.06, -4],
    [0.12, 4],
    [0.22, 18],
    [0.3, 13],
    [0.36, 4],
    [0.4, 0],
    [0.5, 7],
    [0.6, 15],
    [0.7, 18],
    [0.83, 6],
    [0.93, 0],
    [1, 0],
  ],
  // Mônaco: 42 m. Sobe da Sainte Dévote ao Cassino, desce até o grampo e o Portier, túnel e porto no nível do mar.
  monaco: [
    [0, 0],
    [0.075, 2],
    [0.16, 18],
    [0.24, 33],
    [0.29, 36],
    [0.33, 29],
    [0.38, 19],
    [0.44, 5],
    [0.5, 3],
    [0.6, 1],
    [0.64, 0],
    [0.9, 1],
    [1, 0],
  ],
  // Interlagos: 43 m. Desce no S do Senna até a Junção e sobe a reta dos boxes.
  interlagos: [
    [0, 0],
    [0.05, -9],
    [0.12, -15],
    [0.25, -24],
    [0.32, -30],
    [0.45, -21],
    [0.58, -14],
    [0.63, -19],
    [0.7, -29],
    [0.76, -36],
    [0.86, -16],
    [0.95, -3],
    [1, 0],
  ],
  // COTA: 41 m. A subida da curva 1 (11%), depois desce pelos S.
  americas: [
    [0, 0],
    [0.025, 6],
    [0.06, 30],
    [0.1, 24],
    [0.17, 14],
    [0.3, 4],
    [0.48, 0],
    [0.6, -5],
    [0.85, -3],
    [1, 0],
  ],
  // Red Bull Ring: 65 m. Sobe até a curva 3 (Remus) e desce até o fim.
  red_bull_ring: [
    [0, 0],
    [0.1, 24],
    [0.2, 44],
    [0.3, 60],
    [0.4, 52],
    [0.48, 40],
    [0.6, 22],
    [0.7, 12],
    [0.82, 3],
    [1, 0],
  ],
  // Hungaroring: ~35 m. Desce para a 1, sobe até a 4, desce de novo.
  hungaroring: [
    [0, 0],
    [0.1, -10],
    [0.2, -4],
    [0.3, 12],
    [0.4, 8],
    [0.5, 0],
    [0.7, -6],
    [0.92, 0],
    [1, 0],
  ],
  // Barcelona: ~30 m. Reta desce para a Elf, sobe até a Campsa.
  catalunya: [
    [0, 0],
    [0.11, -10],
    [0.2, -2],
    [0.33, 5],
    [0.45, 10],
    [0.55, 16],
    [0.66, -4],
    [0.8, 4],
    [1, 0],
  ],
  // Baku: a subida da cidade velha até o castelo.
  baku: [
    [0, 0],
    [0.25, 3],
    [0.36, 15],
    [0.42, 26],
    [0.5, 15],
    [0.6, 5],
    [0.7, 0],
    [1, 0],
  ],
  // Zandvoort: dunas (~15 m).
  zandvoort: [
    [0, 0],
    [0.06, 2],
    [0.22, 6],
    [0.35, 10],
    [0.45, 2],
    [0.6, -2],
    [0.82, 4],
    [0.95, 5],
    [1, 0],
  ],
  // Bahrein: ~15 m no meio do deserto.
  bahrain: [
    [0, 0],
    [0.1, -3],
    [0.27, 6],
    [0.45, 10],
    [0.6, 12],
    [0.75, 3],
    [1, 0],
  ],
  // Silverstone: quase plana (~10 m).
  silverstone: [
    [0, 0],
    [0.4, 3],
    [0.5, 8],
    [0.71, -3],
    [1, 0],
  ],
  // Monza: quase plana (Lesmo um pouco mais alta).
  monza: [
    [0, 0],
    [0.3, 2],
    [0.44, 8],
    [0.67, 1],
    [1, 0],
  ],
};

const em = (a: ArrayLike<number>, i: number, N: number) => a[((i % N) + N) % N]!;

/** A altura (m) em cada amostra do traçado. */
export function alturaDaPista(
  id: string,
  N: number,
  PASSO: number,
  X: Float64Array,
  Z: Float64Array,
) {
  const Y = new Float64Array(N);
  const pontos = RELEVO[id];
  if (pontos) {
    for (let i = 0; i < N; i += 1) {
      const f = i / N;
      let k = 0;
      while (k < pontos.length - 2 && pontos[k + 1]![0] <= f) k += 1;
      const [f0, h0] = pontos[k]!;
      const [f1, h1] = pontos[k + 1]!;
      const t = (f - f0) / (f1 - f0 || 1);
      Y[i] = h0 + (h1 - h0) * t * t * (3 - 2 * t);
    }
  }
  // Ponte: onde a pista cruza com ela mesma, o trecho de cima sobe 8,5 m.
  const ponte = cruzamento(N, X, Z);
  if (ponte && id === 'suzuka') {
    const [a, b] = ponte;
    const cima = Math.abs(a / N - 0.75) < Math.abs(b / N - 0.75) ? a : b;
    const baixo = cima === a ? b : a;
    const falta = 8.5 - (Y[cima]! - Y[baixo]!);
    const raio = Math.round(220 / PASSO);
    for (let j = -raio; j <= raio; j += 1) {
      const u = Math.abs(j) / raio;
      const k = (((cima + j) % N) + N) % N;
      Y[k] = Y[k]! + falta * (u < 0.25 ? 1 : 0.5 + 0.5 * Math.cos(((u - 0.25) / 0.75) * Math.PI));
    }
  }
  // Rampa suave: no máximo ~18% (Eau Rouge), alisando ±40 m.
  const r = Math.max(1, Math.round(40 / PASSO));
  let liso = Y;
  for (let vez = 0; vez < 2; vez += 1) {
    const novo = new Float64Array(N);
    for (let i = 0; i < N; i += 1) {
      let s = 0;
      for (let j = -r; j <= r; j += 1) s += em(liso, i + j, N);
      novo[i] = s / (2 * r + 1);
    }
    liso = novo;
  }
  return { Y: liso, ponte: ponte && id === 'suzuka' ? ponteDe(ponte, liso) : null };
}

function ponteDe([a, b]: [number, number], Y: Float64Array) {
  return Y[a]! > Y[b]! ? { cima: a, baixo: b } : { cima: b, baixo: a };
}

/** Onde o traçado cruza ele mesmo (as duas amostras), ou null. */
export function cruzamento(N: number, X: Float64Array, Z: Float64Array): [number, number] | null {
  const passo = 2;
  for (let i = 0; i < N; i += passo) {
    const i2 = (i + passo) % N;
    for (let j = i + 40; j < N - 20; j += passo) {
      const j2 = (j + passo) % N;
      if (Math.abs(i - j) < 40 || N - Math.abs(i - j) < 40) continue;
      const d1x = X[i2]! - X[i]!,
        d1z = Z[i2]! - Z[i]!;
      const d2x = X[j2]! - X[j]!,
        d2z = Z[j2]! - Z[j]!;
      const den = d1x * d2z - d1z * d2x;
      if (Math.abs(den) < 1e-9) continue;
      const ex = X[j]! - X[i]!,
        ez = Z[j]! - Z[i]!;
      const t = (ex * d2z - ez * d2x) / den;
      const u = (ex * d1z - ez * d1x) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return [i, j];
    }
  }
  return null;
}

/**
 * O chão em volta: cada ponto pega a altura do trecho de pista mais perto
 * (o de baixo, na ponte) e vai sumindo para a média longe da pista.
 */
export function campoDeAltura(
  N: number,
  X: Float64Array,
  Z: Float64Array,
  Y: Float64Array,
  pular: (i: number) => boolean,
) {
  let x0 = Infinity,
    x1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity,
    media = 0;
  for (let i = 0; i < N; i += 1) {
    x0 = Math.min(x0, X[i]!);
    x1 = Math.max(x1, X[i]!);
    z0 = Math.min(z0, Z[i]!);
    z1 = Math.max(z1, Z[i]!);
    media += Y[i]! / N;
  }
  const plano = Y.every((y) => Math.abs(y) < 1e-6);
  if (plano) return { H: () => 0, media: 0, plano: true, x0, x1, z0, z1 };
  const C = 4;
  const R = 180;
  x0 -= R;
  z0 -= R;
  x1 += R;
  z1 += R;
  const W = Math.ceil((x1 - x0) / C) + 1;
  const A = Math.ceil((z1 - z0) / C) + 1;
  const dist = new Float32Array(W * A).fill(1e9);
  const alt = new Float32Array(W * A).fill(media);
  const rc = Math.ceil(R / C);
  for (let i = 0; i < N; i += 1) {
    if (pular(i)) continue;
    const cx = Math.round((X[i]! - x0) / C),
      cz = Math.round((Z[i]! - z0) / C);
    for (let dz = -rc; dz <= rc; dz += 1) {
      const zz = cz + dz;
      if (zz < 0 || zz >= A) continue;
      for (let dx = -rc; dx <= rc; dx += 1) {
        const xx = cx + dx;
        if (xx < 0 || xx >= W) continue;
        const d = Math.hypot(x0 + xx * C - X[i]!, z0 + zz * C - Z[i]!);
        const k = zz * W + xx;
        if (d < dist[k]!) {
          dist[k] = d;
          alt[k] = Y[i]!;
        }
      }
    }
  }
  // Longe da pista, o chão volta devagar para a média (morro, não parede).
  for (let k = 0; k < W * A; k += 1) {
    const t = Math.min(1, Math.max(0, (dist[k]! - 40) / (R - 40)));
    alt[k] = alt[k]! + (media - alt[k]!) * t * t * (3 - 2 * t);
  }
  // Alisa (sem degrau entre trechos vizinhos de alturas diferentes), mas não perto da pista.
  for (let vez = 0; vez < 3; vez += 1) {
    const novo = alt.slice();
    for (let zz = 1; zz < A - 1; zz += 1) {
      for (let xx = 1; xx < W - 1; xx += 1) {
        const k = zz * W + xx;
        if (dist[k]! < 22) continue;
        novo[k] = (alt[k]! * 4 + alt[k - 1]! + alt[k + 1]! + alt[k - W]! + alt[k + W]!) / 8;
      }
    }
    alt.set(novo);
  }
  function H(x: number, z: number) {
    const fx = (x - x0) / C,
      fz = (z - z0) / C;
    if (fx < 0 || fz < 0 || fx >= W - 1 || fz >= A - 1) return media;
    const ix = Math.floor(fx),
      iz = Math.floor(fz);
    const u = fx - ix,
      v = fz - iz;
    const k = iz * W + ix;
    return (
      (alt[k]! * (1 - u) + alt[k + 1]! * u) * (1 - v) +
      (alt[k + W]! * (1 - u) + alt[k + W + 1]! * u) * v
    );
  }
  return { H, media, plano: false, x0, x1, z0, z1 };
}
