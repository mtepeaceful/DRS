import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { criarAutenticacao } from '../../src/infra/conta/autenticacao.js';
import { conectar } from '../../src/infra/database/client.js';
import { GaragemRepositoryDrizzle } from '../../src/infra/database/garagem-repository-drizzle.js';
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
  await db.execute(sql`truncate table usuarios, sessoes, acessos, verificacoes, garagens`);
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

    expect(await garagens.buscar(user.id)).toEqual({ vagas: [carro, carro], exposto: 1 });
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
});
