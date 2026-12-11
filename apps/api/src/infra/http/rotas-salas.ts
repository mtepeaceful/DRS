import {
  bilheteDaSalaSchema,
  codigoDaSalaSchema,
  erroSchema,
  type MensagemDaSala,
  mensagemParaASalaSchema,
  pedidoDeSalaSchema,
  resumoDaSalaSchema,
  salaCriadaSchema,
} from '@drs/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { ErroDaGaragem } from '../../application/garagem/erro-da-garagem.js';
import { type ConexaoDaSala, ErroDaSala, type Salas } from '../../application/corrida/salas.js';
import type { Autenticacao } from '../conta/autenticacao.js';
import { guardasDaConta } from '../conta/guardas.js';
import { responderErroDaGaragem } from './rotas-loja.js';

interface Opcoes {
  autenticacao: Autenticacao;
  salas: Salas;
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

/** Mensagens por segundo que uma conexão pode mandar (o resto é ignorado). */
const MENSAGENS_POR_SEGUNDO = 20;

/** De quanto em quanto tempo o servidor cutuca a conexão (proxies fecham as paradas). */
const CUTUCAR_A_CADA = 25_000;

/**
 * As salas ao vivo: criar (/conta/salas), o resumo do link (/salas/:codigo),
 * o bilhete para entrar (/conta/salas/:codigo/bilhete) e o WebSocket
 * (/salas/:codigo/ao-vivo?bilhete=...), que vai direto à API: o redirecionamento
 * do site estático não passa conexões abertas. Precisa do @fastify/websocket
 * registrado na raiz (em app.ts).
 */
export const rotasSalas: FastifyPluginAsyncZod<Opcoes> = async (app, { salas, ...conta }) => {
  const { exigirOrigem, exigirUsuario } = guardasDaConta(conta);
  const site = new URL(conta.urlDoSite).origin;

  const limpeza = setInterval(() => salas.varrer(), 15_000);
  limpeza.unref();
  app.addHook('onClose', async () => clearInterval(limpeza));

  const codigo = z.object({ codigo: codigoDaSalaSchema });

  app.post(
    '/conta/salas',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: { body: pedidoDeSalaSchema, response: { 200: salaCriadaSchema, ...erros } },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        return salas.criar(usuario.id, request.body);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.post(
    '/conta/salas/:codigo/bilhete',
    {
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      schema: { params: codigo, response: { 200: bilheteDaSalaSchema, ...erros } },
    },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      const apelido = usuario.displayUsername ?? usuario.username;
      if (!apelido) {
        return reply.status(422).send({
          codigo: 'SEM_APELIDO',
          mensagem: 'Escolha um apelido na sua conta para entrar na sala.',
        });
      }

      try {
        return salas.bilhete(request.params.codigo, usuario.id, apelido);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.get(
    '/salas/:codigo',
    { schema: { params: codigo, response: { 200: resumoDaSalaSchema, 404: erroSchema } } },
    async (request, reply) => {
      const resumo = salas.resumo(request.params.codigo);
      if (!resumo) {
        return reply
          .status(404)
          .send({ codigo: 'SALA_NAO_EXISTE', mensagem: 'Essa sala não existe ou já fechou.' });
      }
      return resumo;
    },
  );

  app.get(
    '/salas/:codigo/ao-vivo',
    {
      websocket: true,
      config: {
        rateLimit: {
          max: 30,
          timeWindow: '1 minute',
          keyGenerator: (request) => request.ip ?? 'sem-ip',
        },
      },
    },
    (socket, request) => {
      const enviar = (mensagem: MensagemDaSala) => {
        if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(mensagem));
      };
      const recusar = (erro: unknown) => {
        const conhecido = erro instanceof ErroDaGaragem;
        enviar({
          tipo: 'erro',
          codigo: conhecido ? erro.codigo : 'ERRO_INESPERADO',
          mensagem: conhecido ? erro.message : 'Algo deu errado na sala.',
          ...(erro instanceof ErroDaSala ? { apelido: erro.apelido } : {}),
        });
      };

      const origem = request.headers.origin;
      const params = codigo.safeParse(request.params);
      const bilhete = z.object({ bilhete: z.string().max(64) }).safeParse(request.query);
      if ((origem !== undefined && origem !== site) || !params.success || !bilhete.success) {
        recusar(new ErroDaGaragem(403, 'ORIGEM_RECUSADA', 'Conexão recusada.'));
        socket.close(1008);
        return;
      }
      const sala = params.data.codigo;

      const conexao: ConexaoDaSala = { enviar, fechar: () => socket.close(1000) };
      let usuarioId: string | null = null;
      let janela = Date.now();
      let contadas = 0;

      const cutucar = setInterval(() => {
        if (socket.readyState === socket.OPEN) socket.ping();
      }, CUTUCAR_A_CADA);

      const entrada = salas
        .conectar(sala, bilhete.data.bilhete, conexao)
        .then((id) => {
          usuarioId = id;
        })
        .catch((erro: unknown) => {
          recusar(erro);
          socket.close(1008);
        });

      socket.on('message', (dados: Buffer) => {
        const agora = Date.now();
        if (agora - janela > 1000) {
          janela = agora;
          contadas = 0;
        }
        contadas += 1;
        if (contadas > MENSAGENS_POR_SEGUNDO) return;

        void entrada.then(async () => {
          if (!usuarioId) return;
          let texto: unknown;
          try {
            texto = JSON.parse(dados.toString());
          } catch {
            return;
          }
          const mensagem = mensagemParaASalaSchema.safeParse(texto);
          if (!mensagem.success) return;
          try {
            await salas.receber(sala, usuarioId, mensagem.data);
          } catch (erro) {
            recusar(erro);
          }
        });
      });

      socket.on('close', () => {
        clearInterval(cutucar);
        void entrada.then(() => {
          if (usuarioId) salas.desconectar(sala, usuarioId, conexao);
        });
      });
    },
  );
};
