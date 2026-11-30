import type { ReservaRepository } from '../ports/reserva-repository.js';

const UMA_HORA = 60 * 60_000;

interface Opcoes<T> {
  reserva: ReservaRepository;
  chave: string;
  /** Confere o que veio do banco; devolve null se não servir mais. */
  validar: (dados: unknown) => T[] | null;
  /** Intervalo mínimo entre duas gravações da mesma lista. */
  intervalo?: number;
  agora?: () => number;
}

/**
 * Envolve a busca de uma lista: quando ela funciona, guarda uma cópia no
 * banco (no máximo uma vez por intervalo); quando falha, devolve a última
 * cópia guardada. Sem cópia, o erro original segue.
 */
export function comReserva<T>(
  buscar: () => Promise<T[]>,
  { reserva, chave, validar, intervalo = UMA_HORA, agora = Date.now }: Opcoes<T>,
): () => Promise<T[]> {
  let guardadaEm = Number.NEGATIVE_INFINITY;

  return async () => {
    try {
      const lista = await buscar();

      if (lista.length > 0 && agora() - guardadaEm >= intervalo) {
        guardadaEm = agora();
        await reserva.guardar(chave, lista).catch(() => {
          guardadaEm = Number.NEGATIVE_INFINITY;
        });
      }

      return lista;
    } catch (erro) {
      const salva = validar(await reserva.ler(chave).catch(() => null));

      if (salva && salva.length > 0) {
        return salva;
      }

      throw erro;
    }
  };
}
