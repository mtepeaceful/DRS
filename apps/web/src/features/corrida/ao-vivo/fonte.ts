import {
  type AcaoNaVolta,
  type CarroMontadoDTO,
  type CorridaAoVivoDTO,
  type DecisaoDaClassificacao,
  type DecisaoDaVolta,
  efeitoDaReacao,
  esperaDasLuzes,
  type FimDaCorridaDTO,
  type GpNaTelaDTO,
  type GridOficialDTO,
  type LargadaDTO,
  type MudancaDaVoltaDTO,
  type PedidoDeLargadaDTO,
  type PreviaDaChance,
  type RespostaDaClassificacaoDTO,
  type ResultadoDaSessao,
  type RespostaDaReacaoDTO,
  type RespostaDaMudancaDTO,
  type RespostaDaVoltaDTO,
  type RespostaDoFimDTO,
  type VoltaDaCorrida,
} from '@drs/contracts';
import { pedir } from '../../conta/api';
import { abrirTreino } from '../simulacao/cliente/treino-da-tela';
import type { PedidoDoTreino } from '../simulacao/nucleo/treino';

export type OuvinteDosTempos = (passo: number, sessao: ResultadoDaSessao) => void;

/**
 * O que vem antes da 1ª volta: a classificação (Q1, Q2 e Q3, com as suas
 * escolhas) e as luzes da largada. O grid e a reação mudam a largada.
 */
export interface PreparacaoDaCorrida {
  /** Tem classificação antes (o treino pode largar sem ela). */
  classificacao: boolean;
  /** Tem as luzes (false para quem volta para a sala depois da largada). */
  luzes: boolean;
  /** O passo da vez (0 = Q1, primeira chance): quem volta para a sala no meio começa dele. */
  passo: number;
  /** Na sala, o servidor dita o ritmo: ninguém pula nem pausa. */
  sincronizada: boolean;
  /**
   * Espera a hora de escolher para o passo (na sala, quando o servidor abre) e
   * diz o que você sabe antes de escolher (null: você está fora da disputa).
   */
  esperarADecisao(passo: number): Promise<PreviaDaChance | null>;
  /** Corre a chance com a sua escolha (null: a equipe decide). Depois da última vem a largada. */
  classificar(
    passo: number,
    decisao: DecisaoDaClassificacao | null,
  ): Promise<RespostaDaClassificacaoDTO>;
  /** A bateria e a freada da sua volta. O resultado refeito chega por `ouvirTempos`. */
  agir(passo: number, acao: AcaoNaVolta): Promise<void>;
  /** Os tempos de uma chance que já correu mudaram (a sua ação, ou a de um amigo na sala). */
  ouvirTempos(ouvinte: OuvinteDosTempos): () => void;
  /** Espera as luzes começarem a acender; `apagaram` cumpre quando elas apagam. */
  acender(): Promise<{ apagaram: Promise<void> }>;
  /** A sua reação: segundos depois de apagar, ou queimou (apertou antes). */
  reagir(reacao: number | null, queimou: boolean): Promise<RespostaDaReacaoDTO>;
}

/**
 * De onde vêm as voltas da corrida ao vivo: do servidor (com conta, valendo
 * créditos) ou do próprio navegador (treino sem conta).
 */
export interface FonteDaCorrida {
  corrida: CorridaAoVivoDTO;
  /** A classificação e as luzes antes da largada (sem: larga direto). */
  preparacao?: PreparacaoDaCorrida;
  proximaVolta(
    decisao: DecisaoDaVolta,
  ): Promise<{ volta: VoltaDaCorrida; fim: FimDaCorridaDTO | null }>;
  terminar(): Promise<{ voltas: VoltaDaCorrida[]; fim: FimDaCorridaDTO | null }>;
  /**
   * Muda a decisão de uma volta que já chegou (o boost na hora, o box e o
   * motor da volta seguinte). Devolve as voltas refeitas a partir dela, ou
   * null quando elas chegam por `ouvirRefeitas` (na sala).
   */
  mudar(volta: number, decisao: MudancaDaVoltaDTO['decisao']): Promise<VoltaDaCorrida[] | null>;
  /** Voltas refeitas que chegam sozinhas (na sala, quando alguém muda uma decisão). */
  ouvirRefeitas?(ouvinte: (voltas: VoltaDaCorrida[]) => void): () => void;
  /** O resultado, quando a última volta acaba na tela. */
  fechar(): Promise<FimDaCorridaDTO | null>;
  /** No modo carreira: o GP, o objetivo do chefe de equipe e o rival. */
  carreira?: GpNaTelaDTO;
  /** A corrida voltou do meio (depois de um F5): a tela começa da última volta. */
  retomada?: boolean;
  /** Dá para jogar a parada no box (Pit Pop): o servidor ou o navegador conferem a jogada. */
  pitPop?: boolean;
  /**
   * A corrida fica guardada no servidor: sair só pausa, e ela volta depois.
   * Sem isso (treino sem conta), sair ou fechar a aba perde a corrida.
   */
  guardada?: boolean;
  /** O tipo da corrida (treino, valendo...), quando se sabe (na retomada). */
  tipo?: FimDaCorridaDTO['tipo'];
}

/** A classificação de quem corre sozinho: pede, guarda o que você sabe e avisa quando muda. */
export function classificacaoSozinho(
  corrida: CorridaAoVivoDTO,
  inicial: PreviaDaChance | null,
  pedidos: {
    classificar(decisao: DecisaoDaClassificacao | null): Promise<RespostaDaClassificacaoDTO>;
    agir(acao: AcaoNaVolta): Promise<RespostaDaClassificacaoDTO>;
  },
): Pick<PreparacaoDaCorrida, 'esperarADecisao' | 'classificar' | 'agir' | 'ouvirTempos'> {
  let previa = inicial;
  const ouvintes = new Set<OuvinteDosTempos>();
  const guardar = (resposta: RespostaDaClassificacaoDTO) => {
    previa = resposta.previa;
    if (resposta.largada) corrida.voltasDaCorrida = [resposta.largada];
    return resposta;
  };
  return {
    esperarADecisao: () => Promise.resolve(previa),
    classificar: async (_passo, decisao) => guardar(await pedidos.classificar(decisao)),
    agir: async (passo, acao) => {
      const { sessao } = guardar(await pedidos.agir(acao));
      for (const ouvinte of ouvintes) ouvinte(passo, sessao);
    },
    ouvirTempos: (ouvinte) => {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },
  };
}

/** Larga no servidor: a semente fica lá, e as voltas chegam uma a uma. */
export async function largarNoServidor(pedido: PedidoDeLargadaDTO): Promise<FonteDaCorrida> {
  return fonteDoServidor(await pedir<LargadaDTO>('/corridas', pedido));
}

/**
 * A corrida que ficou no meio (F5, saiu da página, pausou muito): continua da
 * volta em que estava. null quando não há nenhuma.
 */
export async function retomarNoServidor(): Promise<FonteDaCorrida | null> {
  const { corrida } = await pedir<{ corrida: LargadaDTO | null }>('/corridas/atual');
  return corrida ? fonteDoServidor(corrida, true) : null;
}

function fonteDoServidor(largada: LargadaDTO, retomada = false): FonteDaCorrida {
  const { id, carreira, tipo, previa, ...corrida } = largada;

  let luzes: Promise<void> | null = null;
  const preparacao: PreparacaoDaCorrida | undefined = corrida.preparacao && {
    classificacao: corrida.preparacao.classificacao,
    luzes: corrida.preparacao.luzes,
    passo: 0,
    sincronizada: false,
    ...classificacaoSozinho(corrida, previa ?? null, {
      classificar: (decisao) => pedir(`/corridas/${id}/classificacao`, { decisao }),
      agir: (acao) => pedir(`/corridas/${id}/classificacao/acao`, { acao }),
    }),
    // A resposta das luzes só chega quando elas apagam (o tempo é sorteado no servidor).
    // Pedida uma vez só: a tela pode montar de novo e pedir outra vez.
    acender: () => {
      luzes ??= pedir<{ apagou: true }>(`/corridas/${id}/luzes`, {}).then(() => undefined);
      return Promise.resolve({ apagaram: luzes });
    },
    reagir: (reacao, queimou) =>
      pedir<RespostaDaReacaoDTO>(`/corridas/${id}/luzes/reacao`, { reacao, queimou }),
  };

  return {
    corrida,
    ...(preparacao && !retomada ? { preparacao } : {}),
    ...(carreira ? { carreira } : {}),
    ...(retomada ? { retomada } : {}),
    ...(tipo ? { tipo } : {}),
    guardada: true,
    pitPop: true,
    proximaVolta: (decisao) => pedir<RespostaDaVoltaDTO>(`/corridas/${id}/volta`, { decisao }),
    terminar: () => pedir<RespostaDoFimDTO>(`/corridas/${id}/fim`, {}),
    mudar: async (volta, decisao) =>
      (await pedir<RespostaDaMudancaDTO>(`/corridas/${id}/decisao`, { volta, decisao })).voltas,
    fechar: async () => (await pedir<RespostaDoFimDTO>(`/corridas/${id}/fim`, {})).fim,
  };
}

/**
 * Treino sem conta: a mesma corrida, neste navegador e sem créditos. O motor roda fora da
 * thread da tela (simulacao/nucleo/treino.ts); aqui ficam só as luzes e o relógio da reação.
 */
export async function largarNoNavegador(
  carro: CarroMontadoDTO,
  pedido: PedidoDoTreino,
  grid: GridOficialDTO,
): Promise<FonteDaCorrida | null> {
  const treino = abrirTreino();
  const largada = await treino('largar', carro, pedido, grid);
  if (!largada) return null;
  const { previa, ...corrida } = largada;

  let apagouEm: number | null = null;
  let apagaram: Promise<void> | null = null;
  let reagiu = false;

  return {
    corrida,
    preparacao: {
      classificacao: Boolean(corrida.preparacao?.classificacao),
      luzes: true,
      passo: 0,
      sincronizada: false,
      ...classificacaoSozinho(corrida, previa, {
        classificar: (decisao) => treino('classificar', decisao),
        agir: (acao) => treino('agir', acao),
      }),
      acender: async () => {
        // Uma vez só, mesmo que a tela peça de novo.
        apagaram ??= new Promise<void>((resolver) => {
          window.setTimeout(() => {
            apagouEm = performance.now();
            resolver();
          }, esperaDasLuzes());
        });
        return { apagaram };
      },
      reagir: async (reacao, queimou) => {
        const valeu = queimou || (apagouEm === null && reacao !== null) ? -1 : reacao;
        if (!reagiu) {
          reagiu = true;
          await treino('reagir', valeu);
        }
        return {
          reacao: valeu !== null && valeu < 0 ? null : valeu,
          ...efeitoDaReacao(valeu),
        };
      },
    },
    pitPop: true,
    proximaVolta: (decisao) => treino('proximaVolta', decisao),
    terminar: () => treino('terminar'),
    mudar: (volta, mudanca) => treino('mudar', volta, mudanca),
    fechar: () => treino('fechar'),
  };
}
