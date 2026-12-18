import type { Pista } from '../pista';
import { type Tracado, tracadoEmMetros } from '../primeira-pessoa/fisica';

/**
 * O caminho do carro na vista de cima: o MESMO traçado do 3D.
 *
 * - O centro da pista é o centro liso do 3D (pista.tracado, fisica.ts).
 * - A linha ideal parte da linha do 3D (LINHA_LISA, em metros) e é esticada
 *   como um elástico dentro do asfalto. No 2D a pista é bem mais larga que no
 *   3D perto do raio das curvas (40 de largura num grampo de raio 5), então
 *   o carro pode (e precisa) cortar mais: chicane quase reta, grampo aberto.
 * - Os carros andam na linha ideal, com a faixa do semSobrepor medida a partir
 *   dela. Antes era medida do meio da pista: por dentro de uma curva mais
 *   fechada que o desvio, o caminho "dava um nó" e o carro andava para trás,
 *   girava 180° e voltava.
 *
 * O lado (nas funções daqui) continua medido a partir do meio da pista, como
 * antes: 0 é o meio, + é a normal à esquerda do 2D. Calculado uma vez por pista.
 */

/** Meia largura do asfalto no 3D (m). */
const MEIA_3D = 6.5;
/** Metade do carro (8,4 de largura) e uma folga: o carro fica inteiro no asfalto. */
const MARGEM_DO_CARRO = 4.2 + 0.8;
/** Por dentro da curva da linha, no máximo esta fração do raio (1 = o caminho dobra). */
const FRACAO_DO_RAIO = 0.5;
/** O limite de lado muda no máximo isto por unidade andada (sem tranco). */
const INCLINACAO = 0.45;
/** Janela (unidades) que alisa os limites. */
const SUAVE = 8;

interface Caminho {
  N: number;
  /** A linha ideal e a normal à esquerda dela. */
  x: Float64Array;
  y: Float64Array;
  nx: Float64Array;
  ny: Float64Array;
  /** A linha ideal medida a partir do meio da pista (pela normal do meio). */
  ideal: Float64Array;
  /** Quanto dá para sair da linha ideal para cada lado (já com o carro inteiro). */
  menor: Float64Array;
  maior: Float64Array;
  /** Distância andada na linha ideal até cada amostra (mundo); S[N] = a volta. */
  S: Float64Array;
  /** Curva da linha ideal (1/unidade, + = para o lado da normal). */
  curva: Float64Array;
  linha: Path2D | null;
}

const CAMINHOS = new WeakMap<Pista, Caminho>();

/** Média móvel numa janela de ±r amostras (volta fechada). */
function alisar(a: Float64Array, r: number) {
  const n = a.length;
  const anel = (i: number) => ((i % n) + n) % n;
  const nova = new Float64Array(n);
  let soma = 0;
  for (let k = -r; k <= r; k += 1) soma += a[anel(k)] ?? 0;
  for (let i = 0; i < n; i += 1) {
    nova[i] = soma / (2 * r + 1);
    soma += (a[anel(i + r + 1)] ?? 0) - (a[anel(i - r)] ?? 0);
  }
  return nova;
}

/** Normal à esquerda (-ty, tx) e rumo de uma curva fechada. */
function normais(x: Float64Array, y: Float64Array) {
  const N = x.length;
  const anel = (i: number) => ((i % N) + N) % N;
  const nx = new Float64Array(N);
  const ny = new Float64Array(N);
  const rumo = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    const dx = (x[anel(i + 1)] ?? 0) - (x[anel(i - 1)] ?? 0);
    const dy = (y[anel(i + 1)] ?? 0) - (y[anel(i - 1)] ?? 0);
    const t = Math.hypot(dx, dy) || 1;
    nx[i] = -dy / t;
    ny[i] = dx / t;
    rumo[i] = Math.atan2(dy, dx);
  }
  return { nx, ny, rumo };
}

function montar(pista: Pista): Caminho {
  const tracado: Tracado = pista.tracado ?? tracadoEmMetros(pista.pontoEm, 5000);
  const { N, LINHA_LISA } = tracado;
  const anel = (i: number) => ((i % N) + N) % N;
  const cx = new Float64Array(N);
  const cy = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    const [px, py] = pista.pontoEm(i / N);
    cx[i] = px;
    cy[i] = py;
  }
  const centro = normais(cx, cy);
  const meia = Math.max(0, pista.largura / 2 - MARGEM_DO_CARRO);

  // 1) A linha do 3D (+ no 3D é a esquerda dele, a normal contrária à do 2D).
  const escala = pista.largura / 2 / MEIA_3D;
  const x = new Float64Array(N);
  const y = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    const l = Math.max(-meia, Math.min(meia, -(LINHA_LISA[i] ?? 0) * escala));
    x[i] = (cx[i] ?? 0) + (centro.nx[i] ?? 0) * l;
    y[i] = (cy[i] ?? 0) + (centro.ny[i] ?? 0) * l;
  }
  // 2) O elástico: cada ponto vai para o meio dos vizinhos (menos curva), sem sair do
  // asfalto (no máximo `raio` do meio da pista, no ponto dele da volta).
  const raio = meia * 0.92;
  // Na escala real (pistaEmEscalaReal) a pista tem a largura de verdade perto das
  // curvas: a linha do 3D cabe como é, sem o elástico.
  const real = (pista.mundo ?? 1000) > 1000;
  for (const k of real ? [] : [24, 12, 6, 3, 2, 1]) {
    for (let vez = 0; vez < 30; vez += 1) {
      const px = new Float64Array(x);
      const py = new Float64Array(y);
      for (let i = 0; i < N; i += 1) {
        const a = anel(i - k);
        const b = anel(i + k);
        let nxv = (px[i] ?? 0) + 0.5 * (((px[a] ?? 0) + (px[b] ?? 0)) / 2 - (px[i] ?? 0));
        let nyv = (py[i] ?? 0) + 0.5 * (((py[a] ?? 0) + (py[b] ?? 0)) / 2 - (py[i] ?? 0));
        const dx = nxv - (cx[i] ?? 0);
        const dy = nyv - (cy[i] ?? 0);
        const d = Math.hypot(dx, dy);
        if (d > raio) {
          nxv = (cx[i] ?? 0) + (dx / d) * raio;
          nyv = (cy[i] ?? 0) + (dy / d) * raio;
        }
        x[i] = nxv;
        y[i] = nyv;
      }
    }
  }
  const linha = normais(x, y);
  // Curva da linha (1/unidade, + = para o lado da normal).
  const curva = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    let g = (linha.rumo[anel(i + 2)] ?? 0) - (linha.rumo[anel(i - 2)] ?? 0);
    while (g > Math.PI) g -= Math.PI * 2;
    while (g < -Math.PI) g += Math.PI * 2;
    let s = 0;
    for (let k = -2; k < 2; k += 1) {
      s += Math.hypot(
        (x[anel(i + k + 1)] ?? 0) - (x[anel(i + k)] ?? 0),
        (y[anel(i + k + 1)] ?? 0) - (y[anel(i + k)] ?? 0),
      );
    }
    curva[i] = g / (s || 1);
  }

  // 3) Quanto cada carro pode sair da linha (para as faixas lado a lado): até a
  // borda do asfalto e, por dentro da curva da linha, até metade do raio.
  const cruMaior = new Float64Array(N);
  const cruMenor = new Float64Array(N);
  const ideal = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    const bx = (x[i] ?? 0) - (cx[i] ?? 0);
    const by = (y[i] ?? 0) - (cy[i] ?? 0);
    ideal[i] = bx * (centro.nx[i] ?? 0) + by * (centro.ny[i] ?? 0);
    // |b + n·d| ≤ meia  →  d entre −p − raiz e −p + raiz.
    const p = bx * (linha.nx[i] ?? 0) + by * (linha.ny[i] ?? 0);
    const raiz = Math.sqrt(Math.max(0, meia * meia - (bx * bx + by * by) + p * p));
    let mais = -p + raiz;
    let menos = -p - raiz;
    const k = curva[i] ?? 0;
    if (k > 1e-9) mais = Math.min(mais, FRACAO_DO_RAIO / k);
    if (k < -1e-9) menos = Math.max(menos, FRACAO_DO_RAIO / k);
    cruMaior[i] = Math.max(0, mais);
    cruMenor[i] = Math.min(0, menos);
  }
  const passo = new Float64Array(N);
  let total = 0;
  for (let i = 0; i < N; i += 1) {
    passo[i] = Math.hypot((x[anel(i + 1)] ?? 0) - (x[i] ?? 0), (y[anel(i + 1)] ?? 0) - (y[i] ?? 0));
    total += passo[i] ?? 0;
  }
  // Rampa (nunca muda mais que INCLINACAO por unidade), depois aperta e alisa.
  const maior = new Float64Array(cruMaior);
  const menor = new Float64Array(cruMenor);
  for (let volta = 0; volta < 2; volta += 1) {
    for (let j = 0; j < N; j += 1) {
      const i = anel(j + 1);
      const d = (passo[j] ?? 0) * INCLINACAO;
      maior[i] = Math.min(maior[i] ?? 0, (maior[j] ?? 0) + d);
      menor[i] = Math.max(menor[i] ?? 0, (menor[j] ?? 0) - d);
    }
    for (let j = N - 1; j >= 0; j -= 1) {
      const i = anel(j - 1);
      const d = (passo[i] ?? 0) * INCLINACAO;
      maior[i] = Math.min(maior[i] ?? 0, (maior[j] ?? 0) + d);
      menor[i] = Math.max(menor[i] ?? 0, (menor[j] ?? 0) - d);
    }
  }
  const r = Math.max(1, Math.round(SUAVE / (total / N)));
  const liso = (a: Float64Array, sinal: 1 | -1) => {
    let atual = new Float64Array(N);
    for (let i = 0; i < N; i += 1) {
      let m = Infinity;
      for (let k = -2 * r; k <= 2 * r; k += 1) m = Math.min(m, sinal * (a[anel(i + k)] ?? 0));
      atual[i] = m;
    }
    for (let vez = 0; vez < 2; vez += 1) atual = alisar(atual, r);
    for (let i = 0; i < N; i += 1) atual[i] = sinal * (atual[i] ?? 0);
    return atual;
  };
  const S = new Float64Array(N + 1);
  for (let i = 0; i < N; i += 1) S[i + 1] = (S[i] ?? 0) + (passo[i] ?? 0);
  return {
    N,
    S,
    x,
    y,
    nx: linha.nx,
    ny: linha.ny,
    ideal,
    menor: liso(menor, -1),
    maior: liso(maior, 1),
    curva,
    linha: null,
  };
}

function caminho(pista: Pista) {
  let c = CAMINHOS.get(pista);
  if (!c) {
    c = montar(pista);
    CAMINHOS.set(pista, c);
  }
  return c;
}

/** Amostra e mistura (0 a 1) de uma fração da volta. */
function onde(c: Caminho, fracao: number) {
  const f = (((fracao % 1) + 1) % 1) * c.N;
  const i = Math.floor(f) % c.N;
  return { i, j: (i + 1) % c.N, t: f - Math.floor(f) };
}

const mistura = (a: Float64Array, i: number, j: number, t: number) =>
  (a[i] ?? 0) * (1 - t) + (a[j] ?? 0) * t;

/** Quanto a linha ideal fica para o lado do meio da pista (no mundo), nesta fração da volta. */
export function ladoNaLinhaIdeal(pista: Pista, fracao: number) {
  const c = caminho(pista);
  const { i, j, t } = onde(c, fracao);
  return mistura(c.ideal, i, j, t);
}

/** O menor e o maior lado (a partir do meio) em que o carro cabe aqui, sem sair do asfalto. */
export function limitesDoLado(pista: Pista, fracao: number): [number, number] {
  const c = caminho(pista);
  const { i, j, t } = onde(c, fracao);
  const ideal = mistura(c.ideal, i, j, t);
  return [ideal + mistura(c.menor, i, j, t), ideal + mistura(c.maior, i, j, t)];
}

/**
 * Quanto o caminho com este lado encolhe (ou estica) em relação à linha ideal:
 * por dentro de uma curva fechada, 10 unidades na linha ideal viram 5 no lado
 * de dentro. A fila do semSobrepor usa isto para os carros não se encostarem.
 */
export function encolheNoLado(pista: Pista, fracao: number, lado: number) {
  const c = caminho(pista);
  const { i, j, t } = onde(c, fracao);
  const desvio = lado - mistura(c.ideal, i, j, t);
  return 1 - mistura(c.curva, i, j, t) * desvio;
}

/**
 * O ponto do carro com este lado (a partir do meio): a linha ideal e, dela, o
 * desvio da faixa (preso aos limites daqui).
 */
export function pontoNoCaminho(pista: Pista, fracao: number, lado: number): [number, number] {
  const c = caminho(pista);
  const { i, j, t } = onde(c, fracao);
  const desvio = Math.max(
    mistura(c.menor, i, j, t),
    Math.min(mistura(c.maior, i, j, t), lado - mistura(c.ideal, i, j, t)),
  );
  const nx = mistura(c.nx, i, j, t);
  const ny = mistura(c.ny, i, j, t);
  const n = Math.hypot(nx, ny) || 1;
  return [mistura(c.x, i, j, t) + (nx / n) * desvio, mistura(c.y, i, j, t) + (ny / n) * desvio];
}

/**
 * Para onde o caminho aponta aqui (rad), andando com este lado.
 * Como no 3D: a frente pelo caminho e, com `deLado` (unidades/s) e `velocidade`
 * (unidades/s), o tanto que o carro está indo de lado ao trocar de faixa.
 */
export function rumoNoCaminho(
  pista: Pista,
  fracao: number,
  lado: number,
  deLado = 0,
  velocidade = 0,
) {
  const c = caminho(pista);
  const d = 1.5 / c.N;
  const [ax, ay] = pontoNoCaminho(pista, fracao - d, lado);
  const [bx, by] = pontoNoCaminho(pista, fracao + d, lado);
  let tx = bx - ax;
  let ty = by - ay;
  const tamanho = Math.hypot(tx, ty) || 1;
  tx /= tamanho;
  ty /= tamanho;
  if (deLado && velocidade > 1) {
    const { i, j, t } = onde(c, fracao);
    const nx = mistura(c.nx, i, j, t);
    const ny = mistura(c.ny, i, j, t);
    const v = Math.max(-0.35, Math.min(0.35, deLado / velocidade));
    tx += nx * v;
    ty += ny * v;
  }
  return Math.atan2(ty, tx);
}

/** O ponto da linha ideal (para o carro andar nela). */
export function pontoNaLinhaIdeal(pista: Pista, fracao: number): [number, number] {
  const c = caminho(pista);
  const { i, j, t } = onde(c, fracao);
  return [mistura(c.x, i, j, t), mistura(c.y, i, j, t)];
}

/** A linha ideal inteira, para desenhar tracejada (tecla T) ou a borracha no asfalto. */
export function caminhoDaLinhaIdeal(pista: Pista) {
  const c = caminho(pista);
  if (!c.linha && typeof Path2D !== 'undefined') {
    const linha = new Path2D();
    for (let i = 0; i <= c.N; i += 1) {
      const k = i % c.N;
      if (i === 0) linha.moveTo(c.x[k] ?? 0, c.y[k] ?? 0);
      else linha.lineTo(c.x[k] ?? 0, c.y[k] ?? 0);
    }
    c.linha = linha;
  }
  return c.linha;
}

/** O comprimento da volta pela linha ideal (mundo). */
export function voltaNaLinha(pista: Pista) {
  const c = caminho(pista);
  return c.S[c.N] ?? 1;
}

/**
 * Quanto já se andou na linha ideal nesta fração da volta (mundo, com as voltas).
 * Nas curvas os pontos da linha ficam mais juntos que os do meio da pista: a
 * distância "de verdade" entre dois carros na tela vem daqui.
 */
export function distanciaNaLinha(pista: Pista, fracao: number) {
  const c = caminho(pista);
  const voltas = Math.floor(fracao);
  const { i, t } = onde(c, fracao);
  const a = c.S[i] ?? 0;
  const b = c.S[i + 1] ?? a;
  return voltas * (c.S[c.N] ?? 1) + a + (b - a) * t;
}

/** A fração da volta (com as voltas) que fica a esta distância andada na linha ideal. */
export function fracaoNaDistancia(pista: Pista, distancia: number) {
  const c = caminho(pista);
  const total = c.S[c.N] ?? 1;
  const voltas = Math.floor(distancia / total);
  const resto = distancia - voltas * total;
  let baixo = 0;
  let alto = c.N;
  while (alto - baixo > 1) {
    const meio = (baixo + alto) >> 1;
    if ((c.S[meio] ?? 0) <= resto) baixo = meio;
    else alto = meio;
  }
  const a = c.S[baixo] ?? 0;
  const b = c.S[alto] ?? a;
  return voltas + (baixo + (b > a ? (resto - a) / (b - a) : 0)) / c.N;
}
