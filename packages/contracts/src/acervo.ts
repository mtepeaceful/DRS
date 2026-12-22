import { z } from 'zod';

const citadoSchema = z.object({ id: z.string().nullable(), nome: z.string() });

/** O que a outra pessoa é do piloto (PARENT = pai ou mãe), como no F1DB. */
export const PARENTESCOS = [
  'PARENT',
  'CHILD',
  'SIBLING',
  'HALF_SIBLING',
  'GRANDPARENT',
  'GRANDCHILD',
  'PARENTS_SIBLING',
  'SIBLINGS_CHILD',
  'PARENTS_SIBLINGS_CHILD',
  'GRANDPARENTS_SIBLING',
  'SIBLINGS_GRANDCHILD',
  'PARENT_IN_LAW',
  'CHILD_IN_LAW',
  'SIBLING_IN_LAW',
  'SIBLINGS_CHILD_IN_LAW',
] as const;

export const acervoDoPilotoSchema = z.object({
  voltasRapidas: z.number().int(),
  grandChelem: z.number().int(),
  falecimento: z.iso.date().nullable(),
  pilotoDoDia: z.array(
    z.object({
      ano: z.number().int(),
      rodada: z.number().int(),
      gp: z.string(),
      votos: z.number().nullable(),
    }),
  ),
  parentes: z.array(citadoSchema.extend({ tipo: z.enum(PARENTESCOS) })),
  companheiros: z.array(
    citadoSchema.extend({ corridas: z.number().int(), anos: z.array(z.number().int()) }),
  ),
});

export const acervoDaEquipeSchema = z.object({
  voltasRapidas: z.number().int(),
  carros: z.array(
    z.object({
      ano: z.number().int(),
      chassis: z.array(z.string()),
      motores: z.array(z.string()),
    }),
  ),
  linhagem: z.array(
    citadoSchema.extend({ de: z.number().int(), ate: z.number().int().nullable() }),
  ),
});

export const acervoDoCircuitoSchema = z.object({
  tipo: z.enum(['RACE', 'STREET', 'ROAD']),
  sentido: z.enum(['CLOCKWISE', 'ANTI_CLOCKWISE']),
  comprimento: z.number(),
  curvas: z.number().int(),
  tracados: z.array(
    z.object({
      comprimento: z.number(),
      curvas: z.number().int(),
      corridas: z.number().int(),
      anos: z.array(z.number().int()),
    }),
  ),
});

export const CATEGORIAS_DE_RECORDE = [
  'vitorias',
  'poles',
  'voltasRapidas',
  'podios',
  'grandChelem',
  'vitoriasSeguidas',
  'polesSeguidas',
] as const;

const corridaDoRecordeSchema = z.object({ ano: z.number().int(), gp: z.string() });

const linhaDeRecordeSchema = citadoSchema.extend({
  pais: z.string().nullable(),
  valor: z.number().int(),
  de: corridaDoRecordeSchema.optional(),
  ate: corridaDoRecordeSchema.optional(),
});

const recordesPorCategoriaSchema = z.record(
  z.enum(CATEGORIAS_DE_RECORDE),
  z.array(linhaDeRecordeSchema),
);

export const recordesSchema = z.object({
  /** A última corrida que entrou na conta. */
  ate: corridaDoRecordeSchema,
  periodos: z.array(
    z.object({
      decada: z.number().int().nullable(),
      pilotos: recordesPorCategoriaSchema,
      equipes: recordesPorCategoriaSchema,
      motores: recordesPorCategoriaSchema,
    }),
  ),
});

export type AcervoDoPilotoDTO = z.infer<typeof acervoDoPilotoSchema>;
export type AcervoDaEquipeDTO = z.infer<typeof acervoDaEquipeSchema>;
export type AcervoDoCircuitoDTO = z.infer<typeof acervoDoCircuitoSchema>;
export type CategoriaDeRecorde = (typeof CATEGORIAS_DE_RECORDE)[number];
export type LinhaDeRecordeDTO = z.infer<typeof linhaDeRecordeSchema>;
export type RecordesDTO = z.infer<typeof recordesSchema>;
