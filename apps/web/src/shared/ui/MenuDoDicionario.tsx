import { useId, useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { useTextos } from '../i18n/idioma';
import { TEXTOS } from './paginasDoDicionario';
import styles from './MenuDoDicionario.module.css';

function classeDoLink({ isActive }: { isActive: boolean }) {
  return isActive ? styles.linkAtivo : styles.link;
}

function Links() {
  const t = useTextos(TEXTOS);

  return (
    <ul className={styles.lista}>
      {t.paginas.map((pagina) => (
        <li key={pagina.para}>
          <NavLink to={pagina.para} end className={classeDoLink}>
            {pagina.nome}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

export function BarraDoDicionario() {
  const t = useTextos(TEXTOS);

  return (
    <nav aria-label={t.titulo} className={styles.barra}>
      <p className={styles.titulo}>{t.titulo}</p>
      <Links />
    </nav>
  );
}

export function BotaoDoDicionario() {
  const { pathname } = useLocation();
  const [abertoEm, setAbertoEm] = useState<string | null>(null);
  const aberto = abertoEm === pathname;
  const painel = useId();
  const t = useTextos(TEXTOS);

  return (
    <div className={styles.recolhido}>
      <button
        type="button"
        className={styles.botao}
        aria-expanded={aberto}
        aria-controls={painel}
        onClick={() => setAbertoEm(aberto ? null : pathname)}
      >
        {t.botao}
        <span aria-hidden="true" className={styles.seta}>
          ▾
        </span>
      </button>
      <nav id={painel} aria-label={t.titulo} className={styles.painel} hidden={!aberto}>
        <Links />
      </nav>
    </div>
  );
}
