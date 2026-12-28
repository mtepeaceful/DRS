import { eq, sql } from 'drizzle-orm';
import type { Carteira, CarteiraRepository } from '../../application/ports/carteira-repository.js';
import { lerInventario } from '../../application/garagem/reparar-inventario.js';
import type { Database } from './client.js';
import { carteiras, inventariosComDefeito } from './schema.js';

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

/** Avisa que um inventário com defeito foi consertado (os dados de antes ficam guardados). */
export type AvisoDeReparo = (reparo: { usuarioId: string; defeitos: string[] }) => void;

function lerCarteira(
  linha: Linha,
  inventario = lerInventario(linha.inventario).inventario,
): Carteira {
  return {
    creditos: linha.creditos,
    inventario,
    dia: linha.dia,
    corridasHoje: linha.corridasHoje,
    pontos: linha.pontos,
    vitorias: linha.vitorias,
    corridasValendo: linha.corridasValendo,
  };
}

export type Transacao = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * Lê a carteira com a linha travada (outra mudança espera esta terminar). Se o
 * inventário veio com defeito, guarda uma cópia do original: a gravação que vem
 * depois apaga ele. Null sem carteira.
 */
export async function travarCarteira(tx: Transacao, usuarioId: string) {
  const [linha] = await tx
    .select(colunas)
    .from(carteiras)
    .where(eq(carteiras.usuarioId, usuarioId))
    .for('update');
  if (!linha) return null;

  const { inventario, defeitos } = lerInventario(linha.inventario);
  if (defeitos.length > 0) {
    await tx
      .insert(inventariosComDefeito)
      .values({ usuarioId, inventario: linha.inventario, defeitos });
  }

  return { carteira: lerCarteira(linha, inventario), defeitos };
}

export async function gravarCarteira(tx: Transacao, usuarioId: string, carteira: Carteira) {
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
}

export class CarteiraRepositoryDrizzle implements CarteiraRepository {
  constructor(
    private readonly db: Database,
    private readonly avisarReparo: AvisoDeReparo = () => {},
  ) {}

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

    let defeitos: string[] = [];
    const resultado = await this.db.transaction(async (tx) => {
      const travada = await travarCarteira(tx, usuarioId);
      if (!travada) {
        throw new Error('Carteira sumiu no meio da mudança.');
      }

      const { carteira, resultado } = mudar(travada.carteira);
      await gravarCarteira(tx, usuarioId, carteira);
      defeitos = travada.defeitos;

      return resultado;
    });

    if (defeitos.length > 0) this.avisarReparo({ usuarioId, defeitos });

    return resultado;
  }
}
