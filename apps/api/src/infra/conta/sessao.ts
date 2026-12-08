import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyRequest } from 'fastify';
import type { Autenticacao } from './autenticacao.js';

/** O usuário da sessão do pedido (cookie da conta), ou null. */
export async function usuarioDaSessao(autenticacao: Autenticacao, request: FastifyRequest) {
  const sessao = await autenticacao.api.getSession({ headers: fromNodeHeaders(request.headers) });

  return sessao?.user ?? null;
}
