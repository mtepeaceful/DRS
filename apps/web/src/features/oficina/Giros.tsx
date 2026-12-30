import {
  type CarteiraDTO,
  faltaNoGiro,
  faltaParaOTrofeu,
  NIVEIS_DE_GIRO,
  type NivelDeGiro,
  oficinaDe,
  type PedidoDeGiroDTO,
  QUANTIDADES_DE_GIRO,
  RARIDADES,
  REGRAS_DOS_GIROS,
} from '@drs/contracts';
import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import type { AvisoNoCartao } from './api';
import { Bau } from './Bau';
import styles from './Baus.module.css';
import {
  BAU_DO_GIRO,
  CORES_DAS_RARIDADES,
  CORES_DOS_BAUS,
  NOMES_DAS_RARIDADES,
  NOMES_DOS_BAUS,
} from './cartas';
import { ErroNoCartao } from './ErroNoCartao';

const TEXTOS = {
  pt: {
    titulo: 'Giros',
    dica: 'Cada giro é um item na hora: peça, pintura, adesivo ou até um carro.',
    automatico: 'Automático',
    explica: 'Gira sozinho até sair algo especial, acabar o espaço ou os créditos.',
    chances: (nome: string) => `Chances do ${nome}`,
    garantia: (raridade: string, n: number) =>
      n <= 1 ? `${raridade} garantida no próximo!` : `${raridade} garantida em até ${n} giros`,
    trofeu: (n: number) => (n <= 1 ? 'Troféu no próximo giro' : `Troféu em ${n} giros`),
    rotulo: (nome: string, n: number, preco: string) => `${nome}: girar ${n}x por ${preco}`,
    gratis: 'Grátis',
    desconto: (n: number) => `-${n}%`,
    faltam: 'Sem créditos? Corra e ganhe mais.',
    sempre: 'Só créditos do jogo. Nunca dinheiro de verdade.',
  },
  en: {
    titulo: 'Spins',
    dica: 'Every spin is an item right away: a part, a livery, a sticker or even a car.',
    automatico: 'Auto',
    explica: 'Keeps spinning until something special drops or you run out of room or credits.',
    chances: (nome: string) => `${nome} odds`,
    garantia: (raridade: string, n: number) =>
      n <= 1 ? `${raridade} guaranteed next!` : `${raridade} guaranteed within ${n} spins`,
    trofeu: (n: number) => (n <= 1 ? 'Trophy on the next spin' : `Trophy in ${n} spins`),
    rotulo: (nome: string, n: number, preco: string) => `${nome}: spin ${n}x for ${preco}`,
    gratis: 'Free',
    desconto: (n: number) => `-${n}%`,
    faltam: 'Out of credits? Race to earn more.',
    sempre: 'Game credits only. Never real money.',
  },
};

interface Props {
  carteira: CarteiraDTO | null;
  erro: AvisoNoCartao | null;
  ocupado: boolean;
  automatico: boolean;
  aoMudarAutomatico: (ligado: boolean) => void;
  aoGirar: (pedido: PedidoDeGiroDTO) => void;
}

/** Os três níveis de giro lado a lado: quanto custa, o que sai e o que é garantido. */
export function Giros({ carteira, erro, ocupado, automatico, aoMudarAutomatico, aoGirar }: Props) {
  const t = useTextos(TEXTOS);
  const semPara = carteira !== null && !carteira.godMode && carteira.creditos < 20;

  return (
    <section className={styles.giros} aria-labelledby="giros">
      <header>
        <div>
          <h2 id="giros">{t.titulo}</h2>
          <p>{t.dica}</p>
        </div>
        <label className={styles.automatico} title={t.explica}>
          <input
            type="checkbox"
            role="switch"
            checked={automatico}
            onChange={(evento) => aoMudarAutomatico(evento.target.checked)}
          />
          {t.automatico}
        </label>
      </header>
      {automatico && <p className={styles.explica}>{t.explica}</p>}
      <ErroNoCartao erro={erro} onde="giros" />
      <ul>
        {NIVEIS_DE_GIRO.map((nivel) => (
          <Nivel
            key={nivel}
            nivel={nivel}
            carteira={carteira}
            ocupado={ocupado}
            aoGirar={aoGirar}
          />
        ))}
      </ul>
      <p className={styles.explica}>
        {semPara && (
          <>
            <Link to="/corrida">{t.faltam}</Link>{' '}
          </>
        )}
        {t.sempre}
      </p>
    </section>
  );
}

function Nivel({
  nivel,
  carteira,
  ocupado,
  aoGirar,
}: Pick<Props, 'carteira' | 'ocupado' | 'aoGirar'> & { nivel: NivelDeGiro }) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const locale = useLocale();
  const { preco, levas, chances, garantia } = REGRAS_DOS_GIROS[nivel];
  const nome = NOMES_DOS_BAUS[idioma][`giro-${nivel}`];
  const raridades = NOMES_DAS_RARIDADES[idioma];
  const oficina = oficinaDe(carteira?.inventario);
  const falta = faltaNoGiro(oficina, nivel);
  const gratis = carteira?.godMode === true;

  return (
    <li
      className={styles.nivel}
      data-nivel={nivel}
      style={{ '--cor': CORES_DOS_BAUS[`giro-${nivel}`] } as CSSProperties}
    >
      <Bau tipo={BAU_DO_GIRO[nivel]} />
      <h3>{nome}</h3>
      <ul className={styles.chances} aria-label={t.chances(nome)}>
        {RARIDADES.filter((raridade) => chances[raridade] > 0)
          .toReversed()
          .map((raridade) => (
            <li key={raridade} style={{ '--r': CORES_DAS_RARIDADES[raridade] } as CSSProperties}>
              {raridades[raridade]}{' '}
              <b>
                {chances[raridade].toLocaleString(locale, {
                  style: 'percent',
                  maximumFractionDigits: 1,
                })}
              </b>
            </li>
          ))}
      </ul>
      <div
        className={styles.garantia}
        style={{ '--r': CORES_DAS_RARIDADES[garantia.raridade] } as CSSProperties}
      >
        <span>{t.garantia(raridades[garantia.raridade], falta)}</span>
        <progress max={garantia.giros} value={garantia.giros - falta} aria-hidden="true" />
        {nivel === 'diamante' && <small>{t.trofeu(faltaParaOTrofeu(oficina))}</small>}
      </div>
      <div className={styles.levas}>
        {QUANTIDADES_DE_GIRO.map((quantos) => {
          const valor = levas[quantos];
          const desconto = Math.round((1 - valor / (preco * quantos)) * 100);
          const custo = gratis ? t.gratis : `${valor.toLocaleString(locale)} CR`;
          return (
            <button
              key={quantos}
              type="button"
              disabled={ocupado || !carteira || (!gratis && carteira.creditos < valor)}
              aria-label={t.rotulo(nome, quantos, custo)}
              onClick={() => aoGirar({ nivel, quantos })}
            >
              <b>{quantos}x</b>
              <span>{custo}</span>
              {desconto > 0 && !gratis && <i>{t.desconto(desconto)}</i>}
            </button>
          );
        })}
      </div>
    </li>
  );
}
