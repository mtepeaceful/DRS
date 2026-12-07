import { Link, useLocation } from 'react-router';
import { useTextos } from '../i18n/idioma';
import { ondeEsta, useGrupos } from './navegacao';
import styles from './Trilha.module.css';

const TEXTOS = { pt: { onde: 'Você está em' }, en: { onde: 'You are here' } };

/** "Temporada / Calendário": mostra em que parte do site a página fica. */
export function Trilha() {
  const { pathname } = useLocation();
  const t = useTextos(TEXTOS);
  const onde = ondeEsta(useGrupos(), pathname);

  if (!onde) return null;

  const naPropria = pathname === onde.pagina.para;

  return (
    <nav aria-label={t.onde} className={styles.trilha}>
      <ol>
        <li>{onde.grupo.nome}</li>
        <li>
          {naPropria ? (
            <span aria-current="page">{onde.pagina.nome}</span>
          ) : (
            <Link to={onde.pagina.para}>{onde.pagina.nome}</Link>
          )}
        </li>
      </ol>
    </nav>
  );
}
