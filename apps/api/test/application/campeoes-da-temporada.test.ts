import { describe, expect, it } from 'vitest';
import { campeoesDaTemporada } from '../../src/application/campeonato/campeoes-da-temporada.js';

function corrida(rodada: number, data: string) {
  return {
    rodada,
    nome: 'GP',
    circuito: 'Circuito',
    circuitoId: 'circuito',
    cidade: 'Cidade',
    pais: 'País',
    inicio: new Date(data),
    sessoes: [],
  };
}

function campeonato({
  disputadas,
  proxima = null,
  pilotos,
  construtores,
}: {
  disputadas: number;
  proxima?: ReturnType<typeof corrida> | null;
  pilotos: number[];
  construtores: number[];
}) {
  return {
    ano: 2026,
    totalDeRodadas: 24,
    rodadasDisputadas: disputadas,
    proximaCorrida: proxima,
    pilotos: pilotos.map((pontos, i) => ({
      id: `p${i + 1}`,
      posicao: i + 1,
      nome: `Piloto ${i + 1}`,
      equipe: 'Equipe',
      pontos,
      vitorias: 0,
    })),
    construtores: construtores.map((pontos, i) => ({
      id: `e${i + 1}`,
      posicao: i + 1,
      nome: `Equipe ${i + 1}`,
      pontos,
      vitorias: 0,
    })),
  };
}

describe('campeoesDaTemporada', () => {
  it('não aponta ninguém enquanto o líder ainda pode ser alcançado', () => {
    const campeoes = campeoesDaTemporada(
      campeonato({
        disputadas: 22,
        proxima: corrida(23, '2026-11-29T16:00:00Z'),
        pilotos: [400, 340],
        construtores: [700, 590],
      }),
    );

    expect(campeoes).toEqual({ piloto: null, construtor: null });
  });

  it('aponta o campeão quando a vantagem passa dos pontos em disputa', () => {
    // Faltam 2 etapas: até 66 pontos para pilotos e 116 para equipes.
    const campeoes = campeoesDaTemporada(
      campeonato({
        disputadas: 22,
        proxima: corrida(23, '2026-11-29T16:00:00Z'),
        pilotos: [400, 333],
        construtores: [700, 580],
      }),
    );

    expect(campeoes.piloto).toMatchObject({ id: 'p1', nome: 'Piloto 1' });
    expect(campeoes.construtor).toMatchObject({ id: 'e1', nome: 'Equipe 1' });
  });

  it('não dá o título com empate possível no fim', () => {
    const campeoes = campeoesDaTemporada(
      campeonato({
        disputadas: 23,
        proxima: corrida(24, '2026-12-06T13:00:00Z'),
        pilotos: [400, 367],
        construtores: [700, 642],
      }),
    );

    expect(campeoes).toEqual({ piloto: null, construtor: null });
  });

  it('conta a corrida da rodada que a classificação já mostra (depois da sprint)', () => {
    // A classificação já está na rodada 23, mas a corrida 23 ainda vai acontecer.
    const campeoes = campeoesDaTemporada(
      campeonato({
        disputadas: 23,
        proxima: corrida(23, '2026-11-29T16:00:00Z'),
        pilotos: [400, 350],
        construtores: [700, 600],
      }),
    );

    expect(campeoes.piloto).toBeNull();
  });

  it('com a temporada encerrada, o líder é o campeão, mesmo por um ponto', () => {
    const campeoes = campeoesDaTemporada(
      campeonato({
        disputadas: 24,
        proxima: corrida(1, '2027-03-07T05:00:00Z'),
        pilotos: [400, 399],
        construtores: [700, 699],
      }),
    );

    expect(campeoes.piloto?.nome).toBe('Piloto 1');
    expect(campeoes.construtor?.nome).toBe('Equipe 1');
  });

  it('antes da primeira corrida não há campeão', () => {
    expect(
      campeoesDaTemporada(campeonato({ disputadas: 0, pilotos: [], construtores: [] })),
    ).toEqual({ piloto: null, construtor: null });
  });
});
