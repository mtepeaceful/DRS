import {
  type CarteiraDTO,
  chaveDaPeca,
  CUSTO_DA_EVOLUCAO,
  type IdDaCategoria,
  NIVEL_MAXIMO_DA_PECA,
  pecaGratis,
  precoDaPeca,
  type RegraDaPeca,
  valorDeVenda,
} from '@drs/contracts';
import { Link } from 'react-router';
import { useLocale, useTextos } from '../../shared/i18n/idioma';
import { useMensagemDaConta } from '../conta/mensagens';
import { formatarCreditos, useLoja } from './loja';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    preco: (valor: string) => `Preço: ${valor}`,
    entrar: 'Entre para comprar',
    comprar: (valor: string) => `Comprar · ${valor}`,
    sua: (nivel: number) => `Sua · nível ${nivel} de ${NIVEL_MAXIMO_DA_PECA}`,
    evoluir: (valor: string) => `Evoluir · ${valor}`,
    vender: (valor: string) => `Vender · ${valor}`,
    rotulo: (acao: string, peca: string) => `${acao}: ${peca}`,
  },
  en: {
    preco: (valor: string) => `Price: ${valor}`,
    entrar: 'Sign in to buy',
    comprar: (valor: string) => `Buy · ${valor}`,
    sua: (nivel: number) => `Yours · level ${nivel} of ${NIVEL_MAXIMO_DA_PECA}`,
    evoluir: (valor: string) => `Upgrade · ${valor}`,
    vender: (valor: string) => `Sell · ${valor}`,
    rotulo: (acao: string, peca: string) => `${acao}: ${peca}`,
  },
};

interface Props {
  categoria: IdDaCategoria;
  peca: RegraDaPeca;
  nome: string;
  carteira: CarteiraDTO | null;
}

/** Preço, compra, evolução e venda de uma peça paga. */
export function LojaDaPeca({ categoria, peca, nome, carteira }: Props) {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const { peca: acao } = useLoja();
  const mensagem = useMensagemDaConta();

  if (pecaGratis(peca)) {
    return null;
  }

  const cr = (valor: number) => formatarCreditos(valor, locale);
  const preco = precoDaPeca(peca);

  if (!carteira) {
    return (
      <p className={styles.loja}>
        <span>{t.preco(cr(preco))}</span>
        <Link to="/entrar?voltar=/garagem" className={styles.saibaMais}>
          {t.entrar}
        </Link>
      </p>
    );
  }

  const nivel = carteira.inventario.pecas[chaveDaPeca(categoria, peca.id)];
  const pedido = { categoria, peca: peca.id };
  const esta = acao.variables?.categoria === categoria && acao.variables.peca === peca.id;
  const gratis = carteira.godMode;

  return (
    <div className={styles.loja}>
      {nivel === undefined ? (
        <button
          type="button"
          className={styles.botaoDaLoja}
          disabled={acao.isPending || (!gratis && carteira.creditos < preco)}
          aria-label={t.rotulo(t.comprar(cr(gratis ? 0 : preco)), nome)}
          onClick={() => acao.mutate({ acao: 'comprar', ...pedido })}
        >
          {t.comprar(cr(gratis ? 0 : preco))}
        </button>
      ) : (
        <>
          <span className={styles.sua}>{t.sua(nivel)}</span>
          {nivel < NIVEL_MAXIMO_DA_PECA && (
            <button
              type="button"
              className={styles.botaoDaLoja}
              disabled={
                acao.isPending ||
                (!gratis && carteira.creditos < (CUSTO_DA_EVOLUCAO[nivel + 1] ?? 0))
              }
              aria-label={t.rotulo(t.evoluir(cr(CUSTO_DA_EVOLUCAO[nivel + 1] ?? 0)), nome)}
              onClick={() => acao.mutate({ acao: 'evoluir', ...pedido })}
            >
              {t.evoluir(cr(gratis ? 0 : (CUSTO_DA_EVOLUCAO[nivel + 1] ?? 0)))}
            </button>
          )}
          <button
            type="button"
            className={styles.botaoDaLojaSuave}
            disabled={acao.isPending}
            aria-label={t.rotulo(t.vender(cr(valorDeVenda(peca, nivel))), nome)}
            onClick={() => acao.mutate({ acao: 'vender', ...pedido })}
          >
            {t.vender(cr(valorDeVenda(peca, nivel)))}
          </button>
        </>
      )}
      {esta && acao.isError && (
        <span className={styles.motivo} role="alert">
          {mensagem(acao.error)}
        </span>
      )}
    </div>
  );
}
