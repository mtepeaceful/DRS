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
  /** Em quantos metros o carro vai do meio do pit lane até a vaga dele. */
  desvio: number;
  /** O 2º carro da equipe espera esta distância (m) atrás do box; o 3º, atrás dele. */
  fila: number;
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
/** Da fila até o box: quanto antes da troca ele sai de lá (s). */
const DA_FILA = 2;
/** Um carro cabe nisto (m), já com uma folga: de comprimento e de largura. */
const COMPRIDO = 5.7;
const LARGO = 1.9;
/** Do meio do pit lane até a vaga (m). */
const ATE_A_VAGA = 4;
/** Na linha do limitador, cada um entra pelo menos esta distância (m) atrás do outro. */
const DISTANCIA = 10;
/** Atrás de quem vai parar na fila, a distância é maior (m): ele freia ainda perto da faixa. */
const DISTANCIA_DA_FILA = 24;

const LANES = { completo: new WeakMap<Pista, PitLane>(), antigo: new WeakMap<Pista, PitLane>() };
const alisa = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** O pit lane desta pista: do tamanho que o limitador anda no tempo que o motor cobra. */
export function pitDaPista(
  pista: Pista,
  circuito: Pick<CircuitoDaCorrida, 'id' | 'comprimento' | 'tempoDaVolta' | 'pitCompleto'>,
): PitLane {
  const guardados = circuito.pitCompleto ? LANES.completo : LANES.antigo;
  let lane = guardados.get(pista);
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
  const cabe =
    (travessiaDoBox(circuito.id, 1, circuito.pitCompleto) - perde) / (1 / limite - 1 / v);
  const comprido = Math.min(520, Math.max(150, cabe * 0.95 - 25));
  // (Um pouco menos: quem chega adiantado espera no box, quem se atrasa custa a alcançar.)
  // O lugar mais perto da linha em que o pit lane não dobra por dentro de uma curva.
  const { centro, rampa } = lugarDoPit(pista, L, comprido, lado);
  const boxes = Math.min(comprido / 2 - 22, 125);
  // São 11 vagas: com os boxes juntos, o desvio é mais curto para não raspar em quem está ao lado.
  const entreBoxes = (boxes * 4) / 21;
  lane = {
    liga: centro - comprido / 2,
    desliga: centro + comprido / 2,
    rampa,
    primeiroBox: centro - boxes,
    ultimoBox: centro + boxes,
    limite,
    lado,
    desvio: Math.min(24, 2 * (entreBoxes - COMPRIDO)),
    fila: Math.min(9, entreBoxes * 0.66),
  };
  guardados.set(pista, lane);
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

/** Entre a linha ideal e a borda da pista, antes e depois da rampa, o carro leva isto (m). */
export const ATE_A_BORDA = 80;
/** Do meio da pista até a borda por onde ele entra e sai da rampa: a meia largura menos isto (m). */
export const NA_BORDA = 3;

/** Quanto o carro já foi da linha ideal para a borda do pit lane (0 a 1), a `x` metros da linha. */
export function naBordaDoPit(lane: PitLane, x: number) {
  return Math.min(
    alisa((x - (lane.liga - lane.rampa - ATE_A_BORDA)) / ATE_A_BORDA),
    alisa((lane.desliga + lane.rampa + ATE_A_BORDA - x) / ATE_A_BORDA),
  );
}

/** Quanto o carro já saiu da pista para o pit lane (0 a 1), a `x` metros da linha. */
export function dentroDoPit(lane: PitLane, x: number) {
  return Math.min(
    alisa((x - (lane.liga - lane.rampa)) / lane.rampa),
    alisa((lane.desliga + lane.rampa - x) / lane.rampa),
  );
}

/**
 * Quanto o carro já saiu do meio do pit lane para a vaga (0 a 1), a `x` metros da linha. Quem
 * espera na fila (`fila` metros atrás do box) fica entre a faixa e as vagas: ninguém bate nele.
 */
export function dentroDaVaga(lane: PitLane, x: number, box: number, fila = 0) {
  const vaga = alisa(1 - Math.abs(x - box) / lane.desvio);
  if (!fila || x > box) return vaga;
  return Math.max(vaga, alisa((x - (box - fila)) / (lane.desvio / 2) + 1) / 2);
}

/** De que lado o 2D desenha o pit lane (a normal dele aponta para a direita de quem dirige). */
export const ladoDoPitNo2D = (pista: Pista) => {
  const lane = LANES.completo.get(pista) ?? LANES.antigo.get(pista);
  return lane?.lado === 1 ? -1 : 1;
};

/** No 2D: o meio do pit lane e o box (mais perto das garagens), a partir do meio da pista. */
export const PIT_NO_2D = { faixa: 40, box: 49, garagem: 59 } as const;

/** O ponto do mundo e a direção do carro no pit lane do 2D, a `x` metros da linha. */
export function pontoNoPit(
  pista: Pista,
  lane: PitLane,
  comprimento: number,
  x: number,
  box: number,
  fila = 0,
) {
  const mais = (pista.largura - 40) / 2;
  const sinal = ladoDoPitNo2D(pista);
  const ponto = (m: number) => {
    const fracao = m / comprimento;
    const [px, py] = pista.pontoEm(fracao);
    const [fx, fy] = pista.pontoEm(fracao + 0.0005);
    const angulo = Math.atan2(fy - py, fx - px);
    const perto = dentroDaVaga(lane, m, box, fila);
    // Na rampa ele já vai pela borda, a mesma por onde a física o recebe de volta na pista.
    const linha = ladoNaLinhaIdeal(pista, fracao);
    const borda = sinal * (pista.largura / 2) * 0.55;
    const ideal = linha + (borda - linha) * naBordaDoPit(lane, m);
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
  /** Quantos metros atrás do box ele espera a vaga (0 = vai direto). */
  fila: number;
  /** Quando cruza a linha do limitador. */
  naLinha: number;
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
  circuito: Pick<CircuitoDaCorrida, 'id' | 'comprimento' | 'tempoDaVolta' | 'pitCompleto'>,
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
/** Fora do limitador ninguém anda abaixo desta parte da velocidade da pista. */
const RITMO_NA_SAIDA = 0.72;

const naCorrida = (c: CorridaNoPit, carro: number, t: number) =>
  posicaoNoRelogio(c.voltas, carro, t, c.tempoDaVolta, c.mapa).progresso * c.comprimento;

/** O que os outros carros do pit lane mudam na parada. */
interface Ajustes {
  /** Só cruza a linha do limitador depois disto (tem alguém logo à frente). */
  naLinha?: number;
  /** Quantos metros atrás do box espera a vaga, e quando a equipe pode começar. */
  fila?: number;
  trabalho?: number;
  /** A hora exata em que sai do box (sem: quando a equipe termina, ou na vez dele na corrida). */
  largou?: number;
  /** Quem vai à frente na saída: onde está (m) e a velocidade, ou null. */
  frente?: (t: number, x: number) => { x: number; v: number } | null;
}

/** A parada: o caminho em metros. */
export function planejar(
  c: CorridaNoPit,
  carro: number,
  p: ParadaNaTela,
  vaga: number,
  ajustes: Ajustes = {},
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
  const ritmoEm = (t: number) => Math.max(lane.limite + 0.5, (x(t) - x(t - 0.2)) / 0.2);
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
    v0 = ritmoEm(entrada);
    alvo = lane.liga - (v0 * v0 - lane.limite ** 2) / (2 * FREIA);
  }
  let xEntrada = x(entrada);
  // 2) Até a linha, no limitador até o box (ou a fila atrás dele).
  const leve = () => (v0 * v0 - lane.limite ** 2) / (2 * Math.max(5, lane.liga - xEntrada));
  let freia = alvo > xEntrada ? FREIA : leve();
  let naLinha = entrada + Math.max(0, alvo - xEntrada) / v0 + (v0 - lane.limite) / freia;
  // Tem alguém logo à frente: freia antes e mais leve, para cruzar a linha atrás dele.
  const minimo = ajustes.naLinha ?? -Infinity;
  for (let antes = 0.05; naLinha < minimo && antes < 9; antes += 0.05) {
    const t = entrada - 0.05;
    if (x(t) < -L / 2) break;
    entrada = t;
    v0 = ritmoEm(t);
    xEntrada = x(t);
    freia = leve();
    naLinha = t + (v0 - lane.limite) / freia;
  }
  const ateParar = lane.limite / PARA;
  const parada = (onde: number) =>
    naLinha + (onde - lane.liga - (lane.limite * ateParar) / 2) / lane.limite + ateParar;
  const chegou = parada(box);
  const trabalho = Math.max(chegou + p.espera, ajustes.trabalho ?? 0);
  const fila = ajustes.fila ?? (p.espera > 2.2 ? lane.fila : 0);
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
      const frente = ajustes.frente?.(t, onde);
      const livre = frente ? frente.v + Math.max(-3, (frente.x - onde - 8) * 0.6) : Infinity;
      // Nunca mais devagar que o limitador: quem sai cedo demais espera no box, não na pista.
      const quer = Math.min(
        livre,
        Math.max(teto, lane.limite),
        // Saiu antes da hora: acelera mesmo assim e espera por ela andando, não no limitador.
        Math.max(lane.limite, daPista * RITMO_NA_SAIDA, ritmo + falta / 1.5),
      );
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
  let largou = ajustes.largou ?? saiu;
  let depois = correr(largou);
  for (let vez = 0; vez < 4 && depois.sobra > 0.02 && ajustes.largou === undefined; vez += 1) {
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
    fila,
    naLinha,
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
    const { fila } = p;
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
      const k = Math.min(1, Math.max(0, (t - (p.trabalho - DA_FILA)) / 1.9));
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
  /** O que os outros carros mudaram nela. */
  ajustes?: Ajustes;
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
  arrumarOPit(
    c,
    paradas.flatMap((lista, carro) => lista.map((parada) => ({ carro, parada }))),
  );
  return paradas;
}

interface NoPitLane {
  carro: number;
  parada: ParadaNoPit;
}

/** Quantos metros `b` está à frente de `a`, sem contar as voltas a mais. */
const aFrente = (c: CorridaNoPit, a: number, b: number) => {
  const L = c.comprimento;
  return ((((b - a + L / 2) % L) + L) % L) - L / 2;
};

/** Dois carros ocupando o mesmo lugar do pit lane em `t`? */
export function encostam(c: CorridaNoPit, a: PlanoDoPit, b: PlanoDoPit, t: number) {
  const xa = noPlano(c.lane, a, t).x;
  const xb = noPlano(c.lane, b, t).x;
  if (Math.abs(aFrente(c, xa, xb)) >= COMPRIDO) return false;
  const lado = dentroDaVaga(c.lane, xa, a.box, a.fila) - dentroDaVaga(c.lane, xb, b.box, b.fila);
  return Math.abs(lado) * ATE_A_VAGA < LARGO;
}

/** Sai do box em `largou`: até a linha do limitador ninguém passa por cima dele? */
function podeSair(
  c: CorridaNoPit,
  plano: PlanoDoPit,
  outros: readonly PlanoDoPit[],
  largou: number,
) {
  const fim = largou + plano.tDesliga - plano.largou;
  const saindo = { ...plano, largou, tDesliga: fim };
  return outros.every((outro) => {
    const ate = Math.min(fim, outro.saida);
    for (let t = Math.max(largou, outro.entrada); t < ate; t += 0.05)
      if (encostam(c, saindo, outro, t)) return false;
    return true;
  });
}

/** A primeira hora, de `plano.largou` em diante, em que ele sai sem ninguém no caminho. */
function horaDeSair(c: CorridaNoPit, plano: PlanoDoPit, outros: readonly PlanoDoPit[]) {
  for (let espera = 0; espera < 40; espera += 0.1)
    if (podeSair(c, plano, outros, plano.largou + espera)) return plano.largou + espera;
  return null;
}

/** Depois do limitador: quem vai logo à frente de `x` em `t`, até a pista. */
const quemVaiAFrente =
  (c: CorridaNoPit, outros: readonly PlanoDoPit[]) => (t: number, x: number) => {
    const ate = c.lane.desliga + c.lane.rampa + 80;
    let perto: { x: number; v: number } | null = null;
    for (const outro of outros) {
      if (t < outro.largou || t > outro.saida) continue;
      const o = noPlano(c.lane, outro, t);
      const falta = aFrente(c, x, o.x);
      if (o.x < ate && falta > 0 && falta < 60 && (!perto || x + falta < perto.x))
        perto = { x: x + falta, v: o.v };
    }
    return perto;
  };

/**
 * A parada refeita quando o minigame muda a hora: a equipe soltou o carro em `liberado`, ou a vaga
 * demorou a ficar livre (`espera`). `outros`: as paradas dos outros boxes.
 */
export function refazerParada(
  c: CorridaNoPit,
  carro: number,
  parada: ParadaNoPit,
  outros: readonly PlanoDoPit[],
  { liberado, espera }: { liberado?: number; espera?: Pick<Ajustes, 'fila' | 'trabalho'> },
): PlanoDoPit {
  const parado =
    liberado === undefined ? parada.parado : Math.max(0, liberado - parada.plano.trabalho);
  const p = { ...parada, parado };
  const ajustes = { ...parada.ajustes, ...espera };
  const base = planejar(c, carro, p, p.vaga, ajustes);
  const largou = horaDeSair(c, base, outros) ?? base.largou;
  const naLinha = largou + base.tDesliga - base.largou;
  const antes = outros.filter((outro) => outro.tDesliga < naLinha);
  return planejar(c, carro, p, p.vaga, { ...ajustes, frente: quemVaiAFrente(c, antes), largou });
}

/** Quando o carro começa a frear para parar na fila, `fila` metros atrás do box. */
const freiaNaFila = (lane: PitLane, plano: PlanoDoPit, fila: number) =>
  plano.chegou - fila / lane.limite - lane.limite / PARA;

/**
 * O box ainda ocupado quando o carro chega: espera na fila até quem está nele sair.
 * `filaAte`: até quando outro carro da equipe ocupa o 1º lugar da fila.
 */
export function esperaAVaga(
  lane: PitLane,
  plano: PlanoDoPit,
  largouAFrente: number,
  filaAte = -Infinity,
): Pick<Ajustes, 'fila' | 'trabalho'> {
  const fila = filaAte > freiaNaFila(lane, plano, lane.fila) ? 2 * lane.fila - 1 : lane.fila;
  if (largouAFrente <= freiaNaFila(lane, plano, fila)) return {};
  return { fila, trabalho: Math.max(plano.chegou + DA_FILA, largouAFrente + DA_FILA) };
}

/** Os carros da mesma equipe que chegaram ao box antes deste. */
const antesNaVaga = (item: NoPitLane, lista: readonly NoPitLane[]) =>
  lista.filter(
    (outro) =>
      outro.parada.vaga === item.parada.vaga &&
      outro.carro !== item.carro &&
      outro.parada.plano.naLinha < item.parada.plano.naLinha &&
      outro.parada.plano.naLinha > item.parada.plano.naLinha - 120,
  );

/** Até quando estes carros da mesma equipe ocupam a fila. */
const filaOcupada = (naFrente: readonly NoPitLane[]) =>
  Math.max(
    -Infinity,
    ...naFrente.map(({ parada: { plano } }) => (plano.fila ? plano.trabalho - DA_FILA : -Infinity)),
  );

/** Quem ainda não tem hora de sair: parado no box, ou na fila se a vaga estiver ocupada. */
function aindaNoBox(lane: PitLane, { parada }: NoPitLane, naFrente: readonly NoPitLane[]) {
  const { plano } = parada;
  const parado = { ...plano, largou: Infinity, tDesliga: Infinity, saida: Infinity };
  const livre = Math.max(-Infinity, ...naFrente.map((outro) => outro.parada.plano.saiu));
  const { fila = plano.fila } = esperaAVaga(lane, plano, livre, filaOcupada(naFrente));
  return naFrente.length > 0 && fila ? { ...parado, fila, trabalho: Infinity } : parado;
}

/**
 * Ninguém ocupa o lugar do outro no pit lane. Só o caminho na tela muda: o tempo e a ordem do
 * motor continuam os mesmos, e quem esperou alcança o lugar dele na corrida depois.
 */
function arrumarOPit(c: CorridaNoPit, todas: NoPitLane[]) {
  // 1) Entram em fila, na ordem em que chegam à linha.
  todas.sort((a, b) => a.parada.plano.naLinha - b.parada.plano.naLinha);
  const entradas = new Map<ParadaNoPit, Ajustes>();
  let livreEm = -Infinity;
  todas.forEach((item, k) => {
    const { carro, parada } = item;
    if (!parada.livre) {
      const ajustes = parada.plano.naLinha < livreEm ? { naLinha: livreEm } : {};
      entradas.set(parada, ajustes);
      if (ajustes.naLinha) parada.plano = planejar(c, carro, parada, parada.vaga, ajustes);
    }
    const { fila } = aindaNoBox(c.lane, item, antesNaVaga(item, todas.slice(0, k)));
    const distancia = fila ? DISTANCIA_DA_FILA : DISTANCIA;
    livreEm = Math.max(livreEm, parada.plano.naLinha + distancia / c.lane.limite);
  });
  // 2) Saem na ordem em que a equipe termina; o colega que chegou depois espera a vaga.
  const pendentes = todas.filter(({ parada }) => !parada.livre);
  const prontos = todas.filter(({ parada }) => parada.livre);
  while (pendentes.length > 0) {
    // Só sai quem já não tem ninguém da equipe à frente. Preso atrás da fila de outro box, espera
    // a vez: primeiro sai o carro que destrava essa fila.
    const candidatos = pendentes
      .filter((item) => antesNaVaga(item, pendentes).length === 0)
      .sort((a, b) => a.parada.plano.saiu - b.parada.plano.saiu);
    let escolhido: { item: NoPitLane; largou: number } | null = null;
    for (const item of candidatos) {
      const { parada } = item;
      // Os outros ainda no box ficam lá: quem sair depois é que espera este.
      const outros = [
        ...prontos.map((outro) => outro.parada.plano),
        ...pendentes
          .filter((outro) => outro.parada.vaga !== parada.vaga)
          .map((outro) => aindaNoBox(c.lane, outro, antesNaVaga(outro, pendentes))),
      ];
      const largou = horaDeSair(c, parada.plano, outros);
      if (largou === null) continue;
      escolhido = { item, largou };
      break;
    }
    const item = escolhido?.item ?? candidatos[0] ?? pendentes[0];
    if (!item) break;
    pendentes.splice(pendentes.indexOf(item), 1);
    const { parada } = item;
    const { plano: antes } = parada;
    const atraso = (escolhido?.largou ?? antes.largou) - antes.largou;
    parada.plano = {
      ...antes,
      largou: antes.largou + atraso,
      tDesliga: antes.tDesliga + atraso,
      saida: antes.saida + atraso,
    };
    prontos.push(item);
    // O próximo da equipe já sabe quando a vaga fica livre.
    for (const outro of pendentes) {
      if (!antesNaVaga(outro, [item]).length) continue;
      const { plano } = outro.parada;
      const naFrente = antesNaVaga(outro, [...prontos, ...pendentes]);
      const espera = esperaAVaga(c.lane, plano, parada.plano.largou, filaOcupada(naFrente));
      if (!espera.fila) continue;
      // Quem já estava em 3º continua onde parou até a vaga ser dele.
      const guardado = entradas.get(outro.parada);
      const fila = Math.max(espera.fila, guardado?.fila ?? 0);
      const ajustes = { ...guardado, ...espera, fila };
      entradas.set(outro.parada, ajustes);
      outro.parada.plano = planejar(c, outro.carro, outro.parada, outro.parada.vaga, ajustes);
    }
  }
  // 3) Depois do limitador, cada um acelera atrás de quem saiu antes.
  prontos.sort((a, b) => a.parada.plano.tDesliga - b.parada.plano.tDesliga);
  prontos.forEach(({ carro, parada }, k) => {
    if (parada.livre) return;
    const { largou } = parada.plano;
    const daFrente = prontos.slice(Math.max(0, k - 30), k).map((outro) => outro.parada.plano);
    const frente = quemVaiAFrente(c, daFrente);
    parada.ajustes = entradas.get(parada) ?? {};
    const plano = planejar(c, carro, parada, parada.vaga, { ...parada.ajustes, frente, largou });
    Object.assign(parada, { plano, livre: true });
    parada.chegou = plano.chegou;
    parada.trabalho = plano.trabalho;
    parada.saiu = plano.saiu;
    parada.entrada = plano.entrada;
    parada.saida = plano.saida;
  });
}
