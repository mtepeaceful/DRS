import type { IdDoEvento, PremioDoEvento } from '@drs/contracts';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import type { AcaoDiaria, AvisoNoCartao, DiarioNaTela } from './api';
import { Bau } from './Bau';
import { NOMES_DOS_BAUS } from './cartas';
import { ErroNoCartao } from './ErroNoCartao';
import styles from './Oficina.module.css';

const TEXTOS = {
  pt: {
    sobre: 'Evento da semana',
    nomes: {
      ultrapassagens: 'Semana do ataque',
      maratona: 'Maratona',
      escalada: 'Semana da escalada',
      podios: 'Semana do pódio',
      box: 'Semana do box',
    } satisfies Record<IdDoEvento, string>,
    tarefas: {
      ultrapassagens: (n: number) => `Faça ${n} ultrapassagens`,
      maratona: (n: number) => `Termine ${n} corridas`,
      escalada: (n: number) => `Ganhe ${n} posições`,
      podios: (n: number) => (n === 1 ? 'Chegue 1 vez no pódio' : `Chegue ${n} vezes no pódio`),
      box: (n: number) => `Faça ${n} paradas rápidas`,
    } satisfies Record<IdDoEvento, (n: number) => string>,
    acaba: (dias: number) => (dias <= 1 ? 'Último dia!' : `${dias} dias`),
    pegar: 'Pegar',
    fim: 'Tudo seu! Segunda tem outro.',
    trofeus: (n: number) => (n === 1 ? '1 troféu' : `${n} troféus`),
    premio: (nome: string, estado: string) => `${nome}${estado}`,
    pego: ', já é seu',
  },
  en: {
    sobre: 'Weekly event',
    nomes: {
      ultrapassagens: 'Attack week',
      maratona: 'Marathon',
      escalada: 'Climb week',
      podios: 'Podium week',
      box: 'Pit week',
    } satisfies Record<IdDoEvento, string>,
    tarefas: {
      ultrapassagens: (n: number) => `Make ${n} overtakes`,
      maratona: (n: number) => `Finish ${n} races`,
      escalada: (n: number) => `Gain ${n} places`,
      podios: (n: number) => (n === 1 ? 'Reach the podium once' : `Reach the podium ${n} times`),
      box: (n: number) => `Make ${n} fast stops`,
    } satisfies Record<IdDoEvento, (n: number) => string>,
    acaba: (dias: number) => (dias <= 1 ? 'Last day!' : `${dias} days`),
    pegar: 'Claim',
    fim: 'All yours! A new one starts Monday.',
    trofeus: (n: number) => (n === 1 ? '1 trophy' : `${n} trophies`),
    premio: (nome: string, estado: string) => `${nome}${estado}`,
    pego: ', already yours',
  },
};

const UM_DIA = 24 * 60 * 60 * 1000;

interface Props {
  diario: DiarioNaTela;
  erro: AvisoNoCartao | null;
  ocupado: boolean;
  aoAgir: (acao: AcaoDiaria) => void;
}

/** O tema da semana, uma barra e três prêmios; o último dá troféus para a roleta. */
export function EventoDaSemana({ diario: { evento, agora }, erro, ocupado, aoAgir }: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const { id, metas, premios, feito, pegos, pronto, terminaEm } = evento;
  const meta = metas[pegos];

  function nome(premio: PremioDoEvento) {
    if (premio.tipo === 'bau') return NOMES_DOS_BAUS[idioma][premio.bau];
    return premio.tipo === 'trofeus' ? t.trofeus(premio.quantos) : `${premio.quantos} ◆`;
  }

  return (
    <article className={styles.evento} data-pronto={pronto ? '' : undefined} aria-label={t.sobre}>
      <h3>
        {t.nomes[id]} <em>{t.acaba(Math.ceil((terminaEm - agora) / UM_DIA))}</em>
      </h3>
      <p>{meta === undefined ? t.fim : t.tarefas[id](meta)}</p>
      <div>
        {meta !== undefined && (
          <>
            <progress max={meta} value={Math.min(feito, meta)} aria-label={t.tarefas[id](meta)} />
            <b>{`${Math.min(feito, meta)}/${meta}`}</b>
          </>
        )}
        <ol>
          {premios.map((premio, indice) => (
            <li
              key={premio.tipo}
              data-estado={indice < pegos ? 'pego' : indice === pegos ? 'vez' : undefined}
              title={nome(premio)}
              aria-label={t.premio(nome(premio), indice < pegos ? t.pego : '')}
            >
              {indice < pegos ? (
                '✓'
              ) : premio.tipo === 'bau' ? (
                <Bau tipo={premio.bau} />
              ) : (
                <i className={premio.tipo === 'trofeus' ? styles.trofeu : styles.cristal} />
              )}
            </li>
          ))}
        </ol>
        {pronto && (
          <button
            type="button"
            className={styles.dourado}
            disabled={ocupado}
            onClick={() => aoAgir({ acao: 'evento' })}
          >
            {t.pegar}
          </button>
        )}
      </div>
      <ErroNoCartao erro={erro} onde="evento" />
    </article>
  );
}
