import { corridaFeitaSchema, erroSchema, pedidoDeTreinoSchema } from '@drs/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { Corridas } from '../../application/corrida/corridas.js';
import type { Autenticacao } from '../conta/autenticacao.js';
import { guardasDaConta } from '../conta/guardas.js';
import { responderErroDaGaragem } from './rotas-loja.js';

interface Opcoes {
  autenticacao: Autenticacao;
  corridas: Corridas;
  urlDoSite: string;
  emailsDoGodMode?: string[];
}

export const respostasDaCorrida = {
  200: corridaFeitaSchema,
  401: erroSchema,
  403: erroSchema,
  404: erroSchema,
  422: erroSchema,
  429: erroSchema,
};

/** As corridas de quem entrou (/conta/corridas/*). */
export const rotasCorridas: FastifyPluginAsyncZod<Opcoes> = async (app, { corridas, ...conta }) => {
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
};
