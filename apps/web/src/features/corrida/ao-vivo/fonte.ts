import {
  type CarroMontadoDTO,
  Classificacao,
  CorridaAoVivo,
  type CorridaAoVivoDTO,
  carroNaTela,
  carroParaCorrida,
  circuitoDaCorrida,
  climasDaCorrida,
  type DecisaoDaClassificacao,
  type DecisaoDaVolta,
  efeitoDaReacao,
  ESTRATEGIA_PADRAO,
  esperaDasLuzes,
  type FimDaCorridaDTO,
  type GpNaTelaDTO,
  type GridOficialDTO,
  type AcertoDoCarro,
  carroDoMontado,
  divisaoDaCategoria,
  pilotosDaLiga,
  sementeDoGridDoMes,
  juntarDecisao,
  type LargadaDTO,
  type MudancaDaVoltaDTO,
  novaSemente,
  type PedidoDaCorridaAoVivo,
  type PedidoDeLargadaDTO,
  paraLargada,
  type RespostaDaClassificacaoDTO,
  type RespostaDaReacaoDTO,
  type RespostaDaMudancaDTO,
  refazerCorridaAoVivo,
  type RespostaDaVoltaDTO,
  type RespostaDoFimDTO,
  voltasDaCorrida as voltasNaPista,
  type VoltaDaCorrida,
} from '@drs/contracts';
import { pedir } from '../../conta/api';

/**
 * O que vem antes da 1ª volta: a classificação (Q1, Q2 e Q3, com as suas
 * escolhas) e as luzes da largada. O grid e a reação mudam a largada.
 */
export interface PreparacaoDaCorrida {
  /** Tem classificação antes (o treino pode largar sem ela). */
  classificacao: boolean;
  /** Tem as luzes (false para quem volta para a sala depois da largada). */
  luzes: boolean;
  /** A sessão da vez (0 = Q1): quem volta para a sala no meio começa dela. */
  sessao: number;
  /** Na sala, o servidor dita o ritmo: ninguém pula nem pausa. */
  sincronizada: boolean;
  /** Espera a hora de escolher para a sessão `numero` (na sala, quando o servidor abre). */
  esperarADecisao(numero: number): Promise<void>;
  /** Corre a sessão com a sua escolha (null: a equipe decide). Depois do Q3 vem a nova largada. */
  classificar(
    numero: number,
    decisao: DecisaoDaClassificacao | null,
  ): Promise<RespostaDaClassificacaoDTO>;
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
  const { id, carreira, tipo, ...corrida } = largada;

  let luzes: Promise<void> | null = null;
  const preparacao: PreparacaoDaCorrida | undefined = corrida.preparacao && {
    classificacao: corrida.preparacao.classificacao,
    luzes: corrida.preparacao.luzes,
    sessao: 0,
    sincronizada: false,
    esperarADecisao: () => Promise.resolve(),
    classificar: async (_numero, decisao) => {
      const resposta = await pedir<RespostaDaClassificacaoDTO>(`/corridas/${id}/classificacao`, {
        decisao,
      });
      if (resposta.largada) corrida.voltasDaCorrida = [resposta.largada];
      return resposta;
    },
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

/** Treino sem conta: a mesma corrida, rodando aqui, sem créditos. */
export function largarNoNavegador(
  carro: CarroMontadoDTO,
  pedido: Pick<PedidoDeLargadaDTO, 'circuito' | 'tamanho' | 'pneu' | 'motor' | 'clima'> & {
    classificacao?: boolean;
    acerto?: AcertoDoCarro | undefined;
  },
  grid: GridOficialDTO,
): FonteDaCorrida | null {
  const circuito = circuitoDaCorrida(pedido.circuito);
  const meu = carroParaCorrida('voce', carro, null, ESTRATEGIA_PADRAO);
  if (!circuito || !meu) return null;

  const semente = novaSemente();
  const clima = pedido.clima ?? 'pista';
  const voltasDaCorrida = voltasNaPista(pedido.circuito, pedido.tamanho);
  const climaDaLargada = climasDaCorrida(semente, circuito, voltasDaCorrida, clima)[0] ?? 'seco';
  // Sem conta, a pessoa está no começo da escada: o grid é o da categoria do carro dela.
  const pilotos = pilotosDaLiga(
    {
      divisao: divisaoDaCategoria(carroDoMontado(carro)?.categoria ?? 'F1'),
      grid,
      sementeDoGrid: sementeDoGridDoMes(new Date()),
    },
    { circuito, semente, clima: climaDaLargada, jaNaPista: 1 },
  );
  const carros = [
    {
      ...paraLargada(meu, pedido.pneu, pedido.motor),
      ...(pedido.acerto ? { acerto: pedido.acerto } : {}),
    },
    ...pilotos.map((piloto) => piloto.carro),
  ];

  const voltas = voltasDaCorrida;
  let pedidoDoMotor: PedidoDaCorridaAoVivo = {
    semente,
    circuito,
    voltas,
    carros,
    clima,
    jogadores: [0],
  };
  let motor = new CorridaAoVivo(pedidoDoMotor);
  const largada = motor.largada();
  const comClassificacao = pedido.classificacao !== false;
  const classificacao = comClassificacao ? new Classificacao(pedidoDoMotor) : null;
  let apagouEm: number | null = null;
  let apagaram: Promise<void> | null = null;
  let reagiu = false;
  const recomecar = () => {
    motor = new CorridaAoVivo(pedidoDoMotor);
    return motor.largada();
  };
  const decisoes: DecisaoDaVolta[] = [];
  const fim = (): FimDaCorridaDTO | null => {
    if (!motor.terminou) return null;
    const posicao = motor.chegada.indexOf(0) + 1;
    return {
      id: null,
      tipo: 'treino',
      posicao,
      total: carros.length,
      venceu: posicao === 1,
      creditosGanhos: 0,
      creditos: 0,
      pontosGanhos: null,
      adversario: null,
      placar: null,
    };
  };

  const corrida: CorridaAoVivoDTO = {
    circuito: circuito.id,
    voltas,
    tempoDaVolta: circuito.tempoDaVolta,
    clima,
    carros: carros.map((item, indice) => pilotos[indice - 1]?.tela ?? carroNaTela(item, null)),
    voce: 0,
    rival: null,
    voltasDaCorrida: [largada],
    preparacao: { classificacao: comClassificacao, luzes: true },
  };

  return {
    corrida,
    preparacao: {
      classificacao: comClassificacao,
      luzes: true,
      sessao: 0,
      sincronizada: false,
      esperarADecisao: () => Promise.resolve(),
      classificar: async (_numero, decisao) => {
        if (!classificacao || classificacao.terminou) {
          throw new Error('A classificação desta corrida já acabou.');
        }
        const sessao = classificacao.proximaSessao(decisao ? new Map([[0, decisao]]) : new Map());
        if (!classificacao.terminou) return { sessao, largada: null };
        pedidoDoMotor = { ...pedidoDoMotor, grid: classificacao.grid() };
        const nova = recomecar();
        corrida.voltasDaCorrida = [nova];
        return { sessao, largada: nova };
      },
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
          pedidoDoMotor = { ...pedidoDoMotor, luzes: { reacoes: { 0: valeu } } };
          recomecar();
        }
        return {
          reacao: valeu !== null && valeu < 0 ? null : valeu,
          ...efeitoDaReacao(valeu),
        };
      },
    },
    pitPop: true,
    proximaVolta: async (decisao) => {
      decisoes.push(decisao);
      // A última volta não fecha: até ela acabar na tela ainda vale o boost nela.
      return { volta: motor.proximaVolta(new Map([[0, decisao]])), fim: null };
    },
    terminar: async () => ({ voltas: motor.terminar(), fim: fim() }),
    mudar: async (volta, mudanca) => {
      const andadas = decisoes.length;
      if (volta > andadas || volta < Math.max(1, andadas - 1)) return [];
      decisoes[volta - 1] = juntarDecisao(decisoes[volta - 1], mudanca);
      motor = refazerCorridaAoVivo(pedidoDoMotor, 0, decisoes, andadas);
      return motor.historico.slice(volta);
    },
    fechar: async () => {
      motor.terminar();
      return fim();
    },
  };
}
