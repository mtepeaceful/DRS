import {
  type CarroMontadoDTO,
  CorridaAoVivo,
  type CorridaAoVivoDTO,
  carroOficial,
  carroParaCorrida,
  circuitoDaCorrida,
  type DecisaoDaVolta,
  ESTRATEGIA_PADRAO,
  type FimDaCorridaDTO,
  type LargadaDTO,
  novaSemente,
  type PedidoDeLargadaDTO,
  paraLargada,
  pneuDeLargada,
  REGRAS_DAS_EQUIPES,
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
}

/** Larga no servidor: a semente fica lá, e as voltas chegam uma a uma. */
export async function largarNoServidor(pedido: PedidoDeLargadaDTO): Promise<FonteDaCorrida> {
  const largada = await pedir<LargadaDTO>('/corridas', pedido);
  const { id, ...corrida } = largada;

  return {
    corrida,
    proximaVolta: (decisao) => pedir<RespostaDaVoltaDTO>(`/corridas/${id}/volta`, { decisao }),
    terminar: () => pedir<RespostaDoFimDTO>(`/corridas/${id}/fim`, {}),
  };
}

/** Treino sem conta: a mesma corrida, rodando aqui, sem créditos. */
export function largarNoNavegador(
  carro: CarroMontadoDTO,
  pedido: Pick<PedidoDeLargadaDTO, 'circuito' | 'tamanho' | 'pneu' | 'motor'>,
): FonteDaCorrida | null {
  const circuito = circuitoDaCorrida(pedido.circuito);
  const meu = carroParaCorrida('voce', carro, null, ESTRATEGIA_PADRAO);
  if (!circuito || !meu) return null;

  const semente = novaSemente();
  const carros = [paraLargada(meu, pedido.pneu, pedido.motor)];
  for (const equipe of REGRAS_DAS_EQUIPES) {
    const oficial = carroOficial(equipe.id, ESTRATEGIA_PADRAO);
    if (oficial) carros.push(paraLargada(oficial, pneuDeLargada(semente, carros.length), 'normal'));
  }

  const voltas = TAMANHOS_DA_CORRIDA[pedido.tamanho];
  const motor = new CorridaAoVivo({ semente, circuito, voltas, carros });
  const largada = motor.largada();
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
      carros: carros.map(({ id, nome, equipe }) => ({ id, nome, equipe, dono: null })),
      voce: 0,
      rival: null,
      voltasDaCorrida: [largada],
    },
    proximaVolta: async (decisao) => ({
      volta: motor.proximaVolta(new Map([[0, decisao]])),
      fim: fim(),
    }),
    terminar: async () => ({ voltas: motor.terminar(), fim: fim() }),
  };
}
