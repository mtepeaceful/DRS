import {
  carteiraSchema,
  cartasDoAmigoSchema,
  erroSchema,
  pedidoDeTrocaSchema,
  trocasSchema,
} from '@drs/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { carteiraParaTela } from '../../application/garagem/loja.js';
import type { Trocas } from '../../application/garagem/trocas.js';
import type { Autenticacao } from '../conta/autenticacao.js';
import { guardasDaConta } from '../conta/guardas.js';
import { responderErroDaGaragem } from './rotas-loja.js';

interface Opcoes {
  autenticacao: Autenticacao;
  trocas: Trocas;
  urlDoSite: string;
  emailsDoGodMode?: string[];
}

const erros = { 401: erroSchema, 403: erroSchema, 404: erroSchema, 409: erroSchema };
const porMinuto = (max: number) => ({ rateLimit: { max, timeWindow: '1 minute' } });
const comId = z.object({ id: z.uuid() });

/** As trocas de cartas entre amigos (/conta/trocas). */
export const rotasTrocas: FastifyPluginAsyncZod<Opcoes> = async (app, { trocas, ...conta }) => {
  const { godModeDe, exigirOrigem, exigirUsuario } = guardasDaConta(conta);

  app.get(
    '/conta/trocas',
    { schema: { response: { 200: trocasSchema, 401: erroSchema } } },
    async (request, reply) => {
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      reply.header('cache-control', 'no-store');
      return trocas.listar(usuario.id);
    },
  );

  app.get(
    '/conta/trocas/amigo/:apelido',
    {
      config: porMinuto(30),
      schema: {
        params: pedidoDeTrocaSchema.pick({ apelido: true }),
        response: { 200: cartasDoAmigoSchema, ...erros },
      },
    },
    async (request, reply) => {
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      reply.header('cache-control', 'no-store');
      try {
        return await trocas.doAmigo(usuario.id, request.params.apelido);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.post(
    '/conta/trocas',
    {
      config: porMinuto(20),
      schema: { body: pedidoDeTrocaSchema, response: { 200: trocasSchema, ...erros } },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        await trocas.convidar(usuario.id, request.body);
        return await trocas.listar(usuario.id);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.post(
    '/conta/trocas/:id/aceitar',
    {
      config: porMinuto(30),
      schema: { params: comId, response: { 200: carteiraSchema, ...erros } },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        const carteira = await trocas.aceitar(usuario.id, request.params.id);
        return { ...carteiraParaTela(carteira), godMode: godModeDe(usuario).ligado };
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.post(
    '/conta/trocas/:id/recusar',
    {
      config: porMinuto(30),
      schema: { params: comId, response: { 200: trocasSchema, ...erros } },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        await trocas.recusar(usuario.id, request.params.id);
        return await trocas.listar(usuario.id);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );
};
