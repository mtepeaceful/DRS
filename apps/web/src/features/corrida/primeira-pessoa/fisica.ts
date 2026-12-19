/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas: os índices são sempre válidos */
// ---------- física da volta (pronta para virar pista.ts) ----------
// Um perfil de velocidade de carro de F1 de verdade, no mesmo traçado do 2D:
// curva → velocidade máxima pela aderência (mecânica + asa), freada até ~5 g,
// aceleração pela potência (750 kW de 2026) e pelo arrasto, subida e descida.
// Calibrado para a volta dar exatamente o tempo da pista. Daí saem
// `distanciaNoTempo` (o 2D anda por ela) e o km/h (o painel mostra ela),
// então 2D, 3D e painel andam juntos.
//
// Pista com telemetria (voltaReal, @drs/contracts): o ritmo da volta é o da
// volta real da pole, casado com o desenho (curvas, freadas e retas de verdade).
// A conta pela curvatura do desenho fica só para pista sem telemetria e para
// casar o desenho com a volta real.
import { type VoltaReal, voltaReal } from '@drs/contracts';

export interface Tracado {
  N: number;
  PASSO: number;
  /** Centro da pista (m). */
  X: Float64Array;
  Z: Float64Array;
  TX: Float64Array;
  TZ: Float64Array;
  /** Curvatura do centro (1/m), positivo = esquerda. */
  curvaLisa: Float64Array;
  /** Desvio da linha ideal (m, + = esquerda). */
  LINHA_LISA: Float64Array;
  /** A linha ideal (m), lisa. */
  LX: Float64Array;
  LZ: Float64Array;
}

const G = 9.81;
const MASSA = 800; // 768 kg mínimo + piloto e gasolina
const POTENCIA = 750_000; // 400 kW do motor + 350 kW elétricos (2026)

export function tracadoEmMetros(
  pontoEm: (f: number) => readonly [number, number],
  comprimento: number,
): Tracado & { M: number } {
  let perimetro = 0;
  let [ax, ay] = pontoEm(0);
  for (let i = 1; i <= 2000; i += 1) {
    const [bx, by] = pontoEm(i / 2000);
    perimetro += Math.hypot(bx - ax, by - ay);
    ax = bx;
    ay = by;
  }
  const M = comprimento / perimetro;
  const N = Math.round(comprimento / 2.5);
  const PASSO = comprimento / N;
  const em = (a: ArrayLike<number>, i: number) => a[((i % N) + N) % N]!;
  const suavizar = (a: Float64Array, r: number, vezes = 1) => {
    let atual = a;
    for (let k = 0; k < vezes; k += 1) {
      const nova = new Float64Array(N);
      for (let i = 0; i < N; i += 1) {
        let s = 0;
        for (let j = -r; j <= r; j += 1) s += em(atual, i + j);
        nova[i] = s / (2 * r + 1);
      }
      atual = nova;
    }
    return atual;
  };
  const cx = new Float64Array(N);
  const cz = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    const [x, y] = pontoEm(i / N);
    cx[i] = x * M;
    cz[i] = y * M;
  }
  const X = suavizar(cx, 3, 2);
  const Z = suavizar(cz, 3, 2);
  const TX = new Float64Array(N);
  const TZ = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    const dx = em(X, i + 1) - em(X, i - 1);
    const dz = em(Z, i + 1) - em(Z, i - 1);
    const t = Math.hypot(dx, dz) || 1;
    TX[i] = dx / t;
    TZ[i] = dz / t;
  }
  const CURVA = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    const a = Math.atan2(em(TZ, i - 2), em(TX, i - 2));
    const b = Math.atan2(em(TZ, i + 2), em(TX, i + 2));
    let g = b - a;
    while (g > Math.PI) g -= Math.PI * 2;
    while (g < -Math.PI) g += Math.PI * 2;
    CURVA[i] = -g / (4 * PASSO);
  }
  const curvaLisa = suavizar(CURVA, 4, 2);
  const dentro = new Float64Array(N);
  for (let i = 0; i < N; i += 1) dentro[i] = Math.max(-4.2, Math.min(4.2, em(curvaLisa, i) * 260));
  const largo = suavizar(dentro, 18, 2);
  const LINHA = new Float64Array(N);
  for (let i = 0; i < N; i += 1)
    LINHA[i] = Math.max(-4.6, Math.min(4.6, em(dentro, i) * 1.4 - em(largo, i) * 1.2));
  const LINHA_LISA = suavizar(LINHA, 6, 2);
  const lx = new Float64Array(N);
  const lz = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    lx[i] = X[i]! + TZ[i]! * LINHA_LISA[i]!;
    lz[i] = Z[i]! - TX[i]! * LINHA_LISA[i]!;
  }
  return {
    N,
    PASSO,
    M,
    X,
    Z,
    TX,
    TZ,
    curvaLisa,
    LINHA_LISA,
    LX: suavizar(lx, 2, 2),
    LZ: suavizar(lz, 2, 2),
  };
}

export interface Perfil {
  /** km/h em cada amostra, na volta de referência (tempo da pista). */
  kmh: Float64Array;
  /** Tempo acumulado (s) no começo de cada amostra; tempo[N] = volta. */
  tempo: Float64Array;
  /** Metros andados na linha em cada amostra. */
  dl: Float64Array;
  /** Fator de aderência que fecha o tempo da volta (1 = carro de 2026 padrão). */
  ajuste: number;
  distanciaNoTempo: (fracaoDoTempo: number) => number;
  /** km/h numa fração da volta para uma volta com a média `media` (km/h). */
  velocidadeNaVolta: (fracao: number, media: number) => number;
  /** Aceleração longitudinal e lateral (g) por amostra, para conferir. */
  gLong: Float64Array;
  gLat: Float64Array;
}

/**
 * Quanto a volta de corrida perde em cada trecho. Na corrida (mais lenta que a
 * volta de referência) o carro perde mais no fim das retas (energia, tirar o pé)
 * e nas curvas rápidas (pneu) do que nas curvas lentas, onde quem segura é o
 * pneu e todo mundo passa parecido. 0,4 = curva lenta, 1,3 = fim de reta.
 */
export const PERDA_NA_RETA = { lenta: 0.4, reta: 1.3 } as const;

export function ritmoNoTrecho(kmh: number, kmhMaximo: number, ritmo: number) {
  const peso =
    PERDA_NA_RETA.lenta +
    (PERDA_NA_RETA.reta - PERDA_NA_RETA.lenta) * Math.min(1, Math.max(0, kmh / kmhMaximo));
  return kmh * ritmo ** peso;
}

export function perfilFisico(
  t: Tracado,
  tempoDaVolta: number,
  maxima: number,
  altura?: Float64Array,
  id?: string,
): Perfil {
  const real = id ? voltaReal(id) : null;
  if (real) return perfilDaVoltaReal(t, tempoDaVolta, real, altura);
  const { N, LX, LZ } = t;
  const em = (a: ArrayLike<number>, i: number) => a[((i % N) + N) % N]!;
  const dl = new Float64Array(N);
  const rumo = new Float64Array(N);
  const subida = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    const dx = em(LX, i + 1) - LX[i]!;
    const dz = em(LZ, i + 1) - LZ[i]!;
    const dy = altura ? em(altura, i + 1) - altura[i]! : 0;
    const plano = Math.hypot(dx, dz);
    dl[i] = Math.hypot(plano, dy);
    rumo[i] = Math.atan2(dz, dx);
    subida[i] = dy / (dl[i] || 1);
  }
  // Curvatura da linha ideal ponto a ponto (a mesma que o carro desenha); a maior por perto,
  // para a chicane (esquerda-direita rápida) não se anular numa janela larga.
  const bruta = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    let g = rumo[i]! - em(rumo, i - 1);
    while (g > Math.PI) g -= Math.PI * 2;
    while (g < -Math.PI) g += Math.PI * 2;
    bruta[i] = Math.abs(g) / ((dl[i]! + em(dl, i - 1)) / 2 || 1);
  }
  const kap = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    let m = 0;
    for (let j = -2; j <= 2; j += 1)
      m = Math.max(m, (em(bruta, i + j - 1) + em(bruta, i + j) + em(bruta, i + j + 1)) / 3);
    kap[i] = m;
  }
  const vTopo = maxima / 3.6;
  const CdA = POTENCIA / (0.5 * 1.2 * (vTopo * 1.04) ** 3);
  function correr(k: number) {
    // k escala a aderência (pneu, asa, freio): 1 = carro de F1 de 2026.
    const mu = 1.9 * k;
    const asa = 7.0e-4 * k; // g extras por (m/s)²: ~4 g de carga a 250 km/h
    const v = new Float64Array(N);
    for (let i = 0; i < N; i += 1) {
      const den = kap[i]! - G * asa;
      // Teto de 6 g de lado (o pneu não aguenta mais que isso, mesmo com muita asa).
      const teto = Math.sqrt((6 * G) / Math.max(kap[i]!, 1e-6));
      v[i] = Math.min(vTopo, teto, den <= 0 ? vTopo : Math.sqrt((G * mu) / den));
    }
    // Acelera (potência, tração, arrasto, subida) e freia (até ~5 g), duas voltas para fechar o laço.
    for (let volta = 0; volta < 2; volta += 1) {
      for (let j = 0; j < N; j += 1) {
        const i = j;
        const a = v[i]!;
        const tracao = Math.min(G * 1.25 * k, POTENCIA / (MASSA * Math.max(a, 5)));
        const acel = tracao - (0.6 * CdA * a * a) / MASSA - G * subida[i]!;
        const prox = Math.sqrt(Math.max(1, a * a + 2 * acel * dl[i]!));
        const n = (i + 1) % N;
        if (prox < v[n]!) v[n] = prox;
      }
      for (let j = N - 1; j >= 0; j -= 1) {
        const n = (j + 1) % N;
        const b = v[n]!;
        const freio =
          G * Math.min(k, 1.05) * (2.0 + 3.5e-4 * b * b) +
          (0.6 * CdA * b * b) / MASSA +
          G * subida[j]!;
        const antes = Math.sqrt(b * b + 2 * Math.max(G, freio) * dl[j]!);
        if (antes < v[j]!) v[j] = antes;
      }
    }
    let total = 0;
    for (let i = 0; i < N; i += 1) total += dl[i]! / ((v[i]! + em(v, i + 1)) / 2);
    return { v, total };
  }
  // Acha a aderência que dá exatamente o tempo da volta.
  let lo = 0.35;
  let hi = 2.5;
  for (let k = 0; k < 40; k += 1) {
    const m = (lo + hi) / 2;
    if (correr(m).total > tempoDaVolta) lo = m;
    else hi = m;
  }
  const ajuste = (lo + hi) / 2;
  // (se a aderência bater no teto, o tempo fecha escalando a volta inteira: `escala`)
  const { v, total } = correr(ajuste);
  // Se nem a aderência máxima fecha o tempo (traçado curto demais), escala o tempo.
  const escala = total / tempoDaVolta;
  const tempo = new Float64Array(N + 1);
  const kmh = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    kmh[i] = v[i]! * 3.6 * escala;
    tempo[i + 1] = tempo[i]! + dl[i]! / (((v[i]! + em(v, i + 1)) / 2) * escala);
  }
  const gLong = new Float64Array(N);
  const gLat = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    const a = kmh[i]! / 3.6;
    const b = em(kmh, i + 1) / 3.6;
    gLong[i] = (b * b - a * a) / (2 * dl[i]!) / G;
    gLat[i] = (a * a * kap[i]!) / G;
  }
  const volta = tempo[N]!;
  const mediaRef = (dl.reduce((s, x) => s + x, 0) / volta) * 3.6;
  function distanciaNoTempo(fracao: number) {
    const voltas = Math.floor(fracao);
    const alvo = (fracao - voltas) * volta;
    let a = 0;
    let b = N;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (tempo[m]! <= alvo) a = m;
      else b = m;
    }
    // Dentro da amostra, a velocidade muda linear: resolve o tempo exato (sem degrau).
    const va = v[a]! * escala;
    const vb = em(v, a + 1) * escala;
    const d = dl[a]!;
    const tau = alvo - tempo[a]!;
    // Aceleração constante no trecho: o tempo do trecho é 2d/(va+vb), igual à soma acima.
    const T = tempo[a + 1]! - tempo[a]!;
    const x = Math.min(d, Math.max(0, va * tau + (0.5 * (vb - va) * tau * tau) / (T || 1)));
    return voltas + (a + x / d) / N;
  }
  function velocidadeNaVolta(fracao: number, media: number) {
    const f = (((fracao % 1) + 1) % 1) * N;
    const i = Math.floor(f);
    const u = f - i;
    const k = kmh[i]! + (em(kmh, i + 1) - kmh[i]!) * u;
    return k * (media / mediaRef);
  }
  return { kmh, tempo, dl, ajuste, distanciaNoTempo, velocidadeNaVolta, gLong, gLat };
}

/**
 * O perfil da volta pela telemetria real: o tempo de cada ponto do desenho é o
 * tempo em que o carro real passou no ponto casado (alinhamento), na escala do
 * tempo da volta do jogo. O km/h é o real, na mesma escala.
 */
function perfilDaVoltaReal(
  t: Tracado,
  tempoDaVolta: number,
  real: VoltaReal,
  altura?: Float64Array,
): Perfil {
  const { N, LX, LZ } = t;
  const em = (a: ArrayLike<number>, i: number) => a[((i % N) + N) % N]!;
  const dl = new Float64Array(N);
  let metros = 0;
  for (let i = 0; i < N; i += 1) {
    const dx = em(LX, i + 1) - LX[i]!;
    const dz = em(LZ, i + 1) - LZ[i]!;
    const dy = altura ? em(altura, i + 1) - altura[i]! : 0;
    dl[i] = Math.hypot(Math.hypot(dx, dz), dy);
    metros += dl[i]!;
  }
  const escala = real.volta / tempoDaVolta;
  const tempo = new Float64Array(N + 1);
  const kmh = new Float64Array(N);
  let andou = 0;
  for (let i = 0; i < N; i += 1) {
    const d = real.realNoJogo(andou / metros);
    tempo[i] = (real.tempoEm(d) - real.inicioNoTempo) * tempoDaVolta;
    kmh[i] = real.kmhEm(d) * escala;
    andou += dl[i]!;
  }
  tempo[0] = 0;
  tempo[N] = tempoDaVolta;
  // Segurança: o tempo só cresce (o alinhamento é liso, mas não custa garantir).
  for (let i = 1; i <= N; i += 1) if (tempo[i]! <= tempo[i - 1]!) tempo[i] = tempo[i - 1]! + 1e-4;
  const kmhMaximo = Math.max(...kmh);
  const gLong = new Float64Array(N);
  const gLat = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    const a = kmh[i]! / 3.6;
    const b = em(kmh, i + 1) / 3.6;
    gLong[i] = (b * b - a * a) / (2 * dl[i]!) / G;
    gLat[i] = 0;
  }
  const mediaRef = (metros / tempoDaVolta) * 3.6;
  function distanciaNoTempo(fracao: number) {
    const voltas = Math.floor(fracao);
    const alvo = (fracao - voltas) * tempoDaVolta;
    let a = 0;
    let b = N;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (tempo[m]! <= alvo) a = m;
      else b = m;
    }
    const u = (alvo - tempo[a]!) / (tempo[a + 1]! - tempo[a]! || 1);
    return voltas + (a + Math.min(1, Math.max(0, u))) / N;
  }
  function velocidadeNaVolta(fracao: number, media: number) {
    const f = (((fracao % 1) + 1) % 1) * N;
    const i = Math.floor(f);
    const u = f - i;
    const k = kmh[i]! + (em(kmh, i + 1) - kmh[i]!) * u;
    return ritmoNoTrecho(k, kmhMaximo, media / mediaRef);
  }
  return { kmh, tempo, dl, ajuste: 1, distanciaNoTempo, velocidadeNaVolta, gLong, gLat };
}
