import { completarVagas, type GaragemDoUsuarioDTO, garagemDoUsuarioSchema } from '@drs/contracts';
import { and, desc, eq, isNotNull, sql } from 'drizzle-orm';
import type {
  FiltroDaVitrine,
  GaragemRepository,
} from '../../application/ports/garagem-repository.js';
import type { Database } from './client.js';
import { garagens, usuarios } from './schema.js';

/** Uma garagem gravada num formato antigo volta vazia em vez de quebrar a página. */
function lerGaragem(linha: unknown) {
  const lida = garagemDoUsuarioSchema.safeParse(linha);

  return lida.success ? completarVagas(lida.data) : null;
}

function carroExposto(garagem: GaragemDoUsuarioDTO | null) {
  return garagem && garagem.exposto !== null ? (garagem.vagas[garagem.exposto] ?? null) : null;
}

export class GaragemRepositoryDrizzle implements GaragemRepository {
  constructor(private readonly db: Database) {}

  async buscar(usuarioId: string) {
    const [linha] = await this.db
      .select({
        vagas: garagens.vagas,
        exposto: garagens.exposto,
        escalados: garagens.escalados,
      })
      .from(garagens)
      .where(eq(garagens.usuarioId, usuarioId));

    return linha ? lerGaragem({ ...linha, escalados: linha.escalados ?? undefined }) : null;
  }

  async guardar(usuarioId: string, { vagas, exposto, escalados }: GaragemDoUsuarioDTO) {
    await this.db
      .insert(garagens)
      .values({ usuarioId, vagas, exposto, escalados: escalados ?? null })
      .onConflictDoUpdate({
        target: garagens.usuarioId,
        set: { vagas, exposto, escalados: escalados ?? null, atualizadaEm: sql`now()` },
      });
  }

  async perfil(apelido: string) {
    const [linha] = await this.db
      .select({
        apelido: usuarios.displayUsername,
        nome: usuarios.username,
        desde: usuarios.createdAt,
        vagas: garagens.vagas,
        exposto: garagens.exposto,
      })
      .from(usuarios)
      .leftJoin(garagens, eq(garagens.usuarioId, usuarios.id))
      .where(and(eq(usuarios.username, apelido.toLowerCase()), eq(usuarios.emailVerified, true)));

    if (!linha) {
      return null;
    }

    return {
      apelido: linha.apelido ?? linha.nome ?? apelido,
      desde: linha.desde.toISOString(),
      carro: carroExposto(lerGaragem(linha)),
    };
  }

  async vitrine({ equipe, limite }: FiltroDaVitrine) {
    const linhas = await this.db
      .select({
        apelido: usuarios.displayUsername,
        nome: usuarios.username,
        vagas: garagens.vagas,
        exposto: garagens.exposto,
        atualizadaEm: garagens.atualizadaEm,
      })
      .from(garagens)
      .innerJoin(usuarios, eq(garagens.usuarioId, usuarios.id))
      .where(
        and(
          eq(usuarios.emailVerified, true),
          isNotNull(garagens.exposto),
          equipe
            ? sql`${garagens.vagas} -> ${garagens.exposto}::int -> 'base' ->> 'equipe' = ${equipe}`
            : undefined,
        ),
      )
      .orderBy(desc(garagens.atualizadaEm))
      .limit(limite);

    return linhas.flatMap((linha) => {
      const carro = carroExposto(lerGaragem(linha));
      const apelido = linha.apelido ?? linha.nome;

      return carro && apelido
        ? [{ apelido, carro, atualizadoEm: linha.atualizadaEm.toISOString() }]
        : [];
    });
  }
}
