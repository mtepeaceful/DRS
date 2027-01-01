import { useTextos } from '../../shared/i18n/idioma';
import { trocarSom, useSom } from '../../shared/lib/som';
import styles from './Premios.module.css';

const TEXTOS = {
  pt: { ligar: 'Ligar o som dos prêmios', desligar: 'Desligar o som dos prêmios' },
  en: { ligar: 'Turn prize sounds on', desligar: 'Turn prize sounds off' },
};

/** O alto-falante: liga e desliga o som das recompensas. */
export function BotaoDoSom() {
  const t = useTextos(TEXTOS);
  const ligado = useSom();
  const rotulo = ligado ? t.desligar : t.ligar;

  return (
    <button
      type="button"
      className={styles.som}
      aria-label={rotulo}
      title={rotulo}
      onClick={(evento) => {
        evento.stopPropagation();
        trocarSom();
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="currentColor" />
        <path
          d={ligado ? 'M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}
        />
      </svg>
    </button>
  );
}
