import { equipeSchema } from '@drs/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { ListarEquipes } from '../../application/equipes/listar-equipes.js';

export interface CasosDeUsoDeEquipes {
  listar: ListarEquipes;
}

export const rotasEquipes: FastifyPluginAsyncZod<CasosDeUsoDeEquipes> = async (app, casos) => {
  app.get('/', { schema: { response: { 200: z.array(equipeSchema) } } }, () =>
    casos.listar.executar(),
  );
};
