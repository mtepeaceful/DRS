import type { InventarioDTO } from '@drs/contracts';

/** Os créditos e as peças de uma pessoa. */
export interface Carteira {
  creditos: number;
  inventario: InventarioDTO;
  /** O dia (AAAA-MM-DD) da conta de corridas premiadas. */
  dia: string | null;
  /** Corridas feitas nesse dia. */
  corridasHoje: number;
  /** Pontos do ranking e as corridas valendo (vitórias e total). */
  pontos: number;
  vitorias: number;
  corridasValendo: number;
}

/**
 * As carteiras da economia da garagem. `alterar` trava a carteira enquanto a
 * mudança é feita, para duas compras ao mesmo tempo não gastarem o mesmo saldo.
 */
export interface CarteiraRepository {
  buscar(usuarioId: string): Promise<Carteira | null>;
  /**
   * Cria a carteira com `inicial` se ela não existir e aplica `mudar`. Se
   * `mudar` lançar um erro, nada é gravado.
   */
  alterar<T>(
    usuarioId: string,
    inicial: () => Promise<Carteira>,
    mudar: (atual: Carteira) => { carteira: Carteira; resultado: T },
  ): Promise<T>;
}
