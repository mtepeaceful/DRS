import { BASES_GRATIS, PRECO_DE_OUTRA_BASE } from '@drs/contracts';
import { useLocale, useTextos } from '../../shared/i18n/idioma';
import { formatarCreditos, useCarteira } from './loja';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    saldo: 'Seus Créditos DRS',
    explicacao: (base: string) =>
      `Compre peças com os créditos que você ganha correndo. As peças valem para todos os seus carros, trocar entre as que você já tem é grátis, e pneus, acerto, pintura e volante não custam nada. As ${BASES_GRATIS} primeiras equipes de base são grátis; cada outra custa ${base}.`,
    godMode: 'God mode ligado: a loja não cobra.',
  },
  en: {
    saldo: 'Your DRS Credits',
    explicacao: (base: string) =>
      `Buy parts with the credits you earn racing. Parts work on all your cars, swapping between the ones you own is free, and tyres, setup, livery and steering wheel cost nothing. Your first ${BASES_GRATIS} base teams are free; each other one costs ${base}.`,
    godMode: 'God mode on: the shop charges nothing.',
  },
};

/** O saldo de quem entrou, no topo da garagem. */
export function SaldoDaGaragem() {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const carteira = useCarteira();

  if (!carteira) {
    return null;
  }

  return (
    <div className={styles.saldo}>
      <p className={styles.valorDoSaldo}>
        <span>{t.saldo}</span>
        <strong>{formatarCreditos(carteira.creditos, locale)}</strong>
      </p>
      <p className={styles.descricao}>
        {carteira.godMode ? t.godMode : t.explicacao(formatarCreditos(PRECO_DE_OUTRA_BASE, locale))}
      </p>
    </div>
  );
}
