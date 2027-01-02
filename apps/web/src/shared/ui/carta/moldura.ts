import type { CSSProperties } from 'react';
import styles from './Carta.module.css';

/** A moldura da raridade: classe, selo e cor, para o elemento que for a carta. */
export function moldura(selo: string, cor: string, extra?: string) {
  return {
    className: extra ? `${styles.moldura} ${extra}` : (styles.moldura as string),
    'data-selo': selo,
    style: { '--r': cor } as CSSProperties,
  };
}
