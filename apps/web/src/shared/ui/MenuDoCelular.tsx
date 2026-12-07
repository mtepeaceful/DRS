import { useEffect, useId, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { encerrarSessao, useSessaoAtiva } from '../api/sessao';
import { useTextos } from '../i18n/idioma';
import { Icone } from './Icone';
import { LinkDoMenu } from './MenuPrincipal';
import { useGrupos } from './navegacao';
import styles from './MenuDoCelular.module.css';

const TEXTOS = {
  pt: {
    menu: 'Menu',
    fechar: 'Fechar o menu',
    titulo: 'Todas as páginas',
    inicio: 'Início',
    inicioDescricao: 'Próxima corrida, campeonato e onde assistir',
    novoPiloto: 'Novo piloto',
    sair: 'Sair',
    entrar: 'Área do administrador',
  },
  en: {
    menu: 'Menu',
    fechar: 'Close the menu',
    titulo: 'All pages',
    inicio: 'Home',
    inicioDescricao: 'Next race, championship and where to watch',
    novoPiloto: 'New driver',
    sair: 'Sign out',
    entrar: 'Admin area',
  },
};

/**
 * No celular, um botão abre todas as páginas, nos mesmos três grupos do menu
 * do topo, cada uma com o seu ícone e uma frase sobre o que tem nela.
 */
export function MenuDoCelular() {
  const { pathname } = useLocation();
  const [abertoEm, setAbertoEm] = useState<string | null>(null);
  const aberto = abertoEm === pathname;
  const painel = useId();
  const t = useTextos(TEXTOS);
  const grupos = useGrupos();
  const logado = useSessaoAtiva();

  useEffect(() => {
    if (!aberto) return;

    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') setAbertoEm(null);
    };
    window.addEventListener('keydown', aoTeclar);
    // A página de baixo não rola com o menu aberto.
    document.documentElement.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', aoTeclar);
      document.documentElement.style.overflow = '';
    };
  }, [aberto]);

  return (
    <div className={styles.menu}>
      <button
        type="button"
        className={styles.botao}
        aria-expanded={aberto}
        aria-controls={painel}
        aria-label={aberto ? t.fechar : t.menu}
        onClick={() => setAbertoEm(aberto ? null : pathname)}
      >
        <span className={styles.icone} aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>

      <nav id={painel} aria-label={t.titulo} className={styles.painel} hidden={!aberto}>
        <NavLink to="/" end className={() => styles.inicio}>
          <span className={styles.iconeDoInicio}>
            <Icone nome="inicio" />
          </span>
          <span>
            <span className={styles.nomeDoInicio}>{t.inicio}</span>
            <span className={styles.descricaoDoInicio}>{t.inicioDescricao}</span>
          </span>
        </NavLink>

        {grupos.map((grupo) => (
          <section key={grupo.id} className={styles.grupo}>
            <h2 className={styles.tituloDoGrupo}>
              {grupo.nome}
              <span className={styles.resumo}>{grupo.resumo}</span>
            </h2>
            <ul className={styles.lista}>
              {grupo.paginas.map((pagina) => (
                <li key={pagina.para}>
                  <LinkDoMenu {...pagina} />
                </li>
              ))}
            </ul>
          </section>
        ))}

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
