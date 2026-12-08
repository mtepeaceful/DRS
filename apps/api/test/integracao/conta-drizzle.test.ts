import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { criarAutenticacao } from '../../src/infra/conta/autenticacao.js';
import { conectar } from '../../src/infra/database/client.js';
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
  await db.execute(sql`truncate table usuarios, sessoes, acessos, verificacoes`);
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

  it('apaga as sessões junto com o usuário', async () => {
    const cadastro = await pedir('/sign-up/email', {
      name: 'Mello',
      username: 'mello',
      email: 'mello@exemplo.com',
      password: 'uma-senha-bem-comprida',
    });
    const cookie = cadastro.headers.getSetCookie()[0]?.split(';')[0] ?? '';

    const exclusao = await pedir('/delete-user', { password: 'uma-senha-bem-comprida' }, cookie);

    expect(exclusao.status).toBe(200);
    expect(await db.select().from(schema.usuarios)).toEqual([]);
    expect(await db.select().from(schema.sessoes)).toEqual([]);
  });
});
