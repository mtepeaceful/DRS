import {
  animacaoDaSessao,
  type CircuitoDaCorrida,
  type TempoNaSessao,
  velocidadeMedia,
} from '@drs/contracts';
import { maximaNaVolta, type Pista } from '../pista';

/**
 * A sessão de classificação na pista, em segundos de verdade: cada carro chega
 * lançado pela última reta, abre a volta na linha, anda o tempo que o motor deu
 * a ele e tira o pé depois da quadriculada. O 2D e o 3D leem daqui o mesmo lugar
 * e a mesma velocidade, como na corrida.
 */

/** O fim da volta de saída que aparece antes de abrir a volta (s). */
export const CHEGADA_LANCADA = 7;
/** De quanto em quanto tempo um carro abre a volta (s). */
export const ENTRE_CARROS = 2.5;
/** Colado no vácuo, você abre a volta logo atrás do carro da frente (s). */
export const ATRAS_NO_VACUO = 1.2;
/** Quanto a volta pode mudar por segundo quando a sua ação muda o tempo dela (s). */
const AJUSTE_POR_SEGUNDO = 0.1;
/** Sem ninguém na pista, a sessão é só um respiro (s). */
const SEM_NINGUEM = 1.5;
/** Depois da linha: o 3D ainda acompanha o carro tirando o pé (s). */
export const DEPOIS_DA_LINHA = 6;
/** Na vista de cima ele some logo depois da linha (s), não no meio da pista. */
export const SOME_DEPOIS_DA_LINHA = 1.1;
/** Quanto da velocidade o carro perde até o fim de DEPOIS_DA_LINHA. */
const TIRA_O_PE = 0.4;
/** Quem assume a câmera do 3D ainda tem ao menos isto de volta pela frente (s). */
const RESTO_PARA_FOCAR = 12;

export interface SessaoNaPista {
  /** Quem abre a volta primeiro. */
  readonly ordem: readonly number[];
  /** Quando cada carro abre a volta e quanto ela dura (s). */
  readonly voltas: ReadonlyMap<number, { readonly abre: number; tempo: number }>;
  /** Até o último carro cruzar a linha (s). */
  duracao: number;
}

export interface CarroNaSessao {
  /** Em voltas: abaixo de 0 chegando lançado, 0 a 1 na volta que vale, depois tirando o pé. */
  progresso: number;
  kmh: number;
  /** 0 a 1: na vista de cima ele aparece e some aos poucos. */
  alfa: number;
  fase: 'chegando' | 'rapida' | 'depois';
}

/** O que o 3D precisa saber da sessão a cada quadro (a ponte leva). */
export interface QuadroDaSessao {
  /** Pelo índice do carro; null: no box. */
  carros: readonly (CarroNaSessao | null)[];
  /** Os textos do painel do 3D. */
  posicao: string;
  volta: string;
}

const fimDaSessao = (voltas: SessaoNaPista['voltas']) =>
  voltas.size === 0
    ? SEM_NINGUEM
    : Math.max(...[...voltas.values()].map(({ abre, tempo }) => abre + tempo)) +
      SOME_DEPOIS_DA_LINHA;

/**
 * Só quem saiu dos boxes. Você é o primeiro: a sua volta não fica esperando a
 * dos outros (no vácuo, o carro que você escolheu vai logo à sua frente).
 */
export function montarSessao(tempos: readonly TempoNaSessao[], voce: number): SessaoNaPista {
  const daFrente = tempos.find((item) => item.carro === voce)?.decisao.vacuo ?? null;
  const espalhado = (carro: number) =>
    carro === daFrente ? -2 : carro === voce ? -1 : (carro * 7919) % 23;
  const naOrdem = tempos
    .flatMap(({ carro, volta }) => (volta === null ? [] : [{ carro, tempo: volta }]))
    .sort((a, b) => espalhado(a.carro) - espalhado(b.carro));
  let abre = CHEGADA_LANCADA;
  const voltas = new Map(
    naOrdem.map(({ carro, tempo }, vez) => {
      if (vez > 0) abre += carro === voce && daFrente !== null ? ATRAS_NO_VACUO : ENTRE_CARROS;
      return [carro, { abre, tempo }] as const;
    }),
  );
  return { ordem: naOrdem.map(({ carro }) => carro), voltas, duracao: fimDaSessao(voltas) };
}

/** A sua ação mudou o tempo da volta: o carro chega nele aos poucos, sem pular na pista. */
export function ajustarVolta(sessao: SessaoNaPista, carro: number, alvo: number, segundos: number) {
  const volta = sessao.voltas.get(carro);
  if (!volta || volta.tempo === alvo) return;
  const passo = AJUSTE_POR_SEGUNDO * segundos;
  volta.tempo += Math.max(-passo, Math.min(passo, alvo - volta.tempo));
  sessao.duracao = fimDaSessao(sessao.voltas);
}

/**
 * Quantos segundos da sessão passam por segundo na sala: o servidor espera um
 * tempo fixo para todos, e a sessão inteira cabe nele.
 */
export const ritmoNaSala = (sessao: SessaoNaPista) =>
  sessao.duracao / (animacaoDaSessao(sessao.ordem.length) / 1000);

/** Quem já cruzou a linha neste instante. */
export const cruzaramAte = (sessao: SessaoNaPista, t: number) =>
  sessao.ordem.filter((carro) => {
    const volta = sessao.voltas.get(carro);
    return volta !== undefined && t >= volta.abre + volta.tempo;
  });

/** Onde o carro está no instante `t` da sessão (null: fora da pista). */
export function ondeNaSessao(
  pista: Pista,
  circuito: CircuitoDaCorrida,
  sessao: SessaoNaPista,
  carro: number,
  t: number,
): CarroNaSessao | null {
  const volta = sessao.voltas.get(carro);
  if (!volta) return null;
  const { abre, tempo } = volta;
  const passou = t - abre;
  if (passou < -CHEGADA_LANCADA || passou >= tempo + DEPOIS_DA_LINHA) return null;
  const depois = Math.max(0, passou - tempo);
  // Depois da linha o carro continua no traçado, cada vez mais devagar.
  const andou =
    Math.min(passou, tempo) + depois - (TIRA_O_PE * depois ** 2) / (2 * DEPOIS_DA_LINHA);
  const progresso = pista.distanciaNoTempo(andou / tempo);
  const media = velocidadeMedia(circuito, tempo);
  const kmh =
    pista.velocidadeNaVolta(progresso, media, maximaNaVolta(circuito, media)) *
    (1 - (TIRA_O_PE * depois) / DEPOIS_DA_LINHA);
  const fase = passou < 0 ? 'chegando' : depois > 0 ? 'depois' : 'rapida';
  const alfa =
    fase === 'chegando'
      ? Math.min(1, passou + CHEGADA_LANCADA)
      : Math.max(0, 1 - depois / SOME_DEPOIS_DA_LINHA);
  return { progresso, kmh, alfa, fase };
}

/**
 * Em quem a câmera do 3D fica: em você na sua volta; antes e depois dela, no
 * mais rápido que ainda tem volta pela frente. `atual` segura a escolha até ele
 * terminar (sem pular de carro em carro). `temModelo`: o 3D leve não carrega todos.
 */
export function focoDaSessao(
  sessao: SessaoNaPista,
  voce: number,
  t: number,
  atual: number | null,
  temModelo: (carro: number) => boolean = () => true,
): number {
  const naPista = (carro: number, folga: number) => {
    const volta = sessao.voltas.get(carro);
    return (
      volta !== undefined &&
      t >= volta.abre - CHEGADA_LANCADA &&
      t < volta.abre + volta.tempo + folga
    );
  };
  if (naPista(voce, DEPOIS_DA_LINHA)) return voce;
  if (atual !== null && atual !== voce && temModelo(atual) && naPista(atual, DEPOIS_DA_LINHA / 2))
    return atual;
  const candidatos = sessao.ordem.filter(
    (carro) => carro !== voce && temModelo(carro) && naPista(carro, -RESTO_PARA_FOCAR),
  );
  const tempoDe = (carro: number) => sessao.voltas.get(carro)?.tempo ?? Infinity;
  return (
    candidatos.sort((a, b) => tempoDe(a) - tempoDe(b))[0] ??
    (atual !== null && temModelo(atual) ? atual : voce)
  );
}
