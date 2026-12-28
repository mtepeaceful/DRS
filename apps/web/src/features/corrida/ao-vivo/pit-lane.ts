/**
 * O pit lane de cada pista e o caminho do carro nele, em metros. O 2D e o 3D
 * usam a mesma conta.
 *
 * O motor continua decidindo quanto cada um perde no box. Aqui sai como o
 * carro gasta esse tempo: freia até a linha, anda no limitador (80 km/h, 60 em
 * Mônaco), para, sai quando não vem ninguém e acelera até alcançar o lugar
 * dele na corrida. Tudo sem pulo: a posição e a velocidade são contínuas.
 *
 * As distâncias são em metros a partir da linha de chegada (antes dela, negativas).
 */
import { type CircuitoDaCorrida, travessiaDoBox, type VoltaDaCorrida } from '@drs/contracts';
import type { Pista } from '../pista';
import { CIRCUITOS_3D } from '../primeira-pessoa/circuitos3d';
import { type ParadaNaTela, paradaNoRelogio } from './box';
import { ladoNaLinhaIdeal } from './linhaIdeal';
import { type MapaDaVolta, posicaoNoRelogio, tempoEm } from './relogio';

export interface PitLane {
  /** A linha onde o limitador liga e a linha onde ele desliga (m). */
  liga: number;
  desliga: number;
  /** A rampa que liga a pista ao pit lane, dos dois lados (m). */
  rampa: number;
  /** O primeiro e o último box (m). */
  primeiroBox: number;
  ultimoBox: number;
  /** m/s no limitador. */
  limite: number;
  /** De que lado fica (+1 = esquerda de quem dirige). */
  lado: 1 | -1;
}

/** Onde o regulamento manda 60 km/h no pit lane. */
const PIT_A_60 = new Set(['monaco']);
export const limiteDoPit = (circuito: string) => (PIT_A_60.has(circuito) ? 60 : 80);

/** Freada até a linha, freada até o box, saída do box e aceleração (m/s²). */
const FREIA = 3.5 * 9.81;
const PARA = 1.5 * 9.81;
const SAI = 1.1 * 9.81;
const ACELERA = 1.3 * 9.81;
/** Distância (m) do pit lane ao meio da pista, para saber se ele cabe na curva. */
const LONGE = 24;
/** O 2º carro da equipe espera esta distância (m) atrás do box. */
const FILA = 9;

const LANES = new WeakMap<Pista, PitLane>();
const alisa = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** O pit lane desta pista: do tamanho que o limitador anda no tempo que o motor cobra. */
export function pitDaPista(
  pista: Pista,
  circuito: Pick<CircuitoDaCorrida, 'id' | 'comprimento' | 'tempoDaVolta'>,
): PitLane {
  let lane = LANES.get(pista);
  if (lane) return lane;
  const L = (circuito.comprimento ?? 5) * 1000;
  const T = circuito.tempoDaVolta;
  const limite = limiteDoPit(circuito.id) / 3.6;
  const lado = CIRCUITOS_3D[circuito.id]?.pit === 'esquerda' ? 1 : -1;
  // O ritmo de corrida em volta da linha (m/s).
  const antes = (1 - pista.distanciaNoTempo(1 - 4 / T)) * L * 0.25;
  const depois = pista.distanciaNoTempo(6 / T) * L * (1 / 6);
  const v = (antes + depois) / 2;
  // Tempo cobrado = trecho no limitador + o que se perde freando, parando e acelerando.
  const perde =
    (antes - limite) ** 2 / (2 * FREIA * antes) +
    (depois - limite) ** 2 / (2 * ACELERA * depois) +
    limite / (2 * PARA) +
    limite / (2 * SAI);
  const cabe = (travessiaDoBox(circuito.id) - perde) / (1 / limite - 1 / v);
  const comprido = Math.min(520, Math.max(150, cabe * 0.95 - 25));
  // (Um pouco menos: quem chega adiantado espera no box, quem se atrasa custa a alcançar.)
  // O lugar mais perto da linha em que o pit lane não dobra por dentro de uma curva.
  const { centro, rampa } = lugarDoPit(pista, L, comprido, lado);
  const boxes = Math.min(comprido / 2 - 22, 125);
  lane = {
    liga: centro - comprido / 2,
    desliga: centro + comprido / 2,
    rampa,
    primeiroBox: centro - boxes,
    ultimoBox: centro + boxes,
    limite,
    lado,
  };
  LANES.set(pista, lane);
  return lane;
}

function lugarDoPit(pista: Pista, L: number, comprido: number, lado: 1 | -1) {
  const tracado = pista.tracado;
  if (!tracado) return { centro: 0, rampa: 110 };
  const { N, curvaLisa } = tracado;
  let melhor = { centro: 0, rampa: 110, custo: Infinity };
  for (const rampa of [140, 115, 90]) {
    for (let centro = -340; centro <= 340; centro += 10) {
      let pior = 0;
      const meia = comprido / 2 + rampa;
      for (let m = -meia; m <= meia; m += 5) {
        const i = Math.floor(((((centro + m) / L) % 1) + 1) * N) % N;
        const quanto = LONGE * alisa((meia - Math.abs(m)) / rampa);
        // Por dentro da curva o caminho encolhe; por fora só estica.
        const dobra = Math.max(0, lado * (curvaLisa[i] ?? 0) * quanto);
        pior = Math.max(pior, dobra, Math.abs(curvaLisa[i] ?? 0) * 7);
      }
      const custo =
        Math.abs(centro) / 100 + (140 - rampa) / 40 + (pior > 0.3 ? 40 * (pior - 0.3) + 3 : 0);
      if (custo < melhor.custo) melhor = { centro, rampa, custo };
    }
  }
  return melhor;
}

/** Quanto o carro já saiu da pista para o pit lane (0 a 1), a `x` metros da linha. */
export function dentroDoPit(lane: PitLane, x: number) {
  return Math.min(
    alisa((x - (lane.liga - lane.rampa)) / lane.rampa),
    alisa((lane.desliga + lane.rampa - x) / lane.rampa),
  );
}

/** De que lado o 2D desenha o pit lane (a normal dele aponta para a direita de quem dirige). */
export const ladoDoPitNo2D = (pista: Pista) => (LANES.get(pista)?.lado === 1 ? -1 : 1);

/** No 2D: o meio do pit lane e o box (mais perto das garagens), a partir do meio da pista. */
export const PIT_NO_2D = { faixa: 40, box: 49, garagem: 59 } as const;

/** O ponto do mundo e a direção do carro no pit lane do 2D, a `x` metros da linha. */
export function pontoNoPit(
  pista: Pista,
  lane: PitLane,
  comprimento: number,
  x: number,
  box: number,
) {
  const mais = (pista.largura - 40) / 2;
  const sinal = ladoDoPitNo2D(pista);
  const ponto = (m: number) => {
    const fracao = m / comprimento;
    const [px, py] = pista.pontoEm(fracao);
    const [fx, fy] = pista.pontoEm(fracao + 0.0005);
    const angulo = Math.atan2(fy - py, fx - px);
    const perto = alisa(1 - Math.abs(m - box) / 24);
    const ideal = ladoNaLinhaIdeal(pista, fracao);
    const faixa = sinal * (PIT_NO_2D.faixa + mais + (PIT_NO_2D.box - PIT_NO_2D.faixa) * perto);
    const lado = ideal + (faixa - ideal) * dentroDoPit(lane, m);
    return [px - Math.sin(angulo) * lado, py + Math.cos(angulo) * lado, angulo] as const;
  };
  const [px, py, angulo] = ponto(x);
  const [ax, ay] = ponto(x - 1.5);
  const [bx, by] = ponto(x + 1.5);
  return {
    x: px,
    y: py,
    direcao: Math.atan2(by - ay, bx - ax),
    lado: angulo + (sinal * Math.PI) / 2,
  };
}

/** Onde fica o box da vaga (0 = o primeiro, 1 = o último), em metros. */
export const lugarDoBox = (lane: PitLane, vaga: number) =>
  lane.primeiroBox + (lane.ultimoBox - lane.primeiroBox) * vaga;

export interface PlanoDoPit {
  /** Quando ele deixa de andar com a corrida e quando volta a andar com ela. */
  entrada: number;
  saida: number;
  /** Chega ao box, a equipe começa, termina, e o carro sai (sem ninguém passando). */
  chegou: number;
  trabalho: number;
  saiu: number;
  largou: number;
  box: number;
  /** A volta em que a linha de chegada é o zero dos metros. */
  volta: number;
  /** Freada: a velocidade antes dela, onde o plano começa e a força (m/s²). */
  v0: number;
  xEntrada: number;
  freia: number;
  /** Da saída do limitador até alcançar a corrida: a cada `PASSO` s, onde está. */
  tDesliga: number;
  depois: Float64Array;
}

/** O que a conta precisa saber da corrida. */
export interface CorridaNoPit {
  voltas: readonly VoltaDaCorrida[];
  tempoDaVolta: number;
  mapa: MapaDaVolta;
  comprimento: number;
  lane: PitLane;
  /** A velocidade (m/s) da volta rápida neste ponto (fração da volta). */
  velocidadeEm: (fracao: number) => number;
}

/** O que a conta precisa saber, montado a partir da pista e do circuito. */
export function corridaNoPit(
  pista: Pista,
  circuito: Pick<CircuitoDaCorrida, 'id' | 'comprimento' | 'tempoDaVolta'>,
  voltas: readonly VoltaDaCorrida[],
): CorridaNoPit {
  const comprimento = (circuito.comprimento ?? 5) * 1000;
  const media = (comprimento / circuito.tempoDaVolta) * 3.6;
  return {
    voltas,
    tempoDaVolta: circuito.tempoDaVolta,
    mapa: pista.distanciaNoTempo,
    comprimento,
    lane: pitDaPista(pista, circuito),
    velocidadeEm: (fracao) => pista.velocidadeNaVolta(fracao, media) / 3.6,
  };
}

const PASSO = 0.05;

const naCorrida = (c: CorridaNoPit, carro: number, t: number) =>
  posicaoNoRelogio(c.voltas, carro, t, c.tempoDaVolta, c.mapa).progresso * c.comprimento;

/** A parada: o caminho em metros. `espera`: segundos a mais no box até o pit lane ficar livre. */
export function planejar(
  c: CorridaNoPit,
  carro: number,
  p: ParadaNaTela,
  vaga: number,
  espera = 0,
  liberado?: number,
): PlanoDoPit {
  const { lane, comprimento: L } = c;
  const zero = (p.volta - 1) * L;
  const inicio = tempoEm(c.voltas, carro, p.volta - 1) ?? p.chegou;
  const x = (t: number) => naCorrida(c, carro, t) - zero;
  const box = lugarDoBox(lane, vaga);
  // 1) Anda com a corrida até o ponto de frear.
  let alvo = lane.liga - 85;
  let entrada = inicio;
  let v0 = 60;
  for (let vez = 0; vez < 4; vez += 1) {
    const ate = Math.min(alvo, -2);
    let a = inicio - 14;
    let b = inicio;
    for (let passo = 0; passo < 24; passo += 1) {
      const m = (a + b) / 2;
      if (x(m) < ate) a = m;
      else b = m;
    }
    entrada = (a + b) / 2;
    v0 = Math.max(lane.limite + 0.5, (x(entrada) - x(entrada - 0.2)) / 0.2);
    alvo = lane.liga - (v0 * v0 - lane.limite ** 2) / (2 * FREIA);
  }
  const xEntrada = x(entrada);
  // 2) Até a linha, no limitador até o box (ou a fila atrás dele).
  const freia =
    alvo > xEntrada
      ? FREIA
      : (v0 * v0 - lane.limite ** 2) / (2 * Math.max(5, lane.liga - xEntrada));
  const reto = Math.max(0, alvo - xEntrada) / v0;
  const naLinha = entrada + reto + (v0 - lane.limite) / freia;
  const ateParar = lane.limite / PARA;
  const parada = (onde: number) =>
    naLinha + (onde - lane.liga - (lane.limite * ateParar) / 2) / lane.limite + ateParar;
  const chegou = parada(box);
  const trabalho = chegou + p.espera;
  const saiu = trabalho + p.parado;
  // 3) Sai do box, limitador até a linha, e corre atrás da corrida.
  const arranca = lane.limite / SAI;
  const ateDesligar = arranca + (lane.desliga - box - (lane.limite * arranca) / 2) / lane.limite;
  const correr = (largou: number) => {
    const lista: number[] = [lane.desliga];
    let onde = lane.desliga;
    let v = lane.limite;
    let t = largou + ateDesligar;
    let sobra: number | null = null;
    let antes = x(t);
    for (let k = 0; k < 2400; k += 1) {
      t += PASSO;
      const corrida = x(t);
      const ritmo = Math.max(0, (corrida - antes) / PASSO);
      antes = corrida;
      const falta = corrida - onde;
      // Alcança pelo ritmo da pista: na volta normal ganha uns 5%; atrás do safety car, 35%.
      // (Depois de 1 minuto, 15% a mais e pronto.)
      const daPista = c.velocidadeEm((((onde / L) % 1) + 1) % 1);
      const teto =
        k > 1200 ? ritmo * 1.15 + 1 : Math.max(ritmo, Math.min(ritmo * 1.35 + 4, daPista * 1.05));
      const quer = Math.min(teto, Math.max(lane.limite, ritmo + falta / 1.5));
      const acelera = ACELERA * Math.max(0.25, 1 - (v / 105) ** 2);
      v += Math.max(-FREIA * PASSO, Math.min(acelera * PASSO, quer - v));
      onde += v * PASSO;
      lista.push(onde);
      // Chegou ao ritmo da corrida: na frente do lugar dele (espera mais no box) ou atrás.
      if (sobra === null && v >= ritmo * 0.97 && ritmo > daPista * 0.55)
        sobra = Math.min(4, (onde - corrida) / ritmo);
      if (sobra !== null && Math.abs(corrida - onde) < 0.3) break;
    }
    return { lista, sobra: sobra ?? 0 };
  };
  let largou = liberado ?? saiu + espera;
  let depois = correr(largou);
  for (let vez = 0; vez < 4 && depois.sobra > 0.02; vez += 1) {
    largou += depois.sobra;
    depois = correr(largou);
  }
  const tDesliga = largou + ateDesligar;
  return {
    entrada,
    saida: tDesliga + (depois.lista.length - 1) * PASSO,
    chegou,
    trabalho,
    saiu,
    largou,
    box,
    volta: p.volta,
    v0,
    xEntrada,
    freia,
    tDesliga,
    depois: Float64Array.from(depois.lista),
  };
}

export interface NoPlano {
  /** Metros a partir da linha de chegada (da volta `volta`). */
  x: number;
  /** m/s. */
  v: number;
  parado: boolean;
  /** Entre as duas linhas: o limitador está ligado. */
  limitador: boolean;
  /** A equipe trabalhando: de 0 a 1 (null fora dela). */
  trabalho: number | null;
}

/** Onde o carro está em `t`. */
export function noPlano(lane: PitLane, p: PlanoDoPit, t: number): NoPlano {
  const { limite } = lane;
  const base = { parado: false, limitador: false, trabalho: null };
  const daFreada = (p.v0 * p.v0 - limite * limite) / (2 * p.freia);
  const reto = Math.max(0, lane.liga - daFreada - p.xEntrada) / p.v0;
  const freia = (p.v0 - limite) / p.freia;
  let u = Math.max(0, t - p.entrada);
  if (u < reto) return { ...base, x: p.xEntrada + p.v0 * u, v: p.v0 };
  u -= reto;
  if (u < freia) {
    const x = lane.liga - daFreada + p.v0 * u - (p.freia * u * u) / 2;
    return { ...base, x, v: p.v0 - p.freia * u };
  }
  u -= freia;
  if (t < p.largou) {
    // Com fila (o colega no box): para atrás e anda até o box quando ele sai.
    const espera = p.trabalho - p.chegou;
    const fila = espera > 2.2 ? FILA : 0;
    const para = limite / PARA;
    const fim = p.box - fila;
    const anda = (fim - lane.liga - (limite * para) / 2) / limite;
    if (u < anda) return { ...base, x: lane.liga + limite * u, v: limite, limitador: true };
    u -= anda;
    if (u < para)
      return {
        ...base,
        x: fim - (limite * para) / 2 + limite * u - (PARA * u * u) / 2,
        v: limite - PARA * u,
        limitador: true,
      };
    if (fila && t < p.trabalho) {
      const k = Math.min(1, Math.max(0, (t - (p.trabalho - 2)) / 1.9));
      const x = fim + fila * alisa(k);
      return { ...base, x, v: (fila * 6 * k * (1 - k)) / 1.9, limitador: true, parado: k <= 0 };
    }
    const trabalho =
      t >= p.trabalho && t < p.saiu && p.saiu > p.trabalho
        ? (t - p.trabalho) / (p.saiu - p.trabalho)
        : null;
    return { x: p.box, v: 0, parado: true, limitador: false, trabalho };
  }
  if (t < p.tDesliga) {
    const w = t - p.largou;
    const arranca = limite / SAI;
    return w < arranca
      ? { ...base, x: p.box + (SAI * w * w) / 2, v: SAI * w, limitador: true }
      : { ...base, x: p.box + limite * (w - arranca / 2), v: limite, limitador: true };
  }
  const f = Math.min(p.depois.length - 1.001, (t - p.tDesliga) / PASSO);
  const i = Math.floor(f);
  const a = p.depois[i] ?? 0;
  const b = p.depois[i + 1] ?? a;
  return { ...base, x: a + (b - a) * (f - i), v: (b - a) / PASSO };
}

export interface ParadaNoPit extends ParadaNaTela {
  plano: PlanoDoPit;
  /** A vaga da equipe (0 a 1). */
  vaga: number;
  /** De que volta do motor saiu (volta refeita = parada refeita) e se já viu o trânsito. */
  dados: object;
  livre?: boolean;
  /** Quantas voltas do motor havia quando foi planejada (ele alcança a corrida na volta seguinte). */
  vistas: number;
}

/** As paradas de cada carro (por índice), com quem sai do box esperando quem passa. */
export function paradasDaCorrida(
  c: CorridaNoPit,
  vagas: readonly number[],
  antigas?: readonly (readonly ParadaNoPit[])[],
): ParadaNoPit[][] {
  const paradas = vagas.map((vaga, k) => {
    const lista: ParadaNoPit[] = [];
    for (let volta = 1; volta < c.voltas.length; volta += 1) {
      const dados = c.voltas[volta]?.carros[k];
      if (!dados?.box) continue;
      const guardada = antigas?.[k]?.find(
        (p) =>
          p.volta === volta &&
          p.dados === dados &&
          (p.vistas === c.voltas.length || p.vistas > volta + 2),
      );
      if (guardada) {
        lista.push(guardada);
        continue;
      }
      const inicio = tempoEm(c.voltas, k, volta - 1);
      if (inicio === null) continue;
      const p = paradaNoRelogio(c.voltas, k, inicio, c.tempoDaVolta, vaga, c.mapa);
      if (!p) continue;
      const plano = planejar(c, k, p, vaga);
      lista.push({ ...p, vaga, plano, dados, vistas: c.voltas.length });
    }
    return lista;
  });
  // A saída do box espera quem vem passando no pit lane (até 22 m atrás, no limitador).
  const todas = paradas.flatMap((lista, carro) => lista.map((parada) => ({ carro, parada })));
  todas.sort((a, b) => a.parada.plano.largou - b.parada.plano.largou);
  for (const { carro, parada } of todas) {
    if (parada.livre) continue;
    parada.livre = true;
    let espera = 0;
    for (let vez = 0; vez < 4; vez += 1) {
      const sai = parada.plano.largou + espera;
      const vem = todas.find((outra) => {
        if (outra.carro === carro || outra.parada.vaga === parada.vaga) return false;
        const { plano } = outra.parada;
        if (sai < plano.entrada || sai > plano.saida || plano.volta !== parada.volta) return false;
        const o = noPlano(c.lane, plano, sai);
        return !o.parado && o.x > parada.plano.box - 26 && o.x < parada.plano.box + 7;
      });
      if (!vem) break;
      const o = noPlano(c.lane, vem.parada.plano, sai);
      espera += Math.max(0.2, (parada.plano.box + 8 - o.x) / c.lane.limite);
    }
    if (espera > 0)
      parada.plano = planejar(
        c,
        carro,
        parada,
        parada.vaga,
        parada.plano.largou - parada.plano.saiu + espera,
      );
    parada.chegou = parada.plano.chegou;
    parada.trabalho = parada.plano.trabalho;
    parada.saiu = parada.plano.saiu;
    parada.entrada = parada.plano.entrada;
    parada.saida = parada.plano.saida;
  }
  return paradas;
}
