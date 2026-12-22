import { PRIMEIRO_ANO_DO_COMO_FOI } from '@drs/contracts';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { ErroDaApi, mensagemDoErro } from '../../shared/api/http';
import { porIdioma, useTextos } from '../../shared/i18n/idioma';
import { codigoDoPais, nomeDaEquipe, nomeDoGp } from '../../shared/lib/traducoes';
import { Aviso } from '../../shared/ui/Aviso';
import { Bandeira } from '../../shared/ui/Bandeira';
import botao from '../../shared/ui/botao.module.css';
import { ComoFoi } from '../como-foi/ComoFoi';
import { NomeDoPiloto } from '../pilotos-da-historia/NomeDoPiloto';
import { temporadaHistorica } from './api';
import styles from './TemporadaHistoricaPage.module.css';

const TEXTOS = {
  pt: {
    temporada: (ano: string) => `← Temporada ${ano}`,
    etapa: (rodada: number) => `Etapa ${rodada}`,
    vencedor: 'Vencedor',
    carregando: 'Carregando a corrida…',
    naoEncontrada: 'Corrida não encontrada',
    erro: 'Não foi possível carregar a corrida',
    confira: `Pneus, paradas e direção de prova existem desde ${PRIMEIRO_ANO_DO_COMO_FOI}. Escolha uma corrida na temporada.`,
    verTemporada: 'Ver a temporada',
  },
  en: {
    temporada: (ano: string) => `← ${ano} season`,
    etapa: (rodada: number) => `Round ${rodada}`,
    vencedor: 'Winner',
    carregando: 'Loading the race…',
    naoEncontrada: 'Race not found',
    erro: 'Could not load the race',
    confira: `Tyres, stops and race control go back to ${PRIMEIRO_ANO_DO_COMO_FOI}. Pick a race from the season.`,
    verTemporada: 'See the season',
  },
};

const data = porIdioma(
  (locale) => new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }),
);

/** Uma corrida de temporada passada (a do ano corrente fica no calendário). */
export function CorridaHistoricaPage() {
  const { ano = '', rodada = '' } = useParams();
  const temporada = useQuery(temporadaHistorica(ano));
  const t = useTextos(TEXTOS);
  const voltar = (
    <Link to={`/historia/${ano}`} className={styles.voltar} viewTransition>
      {t.temporada(ano)}
    </Link>
  );

  if (temporada.isPending) {
    return (
      <>
        {voltar}
        <div className={styles.esqueleto} role="status">
          <span className="apenas-leitor">{t.carregando}</span>
        </div>
      </>
    );
  }

  const corrida = temporada.data?.corridas.find((outra) => String(outra.rodada) === rodada);

  if (!corrida || Number(ano) < PRIMEIRO_ANO_DO_COMO_FOI) {
    const falhou =
      temporada.isError &&
      !(temporada.error instanceof ErroDaApi && [400, 404].includes(temporada.error.status));

    return (
      <Aviso
        tipo="erro"
        titulo={falhou ? t.erro : t.naoEncontrada}
        acao={
          <Link to={`/historia/${ano}`} className={botao.secundario}>
            {t.verTemporada}
          </Link>
        }
      >
        {falhou ? mensagemDoErro(temporada.error) : t.confira}
      </Aviso>
    );
  }

  return (
    <>
      <title>{`${nomeDoGp(corrida.nome)} ${ano} · DRS`}</title>
      {voltar}
      <header className={styles.destaque}>
        <p className={styles.sobretitulo}>
          {t.etapa(corrida.rodada)} · {data().format(new Date(corrida.data))}
        </p>
        <h1 className={styles.titulo}>
          {nomeDoGp(corrida.nome)} {ano}
        </h1>
        <p className={styles.comBandeira}>
          <Bandeira pais={codigoDoPais(corrida.pais)} />
          <Link to={`/circuitos/${corrida.circuitoId}`} className={styles.circuito}>
            {corrida.circuito}
          </Link>
        </p>
        {corrida.vencedor && (
          <p className={styles.resumo}>
            {t.vencedor}: <NomeDoPiloto nome={corrida.vencedor.nome} /> (
            {nomeDaEquipe(corrida.vencedor.equipe)})
          </p>
        )}
      </header>
      <ComoFoi ano={Number(ano)} rodada={corrida.rodada} />
    </>
  );
}
