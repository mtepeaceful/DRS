import { BASES_GRATIS, PRECO_DE_OUTRA_BASE, prontosParaPegar } from '@drs/contracts';
import { Link } from 'react-router';
import { useLocale, useTextos } from '../../shared/i18n/idioma';
import { useDiario } from '../oficina/api';
import { formatarCreditos, useCarteira } from './loja';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    saldo: 'Seus Créditos DRS',
    explicacao: (base: string) =>
      `Compre peças com os créditos que você ganha correndo. As peças valem para todos os seus carros, trocar entre as que você já tem é grátis, e pneus, acerto, pintura e volante não custam nada. As ${BASES_GRATIS} primeiras equipes de base são grátis; cada outra custa ${base}.`,
    baus: 'Peças e baús',
    prontos: (n: number) => (n === 1 ? '1 prêmio para pegar' : `${n} prêmios para pegar`),
    godMode: 'God mode ligado: a loja não cobra.',
  },
  en: {
    saldo: 'Your DRS Credits',
    explicacao: (base: string) =>
      `Buy parts with the credits you earn racing. Parts work on all your cars, swapping between the ones you own is free, and tyres, setup, livery and steering wheel cost nothing. Your first ${BASES_GRATIS} base teams are free; each other one costs ${base}.`,
    baus: 'Parts and crates',
    prontos: (n: number) => (n === 1 ? '1 prize to claim' : `${n} prizes to claim`),
    godMode: 'God mode on: the shop charges nothing.',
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
    <div className={styles.saldo}>
      <p className={styles.valorDoSaldo}>
        <span>{t.saldo}</span>
        <strong>{formatarCreditos(carteira.creditos, locale)}</strong>
        <Link to="/oficina" className={styles.irParaOsBaus} data-prontos={prontos > 0 || undefined}>
          {prontos > 0 ? t.prontos(prontos) : t.baus}
        </Link>
      </p>
      <p className={styles.descricao}>
        {carteira.godMode ? t.godMode : t.explicacao(formatarCreditos(PRECO_DE_OUTRA_BASE, locale))}
      </p>
    </div>
  );
}
