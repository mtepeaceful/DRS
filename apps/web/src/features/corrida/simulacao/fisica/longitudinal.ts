import { HAIRPIN_RUSH_CUT, SLIP_TRACTION_LOSS } from './curva-fechada';
import { type MapaDaPista, trechoDe, valorEm } from './mapa-da-pista';

/** Quanto mais fundo o piloto freia em cada modo do motor (1 = normal). */
export const OUSADIA = { economico: 0.93, normal: 1, ataque: 1.06 } as const;

const MASSA = 800;
const POTENCIA = 750_000;
/** Fora do traçado, a curva aguenta até isto a menos. */
const PERDE_FORA_DA_LINHA = 0.05;
/** Quanto da falta de pneu aparece no meio da curva (o resto já está no tempo da volta). */
const PESO_DO_PNEU = 0.35;
/** O piloto olha a velocidade que quer daqui a tanto tempo (s). */
const ANTECIPA = 0.15;
/** O pedal do acelerador vai de 0 a 100% neste tempo (s): a saída de curva é progressiva. */
const PEDAL = 0.35;
/** Na largada o motor da corrida sai quase lançado: a arrancada é mais forte para não ficar longe. */
const LARGADA = 1.7;

/** Por mais corajoso que seja o piloto, ele conta com menos que o freio inteiro. */
const FREIO_CONTADO = 0.98;

/** O arrasto do ar (m/s²): no fim da reta come quase toda a potência. */
export const arrasto = (mapa: MapaDaPista, v: number) =>
  (POTENCIA / (MASSA * mapa.topo)) * 0.85 * (v / mapa.topo) ** 2;

/** O máximo que o carro freia (m/s²): a asa ajuda em alta velocidade, até uns 6 g. */
export const freadaMaxima = (v: number, pneu: number) => Math.min(62, (22 + 0.0033 * v * v) * pneu);

/** O máximo que ele acelera (m/s²): pneu na saída, potência no resto. */
export const aceleracaoMaxima = (v: number, pneu: number, extra: number) =>
  Math.min(13 * pneu, (POTENCIA * (1 + extra)) / (MASSA * Math.max(12, v)) + 3);

export interface Condicao {
  /** O ritmo do carro sobre a volta de referência (vem do motor da corrida). */
  ritmo: number;
  /** pneu.ts (1 = médio novo). */
  aderencia: number;
  /** Metros longe do traçado ideal. */
  foraDaLinha: number;
  ousadia: number;
  /** O que o piloto muda (1 = nada). */
  piloto?: {
    curva: number;
    saida: number;
    freada: number;
    /** Quanto ele perde fora do traçado. */
    foraDaLinha: number;
  };
}

/** A velocidade que a curva aguenta para este carro, neste estado (m/s). */
export function velocidadeDaCurva(mapa: MapaDaPista, i: number, c: Condicao) {
  const base = mapa.cornerTargetSpeed[i] ?? Infinity;
  if (base === Infinity) return Infinity;
  const fora =
    PERDE_FORA_DA_LINHA * Math.min(1, c.foraDaLinha / 3.5) * (c.piloto?.foraDaLinha ?? 1);
  return (
    base *
    (c.piloto?.curva ?? 1) *
    c.ritmo *
    (1 + PESO_DO_PNEU * (Math.sqrt(c.aderencia) - 1)) *
    (1 - fora)
  );
}

/**
 * O lookahead da freada: a maior velocidade que o carro pode ter AQUI e ainda chegar
 * em cada curva à frente na velocidade dela. Pneu gasto freia menos, então o ponto de
 * freada vem antes; no ataque o piloto conta com um pouco mais de freio. `ganho` é a pressa
 * de quem está atrás do lugar dele: na curva fechada quase não conta, ou ele chega rápido demais.
 */
export function velocidadeComFreada(
  mapa: MapaDaPista,
  s: number,
  v: number,
  c: Condicao,
  ganho = 0,
) {
  const freio =
    freadaMaxima(v, c.aderencia) *
    Math.min(FREIO_CONTADO, c.ousadia * 0.92 * (c.piloto?.freada ?? 1));
  const olhar = (v * v) / (2 * Math.max(15, freio)) + 12;
  const trechos = Math.ceil(olhar / mapa.passo);
  const inicio = trechoDe(mapa, s);
  let menor = Infinity;
  for (let k = 0; k <= trechos; k += 2) {
    const i = (inicio + k) % mapa.N;
    const curva = velocidadeDaCurva(mapa, i, c);
    if (curva === Infinity) continue;
    const pressa = 1 + ganho * (1 - HAIRPIN_RUSH_CUT * Math.min(1, (mapa.fechada[i] ?? 0) * 4));
    menor = Math.min(menor, Math.sqrt(curva * curva + 2 * freio * k * mapa.passo) * pressa);
  }
  return menor;
}

export interface Pedais {
  throttle: number;
  brake: number;
}

export interface Pedido {
  condicao: Condicao;
  /** Metros que faltam para o lugar que o motor da corrida mandou (+ = está atrasado). */
  atraso: number;
  /** Largando: arranca com mais força e tem mais folga para alcançar o lugar dele. */
  largando: boolean;
  /** No meio de um erro: freia de verdade, sem segurar o carro que passou do ponto. */
  errando: boolean;
  /** O carro da frente não deixa passar disto (m/s). */
  teto: number;
  /** Potência a mais (bateria, Overtake, vácuo). */
  potenciaExtra: number;
  /** O quanto a traseira está escapando (0 a 1): perde um pouco de tração. */
  escapando?: number;
}

/** A aceleração deste passo (m/s²), com os pedais que a explicam. */
export function acelerar(
  mapa: MapaDaPista,
  s: number,
  v: number,
  pedais: Pedais,
  p: Pedido,
  dt: number,
) {
  const { condicao } = p;
  const i = trechoDe(mapa, s);
  const curva = mapa.emCurva[i] ?? 0;
  // Alcançar o lugar certo é na reta: na curva o pneu não deixa.
  // Muito atrás (depois de uma rodada ou da largada), o ritmo de recuperação é maior.
  const longe = Math.sign(p.atraso) * Math.max(0, Math.abs(p.atraso) - 1);
  const falta = p.errando ? Math.max(0, longe) : longe;
  const pressa = Math.min(1, Math.max(0, falta - 12) / 40);
  const recupera = (0.1 + 0.16 * pressa) * (1 - (0.6 - 0.2 * pressa) * curva);
  const ajuste = Math.max(-0.14, Math.min(recupera, falta * 0.012));
  const logo = valorEm(mapa, mapa.velocidade, s + v * ANTECIPA) * condicao.ritmo;
  // Devagar (largada, saída de rodada) a correção é em m/s: em % ela não anda.
  const parado = Math.max(0, 1 - v / 20) * Math.max(-3, Math.min(3, falta * 0.6));
  const quer = Math.min(
    Math.max(0, logo * (1 + ajuste) + parado),
    velocidadeComFreada(mapa, s + v * ANTECIPA, v, condicao, Math.max(0, ajuste) * 0.8),
    p.teto,
  );
  const ar = arrasto(mapa, v);
  const freio = freadaMaxima(v, condicao.aderencia);
  const saida = condicao.piloto?.saida ?? 1;
  const forca =
    aceleracaoMaxima(v, condicao.aderencia, p.potenciaExtra + 0.35 * pressa) *
    (p.largando ? LARGADA : 1) *
    (1 - SLIP_TRACTION_LOSS * Math.min(1, p.escapando ?? 0));
  let a = Math.max(-freio, Math.min(forca, (quer - v) / ANTECIPA));
  // Pé progressivo: o acelerador não vai do zero ao fundo de uma vez.
  const cheio = forca + ar;
  let throttle = Math.max(0, Math.min(1, (a + ar) / cheio));
  throttle = Math.min(throttle, pedais.throttle + (dt / PEDAL) * saida);
  a = a > -ar ? throttle * cheio - ar : a;
  pedais.throttle = throttle;
  pedais.brake = a < -ar ? Math.min(1, (-a - ar) / Math.max(1, freio - ar)) : 0;
  return a;
}
