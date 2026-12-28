import { useState, type ReactNode } from 'react';
import type { PainelDTO } from '@drs/contracts';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { mensagemDoErro } from '../../shared/api/http';
import { Aviso } from '../../shared/ui/Aviso';
import { Bandeira } from '../../shared/ui/Bandeira';
import botao from '../../shared/ui/botao.module.css';
import { CORES_NEUTRAS } from '../calendario/cores';
import { BotaoDeLembrete } from '../calendario/BotaoDeLembrete';
import { compromissosDoFimDeSemana } from '../calendario/lembrete';
import { Podio } from '../calendario/Podio';
import { type Campeoes, ehACampea, ehOCampeao, useCampeoes } from '../campeonato/campeoes';
import { useLinksDaClassificacao } from '../campeonato/links';
import { SeloDeCampeao } from '../../shared/ui/SeloDeCampeao';
import { BlocoDoJogo } from './BlocoDoJogo';
import { FaixaDosCampeoes } from './FaixaDosCampeoes';
import { SimboloDaEquipe } from '../equipes/SimboloDaEquipe';
import { painel } from './api';
import { ContagemRegressiva } from './ContagemRegressiva';
import styles from './HomePage.module.css';
import { ondeAssistir, TEMPORADA_DO_GUIA } from './onde-assistir';
import {
  codigoDoPais,
  nomeDaEquipe,
  nomeDaSessao,
  nomeDoGp,
  nomeDoPaisEmPortugues,
} from '../../shared/lib/traducoes';
import { porIdioma, useTextos } from '../../shared/i18n/idioma';

type Campeonato = NonNullable<PainelDTO['campeonato']>;

const TEXTOS = {
  pt: {
    proxima: (rodada: number, total: number) => `Próxima corrida · Etapa ${rodada} de ${total}`,
    abertura: (ano: number) => `Próxima corrida · Abertura da temporada ${ano}`,
    lembrar: 'Lembrar no meu calendário',
    verCalendario: 'Ver o calendário completo →',
    programacao: 'Programação no seu horário',
    pilotos: 'Campeonato de pilotos',
    apos: (feitas: number, total: number) => `Após ${feitas} de ${total} etapas`,
    pontos: ' pontos',
    classificacaoCompleta: 'Classificação completa →',
    construtores: 'Construtores',
    ultimoPodio: 'Último pódio',
    resultadoCompleto: 'Resultado completo →',
    ondeAssistir: 'Onde assistir no Brasil',
    temporadaDoGuia: (ano: number) =>
      `Temporada ${ano}. Algumas etapas ficam fora da TV aberta, então confira a programação da semana.`,
    novaAba: ' (abre em nova aba)',
    noticias: 'Últimas notícias',
    semNoticias: 'As notícias estão indisponíveis no momento.',
    carregando: 'Carregando…',
    erro: 'Não foi possível carregar a página inicial',
    tentarDeNovo: 'Tentar de novo',
    temporada: 'Temporada',
    encerrada: 'Temporada encerrada',
    formula1: 'Fórmula 1',
    verGrid: 'Ver o grid de pilotos',
    recomeco: (ano: number) => `As corridas voltam · Abertura da temporada ${ano}`,
  },
  en: {
    proxima: (rodada: number, total: number) => `Next race · Round ${rodada} of ${total}`,
    abertura: (ano: number) => `Next race · ${ano} season opener`,
    lembrar: 'Add to my calendar',
    verCalendario: 'See the full calendar →',
    programacao: 'Schedule in your time zone',
    pilotos: 'Drivers’ championship',
    apos: (feitas: number, total: number) => `After ${feitas} of ${total} rounds`,
    pontos: ' points',
    classificacaoCompleta: 'Full standings →',
    construtores: 'Constructors',
    ultimoPodio: 'Latest podium',
    resultadoCompleto: 'Full result →',
    ondeAssistir: 'Where to watch in Brazil',
    temporadaDoGuia: (ano: number) =>
      `${ano} season. Some rounds are not on free-to-air TV, so check the weekly schedule.`,
    novaAba: ' (opens in a new tab)',
    noticias: 'Latest news',
    semNoticias: 'News is unavailable right now.',
    carregando: 'Loading…',
    erro: 'Could not load the home page',
    tentarDeNovo: 'Try again',
    temporada: 'Season',
    encerrada: 'Season finished',
    formula1: 'Formula 1',
    verGrid: 'See the driver grid',
    recomeco: (ano: number) => `Racing returns · ${ano} season opener`,
  },
};
type Corrida = NonNullable<Campeonato['proximaCorrida']>;

/**
 * Abertura da temporada seguinte enquanto a Jolpica ainda não publicou o calendário dela.
 * Data do calendário oficial de 2027 (GP do Bahrein, 12 a 14 de março); horário da
 * largada estimado pelo de costume em Sakhir (18h locais). Quando a Jolpica publicar
 * 2027, a próxima corrida vem da API e esta reserva deixa de aparecer.
 */
const ABERTURA_DA_PROXIMA_TEMPORADA = {
  nome: 'Bahrain Grand Prix',
  circuito: 'Bahrain International Circuit',
  cidade: 'Sakhir',
  pais: 'Bahrain',
  inicio: '2027-03-14T15:00:00Z',
};

const diaDaSessao = porIdioma(
  (locale) =>
    new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
    }),
);
const horaDaSessao = porIdioma(
  (locale) => new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }),
);
// A corrida chega só com o dia (meia-noite em UTC).
const dataLonga = porIdioma(
  (locale) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }),
);
const tempoRelativo = porIdioma(
  (locale) => new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }),
);

function haQuantoTempo(data: string) {
  const minutos = Math.round((Date.parse(data) - Date.now()) / 60_000);

  if (minutos > -60) return tempoRelativo().format(Math.min(minutos, -1), 'minute');
  if (minutos > -60 * 24) return tempoRelativo().format(Math.round(minutos / 60), 'hour');

  return tempoRelativo().format(Math.round(minutos / (60 * 24)), 'day');
}

/** Contagem até o recomeço das corridas, com a temporada encerrada e sem a próxima na API. */
function RecomecoDasCorridas() {
  const t = useTextos(TEXTOS);
  const corrida = ABERTURA_DA_PROXIMA_TEMPORADA;

  return (
    <section className={styles.destaque} aria-labelledby="recomeco-das-corridas">
      <div className={styles.destaqueTexto}>
        <p className={styles.sobretitulo}>
          {t.recomeco(new Date(corrida.inicio).getUTCFullYear())}
        </p>
        <h1 id="recomeco-das-corridas" className={styles.nomeDoGp}>
          <span className={styles.bandeira}>
            <Bandeira pais={codigoDoPais(corrida.pais)} />
          </span>
          <span>{nomeDoGp(corrida.nome)}</span>
        </h1>
        <p className={styles.local}>
          {corrida.circuito} · {corrida.cidade}, {nomeDoPaisEmPortugues(corrida.pais)}
        </p>
        <ContagemRegressiva ate={corrida.inicio} />
        <div className={styles.acoesDaCorrida}>
          <Link to="/calendario" className={styles.linkDoCartao}>
            {t.verCalendario}
          </Link>
        </div>
      </div>
    </section>
  );
}

function ProximaCorrida({ corrida, total, ano }: { corrida: Corrida; total: number; ano: number }) {
  const t = useTextos(TEXTOS);
  // Com a temporada encerrada, a próxima corrida é a abertura da seguinte.
  const anoDaCorrida = new Date(corrida.inicio).getUTCFullYear();

  return (
    <section className={styles.destaque} aria-labelledby="proxima-corrida">
      <div className={styles.destaqueTexto}>
        <p className={styles.sobretitulo}>
          {anoDaCorrida > ano ? t.abertura(anoDaCorrida) : t.proxima(corrida.rodada, total)}
        </p>
        <h1 id="proxima-corrida" className={styles.nomeDoGp}>
          <span className={styles.bandeira}>
            <Bandeira pais={codigoDoPais(corrida.pais)} />
          </span>
          <span>{nomeDoGp(corrida.nome)}</span>
        </h1>
        <p className={styles.local}>
          {corrida.circuito} · {corrida.cidade}, {nomeDoPaisEmPortugues(corrida.pais)}
        </p>
        <ContagemRegressiva ate={corrida.inicio} />
        <div className={styles.acoesDaCorrida}>
          <BotaoDeLembrete
            rotulo={t.lembrar}
            nomeDoArquivo={`drs-etapa-${corrida.rodada}.ics`}
            compromissos={compromissosDoFimDeSemana(corrida)}
          />
          <Link to="/calendario" className={styles.linkDoCartao}>
            {t.verCalendario}
          </Link>
        </div>
      </div>

      <div className={styles.agenda}>
        <h2 className={styles.tituloDaAgenda}>{t.programacao}</h2>
        <ol className={styles.sessoes}>
          {corrida.sessoes.map((sessao) => (
            <li
              key={sessao.nome}
              className={sessao.nome === 'Corrida' ? styles.sessaoPrincipal : styles.sessao}
            >
              <span className={styles.nomeDaSessao}>{nomeDaSessao(sessao.nome)}</span>
              <time dateTime={sessao.inicio} className={styles.horario}>
                <span>{diaDaSessao().format(new Date(sessao.inicio))}</span>
                <span className={styles.hora}>
                  {horaDaSessao().format(new Date(sessao.inicio))}
                </span>
              </time>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** O nome vira link para o perfil quando há perfil; sem perfil, fica só o texto. */
function NomeComLink({ texto, para }: { texto: string; para: string | null }) {
  return para ? (
    <Link to={para} className={styles.linkDoNome}>
      {texto}
    </Link>
  ) : (
    texto
  );
}

/** Põe o selo de campeão ao lado do nome, quando há selo. */
function ComSelo({ selo, children }: { selo: ReactNode; children: ReactNode }) {
  return selo ? (
    <span className={styles.nomeComSelo}>
      {children}
      {selo}
    </span>
  ) : (
    children
  );
}

function Classificacao({
  campeonato,
  campeoes,
}: {
  campeonato: Campeonato;
  campeoes: Campeoes | null;
}) {
  const t = useTextos(TEXTOS);
  const links = useLinksDaClassificacao();
  const lider = campeonato.pilotos[0]?.pontos || 1;

  return (
    <section className={styles.cartao} aria-labelledby="classificacao-pilotos">
      <header className={styles.cabecalhoDoCartao}>
        <h2 id="classificacao-pilotos" className={styles.tituloDoCartao}>
          {t.pilotos}
        </h2>
        <p className={styles.detalhe}>
          {t.apos(campeonato.rodadasDisputadas, campeonato.totalDeRodadas)}
        </p>
      </header>
      <ol className={styles.tabela}>
        {campeonato.pilotos.slice(0, 10).map((piloto) => (
          <li key={piloto.nome} className={styles.linha}>
            <span className={styles.posicao}>{piloto.posicao}</span>
            <SimboloDaEquipe nome={piloto.equipe} {...CORES_NEUTRAS} />
            <span className={styles.nome}>
              <ComSelo
                selo={
                  ehOCampeao(campeoes, piloto.nome, piloto.id) && (
                    <SeloDeCampeao ano={campeonato.ano} tipo="piloto" />
                  )
                }
              >
                <NomeComLink texto={piloto.nome} para={links.piloto(piloto.nome, piloto.id)} />
              </ComSelo>
              <span className={styles.barra} aria-hidden="true">
                <span style={{ width: `${(piloto.pontos / lider) * 100}%` }} />
              </span>
            </span>
            <span className={styles.pontos}>
              {piloto.pontos}
              <span className="apenas-leitor">{t.pontos}</span>
            </span>
          </li>
        ))}
      </ol>
      <Link to="/classificacao" className={styles.linkDoCartao}>
        {t.classificacaoCompleta}
      </Link>
    </section>
  );
}

function Construtores({
  campeonato,
  campeoes,
}: {
  campeonato: Campeonato;
  campeoes: Campeoes | null;
}) {
  const t = useTextos(TEXTOS);
  const links = useLinksDaClassificacao();

  return (
    <section className={styles.cartao} aria-labelledby="classificacao-construtores">
      <header className={styles.cabecalhoDoCartao}>
        <h2 id="classificacao-construtores" className={styles.tituloDoCartao}>
          {t.construtores}
        </h2>
      </header>
      <ol className={styles.tabela}>
        {campeonato.construtores.slice(0, 5).map((equipe) => (
          <li key={equipe.nome} className={styles.linha}>
            <span className={styles.posicao}>{equipe.posicao}</span>
            <SimboloDaEquipe nome={equipe.nome} {...CORES_NEUTRAS} />
            <span className={styles.nome}>
              <ComSelo
                selo={
                  ehACampea(campeoes, equipe.nome, equipe.id) && (
                    <SeloDeCampeao ano={campeonato.ano} tipo="equipe" />
                  )
                }
              >
                <NomeComLink
                  texto={nomeDaEquipe(equipe.nome)}
                  para={links.equipe(equipe.nome, equipe.id)}
                />
              </ComSelo>
            </span>
            <span className={styles.pontos}>
              {equipe.pontos}
              <span className="apenas-leitor">{t.pontos}</span>
            </span>
          </li>
        ))}
      </ol>
      <Link to="/classificacao" className={styles.linkDoCartao}>
        {t.classificacaoCompleta}
      </Link>
    </section>
  );
}

function UltimaCorrida({ corrida }: { corrida: NonNullable<Campeonato['ultimaCorrida']> }) {
  const t = useTextos(TEXTOS);

  return (
    <section className={styles.cartao} aria-labelledby="ultima-corrida">
      <header className={styles.cabecalhoDoCartao}>
        <h2 id="ultima-corrida" className={styles.tituloDoCartao}>
          {t.ultimoPodio}
        </h2>
        <p className={styles.detalhe}>
          {nomeDoGp(corrida.nome)} · {dataLonga().format(new Date(corrida.data))}
        </p>
      </header>
      <div className={styles.rodapeDoCartao}>
        <Podio pilotos={corrida.podio} />
        <Link to={`/calendario/${corrida.rodada}`} className={styles.linkDoCartao}>
          {t.resultadoCompleto}
        </Link>
      </div>
    </section>
  );
}

function OndeAssistir() {
  const t = useTextos(TEXTOS);
  const opcoes = useTextos(ondeAssistir);

  return (
    <section aria-labelledby="onde-assistir" className={styles.secao}>
      <header className={styles.cabecalhoDaSecao}>
        <h2 id="onde-assistir" className={styles.tituloDaSecao}>
          {t.ondeAssistir}
        </h2>
        <p className={styles.detalhe}>{t.temporadaDoGuia(TEMPORADA_DO_GUIA)}</p>
      </header>
      <ul className={styles.canais}>
        {opcoes.map((opcao) => (
          <li key={opcao.nome} className={styles.canal}>
            <span className={styles.tipo}>{opcao.tipo}</span>
            <a
              href={opcao.site}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.nomeDoCanal}
            >
              {opcao.nome}
              <span className="apenas-leitor">{t.novaAba}</span>
            </a>
            <p className={styles.descricao}>{opcao.descricao}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Noticias({ noticias }: { noticias: PainelDTO['noticias'] }) {
  const t = useTextos(TEXTOS);

  return (
    <section aria-labelledby="noticias" className={styles.secao}>
      <header className={styles.cabecalhoDaSecao}>
        <h2 id="noticias" className={styles.tituloDaSecao}>
          {t.noticias}
        </h2>
      </header>
      {noticias.length === 0 ? (
        <p className={styles.detalhe}>{t.semNoticias}</p>
      ) : (
        <ul className={styles.noticias}>
          {noticias.map((noticia) => (
            <li key={noticia.link}>
              <a
                href={noticia.link}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.noticia}
              >
                <span className={styles.tituloDaNoticia}>{noticia.titulo}</span>
                <span className={styles.fonteDaNoticia}>
                  {noticia.fonte} ·{' '}
                  <time dateTime={noticia.publicadaEm}>{haQuantoTempo(noticia.publicadaEm)}</time>
                  <span className="apenas-leitor">{t.novaAba}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function HomePage() {
  return (
    <>
      <BlocoDoJogo />
      <Temporada />
    </>
  );
}

function Temporada() {
  const dados = useQuery(painel);
  const t = useTextos(TEXTOS);
  const campeoes = useCampeoes();
  // Lido uma vez ao abrir a página; depois disso a própria contagem segue o relógio.
  const [aberturaAindaVem] = useState(
    () => Date.parse(ABERTURA_DA_PROXIMA_TEMPORADA.inicio) > Date.now(),
  );

  if (dados.isPending) {
    return (
      <div className={styles.esqueleto} role="status">
        <span className="apenas-leitor">{t.carregando}</span>
      </div>
    );
  }

  if (dados.isError && dados.data === undefined) {
    return (
      <Aviso
        tipo="erro"
        titulo={t.erro}
        acao={
          <button type="button" className={botao.secundario} onClick={() => dados.refetch()}>
            {t.tentarDeNovo}
          </button>
        }
      >
        {mensagemDoErro(dados.error)}
      </Aviso>
    );
  }

  const { campeonato, noticias } = dados.data;

  return (
    <>
      <title>DRS · Data Retrieval System</title>

      {campeonato?.proximaCorrida ? (
        <ProximaCorrida
          corrida={campeonato.proximaCorrida}
          total={campeonato.totalDeRodadas}
          ano={campeonato.ano}
        />
      ) : campeonato && aberturaAindaVem ? (
        <RecomecoDasCorridas />
      ) : (
        <section className={styles.destaque}>
          <div className={styles.destaqueTexto}>
            <p className={styles.sobretitulo}>
              {t.temporada} {campeonato?.ano}
            </p>
            <h1 className={styles.nomeDoGp}>{campeonato ? t.encerrada : t.formula1}</h1>
            <Link to="/pilotos" className={botao.primario}>
              {t.verGrid}
            </Link>
          </div>
        </section>
      )}

      {campeoes && <FaixaDosCampeoes campeoes={campeoes} />}

      {campeonato && (
        <div className={styles.colunas}>
          <Classificacao campeonato={campeonato} campeoes={campeoes} />
          <div className={styles.pilha}>
            <Construtores campeonato={campeonato} campeoes={campeoes} />
            {campeonato.ultimaCorrida && <UltimaCorrida corrida={campeonato.ultimaCorrida} />}
          </div>
        </div>
      )}

      <OndeAssistir />
      <Noticias noticias={noticias} />
    </>
  );
}
