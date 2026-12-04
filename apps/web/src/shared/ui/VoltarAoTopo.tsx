import { useEffect, useState } from 'react';
import { useTextos } from '../i18n/idioma';
import styles from './VoltarAoTopo.module.css';

const TEXTOS = {
  pt: { voltar: 'Voltar ao topo' },
  en: { voltar: 'Back to top' },
};

/**
 * Nas páginas longas (Equipes, Circuitos, História, Glossário), um botão leva
 * de volta ao topo depois que a pessoa já rolou umas duas telas.
 */
export function VoltarAoTopo() {
  const [visivel, setVisivel] = useState(false);
  const t = useTextos(TEXTOS);

  useEffect(() => {
    let pedido = 0;

    const conferir = () => {
      pedido = 0;
      const longa = document.documentElement.scrollHeight > window.innerHeight * 4;
      setVisivel(longa && window.scrollY > window.innerHeight * 2);
    };
    const aoRolar = () => {
      pedido ||= window.requestAnimationFrame(conferir);
    };

    window.addEventListener('scroll', aoRolar, { passive: true });

    return () => {
      window.removeEventListener('scroll', aoRolar);
      window.cancelAnimationFrame(pedido);
    };
  }, []);

  if (!visivel) {
    return null;
  }

  return (
    <button
      type="button"
      className={styles.botao}
      aria-label={t.voltar}
      onClick={() => {
        const suave = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: suave ? 'smooth' : 'auto' });
        document.getElementById('conteudo')?.focus({ preventScroll: true });
      }}
    >
      <span aria-hidden="true">↑</span>
      <span className={styles.texto} aria-hidden="true">
        {t.voltar}
      </span>
    </button>
  );
}
