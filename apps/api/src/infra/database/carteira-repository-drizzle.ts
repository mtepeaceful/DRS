import { inventarioSchema, inventarioVazio } from '@drs/contracts';
import { eq, sql } from 'drizzle-orm';
import type { Carteira, CarteiraRepository } from '../../application/ports/carteira-repository.js';
import type { Database } from './client.js';
import { carteiras } from './schema.js';

interface Linha {
  creditos: number;
  inventario: unknown;
  dia: string | null;
  corridasHoje: number;
  pontos: number;
  vitorias: number;
  corridasValendo: number;
}

const colunas = {
  creditos: carteiras.creditos,
  inventario: carteiras.inventario,
  dia: carteiras.dia,
  corridasHoje: carteiras.corridasHoje,
  pontos: carteiras.pontos,
  vitorias: carteiras.vitorias,
  corridasValendo: carteiras.corridasValendo,
};

/**
 * Uma parte estragada não pode levar as peças junto: sem a progressão diária,
 * ou sem ela e a Oficina, o resto vale.
 */
function lerInventario(guardado: unknown) {
  if (typeof guardado !== 'object' || guardado === null) return inventarioVazio();

  const tentativas = [
    guardado,
    { ...guardado, diario: undefined },
    { ...guardado, oficina: undefined },
    { ...guardado, diario: undefined, oficina: undefined },
  ];
  for (const tentativa of tentativas) {
    const lido = inventarioSchema.safeParse(tentativa);
    if (lido.success) return lido.data;
  }

  return inventarioVazio();
}

function lerCarteira(linha: Linha): Carteira {
  return {
    creditos: linha.creditos,
    inventario: lerInventario(linha.inventario),
    dia: linha.dia,
    corridasHoje: linha.corridasHoje,
    pontos: linha.pontos,
    vitorias: linha.vitorias,
    corridasValendo: linha.corridasValendo,
  };
}

export class CarteiraRepositoryDrizzle implements CarteiraRepository {
  constructor(private readonly db: Database) {}

  async buscar(usuarioId: string) {
    const [linha] = await this.db
      .select(colunas)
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
      await this.db
        .insert(carteiras)
        .values({ usuarioId, ...(await inicial()) })
        .onConflictDoNothing();
    }

    return this.db.transaction(async (tx) => {
      // Trava a linha: outra compra espera esta terminar.
      const [linha] = await tx
        .select(colunas)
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
          dia: carteira.dia,
          corridasHoje: carteira.corridasHoje,
          pontos: carteira.pontos,
          vitorias: carteira.vitorias,
          corridasValendo: carteira.corridasValendo,
          atualizadaEm: sql`now()`,
        })
        .where(eq(carteiras.usuarioId, usuarioId));

      return resultado;
    });
  }
}
