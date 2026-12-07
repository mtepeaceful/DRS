import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { useTextos } from '../i18n/idioma';
import styles from './Busca.module.css';

const ResultadosDaBusca = lazy(() =>
  import('./ResultadosDaBusca').then((m) => ({ default: m.ResultadosDaBusca })),
);

const TEXTOS = {
  pt: {
    abrir: 'Buscar piloto, equipe, circuito…',
    rotulo: 'Buscar no site',
    fechar: 'Fechar a busca',
  },
  en: {
    abrir: 'Search drivers, teams, circuits…',
    rotulo: 'Search the site',
    fechar: 'Close search',
  },
};

function Lupa() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.lupa}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L21 21" />
    </svg>
  );
}

/**
 * A busca do site: um campo no cabeçalho (ou Ctrl+K) abre uma janela que
 * acha páginas, pilotos, equipes, circuitos e termos do glossário. Os dados
 * só descem quando a janela abre.
 */
export function Busca() {
  const t = useTextos(TEXTOS);
  const janela = useRef<HTMLDialogElement>(null);
  const [aberta, setAberta] = useState(false);
  const { pathname } = useLocation();

  const abrir = () => {
    janela.current?.showModal();
    setAberta(true);
  };

  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'k') {
        evento.preventDefault();
        if (janela.current?.open) janela.current.close();
        else abrir();
      }
    };
    window.addEventListener('keydown', aoTeclar);

    return () => window.removeEventListener('keydown', aoTeclar);
  }, []);

  // Fecha ao trocar de página.
  useEffect(() => {
    janela.current?.close();
  }, [pathname]);

  return (
    <>
      <button
        type="button"
        className={styles.campo}
        onClick={abrir}
        aria-label={t.rotulo}
        aria-haspopup="dialog"
      >
        <Lupa />
        <span className={styles.convite} aria-hidden="true">
          {t.abrir}
        </span>
        <kbd className={styles.atalho} aria-hidden="true">
          Ctrl K
        </kbd>
      </button>

      <dialog
        ref={janela}
        className={styles.janela}
        aria-label={t.rotulo}
        onClose={() => setAberta(false)}
        onClick={(evento) => {
          if (evento.target === evento.currentTarget) evento.currentTarget.close();
        }}
      >
        {aberta && (
          <Suspense fallback={null}>
            <ResultadosDaBusca fechar={() => janela.current?.close()} rotuloFechar={t.fechar} />
          </Suspense>
        )}
      </dialog>
    </>
  );
}
