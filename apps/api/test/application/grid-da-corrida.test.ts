import { CIRCUITOS_DA_CORRIDA, type DadosDaTemporada, gridDeReserva } from '@drs/contracts';
import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { GridDaCorrida } from '../../src/application/corrida/grid-da-corrida.js';
import { segundos } from '../../src/infra/f1/fonte-grid-jolpica.js';
import {
  CampeoesRepositoryEmMemoria,
  EquipeRepositoryEmMemoria,
  ImportacaoRepositoryEmMemoria,
  PilotoRepositoryEmMemoria,
} from '../../src/infra/memoria/repositorios-em-memoria.js';
import { configuracaoDeTeste } from '../support/configuracao.js';

/** Uma temporada curta: a ordem do grid de reserva em todas as corridas. */
function temporada(): DadosDaTemporada {
  const pilotos = gridDeReserva().pilotos;
  return {
    temporada: 2026,
    construtores: [{ equipe: 'mclaren', pontos: 400 }],
    etapas: CIRCUITOS_DA_CORRIDA.slice(0, 5).map((circuito, indice) => ({
      rodada: indice + 1,
      circuito: circuito.id,
      qualificacao: pilotos.map((piloto, posicao) => ({ piloto: piloto.id, posicao: posicao + 1 })),
      resultado: pilotos.map((piloto, posicao) => ({
        piloto: piloto.id,
        nome: piloto.nome,
        sigla: piloto.sigla,
        numero: piloto.numero,
        equipe: piloto.equipe,
        largada: posicao + 1,
        posicao: posicao + 1,
        classificado: true,
      })),
      paradas: [],
    })),
  };
}

describe('grid da corrida', () => {
  it('sem fonte, vale a reserva', () => {
    expect(new GridDaCorrida(null).atual().fonte).toBe('reserva');
  });

  it('não faz ninguém esperar: dá a reserva e calcula por trás', async () => {
    let pedidos = 0;
    const grid = new GridDaCorrida({
      buscarDadosDaTemporada: async () => {
        pedidos += 1;
        return temporada();
      },
    });

    expect(grid.atual().fonte).toBe('reserva');
    await grid.recalcular();
    expect(grid.atual()).toMatchObject({ fonte: 'dados', rodadas: 5 });
    // O cálculo que já estava em andamento é reaproveitado.
    expect(pedidos).toBe(1);
  });

  it('se a Jolpica falhar, continua com a reserva', async () => {
    const grid = new GridDaCorrida({
      buscarDadosDaTemporada: () => Promise.reject(new Error('fora do ar')),
    });

    await expect(grid.recalcular()).rejects.toThrow('fora do ar');
    expect(grid.atual().fonte).toBe('reserva');
  });

  it('lê a duração do pit stop da Jolpica', () => {
    expect(segundos('22.345')).toBeCloseTo(22.345);
    expect(segundos('1:02.5')).toBeCloseTo(62.5);
  });
});

const equipes = new EquipeRepositoryEmMemoria();
const app = await buildApp(
  {
    equipes,
    pilotos: new PilotoRepositoryEmMemoria(equipes),
    importacoes: new ImportacaoRepositoryEmMemoria(),
    campeoes: new CampeoesRepositoryEmMemoria(),
  },
  configuracaoDeTeste,
);
afterAll(() => app.close());

describe('GET /corridas/grid', () => {
  it('responde o grid com os 22 pilotos', async () => {
    const resposta = await app.inject({ method: 'GET', url: '/corridas/grid' });

    expect(resposta.statusCode).toBe(200);
    expect(resposta.json().pilotos).toHaveLength(22);
    expect(resposta.headers['cache-control']).toContain('max-age');
  });
});
