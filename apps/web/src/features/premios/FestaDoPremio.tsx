import type { RecebidoDTO } from '@drs/contracts';
import { type CSSProperties, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocale, useTextos } from '../../shared/i18n/idioma';
import { movimentoReduzido } from '../../shared/lib/movimento';
import { tocarMoedas, tocarNivel, vibrar } from '../../shared/lib/som';
import styles from './Premios.module.css';

const TEXTOS = {
  pt: {
    recebido: 'Recebido!',
    varios: (n: number) => `${n} prêmios recebidos!`,
    combo: (n: number) => `Combo ×${n}`,
    nivel: (n: number) => `Nível ${n}`,
    subiu: 'Subiu de nível!',
    trofeus: (n: number) => `+${n} troféus`,
  },
  en: {
    recebido: 'Claimed!',
    varios: (n: number) => `${n} prizes claimed!`,
    combo: (n: number) => `Combo ×${n}`,
    nivel: (n: number) => `Level ${n}`,
    subiu: 'Level up!',
    trofeus: (n: number) => `+${n} trophies`,
  },
};

/** Quanto a contagem dos números leva (ms). */
const CONTAGEM = 620;
const TEMPO_DA_FESTA = 2100;
/** Com nível novo, a festa dura mais. */
const TEMPO_DO_NIVEL = 3600;

export interface Festa {
  id: number;
  recebido: RecebidoDTO;
  /** Quantos prêmios seguidos a pessoa recebeu (cada um soa mais agudo). */
  combo: number;
}

/** Um número que sobe de 0 até o valor. */
function useContagem(valor: number) {
  const [mostrado, setMostrado] = useState(() => (movimentoReduzido() ? valor : 0));
  useEffect(() => {
    if (movimentoReduzido()) return;
    const inicio = performance.now();
    let quadro = requestAnimationFrame(function passo(agora) {
      const t = Math.min(1, Math.max(0, (agora - inicio) / CONTAGEM));
      setMostrado(Math.round(valor * (1 - (1 - t) ** 3)));
      if (t < 1) quadro = requestAnimationFrame(passo);
    });
    return () => cancelAnimationFrame(quadro);
  }, [valor]);
  return mostrado;
}

/** Para onde cada moeda voa: um leque em volta do centro, sempre igual. */
function voo(indice: number, total: number): CSSProperties {
  const giro = (indice / total) * Math.PI * 2 + (indice % 3) * 0.21;
  const longe = 24 + ((indice * 37) % 20);
  return {
    '--x': `${(Math.cos(giro) * longe).toFixed(1)}vmin`,
    '--y': `${(Math.sin(giro) * longe * 0.72 - 6).toFixed(1)}vmin`,
    '--espera': `${(indice % 7) * 22}ms`,
    '--volta': `${(indice % 2 ? 1 : -1) * (360 + ((indice * 53) % 360))}deg`,
  } as CSSProperties;
}

/** O momento de receber: estouro de moedas, os números subindo e, se subiu, o nível novo. */
export function FestaDoPremio({
  festa: { recebido, combo },
  aoAcabar,
}: {
  festa: Festa;
  aoAcabar: () => void;
}) {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const { quantos, creditos, xp, nivelAntes, nivel, noNivel, paraOProximo, trofeus } = recebido;
  const subiu = nivel > nivelAntes;
  const moedas = Math.min(46, 16 + quantos * 7);
  const creditosNaTela = useContagem(creditos);
  const xpNaTela = useContagem(xp);

  useEffect(() => {
    tocarMoedas(combo, Math.min(13, 6 + quantos * 2));
    if (subiu) tocarNivel(0.75);
    vibrar(subiu ? [14, 40, 14, 40, 60] : [14, 35, 22]);
    const relogio = window.setTimeout(aoAcabar, subiu ? TEMPO_DO_NIVEL : TEMPO_DA_FESTA);
    return () => window.clearTimeout(relogio);
    // Uma vez por festa: quem chama troca a `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <div className={styles.festa} data-subiu={subiu || undefined} role="status">
      <div className={styles.raios} aria-hidden="true" />
      <div className={styles.moedas} aria-hidden="true">
        {Array.from({ length: moedas }, (_, indice) => (
          <i
            key={indice}
            data-xp={(xp > 0 && indice % 3 === 0) || undefined}
            style={voo(indice, moedas)}
          />
        ))}
      </div>
      <div className={styles.placa}>
        <p className={styles.chamada}>{quantos > 1 ? t.varios(quantos) : t.recebido}</p>
        {creditos > 0 && (
          <p className={styles.creditos}>
            <span aria-hidden="true">+{creditosNaTela.toLocaleString(locale)} CR</span>
            <span className="apenas-leitor">+{creditos.toLocaleString(locale)} CR</span>
          </p>
        )}
        {xp > 0 && (
          <p className={styles.xp}>
            <span aria-hidden="true">+{xpNaTela.toLocaleString(locale)} XP</span>
            <span className="apenas-leitor">+{xp.toLocaleString(locale)} XP</span>
          </p>
        )}
        {xp > 0 && (
          <div className={styles.nivel}>
            <b>{t.nivel(nivel)}</b>
            <span>
              <i style={{ '--cheio': noNivel / paraOProximo } as CSSProperties} />
            </span>
          </div>
        )}
        {subiu && (
          <p className={styles.subiu}>
            {t.subiu}
            {trofeus > 0 && <small>{t.trofeus(trofeus)}</small>}
          </p>
        )}
        {combo > 1 && <p className={styles.combo}>{t.combo(combo)}</p>}
      </div>
    </div>,
    document.body,
  );
}
