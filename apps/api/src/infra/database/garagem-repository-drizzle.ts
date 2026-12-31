import { completarVagas, type GaragemDoUsuarioDTO, garagemDoUsuarioSchema } from '@drs/contracts';
import { and, count, desc, eq, gte, isNotNull, sql } from 'drizzle-orm';
import type {
  FiltroDaVitrine,
  GaragemRepository,
} from '../../application/ports/garagem-repository.js';
import type { Database } from './client.js';
import { curtidas, garagens, usuarios } from './schema.js';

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
        id: usuarios.id,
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
      curtidas: await this.total(linha.id),
    };
  }

  private async total(donoId: string) {
    const [linha] = await this.db
      .select({ total: count() })
      .from(curtidas)
      .where(eq(curtidas.donoId, donoId));

    return linha?.total ?? 0;
  }

  async curtir(quemId: string, apelido: string, curtir: boolean) {
    const [dono] = await this.db
      .select({ id: usuarios.id, vagas: garagens.vagas, exposto: garagens.exposto })
      .from(garagens)
      .innerJoin(usuarios, eq(garagens.usuarioId, usuarios.id))
      .where(and(eq(usuarios.username, apelido.toLowerCase()), eq(usuarios.emailVerified, true)));

    if (!dono) return null;
    if (dono.id === quemId) return 'propria';

    if (curtir) {
      if (!carroExposto(lerGaragem(dono))) return null;
      await this.db.insert(curtidas).values({ quemId, donoId: dono.id }).onConflictDoNothing();
    } else {
      await this.db
        .delete(curtidas)
        .where(and(eq(curtidas.quemId, quemId), eq(curtidas.donoId, dono.id)));
    }

    return this.total(dono.id);
  }

  async curtidasDe(quemId: string) {
    const linhas = await this.db
      .select({ nome: usuarios.username })
      .from(curtidas)
      .innerJoin(usuarios, eq(curtidas.donoId, usuarios.id))
      .where(eq(curtidas.quemId, quemId));

    return linhas.flatMap((linha) => (linha.nome ? [linha.nome] : []));
  }

  async vitrine({ equipe, curtidasDesde, limite }: FiltroDaVitrine) {
    const contadas = this.db
      .select({ donoId: curtidas.donoId, total: count().as('total') })
      .from(curtidas)
      .where(curtidasDesde ? gte(curtidas.criadaEm, curtidasDesde) : undefined)
      .groupBy(curtidas.donoId)
      .as('contadas');

    const linhas = await this.db
      .select({
        apelido: usuarios.displayUsername,
        nome: usuarios.username,
        vagas: garagens.vagas,
        exposto: garagens.exposto,
        atualizadaEm: garagens.atualizadaEm,
        curtidas: contadas.total,
      })
      .from(garagens)
      .innerJoin(usuarios, eq(garagens.usuarioId, usuarios.id))
      .leftJoin(contadas, eq(contadas.donoId, garagens.usuarioId))
      .where(
        and(
          eq(usuarios.emailVerified, true),
          curtidasDesde ? isNotNull(contadas.total) : undefined,
          isNotNull(garagens.exposto),
          equipe
            ? sql`${garagens.vagas} -> ${garagens.exposto}::int -> 'base' ->> 'equipe' = ${equipe}`
            : undefined,
        ),
      )
      .orderBy(...(curtidasDesde ? [desc(contadas.total)] : []), desc(garagens.atualizadaEm))
      .limit(limite);

    return linhas.flatMap((linha) => {
      const carro = carroExposto(lerGaragem(linha));
      const apelido = linha.apelido ?? linha.nome;

      return carro && apelido
        ? [
            {
              apelido,
              carro,
              atualizadoEm: linha.atualizadaEm.toISOString(),
              curtidas: linha.curtidas ?? 0,
            },
          ]
        : [];
    });
  }
}
