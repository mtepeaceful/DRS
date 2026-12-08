import { type GaragemDoUsuarioDTO, garagemDoUsuarioSchema } from '@drs/contracts';
import { eq, sql } from 'drizzle-orm';
import type { GaragemRepository } from '../../application/ports/garagem-repository.js';
import type { Database } from './client.js';
import { garagens } from './schema.js';

export class GaragemRepositoryDrizzle implements GaragemRepository {
  constructor(private readonly db: Database) {}

  async buscar(usuarioId: string) {
    const [linha] = await this.db
      .select({ vagas: garagens.vagas, exposto: garagens.exposto })
      .from(garagens)
      .where(eq(garagens.usuarioId, usuarioId));

    // Uma garagem gravada num formato antigo volta vazia em vez de quebrar a página.
    const lida = garagemDoUsuarioSchema.safeParse(linha);

    return lida.success ? lida.data : null;
  }

  async guardar(usuarioId: string, { vagas, exposto }: GaragemDoUsuarioDTO) {
    await this.db
      .insert(garagens)
      .values({ usuarioId, vagas, exposto })
      .onConflictDoUpdate({
        target: garagens.usuarioId,
        set: { vagas, exposto, atualizadaEm: sql`now()` },
      });
  }
}
