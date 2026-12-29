import type { Carteira } from './carteira-repository.js';

/** Um convite de troca sem resposta. */
export interface TrocaAberta {
  id: string;
  deId: string;
  paraId: string;
  de: string;
  para: string;
  /** A peça de quem convida e a peça que ela pede. */
  da: string;
  quer: string;
}

export interface NovaTroca {
  deId: string;
  paraId: string;
  da: string;
  quer: string;
}

/** Os convites de troca de cartas entre amigos. */
export interface TrocaRepository {
  /** A pessoa com esse apelido (só quem confirmou o email). */
  pessoa(apelido: string): Promise<{ id: string; apelido: string } | null>;
  /** Os convites abertos que a pessoa mandou ou recebeu, do mais novo ao mais antigo. */
  abertas(usuarioId: string): Promise<TrocaAberta[]>;
  /** Trocas feitas por ela desde `desde`. */
  feitas(usuarioId: string, desde: Date): Promise<number>;
  criar(troca: NovaTroca): Promise<void>;
  /** Apaga o convite, se ainda estiver aberto. */
  apagar(id: string): Promise<void>;
  /**
   * Fecha a troca com as duas carteiras travadas: `mudar` recebe as carteiras
   * e quantas trocas cada um já fez desde `desde`. Se `mudar` lançar um erro,
   * nada é gravado. Null se o convite já não está aberto.
   */
  fechar(
    id: string,
    desde: Date,
    mudar: (
      troca: NovaTroca,
      atual: { de: Carteira; para: Carteira; feitasDe: number; feitasPara: number },
    ) => { de: Carteira; para: Carteira },
  ): Promise<Carteira | null>;
}
