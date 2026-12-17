import {
  type CarteiraDTO,
  chaveDaPeca,
  CUSTO_DA_EVOLUCAO,
  type IdDaCategoria,
  maestriaParaEvoluir,
  NIVEL_MAXIMO_DA_PECA,
  nivelDaMaestria,
  oficinaDe,
  pecaGratis,
  raridadeEmUso,
  precoDaPeca,
  type RegraDaPeca,
  valorDeVenda,
} from '@drs/contracts';
import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { CORES_DAS_RARIDADES, NOMES_DAS_RARIDADES } from '../oficina/cartas';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import { useConfirmar } from '../../shared/ui/Confirmar';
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
    perguntaComprar: (peca: string) => `Comprar ${peca}?`,
    perguntaEvoluir: (peca: string, nivel: number) => `Evoluir ${peca} para o nível ${nivel}?`,
    perguntaVender: (peca: string) => `Vender ${peca}?`,
    gasto: (valor: string, depois: string) =>
      `Você gasta ${valor} e fica com ${depois}. Créditos gastos não voltam.`,
    gratis: 'No god mode a loja não cobra.',
    venda: (valor: string, nivel: number) =>
      `Você recebe ${valor} e perde a peça e o nível ${nivel} dela. Para tê-la de novo, precisa comprar outra vez pelo preço cheio.`,
    simComprar: (valor: string) => `Comprar por ${valor}`,
    simEvoluir: (valor: string) => `Evoluir por ${valor}`,
    simVender: (valor: string) => `Vender por ${valor}`,
    pedeMaestria: (nivel: number) => `Evoluir pede maestria ${nivel} (corra com a peça)`,
    oficina: 'Ver na Oficina',
  },
  en: {
    preco: (valor: string) => `Price: ${valor}`,
    entrar: 'Sign in to buy',
    comprar: (valor: string) => `Buy · ${valor}`,
    sua: (nivel: number) => `Yours · level ${nivel} of ${NIVEL_MAXIMO_DA_PECA}`,
    evoluir: (valor: string) => `Upgrade · ${valor}`,
    vender: (valor: string) => `Sell · ${valor}`,
    rotulo: (acao: string, peca: string) => `${acao}: ${peca}`,
    perguntaComprar: (peca: string) => `Buy ${peca}?`,
    perguntaEvoluir: (peca: string, nivel: number) => `Upgrade ${peca} to level ${nivel}?`,
    perguntaVender: (peca: string) => `Sell ${peca}?`,
    gasto: (valor: string, depois: string) =>
      `You spend ${valor} and keep ${depois}. Spent credits don’t come back.`,
    gratis: 'In god mode the shop charges nothing.',
    venda: (valor: string, nivel: number) =>
      `You get ${valor} and lose the part and its level ${nivel}. To have it again you must buy it at full price.`,
    simComprar: (valor: string) => `Buy for ${valor}`,
    simEvoluir: (valor: string) => `Upgrade for ${valor}`,
    simVender: (valor: string) => `Sell for ${valor}`,
    pedeMaestria: (nivel: number) => `Upgrading needs mastery ${nivel} (race with the part)`,
    oficina: 'See in the Workshop',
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
  const idioma = useIdioma();
  const locale = useLocale();
  const { peca: acao } = useLoja();
  const mensagem = useMensagemDaConta();
  const [janela, confirmar] = useConfirmar();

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

  const chave = chaveDaPeca(categoria, peca.id);
  const nivel = carteira.inventario.pecas[chave];
  const oficina = oficinaDe(carteira.inventario);
  const raridade = raridadeEmUso(oficina, chave);
  const maestria = nivelDaMaestria(oficina.maestria[chave] ?? 0);
  const faltaMaestria =
    nivel !== undefined &&
    !carteira.godMode &&
    maestria < maestriaParaEvoluir(Math.min(NIVEL_MAXIMO_DA_PECA, nivel + 1));
  const pedido = { categoria, peca: peca.id };
  const esta = acao.variables?.categoria === categoria && acao.variables.peca === peca.id;
  const gratis = carteira.godMode;
  const saldo = carteira.creditos;
  const custo = (valor: number) => (gratis ? t.gratis : t.gasto(cr(valor), cr(saldo - valor)));

  async function comprar() {
    const sim = await confirmar({
      titulo: t.perguntaComprar(nome),
      texto: <p>{custo(preco)}</p>,
      confirmar: t.simComprar(cr(gratis ? 0 : preco)),
    });
    if (sim) acao.mutate({ acao: 'comprar', ...pedido });
  }

  async function evoluir(proximo: number) {
    const valor = CUSTO_DA_EVOLUCAO[proximo] ?? 0;
    const sim = await confirmar({
      titulo: t.perguntaEvoluir(nome, proximo),
      texto: <p>{custo(valor)}</p>,
      confirmar: t.simEvoluir(cr(gratis ? 0 : valor)),
    });
    if (sim) acao.mutate({ acao: 'evoluir', ...pedido });
  }

  async function vender(nivelAtual: number) {
    const valor = valorDeVenda(peca, nivelAtual);
    const sim = await confirmar({
      titulo: t.perguntaVender(nome),
      texto: <p>{t.venda(cr(valor), nivelAtual)}</p>,
      confirmar: t.simVender(cr(valor)),
      perigo: true,
    });
    if (sim) acao.mutate({ acao: 'vender', ...pedido });
  }

  return (
    <div className={styles.loja}>
      {nivel === undefined ? (
        <button
          type="button"
          className={styles.botaoDaLoja}
          disabled={acao.isPending || (!gratis && carteira.creditos < preco)}
          aria-label={t.rotulo(t.comprar(cr(gratis ? 0 : preco)), nome)}
          onClick={() => void comprar()}
        >
          {t.comprar(cr(gratis ? 0 : preco))}
        </button>
      ) : (
        <>
          <span className={styles.sua}>
            {t.sua(nivel)}{' '}
            <Link
              to="/oficina"
              title={t.oficina}
              style={{ color: CORES_DAS_RARIDADES[raridade] } as CSSProperties}
            >
              ◆ {NOMES_DAS_RARIDADES[idioma][raridade]}
            </Link>
          </span>
          {nivel < NIVEL_MAXIMO_DA_PECA && (
            <button
              type="button"
              className={styles.botaoDaLoja}
              disabled={
                acao.isPending ||
                faltaMaestria ||
                (!gratis && carteira.creditos < (CUSTO_DA_EVOLUCAO[nivel + 1] ?? 0))
              }
              title={faltaMaestria ? t.pedeMaestria(maestriaParaEvoluir(nivel + 1)) : undefined}
              aria-label={t.rotulo(t.evoluir(cr(CUSTO_DA_EVOLUCAO[nivel + 1] ?? 0)), nome)}
              onClick={() => void evoluir(nivel + 1)}
            >
              {t.evoluir(cr(gratis ? 0 : (CUSTO_DA_EVOLUCAO[nivel + 1] ?? 0)))}
            </button>
          )}
          <button
            type="button"
            className={styles.botaoDaLojaSuave}
            disabled={acao.isPending}
            aria-label={t.rotulo(t.vender(cr(valorDeVenda(peca, nivel))), nome)}
            onClick={() => void vender(nivel)}
          >
            {t.vender(cr(valorDeVenda(peca, nivel)))}
          </button>
        </>
      )}
      {faltaMaestria && nivel !== undefined && nivel < NIVEL_MAXIMO_DA_PECA && (
        <span className={styles.motivo}>{t.pedeMaestria(maestriaParaEvoluir(nivel + 1))}</span>
      )}
      {esta && acao.isError && (
        <span className={styles.motivo} role="alert">
          {mensagem(acao.error)}
        </span>
      )}
      {janela}
    </div>
  );
}
