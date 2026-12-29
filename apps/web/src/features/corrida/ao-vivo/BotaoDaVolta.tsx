import { FREADA } from '@drs/contracts';
import type { RefObject } from 'react';
import { useLocale, useTextos } from '../../../shared/i18n/idioma';
import { lugarDoPonteiro, type Momento, type Retorno } from './volta-jogada';
import styles from './TelaDaCorrida.module.css';

const TEXTOS = {
  pt: {
    grupo: 'A sua volta',
    bateria: 'Bateria',
    frear: 'Frear!',
    dica: 'Solte na maior reta',
    agora: 'Maior reta: agora!',
    dicaDaFreada: 'Aperte no verde. No vermelho a volta não vale.',
    maiorReta: 'Bateria na maior reta!',
    outraReta: 'Bateria em uma reta curta',
    foraDaReta: 'Bateria fora da reta: carga perdida',
    noPonto: 'Freada no ponto!',
    cedo: 'Freou cedo',
    tarde: 'No limite, mas ficou na pista',
    passou: 'Passou do ponto: volta anulada',
  },
  en: {
    grupo: 'Your lap',
    bateria: 'Battery',
    frear: 'Brake!',
    dica: 'Use it on the longest straight',
    agora: 'Longest straight: now!',
    dicaDaFreada: 'Press on green. On red the lap is deleted.',
    maiorReta: 'Battery on the longest straight!',
    outraReta: 'Battery on a short straight',
    foraDaReta: 'Battery off the straight: charge wasted',
    noPonto: 'Perfect braking!',
    cedo: 'Braked early',
    tarde: 'On the edge, but still on track',
    passou: 'Too late: lap deleted',
  },
};

interface Props {
  botao: Momento['botao'];
  naMaiorReta: boolean;
  no3d: boolean;
  retorno: Retorno | null;
  /** O ponteiro anda a cada quadro, sem redesenhar o resto. */
  ponteiro: RefObject<HTMLSpanElement | null>;
  aoApertar: () => void;
}

/** O botão da sua volta rápida: solta a bateria e, na curva mais forte, freia. */
export function BotaoDaVolta({ botao, naMaiorReta, no3d, retorno, ponteiro, aoApertar }: Props) {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  if (!botao && !retorno) return null;
  const brilha = botao === 'bateria' && naMaiorReta;

  return (
    <div
      className={styles.voltaJogada}
      data-no-3d={no3d ? 'sim' : 'nao'}
      role="group"
      aria-label={t.grupo}
    >
      {retorno && (
        <p className={styles.retornoDaVolta} data-nivel={retorno.nivel} role="status">
          {t[retorno.qual]}
          {retorno.tempo !== null && Math.abs(retorno.tempo) >= 0.005 && (
            <strong>
              {' '}
              {retorno.tempo > 0 ? '+' : '−'}
              {Math.abs(retorno.tempo).toLocaleString(locale, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{' '}
              s
            </strong>
          )}
        </p>
      )}
      {botao === 'freada' && (
        <span className={styles.barraDaFreada} aria-hidden="true">
          <span
            className={styles.pontoCerto}
            style={{
              left: `${lugarDoPonteiro(-FREADA.noPonto)}%`,
              right: `${100 - lugarDoPonteiro(FREADA.noPonto)}%`,
            }}
          />
          <span
            className={styles.passouDoPonto}
            style={{ left: `${lugarDoPonteiro(FREADA.passou)}%` }}
          />
          <span ref={ponteiro} className={styles.ponteiroDaFreada} />
        </span>
      )}
      {botao && (
        <button
          type="button"
          className={styles.botaoDaVolta}
          data-acao={botao}
          data-brilha={brilha ? 'sim' : 'nao'}
          // No toque, vale a hora em que o dedo encosta, não a em que ele sai.
          onPointerDown={(evento) => {
            evento.preventDefault();
            aoApertar();
          }}
          onClick={(evento) => {
            // Só o teclado e os leitores de tela chegam aqui sem o toque.
            if (evento.detail === 0) aoApertar();
          }}
        >
          {botao === 'freada' ? t.frear : t.bateria}{' '}
          <kbd>{locale.startsWith('en') ? 'Space' : 'Espaço'}</kbd>
        </button>
      )}
      {botao && (
        <p className={styles.dicaDaVolta}>
          {botao === 'freada' ? t.dicaDaFreada : brilha ? t.agora : t.dica}
        </p>
      )}
    </div>
  );
}
