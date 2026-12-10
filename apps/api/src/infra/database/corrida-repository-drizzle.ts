import {
  type CarroNaCorrida,
  type CorridaNoHistoricoDTO,
  garagemDoUsuarioSchema,
  inventarioSchema,
} from '@drs/contracts';
import { and, between, desc, eq, gt, isNotNull, ne, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type {
  Candidato,
  CorridaRepository,
  FiltroDeCandidatos,
  NovaCorrida,
  TipoDeCorridaGuardada,
} from '../../application/ports/corrida-repository.js';
import type { Database } from './client.js';
import { carteiras, corridas, garagens, usuarios } from './schema.js';

const piloto = alias(usuarios, 'piloto');
const adversario = alias(usuarios, 'adversario');

function apelidoDe(usuario: { displayUsername: string | null; username: string | null } | null) {
  return usuario?.displayUsername ?? usuario?.username ?? null;
}

export class CorridaRepositoryDrizzle implements CorridaRepository {
  constructor(private readonly db: Database) {}

  async guardar(corrida: NovaCorrida) {
    const [linha] = await this.db
      .insert(corridas)
      .values(corrida)
      .returning({ id: corridas.id, criadaEm: corridas.criadaEm });

    if (!linha) {
      throw new Error('A corrida não foi guardada.');
    }

    return linha;
  }

  async buscar(id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      return null;
    }

    const [linha] = await this.db
      .select({
        corrida: corridas,
        piloto: { displayUsername: piloto.displayUsername, username: piloto.username },
        adversario: { displayUsername: adversario.displayUsername, username: adversario.username },
      })
      .from(corridas)
      .leftJoin(piloto, eq(piloto.id, corridas.pilotoId))
      .leftJoin(adversario, eq(adversario.id, corridas.adversarioId))
      .where(eq(corridas.id, id));

    if (!linha) {
      return null;
    }

    const { corrida } = linha;

    return {
      id: corrida.id,
      tipo: corrida.tipo as TipoDeCorridaGuardada,
      criadaEm: corrida.criadaEm,
      circuito: corrida.circuito,
      semente: corrida.semente,
      pilotoId: corrida.pilotoId ?? '',
      adversarioId: corrida.adversarioId,
      carros: corrida.carros as CarroNaCorrida[],
      vencedor: corrida.vencedor,
      pontos: corrida.pontos,
      piloto: apelidoDe(linha.piloto),
      adversario: apelidoDe(linha.adversario),
    };
  }

  async candidatos({ excluir, pontosMinimos, pontosMaximos, limite }: FiltroDeCandidatos) {
    const pontos = sql<number>`coalesce(${carteiras.pontos}, 0)`;
    const linhas = await this.db
      .select({
        usuarioId: usuarios.id,
        displayUsername: usuarios.displayUsername,
        username: usuarios.username,
        vagas: garagens.vagas,
        exposto: garagens.exposto,
        pontos,
        inventario: carteiras.inventario,
      })
      .from(garagens)
      .innerJoin(usuarios, eq(garagens.usuarioId, usuarios.id))
      .leftJoin(carteiras, eq(carteiras.usuarioId, usuarios.id))
      .where(
        and(
          eq(usuarios.emailVerified, true),
          ne(usuarios.id, excluir),
          isNotNull(garagens.exposto),
          between(pontos, pontosMinimos, pontosMaximos),
        ),
      )
      .orderBy(sql`random()`)
      .limit(limite);

    return linhas.flatMap((linha): Candidato[] => {
      const garagem = garagemDoUsuarioSchema.safeParse({
        vagas: linha.vagas,
        exposto: linha.exposto,
      });
      const carro = garagem.success ? garagem.data.vagas[garagem.data.exposto ?? -1] : undefined;
      const apelido = apelidoDe(linha);
      const inventario = inventarioSchema.safeParse(linha.inventario);

      return carro && apelido
        ? [
            {
              usuarioId: linha.usuarioId,
              apelido,
              pontos: Number(linha.pontos),
              carro,
              inventario: inventario.success ? inventario.data : null,
            },
          ]
        : [];
    });
  }

  async ranking(limite: number) {
    const linhas = await this.db
      .select({
        displayUsername: usuarios.displayUsername,
        username: usuarios.username,
        pontos: carteiras.pontos,
        vitorias: carteiras.vitorias,
        corridas: carteiras.corridasValendo,
      })
      .from(carteiras)
      .innerJoin(usuarios, eq(carteiras.usuarioId, usuarios.id))
      .where(and(eq(usuarios.emailVerified, true), gt(carteiras.corridasValendo, 0)))
      .orderBy(desc(carteiras.pontos), desc(carteiras.vitorias))
      .limit(limite);

    return linhas.flatMap(({ pontos, vitorias, corridas: total, ...usuario }) => {
      const apelido = apelidoDe(usuario);
      return apelido ? [{ apelido, pontos, vitorias, corridas: total }] : [];
    });
  }

  async perfil(apelido: string, limite: number) {
    const [dono] = await this.db
      .select({
        id: usuarios.id,
        pontos: carteiras.pontos,
        vitorias: carteiras.vitorias,
        corridas: carteiras.corridasValendo,
      })
      .from(usuarios)
      .leftJoin(carteiras, eq(carteiras.usuarioId, usuarios.id))
      .where(and(eq(usuarios.username, apelido.toLowerCase()), eq(usuarios.emailVerified, true)));

    if (!dono) {
      return null;
    }

    const linhas = await this.db
      .select({
        corrida: corridas,
        piloto: { displayUsername: piloto.displayUsername, username: piloto.username },
        adversario: { displayUsername: adversario.displayUsername, username: adversario.username },
      })
      .from(corridas)
      .leftJoin(piloto, eq(piloto.id, corridas.pilotoId))
      .leftJoin(adversario, eq(adversario.id, corridas.adversarioId))
      .where(or(eq(corridas.pilotoId, dono.id), eq(corridas.adversarioId, dono.id)))
      .orderBy(desc(corridas.criadaEm))
      .limit(limite);

    const historico = linhas.map(({ corrida, ...nomes }): CorridaNoHistoricoDTO => {
      const largou = corrida.pilotoId === dono.id;

      return {
        id: corrida.id,
        tipo: corrida.tipo as TipoDeCorridaGuardada,
        criadaEm: corrida.criadaEm.toISOString(),
        circuito: corrida.circuito,
        contra: apelidoDe(largou ? nomes.adversario : nomes.piloto),
        venceu: largou ? corrida.vencedor === 0 : corrida.vencedor !== 0,
        largou,
        pontos: corrida.pontos,
      };
    });

    return {
      pontos: dono.pontos ?? 0,
      vitorias: dono.vitorias ?? 0,
      corridas: dono.corridas ?? 0,
      historico,
    };
  }
}
