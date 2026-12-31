import {
  APELIDO,
  diaDaCorrida,
  erroSchema,
  nivelDoXp,
  PERIODOS_DO_RANKING,
  perfilPublicoSchema,
  TAMANHO_DA_VITRINE,
  type VisualDoPerfilDTO,
  vitrineSchema,
} from '@drs/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { CorridaRepository } from '../../application/ports/corrida-repository.js';
import type { GaragemRepository } from '../../application/ports/garagem-repository.js';

interface Opcoes {
  garagens: GaragemRepository;
  /** Com ele, o perfil mostra pontos e as últimas corridas. */
  corridas?: CorridaRepository;
  /** Com ele, o perfil mostra o título e a borda. */
  visual?: (apelido: string) => Promise<VisualDoPerfilDTO | null>;
}

const CORRIDAS_NO_PERFIL = 10;

/** Os perfis abertos (/perfis/:apelido) e a vitrine dos carros expostos (/garagens). */
export const rotasPerfis: FastifyPluginAsyncZod<Opcoes> = async (
  app,
  { garagens, corridas, visual },
) => {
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

      // Sem guardar por tempo: a curtida tem que aparecer na hora.
      reply.header('cache-control', 'public, no-cache');

      const [deCorrida, rival, xp, doVisual] = await Promise.all([
        corridas?.perfil(request.params.apelido, CORRIDAS_NO_PERFIL),
        corridas?.rivalDoApelido(request.params.apelido).catch(() => null),
        corridas?.xpDoApelido(request.params.apelido).catch(() => null),
        visual?.(request.params.apelido).catch(() => null),
      ]);

      return {
        ...perfil,
        ...(deCorrida ? { corridas: deCorrida } : {}),
        ...(rival ? { rival } : {}),
        ...(typeof xp === 'number' ? { nivel: nivelDoXp(xp).nivel } : {}),
        ...(doVisual ? { visual: doVisual } : {}),
      };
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
          ranking: z.enum(PERIODOS_DO_RANKING).optional(),
        }),
        response: { 200: vitrineSchema },
      },
    },
    async (request, reply) => {
      const { equipe, ranking } = request.query;
      // O dia vira à meia-noite de Brasília, como no resto do jogo.
      const curtidasDesde =
        ranking === 'dia'
          ? new Date(`${diaDaCorrida(new Date())}T03:00:00Z`)
          : ranking === 'semana'
            ? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
            : undefined;
      const carros = await garagens.vitrine({
        ...(equipe ? { equipe } : {}),
        ...(curtidasDesde ? { curtidasDesde } : {}),
        limite: TAMANHO_DA_VITRINE,
      });

      reply.header('cache-control', 'public, no-cache');

      return { carros };
    },
  );
};
