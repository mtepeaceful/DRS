import { usarMensagensEmPortugues } from '@drs/contracts';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify from 'fastify';
import type { FastifyServerOptions } from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import { ConsultarCalendario } from './application/calendario/consultar-calendario.js';
import { ConsultarCircuitos } from './application/circuitos/consultar-circuitos.js';
import { ConsultarComoFoi } from './application/como-foi/consultar-como-foi.js';
import { ConsultarDesempenho } from './application/desempenho/consultar-desempenho.js';
import { ConsultarDicionario } from './application/equipes/consultar-dicionario.js';
import { ImportarTemporada } from './application/importacao/importar-temporada.js';
import { ManterGridAtualizado } from './application/importacao/manter-grid-atualizado.js';
import {
  CampeoesDaHistoria,
  temporadasEncerradas,
} from './application/historia/campeoes-da-historia.js';
import { CampeoesComTemporadaDecidida } from './application/historia/campeoes-com-temporada-decidida.js';
import { ConsultarHistoria } from './application/historia/consultar-historia.js';
import { ConsultarPilotosDaHistoria } from './application/historia/consultar-pilotos-da-historia.js';
import { MontarPainel } from './application/painel/montar-painel.js';
import { ListarEquipes } from './application/equipes/listar-equipes.js';
import { ConsultarCarreira } from './application/pilotos/consultar-carreira.js';
import { PreencherFotosDosPilotos } from './application/pilotos/preencher-fotos-dos-pilotos.js';
import { ListarPilotos } from './application/pilotos/listar-pilotos.js';
import { ObterPiloto } from './application/pilotos/obter-piloto.js';
import type { Acervo } from './application/ports/acervo.js';
import type { CampeoesRepository } from './application/ports/campeoes-repository.js';
import type { CarteiraRepository } from './application/ports/carteira-repository.js';
import type { CorridaRepository } from './application/ports/corrida-repository.js';
import type { GaragemRepository } from './application/ports/garagem-repository.js';
import websocket from '@fastify/websocket';
import { Corridas, type Relogio } from './application/corrida/corridas.js';
import { Salas, type TemposDaSala } from './application/corrida/salas.js';
import { GridDaCorrida } from './application/corrida/grid-da-corrida.js';
import { somarXpDoContrato } from './application/corrida/corridas.js';
import { Loja } from './application/garagem/loja.js';
import { Trocas } from './application/garagem/trocas.js';
import type { TrocaRepository } from './application/ports/troca-repository.js';
import { ProgressaoDiaria } from './application/garagem/progressao-diaria.js';
import type { ReservaRepository } from './application/ports/reserva-repository.js';
import type { EquipeRepository } from './application/ports/equipe-repository.js';
import type { FonteDaHistoria } from './application/ports/fonte-da-historia.js';
import type {
  Enciclopedia,
  FonteDasEquipes,
  GaleriaDeFotos,
} from './application/ports/fonte-das-equipes.js';
import type { FonteDosCircuitos } from './application/ports/fonte-dos-circuitos.js';
import type { FonteDeDadosDaF1 } from './application/ports/fonte-de-dados-da-f1.js';
import type { FonteDeNoticias } from './application/ports/fonte-de-noticias.js';
import type { FonteDaCorridaContada } from './application/ports/fonte-da-corrida-contada.js';
import type { FonteDoCampeonato } from './application/ports/fonte-do-campeonato.js';
import type { FonteDoGrid } from './application/ports/fonte-do-grid.js';
import type { ImportacaoRepository } from './application/ports/importacao-repository.js';
import type { PilotoRepository } from './application/ports/piloto-repository.js';
import { agendarTarefas } from './infra/agendar-tarefas.js';
import type { Autenticacao } from './infra/conta/autenticacao.js';
import { godModeDaConta } from './infra/conta/guardas.js';
import { rotasCalendario } from './infra/http/rotas-calendario.js';
import { rotasComoFoi } from './infra/http/rotas-como-foi.js';
import { rotasConta } from './infra/http/rotas-conta.js';
import { rotasGaragemDaConta } from './infra/http/rotas-garagem-da-conta.js';
import { rotasTrocas } from './infra/http/rotas-trocas.js';
import { rotasLoja } from './infra/http/rotas-loja.js';
import { rotasCorridas } from './infra/http/rotas-corridas.js';
import { rotasSalas } from './infra/http/rotas-salas.js';
import { rotasGridDaCorrida } from './infra/http/rotas-grid-da-corrida.js';
import { rotasCircuitos } from './infra/http/rotas-circuitos.js';
import { rotasDicionario } from './infra/http/rotas-dicionario.js';
import { rotasDesempenho } from './infra/http/rotas-desempenho.js';
import { rotasEquipes } from './infra/http/rotas-equipes.js';
import { rotasHistoria } from './infra/http/rotas-historia.js';
import { rotasPainel } from './infra/http/rotas-painel.js';
import { rotasPerfis } from './infra/http/rotas-perfis.js';
import { rotasPilotosDaHistoria } from './infra/http/rotas-pilotos-da-historia.js';
import { rotasPilotos } from './infra/http/rotas-pilotos.js';
import { PROXIES_CONFIAVEIS } from './infra/http/proxies-confiaveis.js';
import { tratarErros } from './infra/http/tratar-erros.js';
import { equipesComReserva, historiaComReserva } from './infra/reserva/listas-em-reserva.js';

export interface Repositorios {
  pilotos: PilotoRepository;
  equipes: EquipeRepository;
  importacoes: ImportacaoRepository;
  campeoes: CampeoesRepository;
  /** Cópias das listas da Jolpica para quando ela falha. Sem ele, não há reserva. */
  reserva?: ReservaRepository;
  /** Os carros guardados nas contas. Sem ele (ou sem a conta), não há garagem na conta. */
  garagens?: GaragemRepository;
  /** Créditos e peças da economia da garagem. Sem ele, não há loja. */
  carteiras?: CarteiraRepository;
  /** Corridas entre usuários. Sem ele, só há treino. */
  corridas?: CorridaRepository;
  /** Trocas de cartas entre amigos. Sem ele, não há trocas. */
  trocas?: TrocaRepository;
}

export interface ConfiguracaoDoApp {
  fonteDeDados: FonteDeDadosDaF1;
  historia: FonteDaHistoria;
  equipesDaHistoria: FonteDasEquipes;
  circuitos: FonteDosCircuitos;
  enciclopedia: Enciclopedia;
  galeria: GaleriaDeFotos;
  campeonato: FonteDoCampeonato;
  noticias: FonteDeNoticias;
  /** Os dados históricos que moram no repositório. Sem eles, as fichas saem sem esse bloco. */
  acervo?: Acervo;
  /** Pneus, paradas e mensagens de cada corrida. Sem ela, a página do GP só tem o resultado. */
  corridaContada?: FonteDaCorridaContada;
  /** Resultados da temporada para as notas do grid da corrida. Sem ela, vale a reserva. */
  grid?: FonteDoGrid;
  /** Cadastro e login dos usuários. Sem ela, a API não atende /conta. */
  conta?: {
    autenticacao: Autenticacao;
    urlDoSite: string;
    emailsDoGodMode?: string[];
    /** De onde sai a corrida da semana (sem ele, um fixo). */
    segredoDaSemana?: string;
  };
  origensPermitidas?: string[];
  tarefasEmSegundoPlano?: boolean;
  /** Quanto a sala ao vivo espera os jogadores pedirem a próxima volta (ms; menor nos testes). */
  esperaDaVoltaNaSala?: number;
  /** A espera pelo resultado depois da última volta da sala, em ms (menor nos testes). */
  esperaDoFimNaSala?: number;
  /** Os tempos da classificação e das luzes da sala (menores nos testes). */
  temposDaSala?: Partial<TemposDaSala>;
  /** O relógio e o sorteio das corridas (fixos nos testes que dependem da semente). */
  relogioDasCorridas?: Relogio;
  /** Quais veículos já têm modelo 3D (fixo nos testes; sem ele, vale a lista do jogo). */
  veiculoPronto?: (veiculo: string) => boolean;
  /** Quanto as luzes da largada ficam acesas, em ms (fixo nos testes). */
  tempoDasLuzes?: (sortear: () => number) => number;
}

const TAMANHO_MAXIMO_DO_CORPO = 16 * 1024;

export async function buildApp(
  {
    pilotos,
    equipes,
    importacoes,
    campeoes,
    reserva,
    garagens,
    carteiras,
    corridas,
    trocas,
  }: Repositorios,
  {
    fonteDeDados,
    historia,
    equipesDaHistoria,
    circuitos,
    enciclopedia,
    galeria,
    campeonato,
    noticias,
    acervo,
    corridaContada,
    grid,
    conta,
    origensPermitidas = [],
    tarefasEmSegundoPlano = false,
    esperaDaVoltaNaSala,
    esperaDoFimNaSala,
    temposDaSala,
    relogioDasCorridas,
    tempoDasLuzes,
    veiculoPronto,
  }: ConfiguracaoDoApp,
  options: FastifyServerOptions = {},
) {
  usarMensagensEmPortugues();

  const app = Fastify({
    bodyLimit: TAMANHO_MAXIMO_DO_CORPO,
    trustProxy: PROXIES_CONFIAVEIS,
    ...options,
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  tratarErros(app);
  await app.register(helmet);
  // As salas ao vivo falam por WebSocket (mensagens pequenas).
  await app.register(websocket, { options: { maxPayload: 16 * 1024 } });
  await app.register(cors, {
    origin: origensPermitidas,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['content-type', 'authorization'],
  });
  await app.register(rateLimit, {
    max: 300,
    timeWindow: '1 minute',
    errorResponseBuilder: () => ({
      statusCode: 429,
      code: 'MUITAS_REQUISICOES',
      message: 'Muitas requisições. Aguarde um pouco e tente de novo.',
    }),
  });

  /** Para leitura: os campeões guardados mais o do ano, quando o título já está decidido. */
  const campeoesComODoAno = new CampeoesComTemporadaDecidida(campeoes, campeonato, historia);

  app.get('/health', () => ({ status: 'ok' }));

  const gridDaCorrida = new GridDaCorrida(grid ?? null);
  if (tarefasEmSegundoPlano) gridDaCorrida.atual();
  await app.register(rotasGridDaCorrida, { grid: gridDaCorrida });

  if (conta) {
    await app.register(rotasConta, conta);

    if (garagens) {
      const agora = relogioDasCorridas?.agora;
      const loja = carteiras
        ? new Loja(carteiras, garagens, {
            ...(agora ? { agora } : {}),
            ...(veiculoPronto ? { pronto: veiculoPronto } : {}),
            emGodMode: godModeDaConta(conta),
            aoCumprirContrato: (usuarioId) => somarXpDoContrato(corridas ?? null, usuarioId),
          })
        : undefined;

      await app.register(rotasGaragemDaConta, { ...conta, garagens, ...(loja ? { loja } : {}) });
      const progressao = loja && new ProgressaoDiaria(loja, corridas ?? null);
      if (loja && progressao) {
        await app.register(rotasLoja, {
          ...conta,
          loja,
          progressao,
        });
        if (trocas) await app.register(rotasTrocas, { ...conta, trocas: new Trocas(trocas, loja) });
        const corridasDaGaragem = new Corridas(
          garagens,
          loja,
          corridas ?? null,
          relogioDasCorridas,
          gridDaCorrida,
          tempoDasLuzes,
          conta.segredoDaSemana,
        );
        await app.register(rotasCorridas, {
          ...conta,
          corridas: corridasDaGaragem,
          ...(corridas ? { ranking: corridas } : {}),
        });
        await app.register(rotasSalas, {
          ...conta,
          salas: new Salas(
            corridasDaGaragem,
            undefined,
            esperaDaVoltaNaSala,
            esperaDoFimNaSala,
            temposDaSala,
          ),
        });
      }
      await app.register(rotasPerfis, {
        garagens,
        ...(corridas ? { corridas } : {}),
        ...(progressao && trocas
          ? {
              visual: async (apelido) => {
                const pessoa = await trocas.pessoa(apelido);
                return pessoa && progressao.visual(pessoa.id);
              },
            }
          : {}),
      });
    }
  }

  await app.register(rotasPilotos, {
    prefix: '/pilotos',
    listar: new ListarPilotos(pilotos),
    obter: new ObterPiloto(pilotos),
    carreira: new ConsultarCarreira(pilotos, campeoesComODoAno, historia),
  });

  await app.register(rotasEquipes, {
    prefix: '/equipes',
    listar: new ListarEquipes(equipes),
  });

  await app.register(rotasPainel, { montar: new MontarPainel(campeonato, noticias) });
  await app.register(rotasCalendario, {
    prefix: '/calendario',
    calendario: new ConsultarCalendario(campeonato),
  });
  await app.register(rotasDesempenho, {
    prefix: '/temporada',
    desempenho: new ConsultarDesempenho(campeonato),
  });

  const campeoesDaHistoria = new CampeoesDaHistoria(campeoes, historia);
  const importar = new ImportarTemporada(
    pilotos,
    equipes,
    importacoes,
    campeoesDaHistoria,
    fonteDeDados,
  );

  await app.register(rotasCircuitos, {
    prefix: '/circuitos',
    circuitos: new ConsultarCircuitos(circuitos, enciclopedia, campeonato, acervo),
  });
  await app.register(rotasPilotosDaHistoria, {
    prefix: '/historia/pilotos',
    pilotos: new ConsultarPilotosDaHistoria(
      reserva ? historiaComReserva(historia, reserva) : historia,
      campeoesComODoAno,
      enciclopedia,
      acervo,
    ),
  });
  await app.register(rotasDicionario, {
    prefix: '/historia/equipes',
    dicionario: new ConsultarDicionario(
      reserva ? equipesComReserva(equipesDaHistoria, reserva) : equipesDaHistoria,
      enciclopedia,
      campeoesComODoAno,
      campeonato,
      acervo,
    ),
  });
  await app.register(rotasHistoria, {
    prefix: '/historia',
    historia: new ConsultarHistoria(campeoesComODoAno, historia),
    ...(acervo ? { acervo } : {}),
  });

  const comoFoi = new ConsultarComoFoi(
    campeonato,
    historia,
    corridaContada ?? null,
    reserva ?? null,
    (erro) => app.log.warn({ err: erro }, 'Falhou a importação de uma corrida'),
  );
  await app.register(rotasComoFoi, { prefix: '/historia', comoFoi });

  if (tarefasEmSegundoPlano) {
    const preencherFotos = new PreencherFotosDosPilotos(pilotos, historia, galeria);
    const manterGrid = new ManterGridAtualizado(importar, importacoes);

    agendarTarefas(app, [
      {
        descricao: 'Campeões da história atualizados',
        primeiraEmMs: 5_000,
        executar: async () => {
          const { novos } = await campeoesDaHistoria.garantir(temporadasEncerradas(new Date()));

          return novos > 0 ? { temporadas: novos } : null;
        },
      },
      {
        descricao: 'Fotos do grid guardadas',
        primeiraEmMs: 20_000,
        executar: async () => {
          const resultado = await preencherFotos.executar();

          return resultado.guardadas > 0 ? resultado : null;
        },
      },
      {
        descricao: 'Grid atualizado automaticamente',
        primeiraEmMs: 15_000,
        executar: async () => {
          const resultado = await manterGrid.executarSeNecessario(new Date());

          return (
            resultado && {
              ano: resultado.ano,
              criados: resultado.pilotos.criados,
              atualizados: resultado.pilotos.atualizados,
              ignorados: resultado.pilotos.ignorados.length,
            }
          );
        },
      },
      {
        descricao: 'Corridas do ano contadas',
        primeiraEmMs: 60_000,
        executar: async () => {
          const importadas = await comoFoi.importarPendentes(new Date());

          return importadas > 0 ? { importadas } : null;
        },
      },
    ]);
  }

  return app;
}
