import { type CarteiraDTO, NIVEL_MAXIMO_DA_PECA, precoDaPeca } from '@drs/contracts';
import { type ReactNode, useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { FrenteDaCarta } from '../../shared/ui/carta/Carta';
import { moldura } from '../../shared/ui/carta/moldura';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import type { ModeloDaEquipe } from '../garagem/modelos';
import { formatarCreditos } from '../montagem/loja';
import type { PecaNaTela } from './carro-da-garagem';
import {
  arteDaPeca,
  atributosDaCarta,
  CORES_DAS_RARIDADES,
  ESTRELAS_DAS_RARIDADES,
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
    noCarro: '✓ Equipada',
    equipar: 'Equipar',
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
    noCarro: '✓ Equipped',
    equipar: 'Equip',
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

interface PropsDaFila {
  pecas: readonly PecaNaTela[];
  escolhida: PecaNaTela | undefined;
  modelo: ModeloDaEquipe;
  aoEscolher: (chave: string) => void;
  /** O botão "Equipar" da própria carta (sem ele, visitante). */
  aoEquipar?: ((peca: PecaNaTela) => void) | undefined;
  ocupado?: boolean;
}

/** As peças da categoria, lado a lado (a equipada primeiro), em cartas. */
export function FilaDePecas({
  pecas,
  escolhida,
  modelo,
  aoEscolher,
  aoEquipar,
  ocupado = false,
}: PropsDaFila) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const fila = useRef<HTMLUListElement>(null);
  const emOrdem = [...pecas].sort((a, b) => Number(b.noCarro) - Number(a.noCarro));
  const equipada = emOrdem[0]?.noCarro ? emOrdem[0].chave : undefined;

  // A escolhida fica à vista quando a aba muda.
  useEffect(() => {
    const lista = fila.current;
    const carta = lista?.querySelector<HTMLElement>('[aria-pressed="true"]')?.parentElement;
    if (lista && carta) lista.scrollLeft = carta.offsetLeft - lista.offsetLeft - 40;
  }, [escolhida?.categoria, equipada]);

  return (
    <ul ref={fila} className={styles.fila} aria-label={t.pecas}>
      {emOrdem.map((item) => {
        const { chave, categoria, peca, nivel, noCarro, raridade, podeMelhorar, motivo } = item;
        const selo = nivel === undefined ? 'comum' : raridade;
        return (
          <li
            key={chave}
            {...moldura(selo, CORES_DAS_RARIDADES[selo], styles.peca)}
            data-equipada={noCarro || undefined}
            data-trancada={nivel === undefined || undefined}
            data-bloqueada={nivel === undefined || undefined}
          >
            <button
              type="button"
              className={styles.escolher}
              aria-pressed={chave === escolhida?.chave}
              onClick={() => aoEscolher(chave)}
            >
              <FrenteDaCarta
                raridade={NOMES_DAS_RARIDADES[idioma][selo]}
                estrelas={ESTRELAS_DAS_RARIDADES[selo]}
                nome={nomeDaPeca(categoria, peca.id, idioma)}
                categoria={nomeDaCategoria(categoria, idioma)}
                atributos={atributosDaCarta(peca, idioma, selo, nivel)}
              >
                <img src={arteDaPeca(modelo, categoria)} alt="" loading="lazy" />
              </FrenteDaCarta>
              <span className={nivel === undefined ? styles.escondido : styles.nivel}>
                {nivel === undefined ? t.naoTem : t.nivel(nivel)}
              </span>
            </button>
            {podeMelhorar && (
              <i className={styles.sinal} role="img" aria-label={t.pronta} title={t.pronta} />
            )}
            {noCarro ? (
              <span className={styles.noCarro}>{t.noCarro}</span>
            ) : (
              aoEquipar &&
              nivel !== undefined &&
              !motivo && (
                <button
                  type="button"
                  className={styles.equipar}
                  disabled={ocupado}
                  onClick={() => aoEquipar(item)}
                >
                  {t.equipar}
                </button>
              )
            )}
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
}: PropsDaAcao) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const locale = useLocale();
  const { categoria, peca, nivel, noCarro, pedido, motivo } = escolhida;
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
        <small className={styles.onde}>{nomeDaCategoria(categoria, idioma)}</small>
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
