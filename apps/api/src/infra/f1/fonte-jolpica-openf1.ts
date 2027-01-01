import { z } from 'zod';
import type {
  FonteDeDadosDaF1,
  PilotoDaTemporada,
  Temporada,
} from '../../application/ports/fonte-de-dados-da-f1.js';
import type { DadosEquipe } from '../../domain/equipe.js';
import { buscarJson } from '../http-externo.js';
import { paisDaNacionalidade } from './nacionalidades.js';

const JOLPICA = 'https://api.jolpi.ca/ergast/f1';
const OPENF1 = 'https://api.openf1.org/v1';

const pilotosOpenF1 = z.array(
  z.object({
    driver_number: z.number().int().min(0).max(99),
    name_acronym: z.string().length(3),
    full_name: z.string().min(1).max(255),
    team_name: z.string().min(1).max(100),
    team_colour: z
      .string()
      .regex(/^[0-9a-fA-F]{6}$/)
      .nullable(),
  }),
);

const pilotoJolpica = z.object({
  code: z.string().length(3).optional(),
  givenName: z.string().min(1),
  familyName: z.string().min(1),
  nationality: z.string().optional(),
});

const pilotosJolpica = z.object({
  MRData: z.object({
    DriverTable: z.object({
      season: z.coerce.number().int(),
      Drivers: z.array(pilotoJolpica),
    }),
  }),
});

function corDeContraste(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#0a0a0b' : '#ffffff';
}

function capitalizar(nomeCompleto: string) {
  return nomeCompleto
    .toLowerCase()
    .replace(
      /(^|[\s'-])(\p{L})/gu,
      (_, separador: string, letra: string) => separador + letra.toUpperCase(),
    );
}

/** Na virada do ano a lista de `current` vem vazia: vale a do ano anterior. */
async function pilotosDaTemporada() {
  const atual = await buscarJson(`${JOLPICA}/current/drivers.json?limit=100`, pilotosJolpica);
  const { season, Drivers } = atual.MRData.DriverTable;

  return Drivers.length > 0
    ? atual
    : buscarJson(`${JOLPICA}/${Number(season) - 1}/drivers.json?limit=100`, pilotosJolpica);
}

export class FonteJolpicaOpenF1 implements FonteDeDadosDaF1 {
  async buscarTemporadaAtual(): Promise<Temporada> {
    const [grid, jolpica] = await Promise.all([
      buscarJson(`${OPENF1}/drivers?session_key=latest`, pilotosOpenF1),
      pilotosDaTemporada(),
    ]);
    const { season: ano, Drivers } = jolpica.MRData.DriverTable;
    const porSigla = new Map(Drivers.filter((p) => p.code).map((p) => [p.code, p]));

    const equipes = new Map<string, DadosEquipe>();
    const pilotos: PilotoDaTemporada[] = [];

    for (const piloto of grid) {
      const cor = `#${(piloto.team_colour ?? '8a8d96').toLowerCase()}`;

      if (!equipes.has(piloto.team_name)) {
        equipes.set(piloto.team_name, {
          nome: piloto.team_name,
          cor,
          corSecundaria: corDeContraste(cor),
        });
      }

      const dados = porSigla.get(piloto.name_acronym);

      pilotos.push({
        nome: dados ? `${dados.givenName} ${dados.familyName}` : capitalizar(piloto.full_name),
        sigla: piloto.name_acronym,
        numero: piloto.driver_number,
        pais: paisDaNacionalidade(dados?.nationality),
        equipe: piloto.team_name,
      });
    }

    return { ano, equipes: [...equipes.values()], pilotos };
  }
}
