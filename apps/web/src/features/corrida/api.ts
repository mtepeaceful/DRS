import {
  type AceiteDeDesafioDTO,
  type CorridaFeitaDTO,
  type DesafioDTO,
  desafioSchema,
  type PedidoDeDesafioAoPerfilDTO,
  type PedidoDeDesafioDTO,
  corridaGuardadaSchema,
  type PedidoDeCorridaValendoDTO,
  type PedidoDeTreinoDTO,
  rankingSchema,
} from '@drs/contracts';
import { queryOptions } from '@tanstack/react-query';
import { buscar } from '../../shared/api/http';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { pedir } from '../conta/api';
import { CHAVE_DA_CARTEIRA } from '../montagem/loja';

/** Uma corrida feita no servidor. O saldo da carteira já volta atualizado. */
export function useCorrer<Pedido extends object>(caminho: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (pedido: Pedido) => pedir<CorridaFeitaDTO>(caminho, pedido),
    onSuccess: ({ creditos }) =>
      queryClient.setQueryData<{ creditos: number; pontos: number } | undefined>(
        CHAVE_DA_CARTEIRA,
        (atual) => (atual ? { ...atual, creditos } : atual),
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: CHAVE_DA_CARTEIRA }),
  });
}

export function useTreino() {
  return useCorrer<PedidoDeTreinoDTO>('/corridas/treino');
}

export function useValendo() {
  return useCorrer<PedidoDeCorridaValendoDTO>('/corridas/valendo');
}

/** Uma corrida guardada, para o replay em /corrida/:id. */
export function corridaGuardada(id: string) {
  return queryOptions({
    queryKey: ['corridas', id],
    queryFn: ({ signal }) =>
      buscar(`/corridas/${encodeURIComponent(id)}`, corridaGuardadaSchema, { signal }),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export const ranking = queryOptions({
  queryKey: ['ranking'],
  queryFn: ({ signal }) => buscar('/ranking', rankingSchema, { signal }),
  staleTime: 30_000,
});

/** Desafia direto o carro exposto no perfil de alguém. */
export function useDesafioAoPerfil() {
  return useCorrer<PedidoDeDesafioAoPerfilDTO>('/desafios/perfil');
}

/** Cria um link de desafio com o carro da vaga. */
export function useCriarDesafio() {
  return useMutation({
    mutationFn: (pedido: PedidoDeDesafioDTO) => pedir<DesafioDTO>('/desafios', pedido),
  });
}

/** Um link de desafio, para a página /desafio/:codigo. */
export function desafio(codigo: string) {
  return queryOptions({
    queryKey: ['desafios', codigo],
    queryFn: ({ signal }) =>
      buscar(`/desafios/${encodeURIComponent(codigo)}`, desafioSchema, { signal }),
    retry: false,
  });
}

export function useAceitarDesafio(codigo: string) {
  return useCorrer<AceiteDeDesafioDTO>(`/desafios/${encodeURIComponent(codigo)}/aceitar`);
}
