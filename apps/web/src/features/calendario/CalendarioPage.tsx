import { CALENDARIO_DE_2027, type EtapaDTO, temSprint } from '@drs/contracts';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { mensagemDoErro } from '../../shared/api/http';
import { codigoDoPais, nomeDaEquipe, nomeDaSessao, nomeDoGp } from '../../shared/lib/traducoes';
import { Aviso } from '../../shared/ui/Aviso';
import { Bandeira } from '../../shared/ui/Bandeira';
import botao from '../../shared/ui/botao.module.css';
import { SimboloDaEquipe } from '../equipes/SimboloDaEquipe';
import { calendario } from './api';
import { BotaoDeLembrete } from './BotaoDeLembrete';
import styles from './CalendarioPage.module.css';
import { compromissosDaTemporada, compromissosDoFimDeSemana } from './lembrete';
import { CORES_NEUTRAS } from './cores';
import { COMUNS } from '../../shared/i18n/comuns';
import { porIdioma, useTextos } from '../../shared/i18n/idioma';

const diaDoMes = porIdioma((locale) => new Intl.DateTimeFormat(locale, { day: '2-digit' }));
const mes = porIdioma((locale) => new Intl.DateTimeFormat(locale, { month: 'short' }));
const diaDaSemana = porIdioma((locale) => new Intl.DateTimeFormat(locale, { weekday: 'short' }));
const diaDaSessao = porIdioma(
  (locale) =>
    new Intl.DateTimeFormat(locale, { weekday: 'short', day: '2-digit', month: '2-digit' }),
);
const horaDaSessao = porIdioma(
  (locale) => new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }),
);

const TEXTOS = {
  pt: {
    vencedor: 'Vencedor: ',
    colunas: { etapa: '#', data: 'Data', gp: 'Grande Prêmio', vencedor: 'Vencedor' },
    proxima: 'Próxima corrida',
    emBreve: 'Em breve',
    etapa: 'Etapa ',
    carregando: 'Carregando calendário…',
    erro: 'Não foi possível carregar o calendário',
    titulo: 'Calendário',
    resumo: (disputadas: number, total: number) =>
      `${disputadas} de ${total} etapas disputadas. Toque numa corrida encerrada para ver a classificação completa.`,
    mais: 'Mais do calendário',
    classificacao: 'Classificação do campeonato →',
    regrasDe2027: 'O que muda em 2027 →',
    circuitos: 'Todos os circuitos →',
    irParaProxima: 'Ir para a próxima corrida ↓',
    lembrar: 'Lembrar das próximas corridas',
    programacao: 'Programação no seu horário',
    etapas: 'Etapas da temporada',
    lembrarDesta: 'Lembrar desta corrida',
    fichaDoCircuito: 'Ficha do circuito →',
    sprint: 'Sprint',
    temporadas: 'Temporada',
    horarios: 'Horários',
    resumoFuturo: (total: number, sprints: number, primeira: string) =>
      `${total} GPs e ${sprints} sprints. Abre em ${primeira}. Horários oficiais da FIA, no seu fuso.`,
  },
  en: {
    vencedor: 'Winner: ',
    colunas: { etapa: '#', data: 'Date', gp: 'Grand Prix', vencedor: 'Winner' },
    proxima: 'Next race',
    emBreve: 'Coming up',
    etapa: 'Round ',
    carregando: 'Loading the calendar…',
    erro: 'Could not load the calendar',
    titulo: 'Calendar',
    resumo: (disputadas: number, total: number) =>
      `${disputadas} of ${total} rounds completed. Tap a finished race to see the full result.`,
    mais: 'More from the calendar',
    classificacao: 'Championship standings →',
    regrasDe2027: 'What changes in 2027 →',
    circuitos: 'All circuits →',
    irParaProxima: 'Jump to the next race ↓',
    lembrar: 'Remind me of the next races',
    programacao: 'Schedule in your time zone',
    etapas: 'Season rounds',
    lembrarDesta: 'Remind me of this race',
    fichaDoCircuito: 'Circuit profile →',
    sprint: 'Sprint',
    temporadas: 'Season',
    horarios: 'Times',
    resumoFuturo: (total: number, sprints: number, primeira: string) =>
      `${total} Grands Prix and ${sprints} sprints. Opens in ${primeira}. Official FIA times, in your time zone.`,
  },
};

const ANO_DO_PROXIMO = 2027;
const diaEMes = porIdioma(
  (locale) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }),
);

function Sessoes({ etapa }: { etapa: EtapaDTO }) {
  return (
    <ol className={styles.sessoes}>
      {etapa.sessoes.map((sessao) => (
        <li
          key={sessao.nome}
          className={sessao.nome === 'Corrida' ? styles.sessaoDaCorrida : styles.sessao}
        >
          <span>{nomeDaSessao(sessao.nome)}</span>
          <time dateTime={sessao.inicio}>
            <span>{diaDaSessao().format(new Date(sessao.inicio))}</span>
            <span className={styles.hora}>{horaDaSessao().format(new Date(sessao.inicio))}</span>
          </time>
        </li>
      ))}
    </ol>
  );
}

function semPonto(texto: string) {
  return texto.replace('.', '');
}

function Resultado({ etapa, proxima }: { etapa: EtapaDTO; proxima: boolean }) {
  const t = useTextos(TEXTOS);

  if (etapa.vencedor) {
    return (
      <span className={styles.vencedor}>
        <SimboloDaEquipe nome={etapa.vencedor.equipe} {...CORES_NEUTRAS} />
        <span className={styles.nomeDoVencedor}>
          <span className="apenas-leitor">{t.vencedor}</span>
          <span className={styles.rotuloDoVencedor} aria-hidden="true">
            {t.colunas.vencedor}
          </span>
          {etapa.vencedor.nome}
          <span className={styles.equipe}>{nomeDaEquipe(etapa.vencedor.equipe)}</span>
        </span>
      </span>
    );
  }

  if (proxima) {
    return <span className={styles.selo}>{t.proxima}</span>;
  }

  return <span className={styles.aguardando}>{t.emBreve}</span>;
}

function Etapa({ etapa, proxima }: { etapa: EtapaDTO; proxima: boolean }) {
  const inicio = new Date(etapa.inicio);
  const t = useTextos(TEXTOS);
  const conteudo = (
    <>
      <span className={styles.rodada}>
        <span className="apenas-leitor">{t.etapa}</span>
        {String(etapa.rodada).padStart(2, '0')}
      </span>
      <time dateTime={etapa.inicio} className={styles.data}>
        <span className={styles.dia}>
          {diaDoMes().format(inicio)} {semPonto(mes().format(inicio))}
        </span>
        <span className={styles.semana}>{semPonto(diaDaSemana().format(inicio))}</span>
      </time>
      <span className={styles.gp}>
        <span className={styles.nomeDoGp}>
          <Bandeira pais={codigoDoPais(etapa.pais)} />
          {nomeDoGp(etapa.nome)}
          {temSprint(etapa) && <span className={styles.seloSprint}>{t.sprint}</span>}
        </span>
        <span className={styles.local}>
          {etapa.circuito} · {etapa.cidade}
        </span>
      </span>
      <Resultado etapa={etapa} proxima={proxima} />
    </>
  );

  if (proxima) {
    return (
      <li id="proxima-corrida" className={styles.proxima}>
        <div className={styles.etapaProxima}>{conteudo}</div>
        <div className={styles.detalhesDaProxima}>
          <div>
            <p className={styles.rotulo}>{t.programacao}</p>
            <Sessoes etapa={etapa} />
          </div>
          <div className={styles.acoesDaProxima}>
            <BotaoDeLembrete
              rotulo={t.lembrarDesta}
              nomeDoArquivo={`drs-etapa-${etapa.rodada}.ics`}
              compromissos={compromissosDoFimDeSemana(etapa)}
            />
            <Link to={`/circuitos/${etapa.circuitoId}`} className={styles.linkDaProxima}>
              {t.fichaDoCircuito}
            </Link>
          </div>
        </div>
      </li>
    );
  }

  if (!etapa.vencedor) {
    return (
      <li className={styles.futura}>
        <div className={styles.etapa}>{conteudo}</div>
        <details className={styles.horarios}>
          <summary>{t.horarios}</summary>
          <Sessoes etapa={etapa} />
        </details>
      </li>
    );
  }

  return (
    <li>
      <Link to={`/calendario/${etapa.rodada}`} className={styles.link}>
        {conteudo}
        <span className={styles.seta} aria-hidden="true">
          →
        </span>
      </Link>
    </li>
  );
}

/**
 * O ano que a página mostra: o pedido em ?ano=, senão o próximo quando a
 * temporada da API já acabou (todas as etapas com vencedor).
 */
function anoEscolhido(pedido: string | null, lista: readonly EtapaDTO[] | undefined) {
  if (pedido === String(ANO_DO_PROXIMO)) return ANO_DO_PROXIMO;
  if (pedido) return null;
  const anoDaApi = lista?.[0] ? new Date(lista[0].inicio).getUTCFullYear() : null;
  const acabou = lista !== undefined && lista.length > 0 && lista.every((etapa) => etapa.vencedor);
  return anoDaApi !== null && anoDaApi < ANO_DO_PROXIMO && acabou ? ANO_DO_PROXIMO : null;
}

export function CalendarioPage() {
  const etapas = useQuery(calendario);
  const t = useTextos(TEXTOS);
  const comuns = useTextos(COMUNS);
  const [parametros, setParametros] = useSearchParams();
  const anoDaApi = etapas.data?.[0] ? new Date(etapas.data[0].inicio).getUTCFullYear() : null;
  const proximoAno =
    anoDaApi === ANO_DO_PROXIMO ? null : anoEscolhido(parametros.get('ano'), etapas.data);

  if (proximoAno === null && etapas.isPending) {
    return (
      <div className={styles.esqueleto} role="status">
        <span className="apenas-leitor">{t.carregando}</span>
      </div>
    );
  }

  if (proximoAno === null && etapas.isError && etapas.data === undefined) {
    return (
      <Aviso
        tipo="erro"
        titulo={t.erro}
        acao={
          <button type="button" className={botao.secundario} onClick={() => etapas.refetch()}>
            {comuns.tentarDeNovo}
          </button>
        }
      >
        {mensagemDoErro(etapas.error)}
      </Aviso>
    );
  }

  const lista = proximoAno === null ? (etapas.data ?? []) : CALENDARIO_DE_2027;
  const disputadas = lista.filter((etapa) => etapa.vencedor).length;
  const proxima = lista.find((etapa) => !etapa.vencedor)?.rodada;
  const ano = lista[0] ? new Date(lista[0].inicio).getFullYear() : '';
  const primeira = lista[0];
  const anos = [anoDaApi, anoDaApi === ANO_DO_PROXIMO ? null : ANO_DO_PROXIMO].filter(
    (valor): valor is number => valor !== null,
  );
  const trocarAno = (valor: number) => {
    const novos = new URLSearchParams(parametros);
    novos.set('ano', String(valor));
    setParametros(novos, { replace: true });
  };

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>

      <header className={styles.topo}>
        <h1 className={styles.titulo}>
          {t.titulo} {ano}
        </h1>
        {anos.length > 1 && (
          <div className={styles.anos} role="group" aria-label={t.temporadas}>
            {anos.map((valor) => (
              <button
                key={valor}
                type="button"
                aria-pressed={valor === ano}
                className={valor === ano ? styles.anoAtivo : styles.ano}
                onClick={() => trocarAno(valor)}
              >
                {valor}
              </button>
            ))}
          </div>
        )}
        <p className={styles.resumo}>
          {disputadas === 0 && primeira
            ? t.resumoFuturo(
                lista.length,
                lista.filter(temSprint).length,
                `${nomeDoGp(primeira.nome)}, ${diaEMes().format(new Date(primeira.inicio))}`,
              )
            : t.resumo(disputadas, lista.length)}
        </p>
        <nav aria-label={t.mais} className={styles.atalhos}>
          <Link to="/classificacao">{t.classificacao}</Link>
          <Link to="/circuitos">{t.circuitos}</Link>
          <Link to="/regras-de-2027">{t.regrasDe2027}</Link>
          {proxima && <a href="#proxima-corrida">{t.irParaProxima}</a>}
        </nav>
        <BotaoDeLembrete
          rotulo={t.lembrar}
          nomeDoArquivo={`drs-temporada-${ano}.ics`}
          compromissos={compromissosDaTemporada([...lista])}
        />
      </header>

      <div className={styles.cabecalho} aria-hidden="true">
        <span>{t.colunas.etapa}</span>
        <span>{t.colunas.data}</span>
        <span>{t.colunas.gp}</span>
        <span>{t.colunas.vencedor}</span>
      </div>

      <ol className={styles.etapas} aria-label={t.etapas}>
        {lista.map((etapa) => (
          <Etapa key={etapa.rodada} etapa={etapa} proxima={etapa.rodada === proxima} />
        ))}
      </ol>
    </>
  );
}
