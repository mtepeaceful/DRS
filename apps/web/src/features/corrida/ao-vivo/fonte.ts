import {
  type CarroMontadoDTO,
  CorridaAoVivo,
  type CorridaAoVivoDTO,
  carroNaTela,
  carroParaCorrida,
  carrosOficiais,
  circuitoDaCorrida,
  climasDaCorrida,
  type DecisaoDaVolta,
  ESTRATEGIA_PADRAO,
  type FimDaCorridaDTO,
  type GridOficialDTO,
  juntarDecisao,
  type LargadaDTO,
  type MudancaDaVoltaDTO,
  novaSemente,
  type PedidoDeLargadaDTO,
  paraLargada,
  type RespostaDaMudancaDTO,
  refazerCorridaAoVivo,
  type RespostaDaVoltaDTO,
  type RespostaDoFimDTO,
  TAMANHOS_DA_CORRIDA,
  type VoltaDaCorrida,
} from '@drs/contracts';
import { pedir } from '../../conta/api';

/**
 * De onde vêm as voltas da corrida ao vivo: do servidor (com conta, valendo
 * créditos) ou do próprio navegador (treino sem conta).
 */
export interface FonteDaCorrida {
  corrida: CorridaAoVivoDTO;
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
}

/** Larga no servidor: a semente fica lá, e as voltas chegam uma a uma. */
export async function largarNoServidor(pedido: PedidoDeLargadaDTO): Promise<FonteDaCorrida> {
  const largada = await pedir<LargadaDTO>('/corridas', pedido);
  const { id, ...corrida } = largada;

  return {
    corrida,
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
  pedido: Pick<PedidoDeLargadaDTO, 'circuito' | 'tamanho' | 'pneu' | 'motor' | 'clima'>,
  grid: GridOficialDTO,
): FonteDaCorrida | null {
  const circuito = circuitoDaCorrida(pedido.circuito);
  const meu = carroParaCorrida('voce', carro, null, ESTRATEGIA_PADRAO);
  if (!circuito || !meu) return null;

  const semente = novaSemente();
  const clima = pedido.clima ?? 'pista';
  const voltasDaCorrida = TAMANHOS_DA_CORRIDA[pedido.tamanho];
  const climaDaLargada = climasDaCorrida(semente, circuito, voltasDaCorrida, clima)[0] ?? 'seco';
  const carros = [
    paraLargada(meu, pedido.pneu, pedido.motor),
    ...carrosOficiais(grid, circuito, semente, climaDaLargada, 1),
  ];

  const voltas = voltasDaCorrida;
  const pedidoDoMotor = { semente, circuito, voltas, carros, clima };
  let motor = new CorridaAoVivo(pedidoDoMotor);
  const largada = motor.largada();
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

  return {
    corrida: {
      circuito: circuito.id,
      voltas,
      tempoDaVolta: circuito.tempoDaVolta,
      clima,
      carros: carros.map((item) => carroNaTela(item, null)),
      voce: 0,
      rival: null,
      voltasDaCorrida: [largada],
    },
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
