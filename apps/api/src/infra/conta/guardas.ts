import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Autenticacao } from './autenticacao.js';
import { usuarioDaSessao } from './sessao.js';

interface Opcoes {
  autenticacao: Autenticacao;
  urlDoSite: string;
  /** Emails que podem ligar o god mode (minúsculos). */
  emailsDoGodMode?: string[];
}

type UsuarioDaSessao = NonNullable<Awaited<ReturnType<typeof usuarioDaSessao>>>;

/** O que as rotas da conta conferem antes de atender: origem, sessão e god mode. */
export function guardasDaConta({ autenticacao, urlDoSite, emailsDoGodMode = [] }: Opcoes) {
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
    // Escrita com cookie: só aceita pedido que venha do próprio site. Sem o
    // Origin, vale o Sec-Fetch-Site do navegador; sem nenhum dos dois, recusa.
    const origem = request.headers.origin;
    const mesmoSite =
      origem === undefined ? request.headers['sec-fetch-site'] === 'same-origin' : origem === site;
    if (!mesmoSite) {
      await reply
        .status(403)
        .send({ codigo: 'ORIGEM_RECUSADA', mensagem: 'Pedido de outro site recusado.' });
      return false;
    }

    return true;
  }

  async function exigirUsuario(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<UsuarioDaSessao | null> {
    const usuario = await usuarioDaSessao(autenticacao, request);

    if (!usuario) {
      await reply
        .status(401)
        .send({ codigo: 'NAO_AUTENTICADO', mensagem: 'Entre na sua conta para continuar.' });
      return null;
    }

    return usuario;
  }

  return { podeGodMode, godModeDe, exigirOrigem, exigirUsuario };
}
