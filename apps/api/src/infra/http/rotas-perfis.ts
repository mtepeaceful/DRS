import {
  APELIDO,
  erroSchema,
  perfilPublicoSchema,
  TAMANHO_DA_VITRINE,
  vitrineSchema,
} from '@drs/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { GaragemRepository } from '../../application/ports/garagem-repository.js';

interface Opcoes {
  garagens: GaragemRepository;
}

/** Os perfis abertos (/perfis/:apelido) e a vitrine dos carros expostos (/garagens). */
export const rotasPerfis: FastifyPluginAsyncZod<Opcoes> = async (app, { garagens }) => {
  app.get(
    '/perfis/:apelido',
    {
      schema: {
        params: z.object({
          apelido: z.string().min(APELIDO.minimo).max(APELIDO.maximo).regex(APELIDO.formato),
        }),
        response: { 200: perfilPublicoSchema, 404: erroSchema },
      },
    },
    async (request, reply) => {
      const perfil = await garagens.perfil(request.params.apelido);

      if (!perfil) {
        return reply
          .status(404)
          .send({ codigo: 'PERFIL_NAO_ENCONTRADO', mensagem: 'Ninguém usa esse apelido.' });
      }

      reply.header('cache-control', 'public, max-age=30');

      return perfil;
    },
  );

  app.get(
    '/garagens',
    {
      schema: {
        querystring: z.object({
          equipe: z
            .string()
            .regex(/^[a-z0-9-]{1,40}$/)
            .optional(),
        }),
        response: { 200: vitrineSchema },
      },
    },
    async (request, reply) => {
      const { equipe } = request.query;
      const carros = await garagens.vitrine({
        ...(equipe ? { equipe } : {}),
        limite: TAMANHO_DA_VITRINE,
      });

      reply.header('cache-control', 'public, max-age=30');

      return { carros };
    },
  );
};
