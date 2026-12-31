import { readFileSync } from 'node:fs';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { LIMITE_DE_CARROS } from '@drs/contracts';
import { criarAutenticacao } from '../../src/infra/conta/autenticacao.js';
import { conectar } from '../../src/infra/database/client.js';
import { CarteiraRepositoryDrizzle } from '../../src/infra/database/carteira-repository-drizzle.js';
import { CorridaRepositoryDrizzle } from '../../src/infra/database/corrida-repository-drizzle.js';
import { GaragemRepositoryDrizzle } from '../../src/infra/database/garagem-repository-drizzle.js';
import { TrocaRepositoryDrizzle } from '../../src/infra/database/troca-repository-drizzle.js';
import * as schema from '../../src/infra/database/schema.js';

const SITE = 'http://localhost:5173';
const { db, fechar } = conectar(inject('databaseUrl'));
const conta = criarAutenticacao({
  segredo: 'segredo-dos-testes-da-conta-com-folga-de-sobra',
  urlDoSite: SITE,
  banco: drizzleAdapter(db, { provider: 'pg', schema }),
  carteiro: { enviar: async () => {} },
  limitarTentativas: false,
});

function pedir(caminho: string, corpo?: object, cookie?: string) {
  return conta.handler(
    new Request(`${SITE}/api/conta${caminho}`, {
      method: corpo ? 'POST' : 'GET',
      headers: { 'content-type': 'application/json', origin: SITE, ...(cookie ? { cookie } : {}) },
      body: corpo ? JSON.stringify(corpo) : null,
    }),
  );
}

beforeEach(async () => {
  await db.execute(
    sql`truncate table usuarios, sessoes, acessos, verificacoes, garagens, carteiras, inventarios_com_defeito, trocas_de_cartas, curtidas, corridas, desafios, tentativas_da_semana, semanas_premiadas, carreiras, corridas_em_andamento, progresso_dos_jogadores, jornada_do_piloto`,
  );
});

afterAll(() => fechar());

describe('conta no PostgreSQL', () => {
  it('cadastra, guarda a senha só como hash e reconhece a sessão', async () => {
    const cadastro = await pedir('/sign-up/email', {
      name: 'Mello',
      username: 'Mello',
      email: 'mello@exemplo.com',
      password: 'uma-senha-bem-comprida',
      newsletter: true,
    });
    const cookie = cadastro.headers.getSetCookie()[0]?.split(';')[0] ?? '';
    const sessao = await pedir('/get-session', undefined, cookie);
    const [acesso] = await db.select().from(schema.acessos);

    expect(cadastro.status).toBe(200);
    expect(await sessao.json()).toMatchObject({
      user: { username: 'mello', displayUsername: 'Mello', newsletter: true },
    });
    expect(acesso?.password).toMatch(/^[0-9a-f]+:[0-9a-f]+$/);
    expect(acesso?.password).not.toContain('uma-senha-bem-comprida');
  });

  it('apaga as sessões e a garagem junto com o usuário', async () => {
    const cadastro = await pedir('/sign-up/email', {
      name: 'Mello',
      username: 'mello',
      email: 'mello@exemplo.com',
      password: 'uma-senha-bem-comprida',
    });
    const cookie = cadastro.headers.getSetCookie()[0]?.split(';')[0] ?? '';

    const { user } = (await (await pedir('/get-session', undefined, cookie)).json()) as {
      user: { id: string };
    };
    await new GaragemRepositoryDrizzle(db).guardar(user.id, { vagas: [null, null], exposto: null });

    const exclusao = await pedir('/delete-user', { password: 'uma-senha-bem-comprida' }, cookie);

    expect(exclusao.status).toBe(200);
    expect(await db.select().from(schema.usuarios)).toEqual([]);
    expect(await db.select().from(schema.sessoes)).toEqual([]);
    expect(await db.select().from(schema.garagens)).toEqual([]);
  });
});

describe('god mode no PostgreSQL', () => {
  it('guarda a chave na coluna e a sessão lê o valor', async () => {
    const cadastro = await pedir('/sign-up/email', {
      name: 'Mello',
      username: 'mello',
      email: 'mello@exemplo.com',
      password: 'uma-senha-bem-comprida',
      godModeLigado: true,
    });
    const cookie = cadastro.headers.getSetCookie()[0]?.split(';')[0] ?? '';
    const { user } = (await cadastro.json()) as { user: { id: string; godModeLigado: boolean } };

    expect(user.godModeLigado).toBe(false);

    await (await conta.$context).internalAdapter.updateUser(user.id, { godModeLigado: true });
    const sessao = (await (await pedir('/get-session', undefined, cookie)).json()) as {
      user: { godModeLigado: boolean };
    };

    expect(sessao.user.godModeLigado).toBe(true);
  });
});

describe('GaragemRepositoryDrizzle', () => {
  it('guarda, troca e lê a garagem do usuário', async () => {
    const cadastro = await pedir('/sign-up/email', {
      name: 'Mello',
      username: 'mello',
      email: 'mello@exemplo.com',
      password: 'uma-senha-bem-comprida',
    });
    const { user } = (await cadastro.json()) as { user: { id: string } };
    const garagens = new GaragemRepositoryDrizzle(db);
    const carro = {
      versao: 1 as const,
      nome: 'Prateado',
      base: { ano: 2026 as const, equipe: 'mercedes' },
      pecas: {},
      pintura: null,
      volante: null,
    };

    expect(await garagens.buscar(user.id)).toBeNull();

    await garagens.guardar(user.id, { vagas: [carro, null], exposto: 0 });
    await garagens.guardar(user.id, { vagas: [carro, carro], exposto: 1 });

    const vagas = [carro, carro, ...Array(LIMITE_DE_CARROS - 2).fill(null)];
    expect(await garagens.buscar(user.id)).toEqual({ vagas, exposto: 1 });

    await garagens.guardar(user.id, { vagas, exposto: 1, escalados: { KART: 0 } });
    expect(await garagens.buscar(user.id)).toEqual({ vagas, exposto: 1, escalados: { KART: 0 } });
  });

  it('devolve à pintura oficial os carros guardados com o que virou prêmio', async () => {
    const cadastro = await pedir('/sign-up/email', {
      name: 'Mello',
      username: 'mello',
      email: 'mello@exemplo.com',
      password: 'uma-senha-bem-comprida',
    });
    const { user } = (await cadastro.json()) as { user: { id: string } };
    const garagens = new GaragemRepositoryDrizzle(db);
    const carro = (pintura: string | null, godMode = false) => ({
      versao: 1 as const,
      nome: 'Carro',
      base: { ano: 2026 as const, equipe: 'audi' },
      pecas: {},
      pintura,
      volante: null,
      ...(godMode ? { godMode: true as const } : {}),
    });
    await db.insert(schema.carteiras).values({
      usuarioId: user.id,
      creditos: 0,
      inventario: { pecas: {}, bases: [], colecao: { 'pintura:audi-monaco-2026': 1 } },
    });
    await garagens.guardar(user.id, {
      vagas: [
        carro('audi-sao-paulo-2026'),
        carro('audi-monaco-2026'),
        carro('sua.ff8000.111114.f2f2f2.x.c.li.ffffff'),
        carro('sua.ff8000.111114.f2f2f2.x.f.x.ffffff'),
        carro('tributo-senna', true),
      ],
      exposto: 0,
    });

    const migracao = new URL('../../drizzle/0021_pinturas_viram_premio.sql', import.meta.url);
    await db.transaction(async (tx) => {
      for (const passo of readFileSync(migracao, 'utf8').split('--> statement-breakpoint')) {
        await tx.execute(sql.raw(passo));
      }
    });

    expect(
      (await garagens.buscar(user.id))?.vagas.slice(0, 5).map((vaga) => vaga?.pintura),
    ).toEqual([
      null,
      'audi-monaco-2026',
      'sua.ff8000.111114.f2f2f2.x.p.li.ffffff',
      'sua.ff8000.111114.f2f2f2.x.f.x.ffffff',
      'tributo-senna',
    ]);
  });

  it('mostra perfil e vitrine só de quem confirmou o email, filtrando pela equipe exposta', async () => {
    const garagens = new GaragemRepositoryDrizzle(db);
    const carro = (equipe: string) => ({
      versao: 1 as const,
      nome: equipe,
      base: { ano: 2026 as const, equipe },
      pecas: {},
      pintura: null,
      volante: null,
    });
    const ids: string[] = [];

    for (const apelido of ['Mello', 'Gabi', 'Novato']) {
      const cadastro = await pedir('/sign-up/email', {
        name: apelido,
        username: apelido,
        email: `${apelido.toLowerCase()}@exemplo.com`,
        password: 'uma-senha-bem-comprida',
      });
      ids.push(((await cadastro.json()) as { user: { id: string } }).user.id);
    }

    await db
      .update(schema.usuarios)
      .set({ emailVerified: true })
      .where(sql`${schema.usuarios.username} in ('mello', 'gabi')`);
    await garagens.guardar(ids[0] ?? '', { vagas: [carro('audi'), carro('ferrari')], exposto: 1 });
    await garagens.guardar(ids[1] ?? '', { vagas: [carro('audi'), null], exposto: 0 });
    await garagens.guardar(ids[2] ?? '', { vagas: [carro('audi'), null], exposto: 0 });

    expect(await garagens.perfil('MELLO')).toMatchObject({
      apelido: 'Mello',
      carro: carro('ferrari'),
    });
    expect(await garagens.perfil('novato')).toBeNull();
    expect(
      (await garagens.vitrine({ limite: 10 })).map(({ apelido, carro }) => [apelido, carro.nome]),
    ).toEqual([
      ['Gabi', 'audi'],
      ['Mello', 'ferrari'],
    ]);
    expect((await garagens.vitrine({ equipe: 'audi', limite: 10 })).map((i) => i.apelido)).toEqual([
      'Gabi',
    ]);
  });

  it('conta uma curtida por pessoa, ordena o ranking e apaga junto com a conta', async () => {
    const cadastrar = async (username: string) => {
      const resposta = await pedir('/sign-up/email', {
        name: username,
        username,
        email: `${username}@exemplo.com`,
        password: 'uma-senha-bem-comprida',
      });
      await db.execute(sql`update usuarios set "email_confirmado" = true`);
      return ((await resposta.json()) as { user: { id: string } }).user.id;
    };
    const garagens = new GaragemRepositoryDrizzle(db);
    const carro = {
      versao: 1 as const,
      nome: 'Rossa',
      base: { ano: 2026 as const, equipe: 'ferrari' },
      pecas: {},
      pintura: null,
      volante: null,
    };
    const ana = await cadastrar('ana');
    const bia = await cadastrar('bia');
    const caio = await cadastrar('caio');
    await garagens.guardar(ana, { vagas: [carro], exposto: 0 });
    await garagens.guardar(bia, { vagas: [carro], exposto: 0 });

    expect(await garagens.curtir(ana, 'ana', true)).toBe('propria');
    expect(await garagens.curtir(bia, 'ana', true)).toBe(1);
    expect(await garagens.curtir(bia, 'ana', true)).toBe(1);
    expect(await garagens.curtir(caio, 'ana', true)).toBe(2);
    expect(await garagens.curtir(caio, 'bia', true)).toBe(1);
    expect(await garagens.curtidasDe(caio)).toHaveLength(2);
    const ranking = await garagens.vitrine({ curtidasDesde: new Date(0), limite: 10 });
    expect(ranking.map((item) => [item.apelido, item.curtidas])).toEqual([
      ['ana', 2],
      ['bia', 1],
    ]);
    expect(
      await garagens.vitrine({ curtidasDesde: new Date(Date.now() + 60_000), limite: 10 }),
    ).toEqual([]);

    await db.execute(sql`delete from usuarios where id = ${caio}`);
    expect((await garagens.perfil('ana'))?.curtidas).toBe(1);
  });
});

describe('corridas no PostgreSQL', () => {
  const carro = (equipe: string) => ({
    versao: 1 as const,
    nome: equipe,
    base: { ano: 2026 as const, equipe },
    pecas: {},
    pintura: null,
    volante: null,
  });
  const naCorrida = (id: string) => ({
    id,
    nome: 'ferrari',
    equipe: 'ferrari',
    atributos: { reta: 50, curva: 50, tracao: 50, frenagem: 50, energia: 50, confiabilidade: 50 },
    estrategia: { pneus: 'medio-duro' as const, motor: 'normal' as const },
  });

  async function cadastrarConfirmado(apelido: string) {
    const cadastro = await pedir('/sign-up/email', {
      name: apelido,
      username: apelido,
      email: `${apelido.toLowerCase()}@exemplo.com`,
      password: 'uma-senha-bem-comprida',
    });
    const id = ((await cadastro.json()) as { user: { id: string } }).user.id;
    await db
      .update(schema.usuarios)
      .set({ emailVerified: true })
      .where(sql`${schema.usuarios.id} = ${id}`);
    return id;
  }

  it('conserta o inventário com defeito e guarda a cópia do original uma vez só', async () => {
    const avisos: unknown[] = [];
    const carteiras = new CarteiraRepositoryDrizzle(db, (reparo) => avisos.push(reparo));
    const usuarioId = await cadastrarConfirmado('Mello');
    const original = { pecas: { 'motor:a': 3, 'freios:b': 'x' }, bases: ['audi'], oficina: 7 };
    const mexer = (erro?: Error) =>
      carteiras.alterar(
        usuarioId,
        async () => {
          throw new Error('A carteira já existe');
        },
        (atual) => {
          if (erro) throw erro;
          return { carteira: { ...atual, creditos: atual.creditos + 10 }, resultado: null };
        },
      );

    await db.insert(schema.carteiras).values({ usuarioId, creditos: 0, inventario: original });

    const inteiro = { pecas: { 'motor:a': 3, 'freios:b': 1 }, bases: ['audi'] };
    expect((await carteiras.buscar(usuarioId))?.inventario).toEqual(inteiro);

    // Compra recusada: nada muda, nem a cópia.
    await expect(mexer(new Error('sem saldo'))).rejects.toThrow('sem saldo');
    expect(await db.select().from(schema.inventariosComDefeito)).toEqual([]);

    await mexer();
    await mexer();

    expect(await carteiras.buscar(usuarioId)).toMatchObject({ creditos: 20, inventario: inteiro });
    expect(await db.select().from(schema.inventariosComDefeito)).toMatchObject([
      { usuarioId, inventario: original },
    ]);
    expect(avisos).toHaveLength(1);
  });

  it('guarda carteira, corridas, ranking, placar da dupla e link de desafio', async () => {
    const garagens = new GaragemRepositoryDrizzle(db);
    const carteiras = new CarteiraRepositoryDrizzle(db);
    const corridas = new CorridaRepositoryDrizzle(db);
    const mello = await cadastrarConfirmado('Mello');
    const gabi = await cadastrarConfirmado('Gabi');
    const inicial = {
      creditos: 1500,
      inventario: { pecas: {}, bases: [] },
      dia: null,
      corridasHoje: 0,
      pontos: 0,
      vitorias: 0,
      corridasValendo: 0,
    };

    await garagens.guardar(gabi, { vagas: [carro('mercedes'), null], exposto: 0 });
    await carteiras.alterar(
      gabi,
      async () => inicial,
      (atual) => ({
        carteira: { ...atual, pontos: 200 },
        resultado: null,
      }),
    );

    expect(
      (
        await corridas.candidatos({
          excluir: mello,
          pontosMinimos: 100,
          pontosMaximos: 300,
          limite: 5,
        })
      ).map((c) => c.apelido),
    ).toEqual(['Gabi']);
    // A última faixa do sorteio aceita qualquer pontuação.
    expect(
      await corridas.candidatos({
        excluir: mello,
        pontosMinimos: 0,
        pontosMaximos: Number.MAX_SAFE_INTEGER,
        limite: 5,
      }),
    ).toHaveLength(1);
    expect(
      await corridas.candidatos({
        excluir: mello,
        pontosMinimos: 0,
        pontosMaximos: 100,
        limite: 5,
      }),
    ).toEqual([]);
    expect((await corridas.candidatoDoPerfil('GABI'))?.garagem.vagas.find(Boolean)?.nome).toBe(
      'mercedes',
    );
    expect(await corridas.candidatoDoPerfil('mello')).toBeNull();

    await carteiras.alterar(
      mello,
      async () => inicial,
      (atual) => ({
        carteira: { ...atual, pontos: 30, vitorias: 1, corridasValendo: 1 },
        resultado: null,
      }),
    );
    const valendo = await corridas.guardar({
      tipo: 'ranking',
      versao: 1,
      voltas: null,
      rival: 1,
      decisoes: null,
      circuito: 'monza',
      semente: 42,
      pilotoId: mello,
      adversarioId: gabi,
      carros: [naCorrida(mello), naCorrida(gabi)],
      vencedor: 0,
      pontos: 30,
    });
    expect(await corridas.buscar(valendo.id)).toMatchObject({
      piloto: 'Mello',
      adversario: 'Gabi',
      semente: 42,
    });
    expect(await corridas.ranking(10)).toEqual([
      { apelido: 'Mello', pontos: 30, vitorias: 1, corridas: 1 },
    ]);

    for (const [pilotoId, vencedor] of [
      [mello, 0],
      [gabi, 0],
      [gabi, 1],
    ] as const) {
      await corridas.guardar({
        tipo: 'desafio',
        versao: 1,
        voltas: null,
        rival: 1,
        decisoes: null,
        circuito: 'monza',
        semente: 1,
        pilotoId,
        adversarioId: pilotoId === mello ? gabi : mello,
        carros: [naCorrida(pilotoId), naCorrida('outro')],
        vencedor,
        pontos: null,
      });
    }
    expect(await corridas.dupla(mello, gabi, new Date(Date.now() - 60_000))).toEqual({
      vitoriasDeA: 2,
      vitoriasDeB: 1,
      recentes: 3,
    });
    expect((await corridas.dupla(mello, gabi, new Date(Date.now() + 60_000))).recentes).toBe(0);

    const perfil = await corridas.perfil('gabi', 10);
    expect(perfil?.historico).toHaveLength(4);

    const expiraEm = new Date(Date.now() + 86_400_000);
    await corridas.criarDesafio({
      codigo: 'abc123',
      criadorId: mello,
      expiraEm,
      circuito: 'spa',
      carro: naCorrida(mello),
      nota: 61,
    });
    expect(await corridas.buscarDesafio('abc123')).toMatchObject({
      criador: 'Mello',
      circuito: 'spa',
      nota: 61,
      carro: naCorrida(mello),
    });
    expect(await corridas.buscarDesafio('nada')).toBeNull();

    // A corrida da sala ao vivo (versão 7, boost que recarrega) guarda as decisões de todos os jogadores.
    const daSala = await corridas.guardar({
      tipo: 'desafio',
      versao: 7,
      clima: 'seco',
      voltas: 12,
      rival: 1,
      decisoes: {
        piloto: 0,
        porCarro: [[{ box: 'duro', motor: 'ataque', boost: false }], [null]],
        donos: ['Mello', 'Gabi'],
      },
      circuito: 'monza',
      semente: 7,
      pilotoId: mello,
      adversarioId: gabi,
      carros: [naCorrida(mello), naCorrida(gabi)],
      vencedor: 1,
      pontos: null,
    });
    expect(await corridas.buscar(daSala.id)).toMatchObject({
      versao: 7,
      decisoes: { piloto: 0, donos: ['Mello', 'Gabi'] },
    });
  });

  it('guarda as tentativas da semana, o ranking, o prêmio uma vez e a carreira até os campeões', async () => {
    const corridas = new CorridaRepositoryDrizzle(db);
    const mello = await cadastrarConfirmado('Mello');
    const gabi = await cadastrarConfirmado('Gabi');
    const semana = '2026-12-14';

    await corridas.guardarTentativa({
      semana,
      usuarioId: mello,
      posicao: 5,
      diferenca: 9.5,
      carro: 'A',
    });
    await corridas.guardarTentativa({
      semana,
      usuarioId: mello,
      posicao: 2,
      diferenca: 1.2,
      carro: 'B',
    });
    await corridas.guardarTentativa({
      semana,
      usuarioId: gabi,
      posicao: 2,
      diferenca: 0.8,
      carro: 'C',
    });
    expect(await corridas.tentativas(semana, mello)).toHaveLength(2);
    expect(await corridas.rankingDaSemana(semana, 10)).toMatchObject([
      { usuarioId: gabi, apelido: 'Gabi', posicao: 2, diferenca: 0.8, carro: 'C' },
      { usuarioId: mello, apelido: 'Mello', posicao: 2, diferenca: 1.2, carro: 'B' },
    ]);
    expect(await corridas.premiarSemana(semana)).toBe(true);
    expect(await corridas.premiarSemana(semana)).toBe(false);

    const nova = await corridas.criarCarreira({
      usuarioId: mello,
      vaga: 0,
      carro: 'Vermelhinho',
      semente: 9,
      calendario: ['monza', 'interlagos', 'suzuka', 'spa', 'monaco', 'silverstone'],
      rival: { id: 'leclerc', nome: 'Charles Leclerc', equipe: 'ferrari' },
    });
    expect(await corridas.carreiraAtiva(mello)).toMatchObject({
      id: nova.id,
      gp: 0,
      terminada: false,
    });
    await corridas.atualizarCarreira({
      ...nova,
      gp: 6,
      pontos: { voce: 150, leclerc: 120 },
      terminada: true,
      posicaoFinal: 1,
      terminadaEm: new Date('2026-12-14T12:00:00Z'),
      resultados: [
        {
          circuito: 'monza',
          posicao: 1,
          largou: 3,
          pontos: 25,
          objetivo: { tipo: 'frente-do-rival' },
          cumpriu: true,
          creditos: 100,
          posicaoDoRival: 2,
        },
      ],
    });
    expect(await corridas.carreiraAtiva(mello)).toBeNull();
    expect(await corridas.campeoes(10)).toMatchObject([
      { apelido: 'Mello', carro: 'Vermelhinho', pontos: 150, posicao: 1, vitorias: 1 },
    ]);
  });

  it('guarda a corrida em andamento (uma por usuário) e o progresso', async () => {
    const corridas = new CorridaRepositoryDrizzle(db);
    const mello = await cadastrarConfirmado('Mello');
    const id = '6f1b2a4e-1d2c-4b5a-9e8f-0a1b2c3d4e5f';
    const outra = '7a2c3b5f-2e3d-4c6b-8f9a-1b2c3d4e5f60';

    expect(await corridas.emAndamento(mello)).toBeNull();
    await corridas.guardarEmAndamento(mello, id, { voltas: 30, decisoes: [1] });
    await corridas.guardarEmAndamento(mello, id, { voltas: 30, decisoes: [1, 2] });
    expect(await corridas.emAndamento(mello)).toEqual({
      id,
      dados: { voltas: 30, decisoes: [1, 2] },
    });
    // Apagar outra corrida não apaga a que está guardada.
    await corridas.apagarEmAndamento(mello, outra);
    expect((await corridas.emAndamento(mello))?.id).toBe(id);
    await corridas.apagarEmAndamento(mello, id);
    expect(await corridas.emAndamento(mello)).toBeNull();

    expect(await corridas.progresso(mello)).toBeNull();
    const progresso = {
      xp: 140,
      sequencia: 2,
      ultimoDia: '2026-12-14',
      missoes: { dia: '2026-12-14', feito: { podio: 1 }, cumpridas: ['podio'] },
      creditosDoDia: 30,
    };
    await corridas.guardarProgresso(mello, progresso);
    await corridas.guardarProgresso(mello, { ...progresso, xp: 200 });
    expect(await corridas.progresso(mello)).toEqual({ ...progresso, xp: 200 });
  });
});

describe('trocas no PostgreSQL', () => {
  const carteiras = new CarteiraRepositoryDrizzle(db);
  const trocas = new TrocaRepositoryDrizzle(db);
  const DESDE = new Date(0);

  async function pessoa(id: string) {
    await db.insert(schema.usuarios).values({
      id,
      name: id,
      email: `${id}@exemplo.com`,
      emailVerified: true,
      username: id,
      displayUsername: id.toUpperCase(),
    });
    const carteira = {
      creditos: 100,
      inventario: { pecas: {}, bases: [] },
      dia: null,
      corridasHoje: 0,
      pontos: 0,
      vitorias: 0,
      corridasValendo: 0,
    };
    await carteiras.alterar(
      id,
      async () => carteira,
      (atual) => ({ carteira: atual, resultado: null }),
    );
  }

  it('fecha trocas cruzadas ao mesmo tempo sem travar, cada uma uma vez', async () => {
    await pessoa('ana');
    await pessoa('beto');
    await trocas.criar({ deId: 'ana', paraId: 'beto', da: 'a:1', quer: 'b:1' });
    await trocas.criar({ deId: 'beto', paraId: 'ana', da: 'b:1', quer: 'a:1' });
    const abertas = await trocas.abertas('ana');
    expect(abertas).toHaveLength(2);
    expect(abertas.find(({ deId }) => deId === 'ana')).toMatchObject({ de: 'ANA', para: 'BETO' });

    const feitasNaHora: number[] = [];
    const fechadas = await Promise.all(
      [...abertas, ...abertas].map(({ id }) =>
        trocas.fechar(id, DESDE, (_, { de, para, feitasDe }) => {
          feitasNaHora.push(feitasDe);
          return {
            de: { ...de, creditos: de.creditos + 1 },
            para: { ...para, creditos: para.creditos + 1 },
          };
        }),
      ),
    );

    expect(fechadas.filter(Boolean)).toHaveLength(2);
    expect(feitasNaHora).toEqual([0, 1]);
    expect((await carteiras.buscar('ana'))?.creditos).toBe(102);
    expect((await carteiras.buscar('beto'))?.creditos).toBe(102);
    expect(await trocas.feitas('ana', DESDE)).toBe(2);
    expect(await trocas.abertas('beto')).toEqual([]);
  });

  it('um erro no meio não grava nada e o convite continua aberto', async () => {
    await pessoa('ana');
    await pessoa('beto');
    await trocas.criar({ deId: 'ana', paraId: 'beto', da: 'a:1', quer: 'b:1' });
    const [aberta] = await trocas.abertas('beto');

    await expect(
      trocas.fechar(aberta?.id ?? '', DESDE, () => {
        throw new Error('não serve');
      }),
    ).rejects.toThrow('não serve');
    expect(await trocas.abertas('beto')).toHaveLength(1);
    await trocas.apagar(aberta?.id ?? '');
    expect(await trocas.abertas('ana')).toEqual([]);
  });
});
