import { z } from 'zod';

/** A primeira temporada com voltas, pneus e mensagens de prova abertos na OpenF1. */
export const PRIMEIRO_ANO_DO_COMO_FOI = 2023;

export const COMPOSTOS_OFICIAIS = [
  'SOFT',
  'MEDIUM',
  'HARD',
  'INTERMEDIATE',
  'WET',
  'UNKNOWN',
] as const;

export const MOTIVOS_DE_INCIDENTE = [
  'toque',
  'limites-de-pista',
  'vantagem-fora-da-pista',
  'forcar-para-fora',
  'velocidade-no-box',
  'saida-insegura',
  'queima-de-largada',
  'bandeira-amarela',
  'atrapalhar',
  'procedimento',
  'outro',
] as const;

const volta = z.number().int();

const stintSchema = z.object({
  composto: z.enum(COMPOSTOS_OFICIAIS),
  de: volta,
  ate: volta,
  /** Voltas que o jogo já tinha quando foi montado. */
  idade: z.number().int(),
});

const paradaSchema = z.object({
  volta,
  /** Segundos com o carro parado (a fonte só informa desde o fim de 2024). */
  parado: z.number().nullable(),
  /** Segundos da entrada à saída do pit lane. Nulo quando a corrida estava parada. */
  noPitLane: z.number().nullable(),
});

const marcaSchema = z.object({ numero: z.number().int(), volta });

const eventoSchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.enum(['safety-car', 'safety-car-virtual', 'bandeira-vermelha']),
    volta,
    ate: volta.nullable(),
  }),
  z.object({ tipo: z.literal('advertencia'), volta, numero: z.number().int() }),
  z.object({
    tipo: z.literal('incidente'),
    /** Nula quando foi antes da largada. */
    volta: volta.nullable(),
    curva: z.number().int().nullable(),
    carros: z.array(z.number().int()),
    motivo: z.enum(MOTIVOS_DE_INCIDENTE).nullable(),
    /** O motivo como a direção de prova escreveu, em inglês. */
    original: z.string().nullable(),
    desfecho: z.enum(['anotado', 'em-investigacao', 'sem-punicao', 'depois-da-corrida', 'punicao']),
    punicao: z
      .object({
        tipo: z.enum(['tempo', 'drive-through', 'stop-go', 'outra']),
        segundos: z.number().int().nullable(),
        numero: z.number().int(),
        volta,
        cumpridaNaVolta: volta.nullable(),
      })
      .nullable(),
  }),
]);

const faixaSchema = z.object({ min: z.number(), max: z.number() });

export const corridaContadaSchema = z.object({
  voltas: volta,
  pilotos: z.array(
    z.object({
      numero: z.number().int(),
      nome: z.string(),
      sigla: z.string(),
      equipe: z.string(),
      cor: z.string(),
      posicao: z.number().int().nullable(),
      situacao: z.enum(['terminou', 'abandonou', 'nao-largou', 'desclassificado']),
      voltas: volta,
      /** Nulo quando os pneus informados não batem com as paradas. */
      stints: z.array(stintSchema).nullable(),
      paradas: z.array(paradaSchema),
    }),
  ),
  eventos: z.array(eventoSchema),
  voltasApagadas: z.number().int(),
  clima: z
    .object({
      ar: faixaSchema,
      pista: faixaSchema,
      umidade: faixaSchema,
      ventoMaximo: z.number(),
      choveu: z.boolean(),
    })
    .nullable(),
  velocidades: z.array(marcaSchema.extend({ kmh: z.number() })),
  setores: z.array(
    marcaSchema.extend({ setor: z.number().int().min(1).max(3), tempo: z.number() }),
  ),
});

const paradaDaTemporadaSchema = z.object({
  rodada: z.number().int(),
  gp: z.string(),
  nome: z.string(),
  equipe: z.string(),
  cor: z.string(),
  volta,
  parado: z.number(),
});

export const comoFoiSchema = z.object({
  /** "importando": a página pergunta de novo em alguns segundos. */
  situacao: z.enum(['pronta', 'importando', 'indisponivel']),
  corrida: corridaContadaSchema.nullable(),
  /** As paradas mais rápidas do ano, contando só os GPs já importados. */
  temporada: z
    .object({
      importadas: z.number().int(),
      disputadas: z.number().int(),
      paradas: z.array(paradaDaTemporadaSchema),
    })
    .nullable(),
});

export type ComoFoiDTO = z.infer<typeof comoFoiSchema>;
export type CorridaContadaDTO = z.infer<typeof corridaContadaSchema>;
export type EventoDaCorridaDTO = z.infer<typeof eventoSchema>;
export type ParadaDaTemporadaDTO = z.infer<typeof paradaDaTemporadaSchema>;
export type CompostoDaCorrida = (typeof COMPOSTOS_OFICIAIS)[number];
export type MotivoDeIncidente = (typeof MOTIVOS_DE_INCIDENTE)[number];
