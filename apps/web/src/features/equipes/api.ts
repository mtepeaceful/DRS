import { equipeSchema } from '@drs/contracts';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { buscar } from '../../shared/api/http';

const chave = ['equipes'] as const;

export const listaDeEquipes = queryOptions({
  queryKey: chave,
  queryFn: ({ signal }) => buscar('/equipes', z.array(equipeSchema), { signal }),
});
