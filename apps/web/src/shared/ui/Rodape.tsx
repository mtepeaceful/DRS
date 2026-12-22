import { Link } from 'react-router';
import { useTextos } from '../i18n/idioma';
import { AsaTraseira } from './AsaTraseira';
import { useGrupos } from './navegacao';
import styles from './Rodape.module.css';

const TEXTOS = {
  pt: {
    inicio: 'DRS, página inicial',
    nome: 'Data Retrieval System. Um projeto de fã sobre a Fórmula 1.',
    aviso:
      'Projeto pessoal, sem fins lucrativos e sem afiliação com a Fórmula 1, a FIA ou as equipes. Nomes, marcas e logos pertencem aos seus donos. Dados da OpenF1, da Jolpica e do F1DB.',
  },
  en: {
    inicio: 'DRS, home page',
    nome: 'Data Retrieval System. A fan project about Formula 1.',
    aviso:
      'Personal, non-profit project with no affiliation to Formula 1, the FIA or the teams. Names, trademarks and logos belong to their owners. Data from OpenF1, Jolpica and F1DB.',
  },
};

/** O rodapé repete o mapa do site, para quem chega ao fim da página. */
export function Rodape() {
  const t = useTextos(TEXTOS);
  const grupos = useGrupos();

  return (
    <footer className={styles.rodape}>
      <div className={styles.grade}>
        <div className={styles.marca}>
          <Link to="/" className={styles.logo} aria-label={t.inicio}>
            <AsaTraseira aberta={false} />
            DRS
          </Link>
          <p className={styles.nome}>{t.nome}</p>
        </div>
        {grupos.map((grupo) => (
          <nav key={grupo.id} aria-label={grupo.nome} className={styles.coluna}>
            <p className={styles.titulo}>{grupo.nome}</p>
            <ul>
              {grupo.paginas.map((pagina) => (
                <li key={pagina.para}>
                  <Link to={pagina.para}>{pagina.nome}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p className={styles.aviso}>{t.aviso}</p>
    </footer>
  );
}
