import { useTextos } from '../../../shared/i18n/idioma';
import styles from './TelaDaCorrida.module.css';
import type { MensagemDoRadio, QuemFala } from './radio';
import { TEXTOS_DO_RADIO as TEXTOS } from './textosDoRadio';

function Icone({ quem }: { quem: QuemFala }) {
  // A FIA com a bandeira; a equipe com o fone de rádio; o narrador com o microfone.
  if (quem === 'narrador') {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
        <path
          d="M5 11a7 7 0 0 0 14 0M12 18v3"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return quem === 'fia' ? (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path d="M5 21V4h11l-1.5 4L16 12H7v9z" fill="currentColor" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path
        d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zm16 0h-3v6h2a1 1 0 0 0 1-1z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );
}

interface Props {
  mensagens: readonly MensagemDoRadio[];
  /** Compacto: uma linha só (celular). */
  compacto?: boolean;
}

/** O rádio no topo da tela: a última mensagem em destaque e as 3 anteriores menores. */
export function Radio({ mensagens, compacto = false }: Props) {
  const t = useTextos(TEXTOS);
  const recentes = mensagens.slice(-4).reverse();
  const [ultima, ...antes] = recentes;

  return (
    <section className={compacto ? styles.radioCompacto : styles.radio} aria-label={t.radio}>
      <div aria-live="polite" aria-atomic="true" className={styles.radioAoVivo}>
        {ultima ? (
          <p
            key={ultima.id}
            className={`${styles.mensagemPrincipal} ${styles[ultima.quem]} ${ultima.urgente ? styles.urgente : ''}`}
          >
            <span className={styles.quem} title={t.quemLongo[ultima.quem]}>
              <Icone quem={ultima.quem} />
              {t.quem[ultima.quem]}
              <span className="apenas-leitor">: </span>
            </span>
            <span className={styles.textoDoRadio}>{ultima.texto}</span>
          </p>
        ) : (
          <p className={styles.silencio}>{t.silencio}</p>
        )}
      </div>
      {!compacto && antes.length > 0 && (
        <ol className={styles.anteriores}>
          {antes.map((mensagem) => (
            <li key={mensagem.id} className={styles[mensagem.quem]}>
              <span className={styles.quem}>
                <Icone quem={mensagem.quem} />
                {t.quem[mensagem.quem]}
              </span>
              <span className={styles.textoDoRadio}>
                {mensagem.volta === 0 ? `${t.largada} · ` : `V${mensagem.volta} · `}
                {mensagem.texto}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
