import { setTimeout as esperar } from 'node:timers/promises';
import { z } from 'zod';
import type {
  CorridaBruta,
  FonteDaCorridaContada,
} from '../../application/ports/fonte-da-corrida-contada.js';
import { buscarJsonSeExistir } from '../http-externo.js';

const OPENF1 = 'https://api.openf1.org/v1';
/** O plano aberto aceita 30 chamadas por minuto. */
const INTERVALO_EM_MS = 2_100;
const UM_DIA_E_MEIO_EM_MS = 36 * 60 * 60_000;

const numero = z.number().int();
const talvez = z
  .number()
  .nullish()
  .transform((valor) => valor ?? null);

const sessoes = z.array(
  z.object({
    session_key: numero,
    date_start: z.coerce.date(),
    is_cancelled: z.boolean().nullish(),
  }),
);
const resultado = z.array(
  z.object({
    driver_number: numero,
    position: talvez,
    number_of_laps: talvez,
    dnf: z.boolean().nullish(),
    dns: z.boolean().nullish(),
    dsq: z.boolean().nullish(),
  }),
);
const pilotos = z.array(
  z.object({
    driver_number: numero,
    full_name: z.string(),
    first_name: z.string().nullish(),
    last_name: z.string().nullish(),
    name_acronym: z.string(),
    team_name: z.string().nullish(),
    team_colour: z
      .string()
      .regex(/^[0-9a-fA-F]{6}$/)
      .nullish()
      .catch(null),
  }),
);
const stints = z.array(
  z.object({
    driver_number: numero,
    stint_number: numero,
    lap_start: talvez,
    lap_end: talvez,
    compound: z.string().nullish(),
    tyre_age_at_start: talvez,
  }),
);
const paradas = z.array(
  z.object({
    driver_number: numero,
    lap_number: talvez,
    stop_duration: talvez,
    lane_duration: talvez,
    pit_duration: talvez,
  }),
);
const mensagens = z.array(
  z.object({
    date: z.coerce.date(),
    lap_number: talvez,
    category: z.string(),
    flag: z.string().nullish(),
    driver_number: talvez,
    message: z.string(),
  }),
);
const clima = z.array(
  z.object({
    air_temperature: z.number(),
    track_temperature: z.number(),
    humidity: z.number(),
    wind_speed: z.number(),
    rainfall: z.union([z.number(), z.boolean()]),
  }),
);
const voltas = z.array(
  z.object({
    driver_number: numero,
    lap_number: numero,
    duration_sector_1: talvez,
    duration_sector_2: talvez,
    duration_sector_3: talvez,
    st_speed: talvez,
  }),
);

export class FonteCorridaOpenF1 implements FonteDaCorridaContada {
  private proxima = 0;

  constructor(private readonly intervalo = INTERVALO_EM_MS) {}

  async buscar(ano: number, data: Date): Promise<CorridaBruta | null> {
    const candidatas = await this.pedir(`sessions?year=${ano}&session_name=Race`, sessoes);
    const sessao = candidatas
      .filter(({ is_cancelled }) => !is_cancelled)
      .map((candidata) => ({
        ...candidata,
        distancia: Math.abs(candidata.date_start.getTime() - data.getTime()),
      }))
      .filter(({ distancia }) => distancia <= UM_DIA_E_MEIO_EM_MS)
      .toSorted((a, b) => a.distancia - b.distancia)[0];

    if (!sessao) {
      return null;
    }

    const da = `session_key=${sessao.session_key}`;
    // Em sequência, para respeitar o limite de chamadas da fonte.
    const linhas = await this.pedir(`session_result?${da}`, resultado);
    const grid = await this.pedir(`drivers?${da}`, pilotos);
    const pneus = await this.pedir(`stints?${da}`, stints);
    const trocas = await this.pedir(`pit?${da}`, paradas);
    const direcao = await this.pedir(`race_control?${da}`, mensagens);
    const tempo = await this.pedir(`weather?${da}`, clima);
    const cronometragem = await this.pedir(`laps?${da}`, voltas);

    return {
      resultado: linhas.map((linha) => ({
        numero: linha.driver_number,
        posicao: linha.position,
        voltas: linha.number_of_laps ?? 0,
        situacao: linha.dsq
          ? 'desclassificado'
          : linha.dns
            ? 'nao-largou'
            : linha.dnf
              ? 'abandonou'
              : 'terminou',
      })),
      pilotos: grid.map((piloto) => ({
        numero: piloto.driver_number,
        nome:
          piloto.first_name && piloto.last_name
            ? `${piloto.first_name} ${piloto.last_name}`
            : piloto.full_name,
        sigla: piloto.name_acronym,
        equipe: piloto.team_name ?? '',
        cor: `#${(piloto.team_colour ?? '8a8d96').toLowerCase()}`,
      })),
      stints: pneus.flatMap((stint) =>
        stint.lap_start !== null && stint.lap_end !== null
          ? [
              {
                numero: stint.driver_number,
                ordem: stint.stint_number,
                composto: stint.compound ?? 'UNKNOWN',
                de: stint.lap_start,
                ate: stint.lap_end,
                idade: stint.tyre_age_at_start ?? 0,
              },
            ]
          : [],
      ),
      paradas: trocas.flatMap((parada) =>
        parada.lap_number !== null
          ? [
              {
                numero: parada.driver_number,
                volta: parada.lap_number,
                parado: parada.stop_duration,
                noPitLane: parada.lane_duration ?? parada.pit_duration,
              },
            ]
          : [],
      ),
      mensagens: direcao.map((mensagem) => ({
        instante: mensagem.date,
        volta: mensagem.lap_number,
        categoria: mensagem.category,
        bandeira: mensagem.flag ?? null,
        numero: mensagem.driver_number,
        texto: mensagem.message,
      })),
      clima: tempo.map((medida) => ({
        ar: medida.air_temperature,
        pista: medida.track_temperature,
        umidade: medida.humidity,
        vento: medida.wind_speed,
        chovendo: Boolean(medida.rainfall),
      })),
      voltas: cronometragem.map((volta) => ({
        numero: volta.driver_number,
        volta: volta.lap_number,
        setores: [volta.duration_sector_1, volta.duration_sector_2, volta.duration_sector_3],
        velocidade: volta.st_speed,
      })),
    };
  }

  private async pedir<Item>(caminho: string, schema: z.ZodType<Item[]>): Promise<Item[]> {
    const espera = this.proxima - Date.now();
    this.proxima = Math.max(Date.now(), this.proxima) + this.intervalo;

    if (espera > 0) {
      await esperar(espera);
    }

    // Sem nenhuma linha, a OpenF1 responde 404 em vez de uma lista vazia.
    return (await buscarJsonSeExistir(`${OPENF1}/${caminho}`, schema)) ?? [];
  }
}
