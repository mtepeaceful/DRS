import {
  autovendaSchema,
  carteiraSchema,
  comTudoLiberado,
  diaDaCorrida,
  erroSchema,
  pedidoDeBauSchema,
  pedidoDeEvolucaoSchema,
  painelDiarioSchema,
  pedidoDaRaridadeSchema,
  pedidoDoAtributoSchema,
  pedidoDoTokenSchema,
  pedidoDeVendaSchema,
  respostaDiariaSchema,
  visualDoPerfilSchema,
} from '@drs/contracts';
import type { FastifyReply } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { ErroDaGaragem } from '../../application/garagem/erro-da-garagem.js';
import { carteiraParaTela, type Loja } from '../../application/garagem/loja.js';
import type { ProgressaoDiaria, Resultado } from '../../application/garagem/progressao-diaria.js';
import type { Carteira } from '../../application/ports/carteira-repository.js';
import type { Autenticacao } from '../conta/autenticacao.js';
import { guardasDaConta } from '../conta/guardas.js';

interface Opcoes {
  autenticacao: Autenticacao;
  loja: Loja;
  progressao: ProgressaoDiaria;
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

function paraTela(carteira: Carteira, godMode: boolean) {
  // A ação mexe no que foi ganho no teste; a tela mostra com tudo liberado por cima.
  const inventario = godMode ? comTudoLiberado(carteira.inventario) : carteira.inventario;
  return { ...carteiraParaTela({ ...carteira, inventario }), godMode };
}

/** Responde o erro da loja com o status dele; outro erro segue para o tratamento geral. */
export async function responderErroDaGaragem(reply: FastifyReply, erro: unknown) {
  if (erro instanceof ErroDaGaragem) {
    return reply.status(erro.status).send({ codigo: erro.codigo, mensagem: erro.message });
  }

  throw erro;
}

/** A carteira (/conta/carteira) e a loja de peças (/conta/loja/*). */
export const rotasLoja: FastifyPluginAsyncZod<Opcoes> = async (
  app,
  { loja, progressao, ...conta },
) => {
  const { godModeDe, exigirOrigem, exigirUsuario } = guardasDaConta(conta);

  app.get(
    '/conta/carteira',
    { schema: { response: { 200: carteiraSchema, 401: erroSchema } } },
    async (request, reply) => {
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      reply.header('cache-control', 'no-store');

      return { ...(await loja.saldo(usuario.id)), godMode: godModeDe(usuario).ligado };
    },
  );

  const acoes = {
    comprar: (id: string, categoria: string, peca: string, godMode: boolean) =>
      loja.comprar(id, categoria, peca, { godMode }),
    evoluir: (
      id: string,
      categoria: string,
      peca: string,
      godMode: boolean,
      comFragmentos?: boolean,
    ) => loja.evoluir(id, categoria, peca, { godMode, comFragmentos }),
    vender: (id: string, categoria: string, peca: string) => loja.vender(id, categoria, peca),
  };

  for (const [acao, executar] of Object.entries(acoes)) {
    app.post(
      `/conta/loja/${acao}`,
      {
        config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
        schema: { body: pedidoDeEvolucaoSchema, response: respostas },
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
            request.body.comFragmentos,
          );
          return paraTela(carteira, ligado);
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
        return paraTela(carteira, ligado);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  /** Vender várias de uma vez e escolher a venda automática: responde a carteira nova. */
  function acaoDoInventario<Corpo extends z.ZodType>(
    caminho: string,
    corpo: Corpo,
    executar: (id: string, corpo: z.output<Corpo>) => Promise<Carteira>,
  ) {
    app.post(
      `/conta/inventario/${caminho}`,
      {
        config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
        schema: { body: corpo, response: respostas },
      },
      async (request, reply) => {
        if (!(await exigirOrigem(request, reply))) return reply;

        const usuario = await exigirUsuario(request, reply);
        if (!usuario) return reply;

        try {
          const carteira = await executar(usuario.id, request.body as z.output<Corpo>);
          return paraTela(carteira, godModeDe(usuario).ligado);
        } catch (erro) {
          return responderErroDaGaragem(reply, erro);
        }
      },
    );
  }

  acaoDoInventario('vender', pedidoDeVendaSchema, (id, { itens }) => loja.venderVarias(id, itens));
  acaoDoInventario('autovenda', autovendaSchema, (id, autovenda) =>
    loja.escolherAutovenda(id, autovenda),
  );

  const pedidosDaOficina = {
    config: { rateLimit: { max: 120, timeWindow: '1 minute' } },
  };

  app.get(
    '/conta/diario',
    { schema: { response: { 200: painelDiarioSchema, 401: erroSchema } } },
    async (request, reply) => {
      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      reply.header('cache-control', 'no-store');

      return progressao.painel(usuario.id);
    },
  );

  /** Uma ação da progressão diária: responde a carteira e o painel novos. */
  function acaoDiaria<Corpo extends z.ZodType>(
    caminho: string,
    corpo: Corpo,
    executar: (id: string, corpo: z.output<Corpo>, godMode: boolean) => Promise<Resultado>,
  ) {
    app.post(
      `/conta/diario/${caminho}`,
      {
        ...pedidosDaOficina,
        schema: { body: corpo, response: { ...respostas, 200: respostaDiariaSchema } },
      },
      async (request, reply) => {
        if (!(await exigirOrigem(request, reply))) return reply;

        const usuario = await exigirUsuario(request, reply);
        if (!usuario) return reply;

        const { ligado } = godModeDe(usuario);

        try {
          const { carteira, abertura, premio, giro } = await executar(
            usuario.id,
            request.body as z.output<Corpo>,
            ligado,
          );
          return {
            carteira: paraTela(carteira, ligado),
            diario: await progressao.painel(usuario.id),
            abertura,
            premio,
            giro,
          };
        } catch (erro) {
          return responderErroDaGaragem(reply, erro);
        }
      },
    );
  }

  const semCorpo = z.unknown();
  acaoDiaria('check-in', semCorpo, (id, _corpo, godMode) =>
    progressao.reivindicarRecompensaDiaria(id, godMode),
  );
  acaoDiaria('bau', pedidoDeBauSchema, (id, pedido, godMode) =>
    progressao.abrirBau(id, pedido, { godMode }),
  );
  acaoDiaria('iniciar', z.object({ id: z.string().max(40) }), (id, pedido) =>
    progressao.iniciarAbertura(id, pedido.id),
  );
  acaoDiaria('oferta', z.object({ id: z.string().max(100) }), (id, pedido, godMode) =>
    progressao.comprarOfertaDiaria(id, pedido.id, { godMode }),
  );

  acaoDiaria('evento', semCorpo, (id, _corpo, godMode) => progressao.pegarEvento(id, godMode));
  acaoDiaria('girar', semCorpo, (id, _, godMode) => progressao.girar(id, { godMode }));
  acaoDiaria('token', pedidoDoTokenSchema, (id, { token, slot }) =>
    progressao.usarToken(id, token, slot),
  );
  acaoDiaria('atributo', pedidoDoAtributoSchema, (id, { atributo }) =>
    progressao.subirAtributo(id, atributo),
  );
  acaoDiaria('visual', visualDoPerfilSchema, (id, visual) => progressao.usarVisual(id, visual));

  app.post(
    '/conta/oficina/usar',
    { ...pedidosDaOficina, schema: { body: pedidoDaRaridadeSchema, response: respostas } },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      try {
        const { categoria, peca, raridade } = request.body;
        const carteira = await loja.usarRaridade(usuario.id, categoria, peca, raridade);
        return paraTela(carteira, godModeDe(usuario).ligado);
      } catch (erro) {
        return responderErroDaGaragem(reply, erro);
      }
    },
  );

  app.post(
    '/conta/oficina/baus-de-teste',
    { ...pedidosDaOficina, schema: { response: respostas } },
    async (request, reply) => {
      if (!(await exigirOrigem(request, reply))) return reply;

      const usuario = await exigirUsuario(request, reply);
      if (!usuario) return reply;

      if (!godModeDe(usuario).ligado) {
        return reply
          .status(403)
          .send({ codigo: 'SO_NO_GOD_MODE', mensagem: 'Baús de teste só com o god mode ligado.' });
      }

      const carteira = await loja.bausDeTeste(usuario.id, diaDaCorrida(new Date()));
      return paraTela(carteira, true);
    },
  );
};
