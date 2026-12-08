import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { configuracaoDeTeste } from '../support/configuracao.js';
import type { Equipe } from '../../src/domain/equipe.js';
import type { DadosPiloto } from '../../src/domain/piloto.js';
import {
  CampeoesRepositoryEmMemoria,
  EquipeRepositoryEmMemoria,
  ImportacaoRepositoryEmMemoria,
  PilotoRepositoryEmMemoria,
} from '../../src/infra/memoria/repositorios-em-memoria.js';
import { dadosDaEquipe } from '../support/dados.js';

let app: FastifyInstance;
let mclaren: Equipe;
let pilotos: PilotoRepositoryEmMemoria;

function corpoDoPiloto(sobrescrita: Partial<DadosPiloto> = {}): DadosPiloto {
  return {
    nome: 'Ayrton Senna',
    numero: 12,
    pais: 'BR',
    equipeId: mclaren.id,
    titulos: 3,
    ...sobrescrita,
  };
}

function cadastrar(sobrescrita: Partial<DadosPiloto> = {}) {
  return pilotos.criar(corpoDoPiloto(sobrescrita));
}

beforeEach(async () => {
  const equipes = new EquipeRepositoryEmMemoria();
  mclaren = await equipes.criar(dadosDaEquipe('McLaren'));
  pilotos = new PilotoRepositoryEmMemoria(equipes);
  app = await buildApp(
    {
      equipes,
      pilotos,
      importacoes: new ImportacaoRepositoryEmMemoria(),
      campeoes: new CampeoesRepositoryEmMemoria(),
    },
    configuracaoDeTeste,
  );
});

afterEach(() => app.close());

describe('GET /health', () => {
  it('responde que a API está no ar', async () => {
    const resposta = await app.inject({ method: 'GET', url: '/health' });

    expect(resposta.statusCode).toBe(200);
    expect(resposta.json()).toEqual({ status: 'ok' });
  });
});

describe('GET /pilotos', () => {
  it('lista com paginação e busca', async () => {
    await cadastrar();
    await cadastrar({ nome: 'Alain Prost', numero: 2 });

    const resposta = await app.inject({ method: 'GET', url: '/pilotos?busca=prost&porPagina=5' });

    expect(resposta.statusCode).toBe(200);
    expect(resposta.json()).toMatchObject({
      total: 1,
      pagina: 1,
      porPagina: 5,
      itens: [{ nome: 'Alain Prost' }],
    });
  });

  it('recusa um tamanho de página acima do limite', async () => {
    const resposta = await app.inject({ method: 'GET', url: '/pilotos?porPagina=500' });

    expect(resposta.statusCode).toBe(400);
  });
});

describe('GET /pilotos/:id', () => {
  it('obtém um piloto e responde 404 quando ele não existe', async () => {
    const { id } = await cadastrar();

    const obtido = await app.inject({ method: 'GET', url: `/pilotos/${id}` });
    const inexistente = await app.inject({ method: 'GET', url: `/pilotos/${randomUUID()}` });

    expect(obtido.statusCode).toBe(200);
    expect(obtido.json()).toMatchObject({ nome: 'Ayrton Senna', numero: 12 });
    expect(inexistente.statusCode).toBe(404);
    expect(inexistente.json()).toMatchObject({ codigo: 'PILOTO_NAO_ENCONTRADO' });
  });

  it('não aceita mais escritas', async () => {
    const { id } = await cadastrar();

    const criar = await app.inject({ method: 'POST', url: '/pilotos', payload: corpoDoPiloto() });
    const excluir = await app.inject({ method: 'DELETE', url: `/pilotos/${id}` });

    expect(criar.statusCode).toBe(404);
    expect(excluir.statusCode).toBe(404);
  });

  it('responde 400 para um id que não é uuid', async () => {
    const resposta = await app.inject({ method: 'GET', url: '/pilotos/123' });

    expect(resposta.statusCode).toBe(400);
  });
});

describe('GET /equipes', () => {
  it('lista as equipes e não aceita mais escritas', async () => {
    const lista = await app.inject({ method: 'GET', url: '/equipes' });
    const criar = await app.inject({
      method: 'POST',
      url: '/equipes',
      payload: dadosDaEquipe('Ferrari'),
    });
    const importar = await app.inject({ method: 'POST', url: '/importacoes/temporada-atual' });

    expect(lista.json()).toEqual([expect.objectContaining({ nome: 'McLaren' })]);
    expect(criar.statusCode).toBe(404);
    expect(importar.statusCode).toBe(404);
  });
});

describe('rotas desconhecidas', () => {
  it('responde 404 no formato de erro da API', async () => {
    const resposta = await app.inject({ method: 'GET', url: '/nada' });

    expect(resposta.statusCode).toBe(404);
    expect(resposta.json()).toMatchObject({ codigo: 'ROTA_NAO_ENCONTRADA' });
  });
});

describe('GET /pilotos/:id/carreira', () => {
  it('é pública e devolve nulo quando a fonte não conhece o piloto', async () => {
    const { id } = await cadastrar();

    const resposta = await app.inject({ method: 'GET', url: `/pilotos/${id}/carreira` });

    expect(resposta.statusCode).toBe(200);
    expect(resposta.headers['cache-control']).toBe('public, max-age=3600');
    expect(resposta.json()).toBeNull();
  });

  it('responde 404 para piloto inexistente', async () => {
    const resposta = await app.inject({
      method: 'GET',
      url: `/pilotos/${crypto.randomUUID()}/carreira`,
    });

    expect(resposta.statusCode).toBe(404);
  });
});
