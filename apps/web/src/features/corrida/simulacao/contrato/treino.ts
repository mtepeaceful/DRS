import type { PedidoAoTreino, Treino } from '../nucleo/treino';

export interface MensagemAoTreino {
  id: number;
  pedido: PedidoAoTreino;
  dados: readonly unknown[];
}
export type MensagemDoTreino =
  | { id: number; valor: unknown }
  /** O pedido não valia (a classificação já acabou, por exemplo). */
  | { id: number; erro: string };

export function responder(treino: Treino, { id, pedido, dados }: MensagemAoTreino) {
  try {
    const fazer = treino[pedido] as (...dados: readonly unknown[]) => unknown;
    return { id, valor: fazer.apply(treino, [...dados]) } satisfies MensagemDoTreino;
  } catch (falha) {
    return {
      id,
      erro: falha instanceof Error ? falha.message : String(falha),
    } satisfies MensagemDoTreino;
  }
}
