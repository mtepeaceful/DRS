import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import {
  CampeoesRepositoryEmMemoria,
  EquipeRepositoryEmMemoria,
  ImportacaoRepositoryEmMemoria,
  PilotoRepositoryEmMemoria,
} from '../../src/infra/memoria/repositorios-em-memoria.js';
import { configuracaoDeTeste } from '../support/configuracao.js';

let app: FastifyInstance;

beforeEach(async () => {
  const equipes = new EquipeRepositoryEmMemoria();
  app = await buildApp(
    {
      equipes,
      pilotos: new PilotoRepositoryEmMemoria(equipes),
      importacoes: new ImportacaoRepositoryEmMemoria(),
      campeoes: new CampeoesRepositoryEmMemoria(),
    },
    configuracaoDeTeste,
  );
});

afterEach(() => app.close());

describe('sem área de administrador', () => {
  it('não tem mais login nem escritas', async () => {
    const sessao = await app.inject({ method: 'POST', url: '/sessao', payload: { senha: 'x' } });
    const equipe = await app.inject({
      method: 'PUT',
      url: `/equipes/${randomUUID()}`,
      payload: {},
    });

    expect(sessao.statusCode).toBe(404);
    expect(equipe.statusCode).toBe(404);
  });

  it('mantém a leitura pública', async () => {
    expect((await app.inject({ method: 'GET', url: '/pilotos' })).statusCode).toBe(200);
  });
});
