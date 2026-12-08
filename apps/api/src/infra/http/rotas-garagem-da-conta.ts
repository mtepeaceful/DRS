import {
  carroDentroDaRegra,
  erroSchema,
  garagemDoUsuarioSchema,
  garagemVazia,
} from '@drs/contracts';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { GaragemRepository } from '../../application/ports/garagem-repository.js';
import type { Autenticacao } from '../conta/autenticacao.js';
import { usuarioDaSessao } from '../conta/sessao.js';

interface Opcoes {
  autenticacao: Autenticacao;
  garagens: GaragemRepository;
  urlDoSite: string;
}

/**
 * A garagem de quem está conectado, em /conta/garagem: fica no mesmo caminho
 * da conta para o cookie da sessão chegar pelo domínio do site.
 */
export const rotasGaragemDaConta: FastifyPluginAsyncZod<Opcoes> = async (
  app,
  { autenticacao, garagens, urlDoSite },
) => {
  const site = new URL(urlDoSite).origin;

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
      // Escrita com cookie: só aceita pedido que venha do próprio site.
      const origem = request.headers.origin;
      if (origem !== undefined && origem !== site) {
        return reply
          .status(403)
          .send({ codigo: 'ORIGEM_RECUSADA', mensagem: 'Pedido de outro site recusado.' });
      }

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      const foraDaRegra = request.body.vagas.find((carro) => carro && !carroDentroDaRegra(carro));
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
};
