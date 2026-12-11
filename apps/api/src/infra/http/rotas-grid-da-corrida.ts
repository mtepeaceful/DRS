import { gridOficialSchema } from '@drs/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { GridDaCorrida } from '../../application/corrida/grid-da-corrida.js';

/** O grid oficial da corrida da garagem (/corridas/grid): pilotos, carros e notas. */
export const rotasGridDaCorrida: FastifyPluginAsyncZod<{ grid: GridDaCorrida }> = async (
  app,
  { grid },
) => {
  app.get(
    '/corridas/grid',
    { schema: { response: { 200: gridOficialSchema } } },
    async (_request, reply) => {
      reply.header('cache-control', 'public, max-age=600');
      return grid.atual();
    },
  );
};
