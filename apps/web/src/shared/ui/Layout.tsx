import { useIsFetching } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link, Outlet, ScrollRestoration, useMatch, useNavigation } from 'react-router';
import { encerrarSessao, useSessaoAtiva } from '../api/sessao';
import { adiantarO3d } from '../../features/garagem/adiantar';
import { useIdioma, useTextos } from '../i18n/idioma';
import { AsaTraseira } from './AsaTraseira';
import { useAsaAbertaPorPagina } from './modoDrs';
import { AvisoDeEspera } from './AvisoDeEspera';
import { Busca } from './Busca';
import { MenuDoCelular } from './MenuDoCelular';
import { MenuPrincipal } from './MenuPrincipal';
import { Rodape } from './Rodape';
import { SeletorDeIdioma } from './SeletorDeIdioma';
import { Trilha } from './Trilha';
import { VoltarAoTopo } from './VoltarAoTopo';
import botao from './botao.module.css';
import styles from './Layout.module.css';

const TEXTOS = {
  pt: {
    pular: 'Pular para o conteúdo',
    inicioDoSite: 'DRS, página inicial',
    novoPiloto: 'Novo piloto',
    sair: 'Sair',
    entrar: 'Entrar',
  },
  en: {
    pular: 'Skip to content',
    inicioDoSite: 'DRS, home page',
    novoPiloto: 'New driver',
    sair: 'Sign out',
    entrar: 'Sign in',
  },
};

export function Layout() {
  const buscandoDados = useIsFetching() > 0;
  const trocandoDePagina = useNavigation().state !== 'idle';
  const abertaPelaPagina = useAsaAbertaPorPagina();
  const buscando = buscandoDados || trocandoDePagina;
  const asaAberta = buscando || abertaPelaPagina;
  const logado = useSessaoAtiva();
  const naEntrada = useMatch('/entrar') !== null;
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();

  // Os carros que abrem primeiro na garagem (McLaren) e no explicador
  // (Ferrari) descem em segundo plano, em qualquer página.
  useEffect(() => {
    adiantarO3d(['mcl40', 'sf26']);
  }, []);

  return (
    <>
      <a href="#conteudo" className={styles.pular}>
        {t.pular}
      </a>

      <header className={styles.cabecalho}>
        <span className={styles.zonaDrs} data-aberta={asaAberta || undefined} aria-hidden="true" />
        <div className={styles.barra}>
          <Link to="/" className={styles.marca} aria-label={t.inicioDoSite}>
            <AsaTraseira aberta={asaAberta} />
            DRS
          </Link>

          <div className={styles.nav}>
            <MenuPrincipal />
          </div>

          <div className={styles.busca}>
            <Busca />
          </div>

          <SeletorDeIdioma />

          <div className={styles.menuDoCelular}>
            <MenuDoCelular />
          </div>

          {logado ? (
            <div className={styles.sessao}>
              <Link to="/pilotos/novo" className={`${botao.primario} ${styles.acao}`}>
                <span aria-hidden="true">+</span> {t.novoPiloto}
              </Link>
              <button type="button" className={styles.sair} onClick={encerrarSessao}>
                {t.sair}
              </button>
            </div>
          ) : (
            <Link to="/entrar" className={`${botao.secundario} ${styles.acao}`}>
              {t.entrar}
            </Link>
          )}
        </div>
      </header>

      <div className={styles.corpo}>
        {!naEntrada && <Trilha />}
        <main id="conteudo" className={styles.conteudo} tabIndex={-1}>
          <Outlet key={idioma} />
        </main>
      </div>

      <Rodape />
      <VoltarAoTopo />
      <AvisoDeEspera ativo={buscando} />
      <ScrollRestoration />
    </>
  );
}
