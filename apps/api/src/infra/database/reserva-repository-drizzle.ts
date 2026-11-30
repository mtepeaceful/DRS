import { eq, sql } from 'drizzle-orm';
import type { ReservaRepository } from '../../application/ports/reserva-repository.js';
import type { Database } from './client.js';
import { reservas } from './schema.js';

export class ReservaRepositoryDrizzle implements ReservaRepository {
  constructor(private readonly db: Database) {}

  async ler(chave: string): Promise<unknown> {
    const [linha] = await this.db
      .select({ dados: reservas.dados })
      .from(reservas)
      .where(eq(reservas.chave, chave));

    return linha?.dados ?? null;
  }

  async guardar(chave: string, dados: unknown): Promise<void> {
    await this.db
      .insert(reservas)
      .values({ chave, dados })
      .onConflictDoUpdate({
        target: reservas.chave,
        set: { dados, atualizadaEm: sql`now()` },
      });
  }
}
