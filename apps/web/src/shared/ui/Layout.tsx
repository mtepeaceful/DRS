import { useIsFetching } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link, Outlet, ScrollRestoration, useNavigation } from 'react-router';
import { LinkDaConta } from '../../features/conta/LinkDaConta';
import { adiantarO3d } from '../../features/garagem/adiantar';
import { useIdioma, useTextos } from '../i18n/idioma';
import { AsaTraseira } from './AsaTraseira';
import botao from './botao.module.css';
import { useAsaAbertaPorPagina } from './modoDrs';
import { AvisoDeEspera } from './AvisoDeEspera';
import { Busca } from './Busca';
import { MenuDoCelular } from './MenuDoCelular';
import { MenuPrincipal } from './MenuPrincipal';
import { Rodape } from './Rodape';
import { useSegredosDoSenna } from './SegredosDoSenna';
import { SeletorDeIdioma } from './SeletorDeIdioma';
import { Trilha } from './Trilha';
import { VoltarAoTopo } from './VoltarAoTopo';
import styles from './Layout.module.css';

const TEXTOS = {
  pt: {
    pular: 'Pular para o conteúdo',
    inicioDoSite: 'DRS, página inicial',
  },
  en: {
    pular: 'Skip to content',
    inicioDoSite: 'DRS, home page',
  },
};

export function Layout() {
  const buscandoDados = useIsFetching() > 0;
  const trocandoDePagina = useNavigation().state !== 'idle';
  const abertaPelaPagina = useAsaAbertaPorPagina();
  const buscando = buscandoDados || trocandoDePagina;
  const asaAberta = buscando || abertaPelaPagina;
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const senna = useSegredosDoSenna();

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
          <Link
            to="/"
            className={styles.marca}
            aria-label={t.inicioDoSite}
            onClick={senna.cliqueNoLogo}
          >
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

          <LinkDaConta className={`${botao.secundario} ${styles.acao}`} />
        </div>
      </header>

      <div className={styles.corpo}>
        <Trilha />
        <main id="conteudo" className={styles.conteudo} tabIndex={-1}>
          <Outlet key={idioma} />
        </main>
      </div>

      <Rodape />
      <VoltarAoTopo />
      {senna.quadro}
      <AvisoDeEspera ativo={buscando} />
      {/* Abrir um endereço direto usa sempre a mesma chave: sem o caminho, uma página abria na altura da outra. */}
      <ScrollRestoration getKey={({ key, pathname }) => (key === 'default' ? pathname : key)} />
    </>
  );
}
