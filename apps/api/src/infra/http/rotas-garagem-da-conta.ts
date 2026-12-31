import {
  carroDentroDaRegra,
  curtidaSchema,
  erroSchema,
  minhasCurtidasSchema,
  pedidoDeCurtidaSchema,
  completarVagas,
  garagemDoUsuarioSchema,
  garagemVazia,
} from '@drs/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { GaragemRepository } from '../../application/ports/garagem-repository.js';
import type { Autenticacao } from '../conta/autenticacao.js';
import { guardasDaConta } from '../conta/guardas.js';
import type { Loja } from '../../application/garagem/loja.js';
import { ErroDaGaragem } from '../../application/garagem/erro-da-garagem.js';

interface Opcoes {
  autenticacao: Autenticacao;
  garagens: GaragemRepository;
  /** A economia da garagem. Sem ela, a garagem não confere o inventário. */
  loja?: Loja;
  urlDoSite: string;
  /** Emails que podem ligar o god mode (minúsculos). */
  emailsDoGodMode?: string[];
}

/** Uma garagem cheia (36 carros com 8 adesivos cada) passa dos 16 KB do resto da API. */
const TAMANHO_MAXIMO_DA_GARAGEM = 256 * 1024;

const estadoDoGodMode = z.object({ pode: z.boolean(), ligado: z.boolean() });

/**
 * A garagem de quem está conectado, em /conta/garagem: fica no mesmo caminho
 * da conta para o cookie da sessão chegar pelo domínio do site.
 */
export const rotasGaragemDaConta: FastifyPluginAsyncZod<Opcoes> = async (
  app,
  { autenticacao, garagens, loja, urlDoSite, emailsDoGodMode = [] },
) => {
  const { podeGodMode, godModeDe, exigirOrigem, exigirUsuario } = guardasDaConta({
    autenticacao,
    urlDoSite,
    emailsDoGodMode,
  });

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
      bodyLimit: TAMANHO_MAXIMO_DA_GARAGEM,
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
          mensagem: `O carro "${foraDaRegra.nome}" usa peças que a equipe não pode usar.`,
        });
      }

      if (loja && !ligado) {
        try {
          await loja.conferirGaragem(usuario.id, request.body);
        } catch (erro) {
          if (erro instanceof ErroDaGaragem) {
            return reply.status(422).send({ codigo: erro.codigo, mensagem: erro.message });
          }
          throw erro;
        }
      }

      const garagem = completarVagas(request.body);
      await garagens.guardar(usuario.id, garagem);

      return garagem;
    },
  );

  app.get(
    '/conta/curtidas',
    { schema: { response: { 200: minhasCurtidasSchema, 401: erroSchema } } },
    async (request, reply) => {
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      reply.header('cache-control', 'no-store');

      return { apelidos: await garagens.curtidasDe(usuario.id) };
    },
  );

  app.post(
    '/conta/curtidas',
    {
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      schema: {
        body: pedidoDeCurtidaSchema,
        response: {
          200: curtidaSchema,
          401: erroSchema,
          403: erroSchema,
          404: erroSchema,
          422: erroSchema,
        },
      },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      // Só conta curtida de quem confirmou o email: segura conta descartável.
      if (!usuario.emailVerified) {
        return reply
          .status(403)
          .send({ codigo: 'EMAIL_NAO_CONFIRMADO', mensagem: 'Confirme seu email para curtir.' });
      }

      const curtidas = await garagens.curtir(usuario.id, request.body.apelido, request.body.curtir);
      if (curtidas === 'propria') {
        return reply
          .status(422)
          .send({ codigo: 'PROPRIA_GARAGEM', mensagem: 'Não dá para curtir a própria garagem.' });
      }
      if (curtidas === null) {
        return reply
          .status(404)
          .send({ codigo: 'SEM_CARRO_EXPOSTO', mensagem: 'Essa garagem não tem carro exposto.' });
      }

      return { curtidas };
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
