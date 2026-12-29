import { buildApp } from './app.js';
import { loadEnv } from './env.js';
import { criarRepositorios } from './infra/criar-repositorios.js';
import { criarAutenticacao } from './infra/conta/autenticacao.js';
import { Brevo } from './infra/conta/brevo.js';
import { CarteiroNoRegistro } from './infra/conta/carteiro-no-registro.js';
import {
  circuitosComAcervo,
  equipesComAcervo,
  historiaComAcervo,
} from './application/acervo/com-acervo.js';
import { AcervoF1db } from './infra/acervo/acervo-f1db.js';
import { comCache, comCachePorChave } from './infra/cache/com-cache.js';
import { FonteCampeonatoJolpica } from './infra/f1/fonte-campeonato-jolpica.js';
import { FonteCircuitosJolpica } from './infra/f1/fonte-circuitos-jolpica.js';
import { FonteCorridaOpenF1 } from './infra/f1/fonte-corrida-openf1.js';
import { FonteEquipesJolpica } from './infra/f1/fonte-equipes-jolpica.js';
import { FonteGridJolpica } from './infra/f1/fonte-grid-jolpica.js';
import { FonteHistoriaJolpica } from './infra/f1/fonte-historia-jolpica.js';
import { FonteJolpicaOpenF1 } from './infra/f1/fonte-jolpica-openf1.js';
import { FonteRssMotorsport } from './infra/noticias/fonte-rss-motorsport.js';
import { EnciclopediaWikimedia } from './infra/wiki/enciclopedia-wikimedia.js';

const env = loadEnv();
const MINUTO = 60_000;
const HORA = 60 * MINUTO;
// Depois de vencer, o valor guardado ainda sai na hora por este tempo enquanto
// a Jolpica (ou a Wikipédia) é consultada por trás: a visita não espera a fonte.
const AO_VIVO = { servirVencidoPorMs: 6 * HORA };
const DURAVEL = { servirVencidoPorMs: 7 * 24 * HORA };
const campeonato = new FonteCampeonatoJolpica(env.TEMPORADA);
const noticias = new FonteRssMotorsport();
const campeonatoEmCache = comCache(
  () => campeonato.buscarCampeonato(new Date()),
  30 * MINUTO,
  undefined,
  AO_VIVO,
);
const noticiasEmCache = comCache(() => noticias.buscarNoticias(), 15 * MINUTO, undefined, AO_VIVO);
const calendarioEmCache = comCache(
  () => campeonato.buscarCalendario(),
  30 * MINUTO,
  undefined,
  AO_VIVO,
);
const participacoesEmCache = comCache(
  () => campeonato.buscarParticipacoes(),
  30 * MINUTO,
  undefined,
  AO_VIVO,
);
const resultadoEmCache = comCachePorChave(
  (rodada: number) => campeonato.buscarResultado(rodada),
  30 * MINUTO,
  undefined,
  AO_VIVO,
);
const acervo = new AcervoF1db();
const historia = new FonteHistoriaJolpica();
const temporadaHistoricaEmCache = comCachePorChave(
  (ano: number) => historia.buscarTemporada(ano),
  24 * 60 * MINUTO,
  undefined,
  DURAVEL,
);
const carreiraEmCache = comCachePorChave(
  (id: string) => historia.buscarCarreira(id),
  24 * 60 * MINUTO,
  undefined,
  DURAVEL,
);
const equipesDaHistoria = new FonteEquipesJolpica();
const numerosDaEquipeEmCache = comCachePorChave(
  (id: string) => equipesDaHistoria.numeros(id),
  24 * 60 * MINUTO,
  undefined,
  DURAVEL,
);
const circuitos = new FonteCircuitosJolpica();
const vencedoresNoCircuitoEmCache = comCachePorChave(
  (id: string) => circuitos.vencedores(id),
  24 * 60 * MINUTO,
  undefined,
  DURAVEL,
);
const enciclopedia = new EnciclopediaWikimedia();
const verbeteEmCache = {
  pt: comCachePorChave(
    (artigo: string) => enciclopedia.verbete(artigo, 'pt'),
    7 * 24 * 60 * MINUTO,
    undefined,
    DURAVEL,
  ),
  en: comCachePorChave(
    (artigo: string) => enciclopedia.verbete(artigo, 'en'),
    7 * 24 * 60 * MINUTO,
    undefined,
    DURAVEL,
  ),
};
const fotoEmCache = comCachePorChave(
  (artigo: string) => enciclopedia.foto(artigo),
  7 * 24 * 60 * MINUTO,
  undefined,
  DURAVEL,
);
const { repositorios, bancoDaConta, fechar } = criarRepositorios(env, (reparo) =>
  app.log.error(reparo, 'Inventário com defeito: consertado, com cópia do original guardada'),
);
const brevo =
  env.BREVO_CHAVE && env.EMAIL_REMETENTE
    ? new Brevo({
        chave: env.BREVO_CHAVE,
        remetente: env.EMAIL_REMETENTE,
        lista: env.BREVO_LISTA_DA_NEWSLETTER,
      })
    : null;
const autenticacao = criarAutenticacao({
  segredo: env.SEGREDO_DA_CONTA,
  urlDoSite: env.URL_DO_SITE,
  banco: bancoDaConta,
  carteiro:
    brevo ??
    new CarteiroNoRegistro(
      (dados, mensagem) => app.log.info(dados, mensagem),
      !env.URL_DO_SITE.startsWith('https://'),
    ),
  newsletter: brevo ?? undefined,
  registrarFalha: (erro, contexto) =>
    app.log.error({ err: erro, contexto }, 'Falha no serviço de email da conta'),
});
const app = await buildApp(
  repositorios,
  {
    fonteDeDados: new FonteJolpicaOpenF1(),
    acervo,
    corridaContada: new FonteCorridaOpenF1(),
    historia: historiaComAcervo(
      {
        buscarCampeoes: (anos) => historia.buscarCampeoes(anos),
        buscarTemporada: temporadaHistoricaEmCache,
        listarPilotos: () => historia.listarPilotos(),
        buscarCarreira: carreiraEmCache,
      },
      acervo,
    ),
    equipesDaHistoria: equipesComAcervo(
      { listar: () => equipesDaHistoria.listar(), numeros: numerosDaEquipeEmCache },
      acervo,
    ),
    circuitos: circuitosComAcervo(
      { listar: () => circuitos.listar(), vencedores: vencedoresNoCircuitoEmCache },
      acervo,
    ),
    enciclopedia: { verbete: (artigo, idioma = 'pt') => verbeteEmCache[idioma](artigo) },
    galeria: { foto: fotoEmCache },
    grid: new FonteGridJolpica(env.TEMPORADA),
    campeonato: {
      buscarCampeonato: campeonatoEmCache,
      buscarCalendario: calendarioEmCache,
      buscarResultado: resultadoEmCache,
      buscarParticipacoes: participacoesEmCache,
    },
    noticias: { buscarNoticias: noticiasEmCache },
    conta: {
      autenticacao,
      urlDoSite: env.URL_DO_SITE,
      emailsDoGodMode: env.EMAILS_DO_GOD_MODE,
      segredoDaSemana: `semana:${env.SEGREDO_DA_CONTA}`,
    },
    origensPermitidas: env.ORIGENS_PERMITIDAS,
    tarefasEmSegundoPlano: env.TAREFAS_EM_SEGUNDO_PLANO,
  },
  { logger: { level: env.LOG_LEVEL } },
);

app.addHook('onClose', fechar);

if (env.ARMAZENAMENTO === 'memoria') {
  app.log.warn('Modo demonstração: os dados ficam só na memória e somem ao reiniciar a API.');
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().then(() => process.exit(0));
  });
}

try {
  await app.listen({ host: env.HOST, port: env.PORT });
} catch (error) {
  app.log.fatal(error);
  await fechar();
  process.exit(1);
}

// Assim que a API liga, já busca o que a página inicial e o calendário pedem:
// a primeira visita depois de acordar encontra tudo pronto.
void Promise.allSettled([
  campeonatoEmCache(),
  calendarioEmCache(),
  participacoesEmCache(),
  noticiasEmCache(),
]);
