import {
  corridaGuardadaSchema,
  desafioSchema,
  erroSchema,
  largadaSchema,
  pedidoDeDesafioSchema,
  pedidoDeLargadaSchema,
  mudancaDaVoltaSchema,
  pedidoDeVoltaSchema,
  pedidoDaAcaoNaVoltaSchema,
  pedidoDaClassificacaoSchema,
  pedidoDaReacaoSchema,
  respostaDaClassificacaoSchema,
  respostaDaReacaoSchema,
  respostaDaMudancaSchema,
  rankingSchema,
  respostaDaVoltaSchema,
  respostaDoFimSchema,
  TAMANHO_DO_RANKING,
  campeoesDaCarreiraSchema,
  carreiraDoJogoSchema,
  desafioDaSemanaSchema,
  pedidoDeCarreiraSchema,
  progressoSchema,
  jornadaSchema,
  pedidoDeRivalSchema,
  pedidoDeTrocaDeContratoSchema,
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

const erros = {
  401: erroSchema,
  403: erroSchema,
  404: erroSchema,
  409: erroSchema,
  422: erroSchema,
  429: erroSchema,
};

/**
 * As corridas ao vivo de quem entrou (/conta/corridas: largar, pedir volta e
 * pular para o fim), o replay das corridas guardadas (/corridas/:id), o
 * ranking (/ranking) e os links de desafio (/conta/desafios e /desafios/:codigo).
 */
export const rotasCorridas: FastifyPluginAsyncZod<Opcoes> = async (
  app,
  { corridas, ranking, ...conta },
) => {
  const { exigirOrigem, exigirUsuario, godModeDe } = guardasDaConta(conta);

  // As corridas paradas há muito tempo terminam no piloto automático.
  const varredura = setInterval(() => void corridas.varrer(), 60_000);
  varredura.unref();
  app.addHook('onClose', async () => clearInterval(varredura));

  app.post(
    '/conta/corridas',
    {
      config: { rateLimit: { max: 12, timeWindow: '1 minute' } },
      schema: { body: pedidoDeLargadaSchema, response: { 200: largadaSchema, ...erros } },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.largar(usuario.id, request.body);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  const idDaCorrida = z.object({ id: z.uuid() });

  app.post(
    '/conta/corridas/:id/volta',
    {
      config: { rateLimit: { max: 150, timeWindow: '1 minute' } },
      schema: {
        params: idDaCorrida,
        body: pedidoDeVoltaSchema,
        response: { 200: respostaDaVoltaSchema, ...erros },
      },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.volta(usuario.id, request.params.id, request.body.decisao);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.post(
    '/conta/corridas/:id/classificacao',
    {
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      schema: {
        params: idDaCorrida,
        body: pedidoDaClassificacaoSchema,
        response: { 200: respostaDaClassificacaoSchema, ...erros },
      },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.classificar(usuario.id, request.params.id, request.body.decisao);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.post(
    '/conta/corridas/:id/classificacao/acao',
    {
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      schema: {
        params: idDaCorrida,
        body: pedidoDaAcaoNaVoltaSchema,
        response: { 200: respostaDaClassificacaoSchema, ...erros },
      },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.agirNaVolta(usuario.id, request.params.id, request.body.acao);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  // A resposta só sai quando as luzes apagam (num tempo sorteado aqui).
  app.post(
    '/conta/corridas/:id/luzes',
    {
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
      schema: {
        params: idDaCorrida,
        response: { 200: z.object({ apagou: z.literal(true) }), ...erros },
      },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.acenderAsLuzes(usuario.id, request.params.id);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.post(
    '/conta/corridas/:id/luzes/reacao',
    {
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
      schema: {
        params: idDaCorrida,
        body: pedidoDaReacaoSchema,
        response: { 200: respostaDaReacaoSchema, ...erros },
      },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.reagir(usuario.id, request.params.id, request.body);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.post(
    '/conta/corridas/:id/decisao',
    {
      config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
      schema: {
        params: idDaCorrida,
        body: mudancaDaVoltaSchema,
        response: { 200: respostaDaMudancaSchema, ...erros },
      },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.mudar(usuario.id, request.params.id, request.body);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.post(
    '/conta/corridas/:id/fim',
    {
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
      schema: { params: idDaCorrida, response: { 200: respostaDoFimSchema, ...erros } },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.terminar(usuario.id, request.params.id);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  if (!ranking) {
    return;
  }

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
    '/conta/desafios',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: {
        body: pedidoDeDesafioSchema,
        response: { ...erros, 200: desafioSchema },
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

  app.get(
    '/conta/semana',
    { schema: { response: { 200: desafioDaSemanaSchema, ...erros } } },
    async (request, reply) => {
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.desafioDaSemana(usuario.id);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.get(
    '/conta/corridas/atual',
    { schema: { response: { 200: z.object({ corrida: largadaSchema.nullable() }), ...erros } } },
    async (request, reply) => {
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return { corrida: await corridas.retomar(usuario.id) };
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.get(
    '/conta/progresso',
    { schema: { response: { 200: progressoSchema, ...erros } } },
    async (request, reply) => {
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.progresso(usuario.id);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.get(
    '/conta/carreira',
    {
      schema: {
        response: { 200: z.object({ carreira: carreiraDoJogoSchema.nullable() }), ...erros },
      },
    },
    async (request, reply) => {
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return { carreira: await corridas.carreira(usuario.id) };
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.post(
    '/conta/carreira',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: { body: pedidoDeCarreiraSchema, response: { 200: carreiraDoJogoSchema, ...erros } },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.criarCarreira(usuario.id, request.body, {
          godMode: godModeDe(usuario).ligado,
        });
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  // A jornada: divisão liberada, maestria das peças, contratos e o rival do mês.
  app.get(
    '/conta/jornada',
    { schema: { response: { 200: jornadaSchema, ...erros } } },
    async (request, reply) => {
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.jornada(usuario.id);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.post(
    '/conta/contratos/trocar',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: { body: pedidoDeTrocaDeContratoSchema, response: { 200: jornadaSchema, ...erros } },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.trocarContrato(usuario.id, request.body.id);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.post(
    '/conta/rival',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: { body: pedidoDeRivalSchema, response: { 200: jornadaSchema, ...erros } },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return await corridas.escolherRival(usuario.id, request.body.apelido || undefined);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.get(
    '/carreira/campeoes',
    { schema: { response: { 200: campeoesDaCarreiraSchema } } },
    async (_request, reply) => {
      reply.header('cache-control', 'public, max-age=60');
      return { campeoes: await corridas.campeoesDaCarreira() };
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
};
