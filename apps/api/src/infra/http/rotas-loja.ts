import { carteiraSchema, erroSchema, pedidoDaLojaSchema } from '@drs/contracts';
import type { FastifyReply } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { ErroDaGaragem } from '../../application/garagem/erro-da-garagem.js';
import type { Loja } from '../../application/garagem/loja.js';
import type { Autenticacao } from '../conta/autenticacao.js';
import { guardasDaConta } from '../conta/guardas.js';

interface Opcoes {
  autenticacao: Autenticacao;
  loja: Loja;
  urlDoSite: string;
  emailsDoGodMode?: string[];
}

const respostas = {
  200: carteiraSchema,
  401: erroSchema,
  403: erroSchema,
  404: erroSchema,
  409: erroSchema,
};

/** Responde o erro da loja com o status dele; outro erro segue para o tratamento geral. */
export async function responderErroDaGaragem(reply: FastifyReply, erro: unknown) {
  if (erro instanceof ErroDaGaragem) {
    return reply.status(erro.status).send({ codigo: erro.codigo, mensagem: erro.message });
  }

  throw erro;
}

/** A carteira (/conta/carteira) e a loja de peças (/conta/loja/*). */
export const rotasLoja: FastifyPluginAsyncZod<Opcoes> = async (app, { loja, ...conta }) => {
  const { godModeDe, exigirOrigem, exigirUsuario } = guardasDaConta(conta);

  app.get(
    '/conta/carteira',
    { schema: { response: { 200: carteiraSchema, 401: erroSchema } } },
    async (request, reply) => {
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      reply.header('cache-control', 'no-store');

      return { ...(await loja.carteira(usuario.id)), godMode: godModeDe(usuario).ligado };
    },
  );

  const acoes = {
    comprar: (id: string, categoria: string, peca: string, godMode: boolean) =>
      loja.comprar(id, categoria, peca, { godMode }),
    evoluir: (id: string, categoria: string, peca: string, godMode: boolean) =>
      loja.evoluir(id, categoria, peca, { godMode }),
    vender: (id: string, categoria: string, peca: string) => loja.vender(id, categoria, peca),
  };

  for (const [acao, executar] of Object.entries(acoes)) {
    app.post(
      `/conta/loja/${acao}`,
      {
        config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
        schema: { body: pedidoDaLojaSchema, response: respostas },
      },
      async (request, reply) => {
        if (!(await exigirOrigem(request, reply))) return reply;

        const usuario = await exigirUsuario(request, reply);
        if (!usuario) return reply;

        const { ligado } = godModeDe(usuario);

        try {
          const carteira = await executar(
            usuario.id,
            request.body.categoria,
            request.body.peca,
            ligado,
          );
          return { ...carteira, godMode: ligado };
        } catch (erro) {
          return responderErroDaGaragem(reply, erro);
        }
      },
    );
  }

  app.post(
    '/conta/loja/base',
    {
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      schema: { body: z.object({ equipe: z.string().max(40) }), response: respostas },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      const { ligado } = godModeDe(usuario);

      try {
        const carteira = await loja.liberarBase(usuario.id, request.body.equipe, {
          godMode: ligado,
        });
        return { ...carteira, godMode: ligado };
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );
};
