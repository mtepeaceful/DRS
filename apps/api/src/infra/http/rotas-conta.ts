import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import type { Autenticacao } from '../conta/autenticacao.js';
import { CABECALHO_DO_IP } from './proxies-confiaveis.js';

/**
 * A conta (cadastro, entrar, sair, trocar a senha) é atendida pela biblioteca
 * de login. O site chama /api/conta/... no próprio domínio, e o Render
 * repassa para esta API sem o /api: aqui o pedido vira um Request da web.
 */
function pedidoDaWeb(request: FastifyRequest, urlDoSite: string) {
  const headers = new Headers();

  for (const [nome, valor] of Object.entries(request.headers)) {
    if (valor !== undefined && nome !== CABECALHO_DO_IP) {
      headers.set(nome, Array.isArray(valor) ? valor.join(', ') : valor);
    }
  }

  // O IP do visitante, resolvido pelo Fastify só com os proxies confiáveis.
  headers.set(CABECALHO_DO_IP, request.ip);

  const temCorpo = request.method !== 'GET' && request.method !== 'HEAD';

  return new Request(new URL(`/api${request.url}`, urlDoSite), {
    method: request.method,
    headers,
    body: temCorpo && request.body !== undefined ? JSON.stringify(request.body) : null,
  });
}

export const rotasConta: FastifyPluginAsync<{
  autenticacao: Autenticacao;
  urlDoSite: string;
}> = async (app, { autenticacao, urlDoSite }) => {
  app.route({
    method: ['GET', 'POST'],
    url: '/conta/*',
    // A biblioteca tem os próprios limites por rota (5 tentativas de entrar por minuto).
    config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
    handler: async (request, reply) => {
      const resposta = await autenticacao.handler(pedidoDaWeb(request, urlDoSite));

      reply.status(resposta.status);
      resposta.headers.forEach((valor, nome) => {
        if (nome !== 'set-cookie' && nome !== 'content-length') {
          reply.header(nome, valor);
        }
      });

      const cookies = resposta.headers.getSetCookie();

      if (cookies.length > 0) {
        reply.header('set-cookie', cookies);
      }

      reply.header('cache-control', 'no-store');

      return reply.send(resposta.body ? await resposta.text() : null);
    },
  });
};
