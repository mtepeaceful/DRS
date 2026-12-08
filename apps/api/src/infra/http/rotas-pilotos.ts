import {
  carreiraSchema,
  erroSchema,
  listarPilotosQuerySchema,
  paginaDePilotosSchema,
  pilotoSchema,
} from '@drs/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { ConsultarCarreira } from '../../application/pilotos/consultar-carreira.js';
import type { ListarPilotos } from '../../application/pilotos/listar-pilotos.js';
import type { ObterPiloto } from '../../application/pilotos/obter-piloto.js';
import { apresentarPaginaDePilotos, apresentarPiloto } from './apresentadores.js';

export interface CasosDeUsoDePilotos {
  listar: ListarPilotos;
  obter: ObterPiloto;
  carreira: ConsultarCarreira;
}

const parametros = z.object({ id: z.uuid() });

export const rotasPilotos: FastifyPluginAsyncZod<CasosDeUsoDePilotos> = async (app, casos) => {
  app.get(
    '/',
    {
      schema: {
        querystring: listarPilotosQuerySchema,
        response: { 200: paginaDePilotosSchema },
      },
    },
    async (request) => apresentarPaginaDePilotos(await casos.listar.executar(request.query)),
  );

  app.get(
    '/:id/carreira',
    { schema: { params: parametros, response: { 200: carreiraSchema, 404: erroSchema } } },
    async (request, reply) => {
      reply.header('cache-control', 'public, max-age=3600');

      return casos.carreira.executar(request.params.id);
    },
  );

  app.get(
    '/:id',
    {
      schema: {
        params: parametros,
        response: { 200: pilotoSchema, 404: erroSchema },
      },
    },
    async (request) => apresentarPiloto(await casos.obter.executar(request.params.id)),
  );
};
