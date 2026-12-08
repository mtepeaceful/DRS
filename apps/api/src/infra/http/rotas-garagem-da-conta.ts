import {
  carroDentroDaRegra,
  erroSchema,
  garagemDoUsuarioSchema,
  garagemVazia,
} from '@drs/contracts';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { GaragemRepository } from '../../application/ports/garagem-repository.js';
import type { Autenticacao } from '../conta/autenticacao.js';
import { usuarioDaSessao } from '../conta/sessao.js';

interface Opcoes {
  autenticacao: Autenticacao;
  garagens: GaragemRepository;
  urlDoSite: string;
  /** Emails que podem ligar o god mode (minúsculos). */
  emailsDoGodMode?: string[];
}

const estadoDoGodMode = z.object({ pode: z.boolean(), ligado: z.boolean() });

/**
 * A garagem de quem está conectado, em /conta/garagem: fica no mesmo caminho
 * da conta para o cookie da sessão chegar pelo domínio do site.
 */
export const rotasGaragemDaConta: FastifyPluginAsyncZod<Opcoes> = async (
  app,
  { autenticacao, garagens, urlDoSite, emailsDoGodMode = [] },
) => {
  const site = new URL(urlDoSite).origin;

  /** Pode ligar o god mode: email na lista e já confirmado. */
  function podeGodMode(usuario: { email: string; emailVerified: boolean }) {
    return usuario.emailVerified && emailsDoGodMode.includes(usuario.email.toLowerCase());
  }

  function godModeDe(usuario: { email: string; emailVerified: boolean; godModeLigado?: unknown }) {
    const pode = podeGodMode(usuario);

    return { pode, ligado: pode && usuario.godModeLigado === true };
  }

  async function exigirOrigem(request: FastifyRequest, reply: FastifyReply) {
    // Escrita com cookie: só aceita pedido que venha do próprio site.
    const origem = request.headers.origin;
    if (origem !== undefined && origem !== site) {
      await reply
        .status(403)
        .send({ codigo: 'ORIGEM_RECUSADA', mensagem: 'Pedido de outro site recusado.' });
      return false;
    }

    return true;
  }

  async function exigirUsuario(request: FastifyRequest, reply: FastifyReply) {
    const usuario = await usuarioDaSessao(autenticacao, request);

    if (!usuario) {
      await reply
        .status(401)
        .send({ codigo: 'NAO_AUTENTICADO', mensagem: 'Entre na sua conta para continuar.' });
      return null;
    }

    return usuario;
  }

  app.get(
    '/conta/garagem',
    { schema: { response: { 200: garagemDoUsuarioSchema, 401: erroSchema } } },
    async (request, reply) => {
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      reply.header('cache-control', 'no-store');

      return (await garagens.buscar(usuario.id)) ?? garagemVazia();
    },
  );

  app.put(
    '/conta/garagem',
    {
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      schema: {
        body: garagemDoUsuarioSchema,
        response: {
          200: garagemDoUsuarioSchema,
          401: erroSchema,
          403: erroSchema,
          422: erroSchema,
        },
      },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      const { ligado } = godModeDe(usuario);
      const doGodMode = request.body.vagas.find((carro) => carro?.godMode);
      // Carro do god mode só entra com o god mode ligado; os que já estão guardados ficam.
      const guardada = doGodMode && !ligado ? await garagens.buscar(usuario.id) : null;
      const novoDoGodMode = request.body.vagas.find(
        (carro) =>
          carro?.godMode &&
          !ligado &&
          !guardada?.vagas.some((antigo) => JSON.stringify(antigo) === JSON.stringify(carro)),
      );
      if (novoDoGodMode) {
        return reply.status(422).send({
          codigo: 'GOD_MODE_DESLIGADO',
          mensagem: `O carro "${novoDoGodMode.nome}" foi montado no god mode, que está desligado.`,
        });
      }

      const foraDaRegra = request.body.vagas.find(
        (carro) => carro && !carro.godMode && !carroDentroDaRegra(carro),
      );
      if (foraDaRegra) {
        return reply.status(422).send({
          codigo: 'CARRO_FORA_DA_REGRA',
          mensagem: `O carro "${foraDaRegra.nome}" usa peças que a equipe não pode usar ou passa do teto de gastos.`,
        });
      }

      await garagens.guardar(usuario.id, request.body);

      return request.body;
    },
  );

  app.get(
    '/conta/god-mode',
    { schema: { response: { 200: estadoDoGodMode, 401: erroSchema } } },
    async (request, reply) => {
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      reply.header('cache-control', 'no-store');

      return godModeDe(usuario);
    },
  );

  app.put(
    '/conta/god-mode',
    {
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      schema: {
        body: z.object({ ligado: z.boolean() }),
        response: { 200: estadoDoGodMode, 401: erroSchema, 403: erroSchema },
      },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      if (!podeGodMode(usuario)) {
        return reply
          .status(403)
          .send({ codigo: 'SEM_GOD_MODE', mensagem: 'Esta conta não tem god mode.' });
      }

      const contexto = await autenticacao.$context;
      await contexto.internalAdapter.updateUser(usuario.id, {
        godModeLigado: request.body.ligado,
      });

      return { pode: true, ligado: request.body.ligado };
    },
  );
};
