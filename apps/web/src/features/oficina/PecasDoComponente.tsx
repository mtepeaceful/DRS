import {
  atributoPrincipal,
  bonusDaEvolucao,
  bonusDaRaridade,
  type CarteiraDTO,
  indiceDaRaridade,
  NIVEL_MAXIMO_DA_PECA,
  precoDaPeca,
  RARIDADES,
  type Raridade,
} from '@drs/contracts';
import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import type { ModeloDaEquipe } from '../garagem/modelos';
import { formatarCreditos } from '../montagem/loja';
import type { PecaNaTela } from './carro-da-garagem';
import {
  CORES_DAS_RARIDADES,
  fotoDaPeca,
  nomeDaCategoria,
  nomeDaPeca,
  nomeDoAtributo,
  NOMES_DAS_RARIDADES,
} from './cartas';
import styles from './Oficina.module.css';

const TEXTOS = {
  pt: {
    pecas: 'Peças',
    nivel: (n: number) => `Nível ${n}`,
    maximo: 'Nível máximo',
    naoTem: 'Não tem',
    noCarro: 'No carro',
    cartas: (tem: number, precisa: number) => `${tem}/${precisa} cartas`,
    melhorar: (preco: string) => `Melhorar · ${preco}`,
    completar: 'Melhorar já',
    faltam: (n: number) => (n === 1 ? 'Falta 1 carta' : `Faltam ${n} cartas`),
    onde: 'As cartas saem nos baús e na loja do dia.',
    comprar: (preco: string) => `Comprar · ${preco}`,
    faltamCreditos: (valor: string) => `Faltam ${valor}. Corra para ganhar!`,
    usar: 'Usar no carro',
    tirar: 'Tirar do carro',
    entrar: 'Entrar para jogar',
    correrCom: 'Correr com',
    pronta: 'dá para melhorar',
  },
  en: {
    pecas: 'Parts',
    nivel: (n: number) => `Level ${n}`,
    maximo: 'Top level',
    naoTem: 'Not yours yet',
    noCarro: 'On the car',
    cartas: (tem: number, precisa: number) => `${tem}/${precisa} cards`,
    melhorar: (preco: string) => `Upgrade · ${preco}`,
    completar: 'Upgrade now',
    faltam: (n: number) => (n === 1 ? '1 card to go' : `${n} cards to go`),
    onde: 'Cards come from crates and the daily shop.',
    comprar: (preco: string) => `Buy · ${preco}`,
    faltamCreditos: (valor: string) => `You need ${valor} more. Race to earn it!`,
    usar: 'Use on the car',
    tirar: 'Take off the car',
    entrar: 'Sign in to play',
    correrCom: 'Race with',
    pronta: 'ready to upgrade',
  },
};

function corDa(raridade: Raridade) {
  return { '--r': CORES_DAS_RARIDADES[raridade] } as CSSProperties;
}

/** Quanto a peça soma no atributo forte dela, com a raridade e o nível. */
function forcaDaPeca({ peca, raridade, nivel }: PecaNaTela) {
  const atributo = atributoPrincipal(peca);
  if (!atributo) return null;

  return {
    atributo,
    valor: Math.round(
      (peca.efeito[atributo] ?? 0) +
        (bonusDaRaridade(peca.efeito, raridade)[atributo] ?? 0) +
        bonusDaEvolucao(nivel ?? 1),
    ),
  };
}

interface PropsDaFila {
  pecas: readonly PecaNaTela[];
  escolhida: PecaNaTela | undefined;
  modelo: ModeloDaEquipe;
  aoEscolher: (chave: string) => void;
}

/** As peças do componente, lado a lado, com a foto delas no carro da pessoa. */
export function FilaDePecas({ pecas, escolhida, modelo, aoEscolher }: PropsDaFila) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const fila = useRef<HTMLUListElement>(null);
  const variasCategorias = new Set(pecas.map((item) => item.categoria)).size > 1;

  // A escolhida fica à vista quando a aba muda.
  useEffect(() => {
    const lista = fila.current;
    const carta = lista?.querySelector<HTMLElement>('[aria-pressed="true"]')?.parentElement;
    if (lista && carta) lista.scrollLeft = carta.offsetLeft - lista.offsetLeft - 40;
  }, [escolhida?.categoria]);

  return (
    <ul ref={fila} className={styles.fila} aria-label={t.pecas}>
      {pecas.map((item) => {
        const { chave, categoria, peca, nivel, noCarro, maior, raridade, podeMelhorar } = item;
        const forca = forcaDaPeca(item);
        return (
          <li key={chave}>
            <button
              type="button"
              className={styles.peca}
              style={corDa(raridade)}
              aria-pressed={chave === escolhida?.chave}
              data-trancada={nivel === undefined || undefined}
              onClick={() => aoEscolher(chave)}
            >
              <img src={fotoDaPeca(modelo, categoria)} alt="" width={420} height={263} />
              {noCarro && <span className={styles.noCarro}>{t.noCarro}</span>}
              {podeMelhorar && (
                <i className={styles.sinal} role="img" aria-label={t.pronta} title={t.pronta} />
              )}
              <span className={styles.textoDaPeca}>
                {variasCategorias && <small>{nomeDaCategoria(categoria, idioma)}</small>}
                <strong>{nomeDaPeca(categoria, peca.id, idioma)}</strong>
                <span>
                  <em>{NOMES_DAS_RARIDADES[idioma][nivel === undefined ? 'comum' : maior]}</em>
                  {' · '}
                  {nivel === undefined ? t.naoTem : t.nivel(nivel)}
                </span>
              </span>
              {forca && <b title={nomeDoAtributo(forca.atributo, idioma)}>+{forca.valor}</b>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

interface PropsDaAcao {
  escolhida: PecaNaTela;
  ganhos: readonly { id: Parameters<typeof nomeDoAtributo>[0]; valor: number }[];
  carteira: CarteiraDTO | null;
  ocupado: boolean;
  /** O bônus de equipe da peça. */
  equipe: ReactNode;
  aoComprar: () => void;
  aoMelhorar: (comFragmentos: boolean) => void;
  aoUsar: (noCarro: boolean) => void;
  aoTrocarRaridade: (raridade: Raridade) => void;
}

/** O próximo passo da peça escolhida, num botão só: comprar, pôr no carro ou melhorar. */
export function AcaoDaPeca({
  escolhida,
  ganhos,
  carteira,
  ocupado,
  equipe,
  aoComprar,
  aoMelhorar,
  aoUsar,
  aoTrocarRaridade,
}: PropsDaAcao) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const locale = useLocale();
  const { categoria, peca, nivel, noCarro, maior, raridade, pedido, motivo } = escolhida;
  const gratis = carteira?.godMode === true;
  const cr = (valor: number) => formatarCreditos(gratis ? 0 : valor, locale);
  const saldo = carteira?.creditos ?? 0;
  const preco = precoDaPeca(peca);
  const custo = nivel === undefined ? preco : (pedido?.creditos ?? 0);
  const temCartas = gratis || pedido?.faltam === 0;
  const semSaldo = carteira !== null && !gratis && saldo < custo;
  const naoPodeUsar = nivel !== undefined && !noCarro && motivo;

  function botao() {
    if (!carteira) {
      return (
        <Link to="/entrar?voltar=/oficina" className={styles.melhorar}>
          {t.entrar}
        </Link>
      );
    }
    if (nivel === undefined) {
      return (
        <button
          type="button"
          className={styles.melhorar}
          disabled={ocupado || semSaldo}
          onClick={aoComprar}
        >
          {t.comprar(cr(preco))}
        </button>
      );
    }
    if (!noCarro && !motivo) {
      return (
        <button
          type="button"
          className={styles.melhorar}
          disabled={ocupado}
          onClick={() => aoUsar(true)}
        >
          {t.usar}
        </button>
      );
    }
    if (!pedido) return null;
    if (!temCartas && !pedido.completaComFragmentos) {
      return (
        <button type="button" className={styles.melhorar} disabled>
          {t.faltam(pedido.faltam)}
        </button>
      );
    }
    return (
      <button
        type="button"
        className={styles.melhorar}
        data-pronto=""
        disabled={ocupado || semSaldo}
        onClick={() => aoMelhorar(!temCartas)}
      >
        {temCartas ? (
          t.melhorar(cr(pedido.creditos))
        ) : (
          <span>
            {t.completar}
            <small>{`${pedido.fragmentos.toLocaleString(locale)} ◆ + ${cr(pedido.creditos)}`}</small>
          </span>
        )}
      </button>
    );
  }

  const aviso =
    naoPodeUsar ||
    (nivel === undefined && carteira && motivo) ||
    (semSaldo &&
    (nivel === undefined || temCartas || pedido?.completaComFragmentos) &&
    (nivel === undefined || noCarro)
      ? t.faltamCreditos(cr(custo - saldo))
      : pedido && !temCartas && noCarro
        ? t.onde
        : null);

  return (
    <section className={styles.acao} aria-label={nomeDaPeca(categoria, peca.id, idioma)}>
      <div>
        <h3>{nomeDaPeca(categoria, peca.id, idioma)}</h3>
        <p className={styles.ganhos}>
          {nivel !== undefined && (
            <span>
              {pedido && noCarro ? (
                <>
                  {t.nivel(nivel)} → <b>{pedido.para}</b>
                </>
              ) : nivel === NIVEL_MAXIMO_DA_PECA ? (
                t.maximo
              ) : (
                t.nivel(nivel)
              )}
            </span>
          )}
          {ganhos.map(({ id, valor }) => (
            <span key={id}>
              {nomeDoAtributo(id, idioma)}{' '}
              <b data-perda={valor < 0 || undefined}>{valor > 0 ? `+${valor}` : valor}</b>
            </span>
          ))}
        </p>
        {equipe}
      </div>
      {pedido && (
        <div
          className={styles.cartas}
          data-cheia={pedido.faltam === 0 || undefined}
          role="progressbar"
          aria-label={t.cartas(pedido.cartas, pedido.precisa)}
          aria-valuemin={0}
          aria-valuemax={pedido.precisa}
          aria-valuenow={Math.min(pedido.cartas, pedido.precisa)}
        >
          <i style={{ width: `${Math.min(100, (pedido.cartas / pedido.precisa) * 100)}%` }} />
          <span>{t.cartas(pedido.cartas, pedido.precisa)}</span>
        </div>
      )}
      {maior !== 'comum' && nivel !== undefined && (
        <div className={styles.raridades} role="group" aria-label={t.correrCom}>
          {RARIDADES.slice(0, indiceDaRaridade(maior) + 1).map((opcao) => (
            <button
              key={opcao}
              type="button"
              style={corDa(opcao)}
              aria-pressed={opcao === raridade}
              disabled={ocupado}
              onClick={() => aoTrocarRaridade(opcao)}
            >
              {NOMES_DAS_RARIDADES[idioma][opcao]}
            </button>
          ))}
        </div>
      )}
      {aviso && <p className={styles.aviso}>{aviso}</p>}
      {botao()}
      {noCarro && (
        <button
          type="button"
          className={styles.tirar}
          disabled={ocupado}
          onClick={() => aoUsar(false)}
        >
          {t.tirar}
        </button>
      )}
    </section>
  );
}
