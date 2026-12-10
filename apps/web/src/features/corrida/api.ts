import type { CorridaFeitaDTO, PedidoDeTreinoDTO } from '@drs/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { pedir } from '../conta/api';
import { CHAVE_DA_CARTEIRA } from '../montagem/loja';

/** Uma corrida feita no servidor. O saldo da carteira já volta atualizado. */
export function useCorrer<Pedido extends object>(caminho: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (pedido: Pedido) => pedir<CorridaFeitaDTO>(caminho, pedido),
    onSuccess: ({ creditos }) =>
      queryClient.setQueryData<{ creditos: number } | undefined>(CHAVE_DA_CARTEIRA, (atual) =>
        atual ? { ...atual, creditos } : atual,
      ),
  });
}

export function useTreino() {
  return useCorrer<PedidoDeTreinoDTO>('/corridas/treino');
}
