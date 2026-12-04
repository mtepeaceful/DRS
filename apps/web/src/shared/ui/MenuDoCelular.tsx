import { useEffect, useId, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { encerrarSessao, useSessaoAtiva } from '../api/sessao';
import { useTextos } from '../i18n/idioma';
import { usePaginasDoDicionario } from './paginasDoDicionario';
import styles from './MenuDoCelular.module.css';

const TEXTOS = {
  pt: {
    menu: 'Menu',
    fechar: 'Fechar o menu',
    titulo: 'Todas as páginas',
    principal: 'Principal',
    em3d: 'Em 3D',
    dicionario: 'Dicionário da F1',
    paginas: [
      { para: '/', nome: 'Início' },
      { para: '/calendario', nome: 'Calendário' },
      { para: '/pilotos', nome: 'Pilotos' },
      { para: '/equipes', nome: 'Equipes' },
      { para: '/historia', nome: 'História' },
    ],
    novoPiloto: 'Novo piloto',
    sair: 'Sair',
    entrar: 'Área do administrador',
  },
  en: {
    menu: 'Menu',
    fechar: 'Close the menu',
    titulo: 'All pages',
    principal: 'Main',
    em3d: 'In 3D',
    dicionario: 'F1 dictionary',
    paginas: [
      { para: '/', nome: 'Home' },
      { para: '/calendario', nome: 'Calendar' },
      { para: '/pilotos', nome: 'Drivers' },
      { para: '/equipes', nome: 'Teams' },
      { para: '/historia', nome: 'History' },
    ],
    novoPiloto: 'New driver',
    sair: 'Sign out',
    entrar: 'Admin area',
  },
};

/** As duas páginas do carro em 3D, a identidade do site, ficam em destaque. */
const EM_3D = new Set(['/garagem', '/carro']);

function classeDoLink({ isActive }: { isActive: boolean }) {
  return isActive ? styles.linkAtivo : styles.link;
}

function classeDoDestaque({ isActive }: { isActive: boolean }) {
  return isActive ? `${styles.destaque} ${styles.destaqueAtivo}` : styles.destaque;
}

/**
 * No celular, um botão abre todas as páginas numa lista só: o menu de cima
 * não cabe na largura e escondia a História atrás do botão de entrar.
 */
export function MenuDoCelular() {
  const { pathname } = useLocation();
  const [abertoEm, setAbertoEm] = useState<string | null>(null);
  const aberto = abertoEm === pathname;
  const painel = useId();
  const t = useTextos(TEXTOS);
  const dicionario = usePaginasDoDicionario();
  const logado = useSessaoAtiva();

  useEffect(() => {
    if (!aberto) return;

    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') setAbertoEm(null);
    };
    window.addEventListener('keydown', aoTeclar);

    return () => window.removeEventListener('keydown', aoTeclar);
  }, [aberto]);

  return (
    <div className={styles.menu}>
      <button
        type="button"
        className={styles.botao}
        aria-expanded={aberto}
        aria-controls={painel}
        aria-label={aberto ? t.fechar : undefined}
        onClick={() => setAbertoEm(aberto ? null : pathname)}
      >
        <span className={styles.icone} aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        {t.menu}
      </button>

      <nav id={painel} aria-label={t.titulo} className={styles.painel} hidden={!aberto}>
        <p className={styles.grupo}>{t.principal}</p>
        <ul className={styles.lista}>
          {t.paginas.map((pagina) => (
            <li key={pagina.para}>
              <NavLink to={pagina.para} end={pagina.para === '/'} className={classeDoLink}>
                {pagina.nome}
              </NavLink>
            </li>
          ))}
        </ul>

        <p className={styles.grupo}>{t.em3d}</p>
        <ul className={styles.destaques}>
          {dicionario
            .filter((pagina) => EM_3D.has(pagina.para))
            .map((pagina) => (
              <li key={pagina.para}>
                <NavLink to={pagina.para} end className={classeDoDestaque}>
                  {pagina.nome}
                </NavLink>
              </li>
            ))}
        </ul>

        <p className={styles.grupo}>{t.dicionario}</p>
        <ul className={styles.lista}>
          {dicionario
            .filter((pagina) => !EM_3D.has(pagina.para))
            .map((pagina) => (
              <li key={pagina.para}>
                <NavLink to={pagina.para} end className={classeDoLink}>
                  {pagina.nome}
                </NavLink>
              </li>
            ))}
        </ul>

        <div className={styles.sessao}>
          {logado ? (
            <>
              <Link to="/pilotos/novo" className={styles.link}>
                + {t.novoPiloto}
              </Link>
              <button type="button" className={styles.link} onClick={encerrarSessao}>
                {t.sair}
              </button>
            </>
          ) : (
            <Link to="/entrar" className={styles.link}>
              {t.entrar}
            </Link>
          )}
        </div>
      </nav>
    </div>
  );
}
