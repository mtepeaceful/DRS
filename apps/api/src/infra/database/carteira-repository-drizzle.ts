import { inventarioSchema, inventarioVazio } from '@drs/contracts';
import { eq, sql } from 'drizzle-orm';
import type { Carteira, CarteiraRepository } from '../../application/ports/carteira-repository.js';
import type { Database } from './client.js';
import { carteiras } from './schema.js';

function lerCarteira(linha: { creditos: number; inventario: unknown }): Carteira {
  const inventario = inventarioSchema.safeParse(linha.inventario);

  return {
    creditos: linha.creditos,
    inventario: inventario.success ? inventario.data : inventarioVazio(),
  };
}

export class CarteiraRepositoryDrizzle implements CarteiraRepository {
  constructor(private readonly db: Database) {}

  async buscar(usuarioId: string) {
    const [linha] = await this.db
      .select({ creditos: carteiras.creditos, inventario: carteiras.inventario })
      .from(carteiras)
      .where(eq(carteiras.usuarioId, usuarioId));

    return linha ? lerCarteira(linha) : null;
  }

  async alterar<T>(
    usuarioId: string,
    inicial: () => Promise<Carteira>,
    mudar: (atual: Carteira) => { carteira: Carteira; resultado: T },
  ) {
    const existe = await this.buscar(usuarioId);

    if (!existe) {
      const { creditos, inventario } = await inicial();
      await this.db
        .insert(carteiras)
        .values({ usuarioId, creditos, inventario })
        .onConflictDoNothing();
    }

    return this.db.transaction(async (tx) => {
      // Trava a linha: outra compra espera esta terminar.
      const [linha] = await tx
        .select({ creditos: carteiras.creditos, inventario: carteiras.inventario })
        .from(carteiras)
        .where(eq(carteiras.usuarioId, usuarioId))
        .for('update');

      if (!linha) {
        throw new Error('Carteira sumiu no meio da mudança.');
      }

      const { carteira, resultado } = mudar(lerCarteira(linha));

      await tx
        .update(carteiras)
        .set({
          creditos: carteira.creditos,
          inventario: carteira.inventario,
          atualizadaEm: sql`now()`,
        })
        .where(eq(carteiras.usuarioId, usuarioId));

      return resultado;
    });
  }
}
