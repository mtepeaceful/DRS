import { afterEach, describe, expect, it, vi } from 'vitest';
import { FonteCampeonatoJolpica } from '../../src/infra/f1/fonte-campeonato-jolpica.js';

const circuito = (cidade: string) => ({
  circuitId: cidade === 'São Paulo' ? 'interlagos' : 'albert_park',
  circuitName: `Circuito de ${cidade}`,
  Location: { locality: cidade, country: 'Brasil' },
});

const respostas: Record<string, unknown> = {
  'current.json': {
    MRData: {
      RaceTable: {
        season: '2026',
        Races: [
          {
            round: '1',
            raceName: 'GP passado',
            date: '2026-03-01',
            time: '05:00:00Z',
            Circuit: circuito('Melbourne'),
          },
          {
            round: '2',
            raceName: 'GP de São Paulo',
            date: '2026-11-08',
            time: '17:00:00Z',
            Circuit: circuito('São Paulo'),
            Qualifying: { date: '2026-11-07', time: '18:00:00Z' },
            Sprint: { date: '2026-11-07', time: '14:00:00Z' },
          },
        ],
      },
    },
  },
  'driverStandings.json': {
    MRData: {
      StandingsTable: {
        StandingsLists: [
          {
            round: '1',
            DriverStandings: [
              {
                position: '1',
                points: '25',
                wins: '1',
                Driver: { givenName: 'Lando', familyName: 'Norris' },
                // Duas equipes no ano: vale a da última corrida.
                Constructors: [{ name: 'McLaren' }, { name: 'Equipe antiga' }],
              },
              {
                points: '0',
                wins: '0',
                Driver: { givenName: 'Sem', familyName: 'Posição' },
                Constructors: [],
              },
            ],
          },
        ],
      },
    },
  },
  'constructorStandings.json': {
    MRData: {
      StandingsTable: {
        StandingsLists: [
          {
            ConstructorStandings: [
              { position: '1', points: '43', wins: '1', Constructor: { name: 'McLaren' } },
            ],
          },
        ],
      },
    },
  },
  'results.json': {
    MRData: {
      RaceTable: {
        Races: [
          {
            round: '1',
            raceName: 'GP passado',
            date: '2026-03-01',
            Results: [
              ...[1, 2, 3].map((posicao) => ({
                position: String(posicao),
                Driver: { givenName: 'Piloto', familyName: String(posicao) },
                Constructor: { name: 'Equipe' },
              })),
              {
                position: '4',
                Driver: { givenName: 'Lando', familyName: 'Norris' },
                Constructor: { name: 'McLaren' },
              },
            ],
          },
        ],
      },
    },
  },
};

afterEach(() => vi.restoreAllMocks());

describe('FonteCampeonatoJolpica', () => {
  it('na virada do ano, mostra a temporada anterior enquanto a nova não larga', async () => {
    const vazio = { MRData: { RaceTable: { season: '2027', Races: [] } } };
    const pedidos: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (entrada) => {
      const endereco = String(entrada).split('?')[0] ?? '';
      pedidos.push(endereco);
      if (endereco.endsWith('/current.json') || endereco.endsWith('/2027.json')) {
        return Response.json(vazio);
      }
      // O ano anterior responde com os mesmos dados do teste de cima.
      const chave = endereco.endsWith('/2026.json')
        ? 'current.json'
        : Object.keys(respostas).find((nome) => endereco.endsWith(nome));

      return Response.json(chave ? respostas[chave] : {});
    });

    const campeonato = await new FonteCampeonatoJolpica().buscarCampeonato(
      new Date('2027-01-01T12:00:00Z'),
    );

    expect(campeonato).toMatchObject({ ano: 2026, proximaCorrida: null });
    expect(campeonato.pilotos.length).toBeGreaterThan(0);
    expect(pedidos.some((endereco) => endereco.includes('/current/'))).toBe(false);
  });

  it('monta próxima corrida, classificações e último pódio', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (entrada) => {
      const chave = Object.keys(respostas).find((nome) =>
        String(entrada).split('?')[0]?.endsWith(nome),
      );

      return Response.json(chave ? respostas[chave] : {});
    });

    const campeonato = await new FonteCampeonatoJolpica().buscarCampeonato(
      new Date('2026-06-01T00:00:00Z'),
    );

    expect(campeonato).toMatchObject({ ano: 2026, totalDeRodadas: 2, rodadasDisputadas: 1 });
    expect(campeonato.proximaCorrida).toMatchObject({
      nome: 'GP de São Paulo',
      cidade: 'São Paulo',
    });
    expect(campeonato.proximaCorrida?.sessoes.map((s) => s.nome)).toEqual([
      'Sprint',
      'Classificação',
      'Corrida',
    ]);
    expect(campeonato.pilotos).toEqual([
      { posicao: 1, nome: 'Lando Norris', equipe: 'McLaren', pontos: 25, vitorias: 1 },
      { posicao: 2, nome: 'Sem Posição', equipe: '', pontos: 0, vitorias: 0 },
    ]);
    expect(campeonato.ultimaCorrida?.rodada).toBe(1);
    expect(campeonato.ultimaCorrida?.podio.map((p) => p.nome)).toEqual([
      'Piloto 1',
      'Piloto 2',
      'Piloto 3',
    ]);
  });
});

describe('FonteCampeonatoJolpica · fim de temporada', () => {
  it('aponta a primeira corrida da temporada seguinte como a próxima', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (entrada) => {
      const caminho = String(entrada).split('?')[0] ?? '';

      if (caminho.endsWith('/2027.json')) {
        return Response.json({
          MRData: {
            RaceTable: {
              season: '2027',
              Races: [
                {
                  round: '1',
                  raceName: 'GP da Austrália',
                  date: '2027-03-07',
                  time: '04:00:00Z',
                  Circuit: {
                    circuitId: 'albert_park',
                    circuitName: 'Albert Park',
                    Location: { locality: 'Melbourne', country: 'Australia' },
                  },
                },
              ],
            },
          },
        });
      }

      const chave = Object.keys(respostas).find((nome) => caminho.endsWith(nome));

      return Response.json(chave ? respostas[chave] : {});
    });

    const campeonato = await new FonteCampeonatoJolpica().buscarCampeonato(
      new Date('2026-12-01T00:00:00Z'),
    );

    expect(campeonato.ano).toBe(2026);
    expect(campeonato.proximaCorrida).toMatchObject({ nome: 'GP da Austrália', rodada: 1 });
    expect(campeonato.proximaCorrida?.inicio).toEqual(new Date('2027-03-07T04:00:00Z'));
  });
});
