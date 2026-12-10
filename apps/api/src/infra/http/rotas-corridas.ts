import {
  aceiteDeDesafioSchema,
  corridaFeitaSchema,
  desafioSchema,
  pedidoDeDesafioAoPerfilSchema,
  pedidoDeDesafioSchema,
  corridaGuardadaSchema,
  erroSchema,
  pedidoDeCorridaValendoSchema,
  pedidoDeTreinoSchema,
  rankingSchema,
  TAMANHO_DO_RANKING,
} from '@drs/contracts';
import { z } from 'zod';
import type { CorridaRepository } from '../../application/ports/corrida-repository.js';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { Corridas } from '../../application/corrida/corridas.js';
import type { Autenticacao } from '../conta/autenticacao.js';
import { guardasDaConta } from '../conta/guardas.js';
import { responderErroDaGaragem } from './rotas-loja.js';

interface Opcoes {
  autenticacao: Autenticacao;
  corridas: Corridas;
  /** Sem ele, não há ranking nem corridas guardadas. */
  ranking?: CorridaRepository;
  urlDoSite: string;
  emailsDoGodMode?: string[];
}

export const respostasDaCorrida = {
  200: corridaFeitaSchema,
  401: erroSchema,
  403: erroSchema,
  404: erroSchema,
  409: erroSchema,
  422: erroSchema,
  429: erroSchema,
};

/**
 * As corridas de quem entrou (/conta/corridas/*), o replay das corridas
 * guardadas (/corridas/:id), o ranking (/ranking) e os desafios de amigo
 * (/conta/desafios/* e /desafios/:codigo).
 */
export const rotasCorridas: FastifyPluginAsyncZod<Opcoes> = async (
  app,
  { corridas, ranking, ...conta },
) => {
  const { exigirOrigem, exigirUsuario } = guardasDaConta(conta);

  app.post(
    '/conta/corridas/treino',
    {
      config: { rateLimit: { max: 12, timeWindow: '1 minute' } },
      schema: { body: pedidoDeTreinoSchema, response: respostasDaCorrida },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.treino(usuario.id, request.body);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  if (!ranking) {
    return;
  }

  app.post(
    '/conta/corridas/valendo',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: { body: pedidoDeCorridaValendoSchema, response: respostasDaCorrida },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.valendo(usuario.id, request.body);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.get(
    '/corridas/:id',
    {
      schema: {
        params: z.object({ id: z.uuid() }),
        response: { 200: corridaGuardadaSchema, 404: erroSchema },
      },
    },
    async (request, reply) => {
      const corrida = await corridas.replay(request.params.id);

      if (!corrida) {
        return reply
          .status(404)
          .send({ codigo: 'CORRIDA_NAO_ENCONTRADA', mensagem: 'Essa corrida não existe.' });
      }

      reply.header('cache-control', 'public, max-age=3600');

      return corrida;
    },
  );

  app.get('/ranking', { schema: { response: { 200: rankingSchema } } }, async (_request, reply) => {
    reply.header('cache-control', 'public, max-age=30');

    return { pilotos: await ranking.ranking(TAMANHO_DO_RANKING) };
  });

  app.post(
    '/conta/desafios/perfil',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: { body: pedidoDeDesafioAoPerfilSchema, response: respostasDaCorrida },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.desafiarPerfil(usuario.id, request.body);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.post(
    '/conta/desafios',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: {
        body: pedidoDeDesafioSchema,
        response: { ...respostasDaCorrida, 200: desafioSchema },
      },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.criarDesafio(usuario.id, request.body);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  const codigoDoDesafio = z.object({ codigo: z.string().max(16) });

  app.get(
    '/desafios/:codigo',
    { schema: { params: codigoDoDesafio, response: { 200: desafioSchema, 404: erroSchema } } },
    async (request, reply) => {
      const desafio = await corridas.desafio(request.params.codigo);

      if (!desafio) {
        return reply.status(404).send({
          codigo: 'DESAFIO_EXPIRADO',
          mensagem: 'Esse link de desafio não existe ou já expirou.',
        });
      }

      return desafio;
    },
  );

  app.post(
    '/conta/desafios/:codigo/aceitar',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: {
        params: codigoDoDesafio,
        body: aceiteDeDesafioSchema,
        response: respostasDaCorrida,
      },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.aceitarDesafio(usuario.id, request.params.codigo, request.body);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );
};
