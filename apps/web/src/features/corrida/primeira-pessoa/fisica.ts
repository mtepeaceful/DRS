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
import { type Circuito3D, larguraPorAmostra } from './circuitos3d';
import {
  gDaCurva,
  HAIRPIN_BRAKING_MARGIN,
  quantoFechada,
  RACING_LINE_REACH,
} from '../simulacao/fisica/curva-fechada';
import {
  abrirCurvasFechadas,
  curvaturaDa,
  G_MAXIMO,
  linhaIdeal,
  MEIO_CARRO,
  RODA_NA_ZEBRA,
} from './tracado-ideal';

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
  /** Meia largura do asfalto (m). */
  MEIA: Float64Array;
  /** A linha ideal (m), lisa. */
  LX: Float64Array;
  LZ: Float64Array;
  /** A linha antes de abrir as curvas fechadas: é nela que a volta real foi alinhada. */
  LINHA_DO_ALINHAMENTO: { LX: Float64Array; LZ: Float64Array };
}

const G = 9.81;
/** Curvatura do centro (1/m) a partir da qual o trecho é curva e tem zebra. */
export const CURVA_COM_ZEBRA = 1 / 450;
const MASSA = 800; // 768 kg mínimo + piloto e gasolina
const POTENCIA = 750_000; // 400 kW do motor + 350 kW elétricos (2026)

export function tracadoEmMetros(
  pontoEm: (f: number) => readonly [number, number],
  comprimento: number,
  dados: Circuito3D | null = null,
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
  const MEIA = larguraPorAmostra(dados, N);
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
  // A linha ideal usa a largura toda: nas curvas a roda encosta na zebra; na reta
  // sobra um palmo até a linha branca.
  const perto = suavizar(
    curvaLisa.map((k) => (Math.abs(k) > CURVA_COM_ZEBRA ? 1 : 0)),
    12,
    2,
  );
  const limite = MEIA.map(
    (m, i) => m - MEIO_CARRO - 0.4 + (RODA_NA_ZEBRA + 0.4) * Math.min(1, perto[i]! * 2),
  );
  const primeira = linhaIdeal(X, Z, limite);
  const LINHA_LISA = suavizar(
    abrirCurvasFechadas(
      X,
      Z,
      limite,
      primeira,
      (i) => quantoFechada(curvaLisa[i]!),
      Math.round(RACING_LINE_REACH / PASSO),
    ),
    2,
    1,
  );
  const emMetros = (linha: Float64Array) => ({
    LX: suavizar(
      linha.map((d, i) => X[i]! + TZ[i]! * d),
      2,
      2,
    ),
    LZ: suavizar(
      linha.map((d, i) => Z[i]! - TX[i]! * d),
      2,
      2,
    ),
  });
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
    MEIA,
    ...emMetros(LINHA_LISA),
    LINHA_DO_ALINHAMENTO: emMetros(suavizar(primeira, 2, 1)),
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
 * A velocidade (m/s) em cada amostra da linha: a da volta real no ponto casado,
 * mas nunca mais do que a curva desenhada aguenta (`G_MAXIMO`). Onde o desenho é
 * mais fechado que a curva de verdade, o carro freia um pouco antes e perde
 * alguns décimos; o resto da volta devolve esse tempo, e ela fecha no tempo da pista.
 */
function velocidadeNaLinha(
  real: VoltaReal,
  tempoDaVolta: number,
  dl: Float64Array,
  metros: number,
  curva: Float64Array,
) {
  const N = dl.length;
  const escala = real.volta / tempoDaVolta;
  const tempoEm = (d: number) => real.tempoEm(real.realNoJogo(d)) * tempoDaVolta;
  const telemetria = new Float64Array(N);
  let folga = new Float64Array(N);
  let andou = 0;
  let topo = 0;
  for (let i = 0; i < N; i += 1) {
    const d = dl[i]!;
    telemetria[i] = Math.max(8, (real.kmhEm(real.realNoJogo(andou / metros)) * escala) / 3.6);
    topo = Math.max(topo, telemetria[i]!);
    // O desenho e a volta real têm trechos um pouco mais curtos ou longos: a diferença
    // entra devagar (±300 m), para o carro passar em cada curva na hora certa.
    const gasto = tempoEm((andou + d) / metros) - tempoEm(andou / metros);
    folga[i] = d / Math.max(1e-6, gasto) / telemetria[i]!;
    andou += d;
  }
  for (let vez = 0; vez < 2; vez += 1) folga = mediaMovel(folga, 60);
  // O teto de cada curva, sem dentes: o menor em ±20 m, alisado (nunca passa do teto).
  // Na curva fechada o pneu aguenta menos g, e a velocidade cai mais que na conta normal.
  const teto = curva.map((k) =>
    Math.sqrt((gDaCurva(k, G_MAXIMO) * G) / Math.max(1e-6, Math.abs(k))),
  );
  const JANELA = 8;
  let baixo = teto.map((_, i) => {
    let m = 200;
    for (let k = -JANELA; k <= JANELA; k += 1) m = Math.min(m, teto[(i + k + N) % N]!);
    return m;
  });
  baixo = mediaMovel(baixo, JANELA);
  // Chega na curva fechada já na velocidade dela: a freada termina uns metros antes.
  const margem = Math.round(HAIRPIN_BRAKING_MARGIN / (metros / N));
  baixo = baixo.map((v, i) => {
    let m = v;
    for (let k = 1; k <= margem; k += 1)
      if (quantoFechada(curva[(i + k) % N]!) > 0) m = Math.min(m, baixo[(i + k) % N]!);
    return m;
  });
  // Curva que só o desenho fecha demais: o piloto tira o pé antes (~1,3 g), não dá uma freada
  // que a volta real não tem. Perto (±100 m) de uma freada de verdade, freia de verdade.
  const freia = new Uint8Array(N);
  andou = 0;
  for (let i = 0; i < N; i += 1) {
    if (real.freandoEm(real.realNoJogo(andou / metros)))
      for (let k = -40; k <= 40; k += 1) freia[(i + k + N) % N] = 1;
    andou += dl[i]!;
  }
  for (let volta = 0; volta < 2; volta += 1)
    for (let i = N - 1; i >= 0; i -= 1)
      baixo[i] = Math.min(
        baixo[i]!,
        Math.sqrt(baixo[(i + 1) % N]! ** 2 + 2 * (freia[i] ? 40 : 12.5) * dl[i]!),
      );
  const livre = telemetria.map((v, i) => Math.min(topo * 1.02, v * folga[i]!));
  let fecha = 1;
  let v = livre;
  // O tempo que as curvas cobram volta espalhado na volta: algumas passadas bastam.
  for (let vez = 0; vez < 10; vez += 1) {
    v = livre.map((x, i) => Math.min(topo * 1.03, x * fecha, baixo[i]!));
    for (let volta = 0; volta < 2; volta += 1) {
      for (let i = 0; i < N; i += 1) {
        const n = (i + 1) % N;
        const acel = Math.min(13, POTENCIA / (MASSA * v[i]!) + 3);
        v[n] = Math.min(v[n]!, Math.sqrt(v[i]! ** 2 + 2 * acel * dl[i]!));
      }
      for (let i = N - 1; i >= 0; i -= 1) {
        const n = (i + 1) % N;
        const freio = 22 + 0.0033 * v[n]! ** 2;
        v[i] = Math.min(v[i]!, Math.sqrt(v[n]! ** 2 + 2 * freio * dl[i]!));
      }
    }
    let total = 0;
    for (let i = 0; i < N; i += 1) total += dl[i]! / v[i]!;
    fecha *= total / tempoDaVolta;
  }
  // A sobra (milésimos) fecha a volta exata.
  let total = 0;
  for (let i = 0; i < N; i += 1) total += dl[i]! / v[i]!;
  return v.map((x) => (x * total) / tempoDaVolta);
}

/** Média numa janela de ±`r` amostras (volta fechada). */
function mediaMovel(a: Float64Array, r: number) {
  const n = a.length;
  const nova = new Float64Array(n);
  let soma = 0;
  for (let k = -r; k <= r; k += 1) soma += a[((k % n) + n) % n]!;
  for (let i = 0; i < n; i += 1) {
    nova[i] = soma / (2 * r + 1);
    soma += a[(i + r + 1) % n]! - a[(((i - r) % n) + n) % n]!;
  }
  return nova;
}

/**
 * O perfil da volta pela telemetria real: cada ponto do desenho anda na
 * velocidade do carro real no ponto casado (alinhamento), na escala do tempo da
 * volta do jogo. O km/h do painel é o mesmo com que o carro anda na tela.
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
  // A janela curta pega o miolo da curva, a longa o resto: vale a mais fechada das duas.
  const curta = curvaturaDa(LX, LZ, 2);
  const curva = curvaturaDa(LX, LZ).map((k, i) => Math.max(Math.abs(k), Math.abs(curta[i]!)));
  const v = velocidadeNaLinha(real, tempoDaVolta, dl, metros, curva);
  const tempo = new Float64Array(N + 1);
  const kmh = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    tempo[i + 1] = tempo[i]! + dl[i]! / v[i]!;
    kmh[i] = v[i]! * 3.6;
  }
  tempo[N] = tempoDaVolta;
  const kmhMaximo = Math.max(...kmh);
  const gLong = new Float64Array(N);
  const gLat = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    const a = kmh[i]! / 3.6;
    const b = em(kmh, i + 1) / 3.6;
    gLong[i] = (b * b - a * a) / (2 * dl[i]!) / G;
    gLat[i] = (a * a * Math.abs(curva[i]!)) / G;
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
