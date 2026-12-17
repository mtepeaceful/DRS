import type { CarteiraDTO, PedidoDaLojaDTO, Raridade, RespostaDaAberturaDTO } from '@drs/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { pedir } from '../conta/api';
import { CHAVE_DA_CARTEIRA } from '../montagem/loja';

/** Abrir baús, forjar, escolher a raridade que corre e (god mode) ganhar baús de teste. */
export function useOficina() {
  const queryClient = useQueryClient();
  const aoMudar = (carteira: CarteiraDTO) => queryClient.setQueryData(CHAVE_DA_CARTEIRA, carteira);

  const abrir = useMutation({
    mutationFn: () => pedir<RespostaDaAberturaDTO>('/oficina/abrir', {}),
    onSuccess: ({ carteira }) => aoMudar(carteira),
  });
  const forjar = useMutation({
    mutationFn: (pedido: PedidoDaLojaDTO) => pedir<CarteiraDTO>('/oficina/forjar', pedido),
    onSuccess: aoMudar,
  });
  const usar = useMutation({
    mutationFn: (pedido: PedidoDaLojaDTO & { raridade: Raridade }) =>
      pedir<CarteiraDTO>('/oficina/usar', pedido),
    onSuccess: aoMudar,
  });
  const bausDeTeste = useMutation({
    mutationFn: () => pedir<CarteiraDTO>('/oficina/baus-de-teste', {}),
    onSuccess: aoMudar,
  });

  return { abrir, forjar, usar, bausDeTeste };
}
