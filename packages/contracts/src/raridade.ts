import { z } from 'zod';

/**
 * A raridade das peças e as tabelas dos baús. Cada peça paga da garagem é uma
 * carta, e a carta tem raridade. Raridade maior aumenta o lado bom da peça
 * (o lado ruim fica igual).
 */

export const RARIDADES = ['comum', 'rara', 'epica', 'lendaria', 'mitica'] as const;

export type Raridade = (typeof RARIDADES)[number];

export interface DadosDaRaridade {
  /** Multiplica o lado bom da peça (os números positivos). */
  efeito: number;
  /** Cartas que a repetida desta raridade soma na peça (a maestria pede cartas). */
  copias: number;
  /** Fragmentos que a repetida vira quando a peça já está no nível máximo (e na venda). */
  repetida: number;
}

export const DADOS_DA_RARIDADE: Record<Raridade, DadosDaRaridade> = {
  comum: { efeito: 1, copias: 1, repetida: 10 },
  rara: { efeito: 1.15, copias: 2, repetida: 25 },
  epica: { efeito: 1.3, copias: 5, repetida: 60 },
  lendaria: { efeito: 1.45, copias: 12, repetida: 150 },
  mitica: { efeito: 1.6, copias: 30, repetida: 400 },
};

export function indiceDaRaridade(raridade: Raridade) {
  return RARIDADES.indexOf(raridade);
}

export function maiorRaridade(a: Raridade, b: Raridade): Raridade {
  return indiceDaRaridade(a) >= indiceDaRaridade(b) ? a : b;
}

/**
 * Os baús que ficam guardados e abrem na hora: os de boas-vindas, os de teste
 * (god mode) e os que a pessoa já tinha antes das vagas com tempo.
 */
export const TIPOS_DE_BAU = ['boas-vindas', 'dia', 'missao', 'gp', 'teste'] as const;

export type TipoDeBau = (typeof TIPOS_DE_BAU)[number];

/** Os baús da progressão diária: cada um tem a sua tabela de chances. */
export const BAUS = [
  'diario',
  'comum',
  'patrocinador',
  'ouro',
  'lendario',
  'diamante',
  'guardado',
] as const;

export type Bau = (typeof BAUS)[number];

export interface RegraDoBau {
  /** Quantas cartas saem. */
  cartas: number;
  /** A chance de cada raridade, por carta (somam 1). A mítica só sai pela garantia. */
  chances: Record<Raridade, number>;
  /** A primeira carta tem uma tabela só dela (o Lendário garante épica ou lendária). */
  primeira?: Record<Raridade, number>;
}

/** As caixas giratórias: um giro traz um item na hora. As regras ficam em giros.ts. */
export const NIVEIS_DE_GIRO = ['normal', 'ouro', 'diamante'] as const;

export type NivelDeGiro = (typeof NIVEIS_DE_GIRO)[number];

/** De onde veio o que está abrindo: um baú ou uma leva de giros. */
export const ORIGENS_DA_ABERTURA = [
  ...BAUS,
  'giro-normal',
  'giro-ouro',
  'giro-diamante',
] as const satisfies readonly (Bau | `giro-${NivelDeGiro}`)[];

export type OrigemDaAbertura = (typeof ORIGENS_DA_ABERTURA)[number];

export const CHANCES_COMUNS = { comum: 0.8, rara: 0.18, epica: 0.02, lendaria: 0, mitica: 0 };
export const CHANCES_DE_OURO = { comum: 0.5, rara: 0.4, epica: 0.09, lendaria: 0.01, mitica: 0 };

export const REGRAS_DOS_BAUS: Record<Bau, RegraDoBau> = {
  diario: { cartas: 3, chances: CHANCES_COMUNS },
  comum: { cartas: 3, chances: CHANCES_COMUNS },
  patrocinador: { cartas: 5, chances: CHANCES_DE_OURO },
  ouro: { cartas: 6, chances: CHANCES_DE_OURO },
  lendario: {
    cartas: 12,
    chances: CHANCES_DE_OURO,
    primeira: { comum: 0, rara: 0, epica: 0.8, lendaria: 0.2, mitica: 0 },
  },
  diamante: {
    cartas: 15,
    chances: CHANCES_DE_OURO,
    primeira: { comum: 0, rara: 0, epica: 0, lendaria: 1, mitica: 0 },
  },
  guardado: { cartas: 1, chances: CHANCES_DE_OURO },
};

/** O preço do baú diamante, em créditos (que só se ganham jogando). */
export const PRECO_DO_DIAMANTE = 2500;

/**
 * Quantos baús este vale na conta das garantias (os outros valem 1). Com 5, o prêmio
 * máximo (a segunda mítica) sai em até 60 baús diamante ou 300 dos outros.
 */
export function valeNaGarantia(bau: Bau) {
  return bau === 'diamante' ? 5 : 1;
}

/** A cada tantos baús, uma carta pelo menos desta raridade sai garantida. */
export const GARANTIA_DOS_BAUS = { epica: 10, lendaria: 40, mitica: 150 } as const;

/** O máximo de baús fechados guardados (os que passam disso se perdem). */
export const MAXIMO_DE_BAUS = 60;

/** Quem chega à Oficina ganha estes baús para começar. */
export const BAUS_DE_BOAS_VINDAS = 3;

const chave = z.string().max(60);

export const bauSchema = z.object({
  tipo: z.enum(TIPOS_DE_BAU),
  /** O dia (AAAA-MM-DD) em que foi ganho. */
  dia: z.string().max(10),
});

export type BauDTO = z.infer<typeof bauSchema>;

export const oficinaSchema = z.object({
  /** A maior raridade de cada peça que a pessoa tem (sem a chave: comum). */
  raridades: z.record(chave, z.enum(RARIDADES)),
  /** De quando havia teto de gastos e dava para correr com uma raridade menor. Não vale mais. */
  emUso: z.record(chave, z.enum(RARIDADES)),
  /** Cartas juntas de cada peça para o próximo nível de maestria (sem a chave: nenhuma). */
  cartas: z.record(chave, z.number().int().min(0)).optional(),
  /** Peças que saíram de baú: a venda delas não devolve o preço de compra. */
  ganhas: z.array(chave).max(200).optional(),
  /** Voltas corridas com cada peça (a rodagem). */
  maestria: z.record(chave, z.number().int().min(0)),
  fragmentos: z.number().int().min(0),
  baus: z.array(bauSchema).max(MAXIMO_DE_BAUS),
  /** Baús abertos desde a última carta de cada raridade garantida. */
  garantia: z.object({
    epica: z.number().int().min(0),
    lendaria: z.number().int().min(0),
    mitica: z.number().int().min(0),
    /** Dos saves de quando os lendários saíam em projetos. Não vale mais nada. */
    projeto: z.number().int().min(0).optional(),
  }),
  abertos: z.number().int().min(0),
  /** Os giros (sem isto: nunca girou). */
  giros: z
    .object({
      /** Giros desde a última garantia de cada nível. */
      normal: z.number().int().min(0),
      ouro: z.number().int().min(0),
      diamante: z.number().int().min(0),
      /** Giros de diamante a caminho do próximo troféu. */
      paraOTrofeu: z.number().int().min(0),
      /** Créditos em giros que ainda não completaram um passo da garantia mítica. */
      gasto: z.number().int().min(0),
    })
    .optional(),
  /** As cartas que já passaram pela mão: `categoria:peça:raridade`. */
  album: z.array(z.string().max(80)).max(400),
});

export type OficinaDTO = z.infer<typeof oficinaSchema>;

export function oficinaVazia(dia = ''): OficinaDTO {
  return {
    raridades: {},
    emUso: {},
    maestria: {},
    fragmentos: 0,
    baus: Array.from({ length: BAUS_DE_BOAS_VINDAS }, () => ({ tipo: 'boas-vindas', dia })),
    garantia: { epica: 0, lendaria: 0, mitica: 0 },
    abertos: 0,
    album: [],
  };
}

/** A raridade da peça: corre sempre a maior que a pessoa tem. */
export function raridadeDaPeca(oficina: OficinaDTO | undefined | null, chaveDaPeca: string) {
  return oficina?.raridades[chaveDaPeca] ?? 'comum';
}

/**
 * O que a raridade soma em cada atributo: o lado bom da peça vezes
 * (multiplicador − 1). O lado ruim não muda.
 */
export function bonusDaRaridade<A extends string>(
  efeito: Partial<Record<A, number>>,
  raridade: Raridade,
): Partial<Record<A, number>> {
  const extra = DADOS_DA_RARIDADE[raridade].efeito - 1;
  const bonus: Partial<Record<A, number>> = {};

  if (extra <= 0) return bonus;

  for (const [atributo, valor] of Object.entries(efeito) as [A, number][]) {
    if (valor > 0) bonus[atributo] = Math.round(valor * extra * 10) / 10;
  }

  return bonus;
}

/* --------------------------------- Rodagem ---------------------------------- */

/**
 * As voltas corridas com a peça (na tela, "rodagem"; no código, a maestria de
 * pista): somam no atributo forte dela durante a corrida. O nível da peça é
 * outra conta: sobe com cartas e créditos.
 */

/** Voltas com a peça para chegar a cada nível (1 a 5). */
export const VOLTAS_DA_MAESTRIA = [0, 0, 150, 450, 1000, 2000] as const;

export const MAESTRIA_MAXIMA = 5;

export function nivelDaMaestria(voltas: number) {
  let nivel = 1;
  while (nivel < MAESTRIA_MAXIMA && voltas >= (VOLTAS_DA_MAESTRIA[nivel + 1] ?? Infinity)) {
    nivel += 1;
  }
  return nivel;
}

/** A barra da maestria: o nível, as voltas dentro dele e quantas faltam (null no máximo). */
export function barraDaMaestria(voltas: number) {
  const nivel = nivelDaMaestria(voltas);
  const inicio = VOLTAS_DA_MAESTRIA[nivel] ?? 0;
  const fim = VOLTAS_DA_MAESTRIA[nivel + 1];

  return {
    nivel,
    noNivel: voltas - inicio,
    doNivel: fim === undefined ? null : fim - inicio,
    faltam: fim === undefined ? null : fim - voltas,
  };
}
