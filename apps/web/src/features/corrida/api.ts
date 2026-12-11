import {
  type PedidoDeSalaDTO,
  type SalaCriadaDTO,
  type DesafioDTO,
  desafioSchema,
  type FimDaCorridaDTO,
  type PedidoDeDesafioDTO,
  corridaGuardadaSchema,
  gridDeReserva,
  gridOficialSchema,
  rankingSchema,
} from '@drs/contracts';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { buscar } from '../../shared/api/http';
import { pedir } from '../conta/api';
import { CHAVE_DA_CARTEIRA } from '../montagem/loja';

/** Quando a corrida no servidor termina, o saldo que veio no resultado já vale para a carteira. */
export function useAtualizarCarteira() {
  const queryClient = useQueryClient();

  return useCallback(
    (fim: FimDaCorridaDTO | null) => {
      if (!fim) return;
      queryClient.setQueryData<{ creditos: number; pontos: number } | undefined>(
        CHAVE_DA_CARTEIRA,
        (atual) => (atual ? { ...atual, creditos: fim.creditos } : atual),
      );
      void queryClient.invalidateQueries({ queryKey: CHAVE_DA_CARTEIRA });
    },
    [queryClient],
  );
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

/** Cria um link de desafio com o carro da vaga. */
export function useCriarDesafio() {
  return useMutation({
    mutationFn: (pedido: PedidoDeDesafioDTO) => pedir<DesafioDTO>('/desafios', pedido),
  });
}

/** Cria uma sala ao vivo (quem cria é o anfitrião). */
export function useCriarSala() {
  return useMutation({
    mutationFn: (pedido: PedidoDeSalaDTO) => pedir<SalaCriadaDTO>('/salas', pedido),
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

/**
 * O grid oficial da corrida (os 22 pilotos e as notas). Se a API não
 * responder, vale a reserva: a corrida de treino nunca fica sem grid.
 */
export const gridDaCorrida = queryOptions({
  queryKey: ['corridas', 'grid'],
  queryFn: ({ signal }) =>
    buscar('/corridas/grid', gridOficialSchema, { signal }).catch(() => gridDeReserva()),
  staleTime: 10 * 60_000,
});
