import { z } from 'zod';
import { buscarJson } from '../http-externo.js';

const agenda = z.object({
  MRData: z.object({
    RaceTable: z.object({
      season: z.coerce.number().int(),
      Races: z.array(z.object({ date: z.iso.date(), time: z.string().optional() })),
    }),
  }),
});

/**
 * A temporada que já tem o que mostrar. Na virada do ano a Jolpica troca o
 * `current` para um ano ainda sem calendário nem resultados: até a primeira
 * largada dele, vale o ano anterior.
 */
export async function temporadaComCorridas(
  raiz: string,
  temporada: string,
  agora: Date = new Date(),
) {
  if (temporada !== 'current') return temporada;

  const { RaceTable } = (await buscarJson(`${raiz}/current.json`, agenda)).MRData;
  const primeira = RaceTable.Races[0];
  const jaLargou =
    primeira !== undefined &&
    new Date(`${primeira.date}T${primeira.time ?? '00:00:00Z'}`).getTime() <= agora.getTime();

  return jaLargou ? temporada : String(RaceTable.season - 1);
}
