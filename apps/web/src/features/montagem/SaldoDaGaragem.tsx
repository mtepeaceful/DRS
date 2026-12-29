import { prontosParaPegar } from '@drs/contracts';
import { Link } from 'react-router';
import { useLocale, useTextos } from '../../shared/i18n/idioma';
import { useDiario } from '../oficina/api';
import { formatarCreditos, useCarteira } from './loja';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    saldo: 'Seus Créditos DRS',
    baus: 'Peças e baús',
    prontos: (n: number) => (n === 1 ? '1 prêmio para pegar' : `${n} prêmios para pegar`),
    godMode: 'God mode: a loja não cobra',
  },
  en: {
    saldo: 'Your DRS Credits',
    baus: 'Parts and crates',
    prontos: (n: number) => (n === 1 ? '1 prize to claim' : `${n} prizes to claim`),
    godMode: 'God mode: the shop is free',
  },
};

/** O saldo de quem entrou, no topo da garagem. */
export function SaldoDaGaragem() {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const carteira = useCarteira();
  const diario = useDiario();

  if (!carteira) {
    return null;
  }

  const prontos = diario ? prontosParaPegar(diario) : 0;

  return (
    <p className={styles.saldo}>
      <span>{t.saldo}</span>
      <strong>{formatarCreditos(carteira.creditos, locale)}</strong>
      {carteira.godMode && <span>{t.godMode}</span>}
      <Link to="/oficina" className={styles.irParaOsBaus} data-prontos={prontos > 0 || undefined}>
        {prontos > 0 ? t.prontos(prontos) : t.baus}
      </Link>
    </p>
  );
}
