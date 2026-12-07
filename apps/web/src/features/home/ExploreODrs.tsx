import { useTextos } from '../../shared/i18n/idioma';
import { LinkDoMenu } from '../../shared/ui/MenuPrincipal';
import { useGrupos } from '../../shared/ui/navegacao';
import styles from './ExploreODrs.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Explore o DRS',
    subtitulo: 'Tudo do site em três áreas. O mesmo menu fica no topo de todas as páginas.',
  },
  en: {
    titulo: 'Explore DRS',
    subtitulo: 'The whole site in three areas. The same menu sits at the top of every page.',
  },
};

/** O mapa do site no início, para quem chega pela primeira vez saber onde está cada coisa. */
export function ExploreODrs() {
  const t = useTextos(TEXTOS);
  const grupos = useGrupos();

  return (
    <section className={styles.secao} aria-labelledby="explore-o-drs">
      <header className={styles.cabecalho}>
        <h2 id="explore-o-drs" className={styles.titulo}>
          {t.titulo}
        </h2>
        <p className={styles.subtitulo}>{t.subtitulo}</p>
      </header>
      <div className={styles.grupos}>
        {grupos.map((grupo) => (
          <nav key={grupo.id} aria-label={grupo.nome} className={styles.grupo}>
            <p className={styles.nomeDoGrupo}>
              {grupo.nome}
              <span>{grupo.resumo}</span>
            </p>
            <ul className={styles.lista}>
              {grupo.paginas.map((pagina) => (
                <li key={pagina.para}>
                  <LinkDoMenu {...pagina} />
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
    </section>
  );
}
