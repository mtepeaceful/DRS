import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import {
  CampeoesRepositoryEmMemoria,
  EquipeRepositoryEmMemoria,
  ImportacaoRepositoryEmMemoria,
  PilotoRepositoryEmMemoria,
  ReservaRepositoryEmMemoria,
} from '../../src/infra/memoria/repositorios-em-memoria.js';
import { configuracaoDeTeste } from '../support/autenticacao.js';

let app: FastifyInstance;

const ferrari = { id: 'ferrari', nome: 'Ferrari', pais: 'IT', wikipedia: 'Scuderia Ferrari' };
const senna = {
  id: 'senna',
  nome: 'Ayrton Senna',
  pais: 'BR',
  nascimento: '1960-03-21',
  wikipedia: 'Ayrton Senna',
};

async function criarApp(jolpica: { fora: boolean }) {
  const equipes = new EquipeRepositoryEmMemoria();
  const falhaSeFora = <T>(valor: T) =>
    jolpica.fora ? Promise.reject(new Error('Jolpica fora do ar')) : Promise.resolve(valor);

  app = await buildApp(
    {
      equipes,
      pilotos: new PilotoRepositoryEmMemoria(equipes),
      importacoes: new ImportacaoRepositoryEmMemoria(),
      campeoes: new CampeoesRepositoryEmMemoria(),
      reserva: new ReservaRepositoryEmMemoria(),
    },
    {
      ...configuracaoDeTeste,
      historia: {
        buscarCampeoes: async () => [],
        buscarTemporada: async (ano) => ({ ano, corridas: [], pilotos: [], construtores: [] }),
        listarPilotos: () => falhaSeFora([senna]),
        buscarCarreira: () => Promise.reject(new Error('não usado')),
      },
      equipesDaHistoria: {
        listar: () => falhaSeFora([ferrari]),
        numeros: () => Promise.reject(new Error('não usado')),
      },
      campeonato: {
        ...configuracaoDeTeste.campeonato,
        buscarCampeonato: () => Promise.reject(new Error('fora do ar')),
      },
    },
  );
}

afterEach(() => app.close());

describe('Reserva no banco com a Jolpica fora do ar', () => {
  it('as equipes e os pilotos da história continuam com a última lista guardada', async () => {
    const jolpica = { fora: false };
    await criarApp(jolpica);

    expect((await app.inject({ url: '/historia/equipes' })).json()).toHaveLength(1);
    expect((await app.inject({ url: '/historia/pilotos' })).json()).toHaveLength(1);

    jolpica.fora = true;

    const equipes = await app.inject({ url: '/historia/equipes' });
    const pilotos = await app.inject({ url: '/historia/pilotos' });

    expect(equipes.statusCode).toBe(200);
    expect(equipes.json()).toMatchObject([{ id: 'ferrari', nome: 'Ferrari' }]);
    expect(pilotos.statusCode).toBe(200);
    expect(pilotos.json()).toMatchObject([{ id: 'senna', nome: 'Ayrton Senna' }]);
  });
});
