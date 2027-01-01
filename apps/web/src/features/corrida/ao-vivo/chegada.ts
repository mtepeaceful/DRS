import { createContext, useContext } from 'react';

/** O que a pista sabe da sua chegada, para o resultado comemorar: posições ganhas e quem ficou atrás. */
export interface Chegada {
  ganhou: number;
  bateu: string | null;
  /** Se o seu carro não terminou: o que houve, por quê e a dica para a próxima. */
  fim: { titulo: string; causa: string; dica: string } | null;
  /** O que fazer na próxima, para quem chegou atrás. */
  recado: string | null;
}

export const ChegadaNaPista = createContext<Chegada | null>(null);

export function useChegada() {
  return useContext(ChegadaNaPista);
}
