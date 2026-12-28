import {
  campeoesDaCarreiraSchema,
  type CarreiraDoJogoDTO,
  type DesafioDaSemanaDTO,
  type JornadaDTO,
  type PedidoDeCarreiraDTO,
  type PedidoDeSalaDTO,
  type ProgressoDTO,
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
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { buscar } from '../../shared/api/http';
import { pedir } from '../conta/api';
import { CHAVE_DA_CARTEIRA, CHAVE_DO_DIARIO } from '../montagem/loja';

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
      void queryClient.invalidateQueries({ queryKey: CHAVE_DO_DIARIO });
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

const CHAVE_DA_SEMANA = ['conta', 'semana'];
const CHAVE_DA_CARREIRA = ['conta', 'carreira'];

/** O desafio da semana: pista, clima, as suas tentativas e o ranking. */
export function useDesafioDaSemana(conectado: boolean) {
  return useQuery({
    queryKey: CHAVE_DA_SEMANA,
    queryFn: () => pedir<DesafioDaSemanaDTO>('/semana'),
    enabled: conectado,
    staleTime: 15_000,
    retry: false,
  });
}

/** A carreira em andamento (ou a última, se acabou); null quando nunca começou. */
export function useCarreira(conectado: boolean) {
  return useQuery({
    queryKey: CHAVE_DA_CARREIRA,
    queryFn: async () =>
      (await pedir<{ carreira: CarreiraDoJogoDTO | null }>('/carreira')).carreira,
    enabled: conectado,
    staleTime: 15_000,
    retry: false,
  });
}

const CHAVE_DO_PROGRESSO = ['conta', 'progresso'] as const;

/** O nível, a sequência de dias e as missões do dia (só com conta). */
export function useProgresso(conectado: boolean) {
  return useQuery({
    queryKey: CHAVE_DO_PROGRESSO,
    queryFn: () => pedir<ProgressoDTO>('/progresso'),
    enabled: conectado,
    staleTime: 15_000,
    retry: false,
  });
}

/** Começa uma carreira com o carro da vaga (recomecar abandona a que estiver em andamento). */
export function useCriarCarreira() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (pedido: PedidoDeCarreiraDTO) => pedir<CarreiraDoJogoDTO>('/carreira', pedido),
    onSuccess: (carreira) => queryClient.setQueryData(CHAVE_DA_CARREIRA, carreira),
  });
}

const CHAVE_DA_JORNADA = ['conta', 'jornada'] as const;

/** A jornada: divisão liberada, maestria das peças, contratos e o rival do mês. */
export function useJornada(conectado: boolean) {
  return useQuery({
    queryKey: CHAVE_DA_JORNADA,
    queryFn: () => pedir<JornadaDTO>('/jornada'),
    enabled: conectado,
    staleTime: 15_000,
    retry: false,
  });
}

/** Troca um contrato por outro (uma vez por dia). */
export function useTrocarContrato() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => pedir<JornadaDTO>('/contratos/trocar', { id }),
    onSuccess: (jornada) => queryClient.setQueryData(CHAVE_DA_JORNADA, jornada),
  });
}

/** Escolhe um amigo como rival do mês (vazio: volta para o piloto do grid). */
export function useEscolherRival() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (apelido: string) => pedir<JornadaDTO>('/rival', { apelido }),
    onSuccess: (jornada) => queryClient.setQueryData(CHAVE_DA_JORNADA, jornada),
  });
}

/** Depois de uma corrida da semana ou da carreira, as listas mudam. */
export function useAtualizarTemporada() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: CHAVE_DA_SEMANA });
    void queryClient.invalidateQueries({ queryKey: CHAVE_DA_CARREIRA });
    void queryClient.invalidateQueries({ queryKey: CHAVE_DO_PROGRESSO });
    void queryClient.invalidateQueries({ queryKey: CHAVE_DA_JORNADA });
    void queryClient.invalidateQueries({ queryKey: ['carreira', 'campeoes'] });
  }, [queryClient]);
}

/** Os campeões das carreiras (público). */
export const campeoesDaCarreira = queryOptions({
  queryKey: ['carreira', 'campeoes'],
  queryFn: ({ signal }) => buscar('/carreira/campeoes', campeoesDaCarreiraSchema, { signal }),
  staleTime: 60_000,
});
