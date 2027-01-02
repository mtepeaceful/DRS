import type { ReactNode } from 'react';
import styles from './Carta.module.css';

export interface AtributoNaCarta {
  nome: string;
  valor: number;
}

interface PropsDaFrente {
  /** O nome da raridade ("Épica"). */
  raridade: string;
  /** Quantas estrelas; 0 mostra ???. */
  estrelas: number;
  /** Texto, ou o link que abre a carta. */
  nome: ReactNode;
  categoria?: string | undefined;
  atributos?: readonly AtributoNaCarta[];
  /** A arte: uma imagem ou um desenho. */
  children: ReactNode;
}

/**
 * O que a carta mostra, de cima para baixo. É tudo `span`: cabe dentro de um
 * botão (a carta que se escolhe) e de um item de lista.
 */
export function FrenteDaCarta({
  raridade,
  estrelas,
  nome,
  categoria,
  atributos = [],
  children,
}: PropsDaFrente) {
  return (
    <>
      <strong className={styles.nome}>{nome}</strong>
      {/* A raridade se vê pela cor e pelas estrelas; o nome fica para quem ouve a tela. */}
      <span className={styles.faixa}>{raridade}</span>
      <span className={styles.estrelas} aria-hidden="true">
        {estrelas === 0 ? '???' : '★'.repeat(estrelas)}
      </span>
      <span className={styles.arte}>{children}</span>
      <span className={styles.brilho} aria-hidden="true" />
      {categoria && <span className={styles.categoria}>{categoria}</span>}
      {atributos.length > 0 && (
        <span className={styles.atributos}>
          {atributos.map(({ nome: atributo, valor }) => (
            <span key={atributo}>
              <b data-perda={valor < 0 || undefined}>{valor > 0 ? `+${valor}` : valor}</b>{' '}
              {atributo}
            </span>
          ))}
        </span>
      )}
    </>
  );
}
