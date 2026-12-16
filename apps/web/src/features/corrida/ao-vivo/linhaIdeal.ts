import type { Pista } from '../pista';

/**
 * A linha ideal (só visual, o motor não muda): por fora antes da curva, colada
 * na zebra de dentro no ápice e por fora de novo na saída. Calculada uma vez
 * por pista, em 1000 pontos, e suavizada para não dar pulos quando a curva
 * seguinte "assume".
 */

const PONTOS = 1000;
/** Metade da largura da pista no mundo. */
const MEIA_PISTA = 20;
/** Até onde o carro vai para o lado (fração da largura). */
const ALCANCE = 0.34 * MEIA_PISTA * 2;

const GUARDADAS = new WeakMap<Pista, Float64Array>();
const CAMINHOS = new WeakMap<Pista, Path2D>();

const limitar = (v: number) => Math.max(-1, Math.min(1, v));

function calcular(pista: Pista) {
  // Ângulo e distância de cada ponto da volta.
  const xs = new Float64Array(PONTOS);
  const ys = new Float64Array(PONTOS);
  for (let i = 0; i < PONTOS; i += 1) {
    const [x, y] = pista.pontoEm(i / PONTOS);
    xs[i] = x;
    ys[i] = y;
  }
  let total = 0;
  for (let i = 0; i < PONTOS; i += 1) {
    const j = (i + 1) % PONTOS;
    total += Math.hypot((xs[j] ?? 0) - (xs[i] ?? 0), (ys[j] ?? 0) - (ys[i] ?? 0));
  }
  const passo = total / PONTOS;
  const anel = (i: number) => ((Math.round(i) % PONTOS) + PONTOS) % PONTOS;
  const angulo = (i: number) => {
    const a = anel(i);
    const b = anel(i + 1);
    return Math.atan2((ys[b] ?? 0) - (ys[a] ?? 0), (xs[b] ?? 0) - (xs[a] ?? 0));
  };
  // Curvatura (radianos por unidade) numa janela de ~33 unidades.
  const janela = Math.max(1, Math.round(16 / passo));
  const curva = new Float64Array(PONTOS);
  for (let i = 0; i < PONTOS; i += 1) {
    let d = angulo(i + janela) - angulo(i - janela);
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    curva[i] = d / (2 * janela * passo);
  }
  const media = new Float64Array(PONTOS);
  for (let i = 0; i < PONTOS; i += 1) {
    let soma = 0;
    for (let k = -3; k <= 3; k += 1) soma += curva[anel(i + k * janela)] ?? 0;
    media[i] = soma / 7;
  }
  // Dentro no ápice; fora antes e depois (~120 unidades).
  const longe = Math.round(122 / passo);
  const ganho = 630;
  const cru = new Float64Array(PONTOS);
  for (let i = 0; i < PONTOS; i += 1) {
    const dentro = limitar((media[i] ?? 0) * ganho);
    const antes = limitar((media[anel(i + longe)] ?? 0) * ganho);
    const depois = limitar((media[anel(i - longe)] ?? 0) * ganho);
    const fora = Math.abs(antes) > Math.abs(depois) ? antes : depois;
    cru[i] =
      (dentro - 0.9 * Math.max(0, Math.abs(fora) - Math.abs(dentro)) * Math.sign(fora)) * ALCANCE;
  }
  // Média ponderada numa janela de ±44 unidades.
  const raio = Math.max(1, Math.round(44 / passo));
  const linha = new Float64Array(PONTOS);
  for (let i = 0; i < PONTOS; i += 1) {
    let soma = 0;
    let peso = 0;
    for (let k = -raio; k <= raio; k += 1) {
      const w = 1 - Math.abs(k) / (raio + 1);
      soma += (cru[anel(i + k)] ?? 0) * w;
      peso += w;
    }
    linha[i] = Math.max(-ALCANCE, Math.min(ALCANCE, soma / peso));
  }
  return linha;
}

/** Quanto o carro fica para o lado da linha do meio (no mundo), nesta fração da volta. */
export function ladoNaLinhaIdeal(pista: Pista, fracao: number) {
  let linha = GUARDADAS.get(pista);
  if (!linha) {
    linha = calcular(pista);
    GUARDADAS.set(pista, linha);
  }
  const f = (((fracao % 1) + 1) % 1) * PONTOS;
  const i = Math.floor(f);
  const t = f - i;
  return (linha[i % PONTOS] ?? 0) * (1 - t) + (linha[(i + 1) % PONTOS] ?? 0) * t;
}

/** O ponto da linha ideal (para o carro andar nela). */
export function pontoNaLinhaIdeal(pista: Pista, fracao: number): [number, number] {
  const [x, y] = pista.pontoEm(fracao);
  const [fx, fy] = pista.pontoEm(fracao + 0.002);
  const direcao = Math.atan2(fy - y, fx - x);
  const lado = ladoNaLinhaIdeal(pista, fracao);
  return [x - Math.sin(direcao) * lado, y + Math.cos(direcao) * lado];
}

/** A linha ideal inteira, para desenhar tracejada (tecla T). */
export function caminhoDaLinhaIdeal(pista: Pista) {
  let caminho = CAMINHOS.get(pista);
  if (!caminho && typeof Path2D !== 'undefined') {
    caminho = new Path2D();
    for (let i = 0; i <= 600; i += 1) {
      const [x, y] = pontoNaLinhaIdeal(pista, i / 600);
      if (i === 0) caminho.moveTo(x, y);
      else caminho.lineTo(x, y);
    }
    CAMINHOS.set(pista, caminho);
  }
  return caminho ?? null;
}
