import { fichaDaEquipeSchema, resumoDaEquipeSchema } from '@drs/contracts';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { buscar } from '../../shared/api/http';
import type { Idioma } from '../../shared/i18n/idioma';

const UMA_HORA = 60 * 60_000;

export const equipesDaHistoria = queryOptions({
  queryKey: ['dicionario', 'equipes'],
  queryFn: ({ signal }) => buscar('/historia/equipes', z.array(resumoDaEquipeSchema), { signal }),
  staleTime: UMA_HORA,
});

export function fichaDaEquipe(id: string, idioma: Idioma) {
  return queryOptions({
    queryKey: ['dicionario', 'equipes', id, idioma],
    queryFn: ({ signal }) =>
      buscar(`/historia/equipes/${encodeURIComponent(id)}?lang=${idioma}`, fichaDaEquipeSchema, {
        signal,
      }),
    staleTime: UMA_HORA,
  });
}
