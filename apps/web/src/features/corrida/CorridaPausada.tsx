import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import type { FonteDaCorrida } from './ao-vivo/fonte';
import { resumoDaPausada } from './pausada';
import styles from './CorridaPausada.module.css';

const TEXTOS = {
  pt: {
    pausada: 'Corrida pausada',
    modo: {
      treino: 'Treino',
      ranking: 'Valendo pontos',
      desafio: 'Contra um amigo',
      semana: 'Desafio da semana',
      carreira: 'Carreira',
    },
    gp: (gp: number, total: number) => `GP ${gp} de ${total}`,
    noGrid: 'Parada no grid, antes da largada',
    naVolta: (volta: number, total: number) => `Pausada na volta ${volta} de ${total}`,
    posicao: (posicao: number) => `você em ${posicao}º`,
    pergunta: 'Quer voltar para ela?',
    retomar: 'Retomar corrida',
    terminar: 'Terminar no automático',
    nova: 'Nova corrida',
    terminarDica: 'A equipe pilota o resto e você vê o resultado.',
    novaDica: 'A pausada termina no automático quando a nova largar.',
    compacta: (volta: number, total: number, pista: string) =>
      volta > 0
        ? `Você tem uma corrida pausada em ${pista} (volta ${volta}/${total}).`
        : `Você tem uma corrida pausada em ${pista} (no grid).`,
  },
  en: {
    pausada: 'Paused race',
    modo: {
      treino: 'Practice',
      ranking: 'For points',
      desafio: 'Against a friend',
      semana: 'Weekly challenge',
      carreira: 'Career',
    },
    gp: (gp: number, total: number) => `GP ${gp} of ${total}`,
    noGrid: 'Stopped on the grid, before the start',
    naVolta: (volta: number, total: number) => `Paused on lap ${volta} of ${total}`,
    posicao: (posicao: number) => `you are P${posicao}`,
    pergunta: 'Want to go back to it?',
    retomar: 'Resume race',
    terminar: 'Finish on autopilot',
    nova: 'New race',
    terminarDica: 'The team drives the rest and you see the result.',
    novaDica: 'The paused one finishes on autopilot when the new one starts.',
    compacta: (volta: number, total: number, pista: string) =>
      volta > 0
        ? `You have a paused race at ${pista} (lap ${volta}/${total}).`
        : `You have a paused race at ${pista} (on the grid).`,
  },
};

interface Props {
  fonte: FonteDaCorrida;
  aoRetomar: () => void;
  aoTerminar: () => void;
  aoNova: () => void;
  /** Só uma linha com o Retomar (depois de escolher "Nova corrida"). */
  compacta?: boolean;
}

/** "Retomar a corrida pausada na volta X/Y em <pista>?" com as três saídas. */
export function CartaoDaCorridaPausada({ fonte, aoRetomar, aoTerminar, aoNova, compacta }: Props) {
  const t = useTextos(TEXTOS);
  const r = resumoDaPausada(fonte);
  const gp = fonte.carreira;

  if (compacta) {
    return (
      <p className={styles.compacta} role="status">
        <span>{t.compacta(r.volta, r.total, r.pista)}</span>
        <button type="button" className={styles.link} onClick={aoRetomar}>
          {t.retomar} →
        </button>
      </p>
    );
  }

  return (
    <section className={styles.cartao} aria-labelledby="corrida-pausada">
      <div className={styles.cabeca}>
        <span className={styles.icone} aria-hidden="true">
          ❚❚
        </span>
        <div>
          <p className={styles.sobretitulo}>{t.pausada}</p>
          <h2 id="corrida-pausada" className={styles.titulo}>
            {[r.tipo ? t.modo[r.tipo] : null, gp ? t.gp(gp.gp + 1, gp.total) : null, r.pista]
              .filter(Boolean)
              .join(' · ')}
          </h2>
        </div>
      </div>
      <div className={styles.onde}>
        <p>
          <strong>{r.volta > 0 ? t.naVolta(r.volta, r.total) : t.noGrid}</strong>
          {r.posicao > 0 && <> · {t.posicao(r.posicao)}</>}
        </p>
        <div
          className={styles.barra}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={r.total}
          aria-valuenow={r.volta}
          aria-label={t.naVolta(r.volta, r.total)}
        >
          <span style={{ width: `${(r.volta / Math.max(1, r.total)) * 100}%` }} />
        </div>
      </div>
      <p className={styles.pergunta}>{t.pergunta}</p>
      <div className={styles.botoes}>
        <button type="button" className={botao.primario} onClick={aoRetomar}>
          ▶ {t.retomar}
        </button>
        <button
          type="button"
          className={botao.secundario}
          title={t.terminarDica}
          onClick={aoTerminar}
        >
          {t.terminar}
        </button>
        <button type="button" className={botao.secundario} title={t.novaDica} onClick={aoNova}>
          {t.nova}
        </button>
      </div>
      <p className={styles.dica}>
        {t.terminarDica} {t.novaDica}
      </p>
    </section>
  );
}
