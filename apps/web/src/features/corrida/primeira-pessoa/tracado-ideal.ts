/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas: os índices são sempre válidos */
/**
 * A linha ideal de cada pista: o caminho de menor curva dentro do asfalto. Abre
 * na entrada, encosta na zebra de dentro no ápice e deixa correr até a zebra de
 * fora. É ela que diz onde o carro pisa na zebra e quanto cada curva pede de lado.
 */

/** O máximo que um F1 aguenta de lado numa curva rápida (g). */
export const G_MAXIMO = 5.3;
/** Quanto a roda passa da linha branca no ponto em que a linha encosta (m). */
export const RODA_NA_ZEBRA = 0.35;
/** Metade da largura do carro, de roda a roda (m). */
export const MEIO_CARRO = 1;

const anel = (i: number, n: number) => ((i % n) + n) % n;

/** Normal à esquerda de uma linha fechada (a mesma do 3D: TZ, −TX). */
function normaisDe(X: Float64Array, Z: Float64Array) {
  const n = X.length;
  const NX = new Float64Array(n);
  const NZ = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const dx = X[anel(i + 1, n)]! - X[anel(i - 1, n)]!;
    const dz = Z[anel(i + 1, n)]! - Z[anel(i - 1, n)]!;
    const t = Math.hypot(dx, dz) || 1;
    NX[i] = dz / t;
    NZ[i] = -dx / t;
  }
  return { NX, NZ };
}

/**
 * O desvio da linha ideal a partir do centro (m, + = esquerda), com até
 * `limite[i]` para cada lado. Relaxa a curvatura de grosso para fino: começa
 * com um ponto a cada 40 m (a forma da curva) e termina em todas as amostras.
 */
export function linhaIdeal(X: Float64Array, Z: Float64Array, limite: Float64Array): Float64Array {
  const n = X.length;
  const { NX, NZ } = normaisDe(X, Z);
  const d = new Float64Array(n);
  const etapas = [
    [16, 200],
    [8, 200],
    [4, 160],
    [2, 120],
    [1, 80],
  ] as const;
  for (const [passo, vezes] of etapas) {
    const nos: number[] = [];
    for (let i = 0; i < n - passo / 2; i += passo) nos.push(i);
    const m = nos.length;
    const px = new Float64Array(m);
    const pz = new Float64Array(m);
    for (let k = 0; k < m; k += 1) {
      const i = nos[k]!;
      px[k] = X[i]! + NX[i]! * d[i]!;
      pz[k] = Z[i]! + NZ[i]! * d[i]!;
    }
    for (let vez = 0; vez < vezes; vez += 1) {
      for (let j = 0; j < m; j += 1) {
        const k = vez % 2 ? m - 1 - j : j;
        const i = nos[k]!;
        const a = anel(k - 1, m);
        const b = anel(k + 1, m);
        const a2 = anel(k - 2, m);
        const b2 = anel(k + 2, m);
        const qx = (4 * (px[a]! + px[b]!) - px[a2]! - px[b2]!) / 6;
        const qz = (4 * (pz[a]! + pz[b]!) - pz[a2]! - pz[b2]!) / 6;
        const lim = limite[i]!;
        const l = (qx - X[i]!) * NX[i]! + (qz - Z[i]!) * NZ[i]!;
        const novo = Math.max(-lim, Math.min(lim, l));
        d[i] = novo;
        px[k] = X[i]! + NX[i]! * novo;
        pz[k] = Z[i]! + NZ[i]! * novo;
      }
    }
    if (passo > 1)
      for (let k = 0; k < m; k += 1) {
        const i = nos[k]!;
        const j = k + 1 < m ? nos[k + 1]! : n;
        const fim = d[j % n]!;
        for (let q = i + 1; q < j; q += 1) d[q] = d[i]! + ((fim - d[i]!) * (q - i)) / (j - i);
      }
  }
  return d;
}

/**
 * Refaz a linha só em volta das curvas fechadas. Por dentro de um grampo as amostras ficam
 * juntas, e a conta de cima (que olha amostra por amostra) deixa a virada toda para o ápice:
 * num raio de 18 m a linha fechava em 8 m. Aqui a curva é medida em metros de verdade
 * (curvatura² × distância), e sai um arco só: por fora, no ápice, por fora.
 */
export function abrirCurvasFechadas(
  X: Float64Array,
  Z: Float64Array,
  limite: Float64Array,
  linha: Float64Array,
  /** O quanto cada amostra é curva fechada (0 = não é). */
  fechada: (i: number) => number,
  /** Amostras refeitas antes e depois da curva. */
  alcance: number,
): Float64Array {
  const n = X.length;
  const { NX, NZ } = normaisDe(X, Z);
  const d = Float64Array.from(linha);
  const mexe = new Uint8Array(n);
  for (let i = 0; i < n; i += 1)
    if (fechada(i) > 0) for (let k = -alcance; k <= alcance; k += 1) mexe[anel(i + k, n)] = 1;
  const parado = mexe.indexOf(0);
  if (parado < 0 || !mexe.includes(1)) return d;
  for (let k = 0; k < n; k += 1) {
    const de = anel(parado + k, n);
    if (!mexe[de]) continue;
    let tamanho = 0;
    while (mexe[anel(de + tamanho, n)]) tamanho += 1;
    for (const passo of [6, 3]) refazer(de, tamanho, passo);
    k += tamanho;
  }
  return d;

  function refazer(de: number, tamanho: number, passo: number) {
    // Dois nós parados de cada lado seguram a posição e a direção do resto da linha.
    const m = Math.max(1, Math.round(tamanho / passo)) + 4;
    const nos = Array.from({ length: m }, (_, k) => anel(de + (k - 2) * passo, n));
    const px = nos.map((i) => X[i]! + NX[i]! * d[i]!);
    const pz = nos.map((i) => Z[i]! + NZ[i]! * d[i]!);
    const custoEm = (j: number) => {
      const ax = px[j]! - px[j - 1]!;
      const az = pz[j]! - pz[j - 1]!;
      const bx = px[j + 1]! - px[j]!;
      const bz = pz[j + 1]! - pz[j]!;
      const giro = Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
      return (giro * giro) / (Math.hypot(ax, az) + Math.hypot(bx, bz));
    };
    const custo = (k: number) => {
      let soma = 0;
      for (let j = Math.max(1, k - 1); j <= Math.min(m - 2, k + 1); j += 1) soma += custoEm(j);
      return soma;
    };
    let salto = 0.8;
    for (let vez = 0; vez < 600 && salto > 0.004; vez += 1) {
      let mudou = false;
      for (let j = 2; j < m - 2; j += 1) {
        const k = vez % 2 ? m - 1 - j : j;
        const i = nos[k]!;
        const antes = d[i]!;
        let melhor = antes;
        let menor = custo(k);
        for (const sinal of [1, -1]) {
          const novo = Math.max(-limite[i]!, Math.min(limite[i]!, antes + sinal * salto));
          px[k] = X[i]! + NX[i]! * novo;
          pz[k] = Z[i]! + NZ[i]! * novo;
          const c = custo(k);
          if (c < menor * 0.99999) {
            menor = c;
            melhor = novo;
          }
        }
        d[i] = melhor;
        px[k] = X[i]! + NX[i]! * melhor;
        pz[k] = Z[i]! + NZ[i]! * melhor;
        if (melhor !== antes) mudou = true;
      }
      if (!mudou) salto /= 2;
    }
    // Entre os nós, uma curva lisa (Catmull-Rom), sem quina.
    for (let k = 1; k < m - 2; k += 1) {
      const [a, b, c, e] = [d[nos[k - 1]!]!, d[nos[k]!]!, d[nos[k + 1]!]!, d[nos[k + 2]!]!];
      for (let q = 1; q < passo; q += 1) {
        const i = anel(nos[k]! + q, n);
        if (!mexe[i]) continue;
        const t = q / passo;
        const v =
          b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - e + t * (3 * (b - c) + e - a)));
        d[i] = Math.max(-limite[i]!, Math.min(limite[i]!, v));
      }
    }
  }
}

/** Curvatura (1/m) da linha em cada amostra, numa janela de ±`r` amostras. */
export function curvaturaDa(LX: Float64Array, LZ: Float64Array, r = 4) {
  const n = LX.length;
  const c = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const a = anel(i - r, n);
    const b = anel(i + r, n);
    const ax = LX[i]! - LX[a]!;
    const az = LZ[i]! - LZ[a]!;
    const bx = LX[b]! - LX[i]!;
    const bz = LZ[b]! - LZ[i]!;
    let g = Math.atan2(bz, bx) - Math.atan2(az, ax);
    while (g > Math.PI) g -= Math.PI * 2;
    while (g < -Math.PI) g += Math.PI * 2;
    c[i] = -g / ((Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2 || 1);
  }
  return c;
}
