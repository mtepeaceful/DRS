import { type CarteiraDTO, pilotoDe, slotsDoPiloto, tokenPorId } from '@drs/contracts';
import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: { piloto: 'Tokens:', nenhum: 'nenhum', trocar: 'Trocar' },
  en: { piloto: 'Tokens:', nenhum: 'none', trocar: 'Change' },
};

/** Os tokens que vão para esta corrida, com o atalho para trocar. */
export function PilotoDaLargada({ carteira }: { carteira: CarteiraDTO }) {
  const t = useTextos(TEXTOS);
  const nomes = slotsDoPiloto(pilotoDe(carteira.inventario)).flatMap(
    (id) => tokenPorId(id ?? undefined)?.nome ?? [],
  );
  return (
    <p className={styles.detalhe}>
      {t.piloto} <strong>{nomes.join(' + ') || t.nenhum}</strong>{' '}
      <Link to="/oficina?aba=pilotos" className={styles.link}>
        {t.trocar} →
      </Link>
    </p>
  );
}
