import {
  type CarroNaCorrida,
  type CarroNaLargada,
  type DecisaoDaVolta,
  type CorridaNoHistoricoDTO,
  type EscolhaDeClima,
  garagemDoUsuarioSchema,
  type RivalDTO,
} from '@drs/contracts';
import { and, between, desc, eq, gt, gte, isNotNull, ne, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type {
  Candidato,
  CarreiraGuardada,
  JornadaGuardada,
  CorridaGuardada,
  NovaCarreira,
  ProgressoGuardado,
  TentativaDaSemana,
  CorridaRepository,
  FiltroDeCandidatos,
  NovaCorrida,
  NovoDesafio,
  DecisoesDaSala,
  LargadaGuardada,
  TipoDeCorridaGuardada,
} from '../../application/ports/corrida-repository.js';
import { lerInventario } from '../../application/garagem/reparar-inventario.js';
import type { Database } from './client.js';
import {
  carreiras,
  jornadaDoPiloto,
  carteiras,
  corridas,
  corridasEmAndamento,
  desafios,
  progressoDosJogadores,
  garagens,
  semanasPremiadas,
  tentativasDaSemana,
  usuarios,
} from './schema.js';

type VersaoDaCorrida = CorridaGuardada['versao'];
/** Todas as versões do motor (faltando uma aqui, o TypeScript reclama e o replay não se perde). */
const VERSOES = {
  1: true,
  2: true,
  3: true,
  4: true,
  5: true,
  6: true,
  7: true,
  8: true,
  9: true,
  10: true,
  11: true,
  12: true,
  13: true,
  14: true,
  15: true,
  16: true,
  17: true,
  18: true,
  19: true,
  20: true,
  21: true,
  22: true,
  23: true,
  24: true,
  25: true,
  26: true,
  27: true,
  28: true,
  29: true,
  30: true,
  31: true,
  32: true,
  33: true,
  34: true,
  35: true,
} satisfies Record<VersaoDaCorrida, true>;

const piloto = alias(usuarios, 'piloto');
const adversario = alias(usuarios, 'adversario');

function apelidoDe(usuario: { displayUsername: string | null; username: string | null } | null) {
  return usuario?.displayUsername ?? usuario?.username ?? null;
}

interface LinhaDeCandidato {
  usuarioId: string;
  displayUsername: string | null;
  username: string | null;
  vagas: unknown;
  exposto: number | null;
  escalados: unknown;
  pontos: number;
  inventario: unknown;
}

function paraCandidato(linha: LinhaDeCandidato): Candidato[] {
  const garagem = garagemDoUsuarioSchema.safeParse({
    vagas: linha.vagas,
    exposto: linha.exposto,
    escalados: linha.escalados ?? undefined,
  });
  const apelido = apelidoDe(linha);

  return garagem.success && apelido
    ? [
        {
          usuarioId: linha.usuarioId,
          apelido,
          pontos: Number(linha.pontos),
          garagem: garagem.data,
          inventario: linha.inventario ? lerInventario(linha.inventario).inventario : null,
        },
      ]
    : [];
}

const pontosDaCarteira = sql<number>`coalesce(${carteiras.pontos}, 0)`;

const colunasDeCandidato = {
  usuarioId: usuarios.id,
  displayUsername: usuarios.displayUsername,
  username: usuarios.username,
  vagas: garagens.vagas,
  exposto: garagens.exposto,
  escalados: garagens.escalados,
  pontos: pontosDaCarteira,
  inventario: carteiras.inventario,
};

type LinhaDaCarreira = typeof carreiras.$inferSelect;

function paraCarreira(linha: LinhaDaCarreira): CarreiraGuardada {
  return {
    id: linha.id,
    usuarioId: linha.usuarioId,
    vaga: linha.vaga,
    carro: linha.carro,
    semente: linha.semente,
    calendario: linha.calendario as string[],
    rival: linha.rival as CarreiraGuardada['rival'],
    gp: linha.gp,
    pontos: linha.pontos as Record<string, number>,
    nomes: linha.nomes as CarreiraGuardada['nomes'],
    resultados: linha.resultados as CarreiraGuardada['resultados'],
    objetivo: (linha.objetivo as CarreiraGuardada['objetivo']) ?? null,
    terminada: linha.terminada,
    posicaoFinal: linha.posicaoFinal,
    carroGuardado: (linha.carroGuardado as CarreiraGuardada['carroGuardado']) ?? null,
    divisao: linha.divisao as CarreiraGuardada['divisao'],
    promocao: linha.promocao as CarreiraGuardada['promocao'],
    criadaEm: linha.criadaEm,
    terminadaEm: linha.terminadaEm,
  };
}

/** O maior número que cabe numa coluna `integer` (a faixa "qualquer pontuação" passa dele). */
const MAIOR_INTEIRO = 2_147_483_647;

export class CorridaRepositoryDrizzle implements CorridaRepository {
  constructor(private readonly db: Database) {}

  async guardarTentativa(tentativa: TentativaDaSemana) {
    await this.db.insert(tentativasDaSemana).values(tentativa);
  }

  async tentativas(semana: string, usuarioId: string) {
    const linhas = await this.db
      .select()
      .from(tentativasDaSemana)
      .where(
        and(eq(tentativasDaSemana.semana, semana), eq(tentativasDaSemana.usuarioId, usuarioId)),
      );
    return linhas.map((linha) => ({
      semana: linha.semana,
      usuarioId: linha.usuarioId,
      posicao: linha.posicao,
      diferenca: linha.diferenca,
      carro: linha.carro,
    }));
  }

  async rankingDaSemana(semana: string, limite: number) {
    // A melhor tentativa de cada um: menor posição, depois menor diferença.
    const linhas = await this.db
      .selectDistinctOn([tentativasDaSemana.usuarioId], {
        usuarioId: tentativasDaSemana.usuarioId,
        posicao: tentativasDaSemana.posicao,
        diferenca: tentativasDaSemana.diferenca,
        carro: tentativasDaSemana.carro,
        displayUsername: usuarios.displayUsername,
        username: usuarios.username,
      })
      .from(tentativasDaSemana)
      .innerJoin(usuarios, eq(usuarios.id, tentativasDaSemana.usuarioId))
      .where(eq(tentativasDaSemana.semana, semana))
      .orderBy(
        tentativasDaSemana.usuarioId,
        tentativasDaSemana.posicao,
        tentativasDaSemana.diferenca,
      );
    return linhas
      .flatMap((linha) => {
        const apelido = apelidoDe(linha);
        return apelido
          ? [
              {
                usuarioId: linha.usuarioId,
                apelido,
                posicao: linha.posicao,
                diferenca: linha.diferenca,
                carro: linha.carro,
              },
            ]
          : [];
      })
      .sort((a, b) => a.posicao - b.posicao || a.diferenca - b.diferenca)
      .slice(0, limite);
  }

  async premiarSemana(semana: string) {
    const linhas = await this.db
      .insert(semanasPremiadas)
      .values({ semana })
      .onConflictDoNothing()
      .returning({ semana: semanasPremiadas.semana });
    return linhas.length > 0;
  }

  async carreiraAtiva(usuarioId: string) {
    const [linha] = await this.db
      .select()
      .from(carreiras)
      .where(and(eq(carreiras.usuarioId, usuarioId), eq(carreiras.terminada, false)))
      .orderBy(desc(carreiras.criadaEm))
      .limit(1);
    return linha ? paraCarreira(linha) : null;
  }

  async criarCarreira(nova: NovaCarreira) {
    const [linha] = await this.db
      .insert(carreiras)
      .values({ ...nova, pontos: {}, nomes: {}, resultados: [] })
      .returning();
    if (!linha) throw new Error('A carreira não foi guardada.');
    return paraCarreira(linha);
  }

  async atualizarCarreira(carreira: CarreiraGuardada) {
    await this.db
      .update(carreiras)
      .set({
        gp: carreira.gp,
        pontos: carreira.pontos,
        nomes: carreira.nomes,
        resultados: carreira.resultados,
        objetivo: carreira.objetivo,
        terminada: carreira.terminada,
        posicaoFinal: carreira.posicaoFinal,
        terminadaEm: carreira.terminadaEm,
        calendario: carreira.calendario,
        promocao: carreira.promocao,
      })
      .where(eq(carreiras.id, carreira.id));
  }

  async jornada(usuarioId: string) {
    const [linha] = await this.db
      .select()
      .from(jornadaDoPiloto)
      .where(eq(jornadaDoPiloto.usuarioId, usuarioId));
    return linha
      ? {
          divisao: linha.divisao as JornadaGuardada['divisao'],
          contratos: linha.contratos as JornadaGuardada['contratos'],
          rival: (linha.rival as JornadaGuardada['rival']) ?? null,
        }
      : null;
  }

  async guardarJornada(usuarioId: string, jornada: JornadaGuardada) {
    const agora = new Date();
    await this.db
      .insert(jornadaDoPiloto)
      .values({ usuarioId, ...jornada, atualizadaEm: agora })
      .onConflictDoUpdate({
        target: jornadaDoPiloto.usuarioId,
        set: { ...jornada, atualizadaEm: agora },
      });
  }

  async rivalDoApelido(apelido: string) {
    const [linha] = await this.db
      .select({ rival: jornadaDoPiloto.rival })
      .from(jornadaDoPiloto)
      .innerJoin(usuarios, eq(jornadaDoPiloto.usuarioId, usuarios.id))
      .where(and(eq(usuarios.emailVerified, true), eq(usuarios.username, apelido.toLowerCase())));
    return (linha?.rival as RivalDTO | null | undefined) ?? null;
  }

  async xpDoApelido(apelido: string) {
    const [linha] = await this.db
      .select({ xp: progressoDosJogadores.xp })
      .from(progressoDosJogadores)
      .innerJoin(usuarios, eq(progressoDosJogadores.usuarioId, usuarios.id))
      .where(and(eq(usuarios.emailVerified, true), eq(usuarios.username, apelido.toLowerCase())));
    return linha?.xp ?? 0;
  }

  async guardarEmAndamento(usuarioId: string, id: string, dados: unknown) {
    const agora = new Date();
    await this.db
      .insert(corridasEmAndamento)
      .values({ usuarioId, id, dados, atualizadaEm: agora })
      .onConflictDoUpdate({
        target: corridasEmAndamento.usuarioId,
        set: { id, dados, atualizadaEm: agora },
      });
  }

  async emAndamento(usuarioId: string) {
    const [linha] = await this.db
      .select({ id: corridasEmAndamento.id, dados: corridasEmAndamento.dados })
      .from(corridasEmAndamento)
      .where(eq(corridasEmAndamento.usuarioId, usuarioId));
    return linha ?? null;
  }

  async apagarEmAndamento(usuarioId: string, id: string) {
    await this.db
      .delete(corridasEmAndamento)
      .where(and(eq(corridasEmAndamento.usuarioId, usuarioId), eq(corridasEmAndamento.id, id)));
  }

  async progresso(usuarioId: string) {
    const [linha] = await this.db
      .select()
      .from(progressoDosJogadores)
      .where(eq(progressoDosJogadores.usuarioId, usuarioId));
    return linha
      ? {
          xp: linha.xp,
          sequencia: linha.sequencia,
          ultimoDia: linha.ultimoDia,
          missoes: linha.missoes as ProgressoGuardado['missoes'],
          creditosDoDia: linha.creditosDoDia,
        }
      : null;
  }

  async guardarProgresso(usuarioId: string, progresso: ProgressoGuardado) {
    await this.db
      .insert(progressoDosJogadores)
      .values({ usuarioId, ...progresso })
      .onConflictDoUpdate({ target: progressoDosJogadores.usuarioId, set: progresso });
  }

  async campeoes(limite: number) {
    const linhas = await this.db
      .select({
        carreira: carreiras,
        displayUsername: usuarios.displayUsername,
        username: usuarios.username,
      })
      .from(carreiras)
      .innerJoin(usuarios, eq(usuarios.id, carreiras.usuarioId))
      .where(and(eq(carreiras.terminada, true), isNotNull(carreiras.posicaoFinal)))
      .orderBy(carreiras.posicaoFinal, desc(carreiras.terminadaEm))
      .limit(limite * 3);
    return linhas
      .flatMap(({ carreira: linha, ...usuario }) => {
        const apelido = apelidoDe(usuario);
        const carreira = paraCarreira(linha);
        return apelido && carreira.terminadaEm
          ? [
              {
                apelido,
                carro: carreira.carro,
                pontos: carreira.pontos.voce ?? 0,
                posicao: carreira.posicaoFinal ?? 0,
                vitorias: carreira.resultados.filter((gp) => gp.posicao === 1).length,
                terminadaEm: carreira.terminadaEm,
              },
            ]
          : [];
      })
      .sort(
        (a, b) =>
          a.posicao - b.posicao ||
          b.pontos - a.pontos ||
          b.terminadaEm.getTime() - a.terminadaEm.getTime(),
      )
      .slice(0, limite);
  }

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
      versao: corrida.versao in VERSOES ? (corrida.versao as VersaoDaCorrida) : 1,
      clima: (corrida.clima as EscolhaDeClima | null) ?? null,
      voltas: corrida.voltas,
      carros: corrida.carros as (CarroNaCorrida | CarroNaLargada)[],
      rival: corrida.rival,
      decisoes: corrida.decisoes as (DecisaoDaVolta | null)[] | DecisoesDaSala | null,
      vencedor: corrida.vencedor,
      pontos: corrida.pontos,
      largada: (corrida.largada as LargadaGuardada | null) ?? null,
      piloto: apelidoDe(linha.piloto),
      adversario: apelidoDe(linha.adversario),
    };
  }

  async candidatos({ excluir, pontosMinimos, pontosMaximos, limite }: FiltroDeCandidatos) {
    const linhas = await this.db
      .select(colunasDeCandidato)
      .from(garagens)
      .innerJoin(usuarios, eq(garagens.usuarioId, usuarios.id))
      .leftJoin(carteiras, eq(carteiras.usuarioId, usuarios.id))
      .where(
        and(
          eq(usuarios.emailVerified, true),
          ne(usuarios.id, excluir),
          isNotNull(garagens.exposto),
          between(pontosDaCarteira, pontosMinimos, Math.min(pontosMaximos, MAIOR_INTEIRO)),
        ),
      )
      .orderBy(sql`random()`)
      .limit(limite);

    return linhas.flatMap(paraCandidato);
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

  async candidatoDoPerfil(apelido: string) {
    const linhas = await this.db
      .select(colunasDeCandidato)
      .from(garagens)
      .innerJoin(usuarios, eq(garagens.usuarioId, usuarios.id))
      .leftJoin(carteiras, eq(carteiras.usuarioId, usuarios.id))
      .where(
        and(
          eq(usuarios.emailVerified, true),
          eq(usuarios.username, apelido.toLowerCase()),
          isNotNull(garagens.exposto),
        ),
      );

    return linhas.flatMap(paraCandidato)[0] ?? null;
  }

  async dupla(a: string, b: string, desde: Date) {
    const daDupla = and(
      eq(corridas.tipo, 'desafio'),
      or(
        and(eq(corridas.pilotoId, a), eq(corridas.adversarioId, b)),
        and(eq(corridas.pilotoId, b), eq(corridas.adversarioId, a)),
      ),
    );
    const venceuA = sql`(${corridas.pilotoId} = ${a}) = (${corridas.vencedor} = 0)`;
    const [linha] = await this.db
      .select({
        total: sql<number>`count(*)::int`,
        vitoriasDeA: sql<number>`(count(*) filter (where ${venceuA}))::int`,
        recentes: sql<number>`(count(*) filter (where ${gte(corridas.criadaEm, desde)}))::int`,
      })
      .from(corridas)
      .where(daDupla);

    const total = Number(linha?.total ?? 0);
    const vitoriasDeA = Number(linha?.vitoriasDeA ?? 0);

    return {
      vitoriasDeA,
      vitoriasDeB: total - vitoriasDeA,
      recentes: Number(linha?.recentes ?? 0),
    };
  }

  async criarDesafio(desafio: NovoDesafio) {
    await this.db.insert(desafios).values(desafio);
  }

  async buscarDesafio(codigo: string) {
    const [linha] = await this.db
      .select({
        desafio: desafios,
        criador: { displayUsername: usuarios.displayUsername, username: usuarios.username },
      })
      .from(desafios)
      .innerJoin(usuarios, eq(usuarios.id, desafios.criadorId))
      .where(eq(desafios.codigo, codigo));

    return linha
      ? {
          ...linha.desafio,
          carro: linha.desafio.carro as CarroNaCorrida | CarroNaLargada,
          criador: apelidoDe(linha.criador),
        }
      : null;
  }
}
