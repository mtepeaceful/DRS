import {
  comoFoiSchema,
  historiaDosCampeoesSchema,
  recordesSchema,
  temporadaHistoricaSchema,
} from '@drs/contracts';
import { queryOptions } from '@tanstack/react-query';
import { buscar } from '../../shared/api/http';

const DEZ_SEGUNDOS = 10_000;

export const campeoesDaHistoria = queryOptions({
  queryKey: ['historia', 'campeoes'],
  queryFn: ({ signal }) => buscar('/historia/campeoes', historiaDosCampeoesSchema, { signal }),
  staleTime: 60 * 60_000,
  refetchInterval: (consulta) => ((consulta.state.data?.faltando ?? 0) > 0 ? DEZ_SEGUNDOS : false),
});

export function temporadaHistorica(ano: string) {
  return queryOptions({
    queryKey: ['historia', 'temporada', ano],
    queryFn: ({ signal }) =>
      buscar(`/historia/${encodeURIComponent(ano)}`, temporadaHistoricaSchema, { signal }),
    staleTime: 24 * 60 * 60_000,
  });
}

export const recordesDaHistoria = queryOptions({
  queryKey: ['historia', 'recordes'],
  queryFn: ({ signal }) => buscar('/historia/recordes', recordesSchema, { signal }),
  staleTime: 24 * 60 * 60_000,
});

const CINCO_SEGUNDOS = 5_000;

/** Enquanto a API importa a corrida, a página pergunta de novo a cada 5 segundos. */
export function comoFoiACorrida(ano: number, rodada: number) {
  return queryOptions({
    queryKey: ['historia', 'como-foi', ano, rodada],
    queryFn: ({ signal }) =>
      buscar(`/historia/${ano}/${rodada}/como-foi`, comoFoiSchema, { signal }),
    staleTime: (consulta) => (consulta.state.data?.situacao === 'pronta' ? 60 * 60_000 : 0),
    refetchInterval: (consulta) =>
      consulta.state.data?.situacao === 'importando' ? CINCO_SEGUNDOS : false,
  });
}
