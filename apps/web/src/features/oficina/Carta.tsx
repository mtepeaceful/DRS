import type { CSSProperties } from 'react';
import { type IdDaCategoria, type Raridade, regraDaPecaPorId } from '@drs/contracts';
import { useIdioma } from '../../shared/i18n/idioma';
import {
  CORES_DAS_RARIDADES,
  linhasDoEfeito,
  NOMES_DAS_RARIDADES,
  nomeDaCategoria,
  nomeDaPeca,
  nomeDoAtributo,
  simboloDaCategoria,
} from './cartas';
import styles from './Oficina.module.css';

interface Props {
  categoria: IdDaCategoria;
  peca: string;
  raridade: Raridade;
  /** Nível de evolução (1 a 5), quando a pessoa tem a peça. */
  nivel?: number | undefined;
  tamanho?: 'grande' | 'media';
}

/** A carta da peça: moldura na cor da raridade, símbolo, nome e o efeito com o bônus. */
export function Carta({ categoria, peca, raridade, nivel, tamanho = 'media' }: Props) {
  const idioma = useIdioma();
  const regra = regraDaPecaPorId(categoria, peca)?.peca;
  const estilo = { '--cor-da-raridade': CORES_DAS_RARIDADES[raridade] } as CSSProperties;

  return (
    <div
      className={`${styles.carta} ${styles[`carta-${raridade}`] ?? ''} ${tamanho === 'grande' ? styles.cartaGrande : ''}`}
      style={estilo}
    >
      <div className={styles.brilhoDaCarta} aria-hidden="true" />
      <p className={styles.raridadeDaCarta}>{NOMES_DAS_RARIDADES[idioma][raridade]}</p>
      <p className={styles.simbolo} aria-hidden="true">
        {simboloDaCategoria(categoria)}
      </p>
      <p className={styles.categoriaDaCarta}>{nomeDaCategoria(categoria, idioma)}</p>
      <p className={styles.nomeDaCarta}>{nomeDaPeca(categoria, peca, idioma)}</p>
      {regra && (
        <ul className={styles.efeitos}>
          {linhasDoEfeito(regra, raridade).map(({ atributo, valor, bonus }) => (
            <li key={atributo} className={valor > 0 ? styles.bom : styles.ruim}>
              <span>{nomeDoAtributo(atributo, idioma)}</span>
              <strong>
                {valor > 0 ? '+' : ''}
                {valor}
                {bonus > 0 && <em> +{bonus.toLocaleString(idioma)}</em>}
              </strong>
            </li>
          ))}
        </ul>
      )}
      {nivel !== undefined && (
        <p className={styles.nivelDaCarta}>
          {'★'.repeat(nivel)}
          <span>{'★'.repeat(Math.max(0, 5 - nivel))}</span>
        </p>
      )}
    </div>
  );
}
