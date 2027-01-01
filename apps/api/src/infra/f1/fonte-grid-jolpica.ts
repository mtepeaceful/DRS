import { type DadosDaTemporada, equipeDaJolpica } from '@drs/contracts';
import { z } from 'zod';
import type { FonteDoGrid } from '../../application/ports/fonte-do-grid.js';
import { buscarJson } from '../http-externo.js';
import { temporadaComCorridas } from './temporada-jolpica.js';

const RAIZ = 'https://api.jolpi.ca/ergast/f1';
const POR_PAGINA = 100;
/** Quantas corridas pedir de uma vez as paradas no box (a Jolpica limita o ritmo). */
const PARADAS_POR_VEZ = 4;

const piloto = z.object({
  driverId: z.string(),
  code: z.string().optional(),
  permanentNumber: z.coerce.number().int().optional(),
  givenName: z.string(),
  familyName: z.string(),
});

const equipe = z.object({ constructorId: z.string() });

const linhaDoResultado = z.object({
  number: z.coerce.number().int(),
  position: z.coerce.number().int(),
  positionText: z.string(),
  grid: z.coerce.number().int(),
  Driver: piloto,
  Constructor: equipe,
});

const linhaDaQualificacao = z.object({
  position: z.coerce.number().int(),
  Driver: z.object({ driverId: z.string() }),
});

const pagina = z.object({
  MRData: z.object({
    total: z.coerce.number().int().min(0),
    RaceTable: z.object({
      season: z.coerce.number().int().optional(),
      Races: z.array(
        z.object({
          round: z.coerce.number().int(),
          Circuit: z.object({ circuitId: z.string() }),
          Results: z.array(linhaDoResultado).optional(),
          QualifyingResults: z.array(linhaDaQualificacao).optional(),
        }),
      ),
    }),
  }),
});

const paradas = z.object({
  MRData: z.object({
    RaceTable: z.object({
      Races: z.array(
        z.object({
          PitStops: z.array(z.object({ driverId: z.string(), duration: z.string() })).optional(),
        }),
      ),
    }),
  }),
});

const construtores = z.object({
  MRData: z.object({
    StandingsTable: z.object({
      season: z.coerce.number().int().optional(),
      StandingsLists: z.array(
        z.object({
          ConstructorStandings: z.array(
            z.object({ points: z.coerce.number(), Constructor: equipe }),
          ),
        }),
      ),
    }),
  }),
});

type Corrida = z.infer<typeof pagina>['MRData']['RaceTable']['Races'][number];

/** "22.345" ou "1:02.345" em segundos. */
export function segundos(duracao: string) {
  const partes = duracao.split(':').map(Number);
  const total = partes.reduce((soma, parte) => soma * 60 + parte, 0);
  return Number.isFinite(total) ? total : Number.NaN;
}

/** Os resultados da temporada na Jolpica: corridas, classificações, box e construtores. */
export class FonteGridJolpica implements FonteDoGrid {
  constructor(private readonly temporada = 'current') {}

  private async todas(base: string, recurso: 'results' | 'qualifying') {
    const corridas = new Map<number, Corrida>();
    let total = Number.POSITIVE_INFINITY;
    let temporada: number | undefined;

    for (let offset = 0; offset < total; offset += POR_PAGINA) {
      const resposta = await buscarJson(
        `${base}/${recurso}.json?limit=${POR_PAGINA}&offset=${offset}`,
        pagina,
      );
      total = resposta.MRData.total;
      temporada ??= resposta.MRData.RaceTable.season;
      for (const corrida of resposta.MRData.RaceTable.Races) {
        const atual = corridas.get(corrida.round);
        corridas.set(corrida.round, {
          ...corrida,
          Results: [...(atual?.Results ?? []), ...(corrida.Results ?? [])],
          QualifyingResults: [
            ...(atual?.QualifyingResults ?? []),
            ...(corrida.QualifyingResults ?? []),
          ],
        });
      }
    }

    return { corridas, temporada };
  }

  private async paradasDe(base: string, rodadas: number[]) {
    const porRodada = new Map<number, { piloto: string; duracao: number }[]>();

    for (let i = 0; i < rodadas.length; i += PARADAS_POR_VEZ) {
      const lote = rodadas.slice(i, i + PARADAS_POR_VEZ);
      const respostas = await Promise.all(
        lote.map((rodada) =>
          buscarJson(`${base}/${rodada}/pitstops.json?limit=${POR_PAGINA}`, paradas).catch(
            () => null,
          ),
        ),
      );
      for (const [j, resposta] of respostas.entries()) {
        const lista = resposta?.MRData.RaceTable.Races[0]?.PitStops ?? [];
        porRodada.set(
          lote[j] ?? 0,
          lista
            .map((parada) => ({ piloto: parada.driverId, duracao: segundos(parada.duration) }))
            .filter((parada) => Number.isFinite(parada.duracao)),
        );
      }
    }

    return porRodada;
  }

  async buscarDadosDaTemporada(): Promise<DadosDaTemporada> {
    const base = `${RAIZ}/${await temporadaComCorridas(RAIZ, this.temporada)}`;
    const resultados = await this.todas(base, 'results');
    const qualificacoes = await this.todas(base, 'qualifying');
    const tabela = await buscarJson(`${base}/constructorStandings.json?limit=30`, construtores);
    const rodadas = [...resultados.corridas.keys()].sort((a, b) => a - b);
    const box = await this.paradasDe(base, rodadas);

    return {
      temporada: resultados.temporada ?? tabela.MRData.StandingsTable.season ?? 0,
      construtores: (
        tabela.MRData.StandingsTable.StandingsLists[0]?.ConstructorStandings ?? []
      ).flatMap((linha) => {
        const id = equipeDaJolpica(linha.Constructor.constructorId);
        return id ? [{ equipe: id, pontos: linha.points }] : [];
      }),
      etapas: rodadas.map((rodada) => {
        const corrida = resultados.corridas.get(rodada) as Corrida;
        return {
          rodada,
          circuito: corrida.Circuit.circuitId,
          resultado: (corrida.Results ?? []).flatMap((linha) => {
            const id = equipeDaJolpica(linha.Constructor.constructorId);
            const { Driver } = linha;
            return id
              ? [
                  {
                    piloto: Driver.driverId,
                    nome: `${Driver.givenName} ${Driver.familyName}`,
                    sigla: (Driver.code ?? Driver.familyName.slice(0, 3)).toUpperCase(),
                    numero: Driver.permanentNumber ?? linha.number,
                    equipe: id,
                    largada: linha.grid,
                    posicao: linha.position,
                    classificado: /^\d+$/.test(linha.positionText),
                  },
                ]
              : [];
          }),
          qualificacao: (qualificacoes.corridas.get(rodada)?.QualifyingResults ?? []).map(
            (linha) => ({ piloto: linha.Driver.driverId, posicao: linha.position }),
          ),
          paradas: box.get(rodada) ?? [],
        };
      }),
    };
  }
}
