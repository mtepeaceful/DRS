import { comoFoiSchema, erroSchema } from '@drs/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { ConsultarComoFoi } from '../../application/como-foi/consultar-como-foi.js';

export const rotasComoFoi: FastifyPluginAsyncZod<{ comoFoi: ConsultarComoFoi }> = async (
  app,
  { comoFoi },
) => {
  app.get(
    '/:ano/:rodada/como-foi',
    {
      schema: {
        params: z.object({
          ano: z.coerce.number().int().min(1950).max(2100),
          rodada: z.coerce.number().int().min(1).max(40),
        }),
        response: { 200: comoFoiSchema, 404: erroSchema },
      },
    },
    async (request, reply) => {
      const { ano, rodada } = request.params;
      const resposta = await comoFoi.consultar(ano, rodada, new Date());
      reply.header(
        'cache-control',
        resposta.situacao === 'pronta' ? 'public, max-age=3600' : 'no-store',
      );

      return resposta;
    },
  );
};
