import { z } from 'zod';

/**
 * Oficina Lendária: a raridade das peças. Cada peça paga da garagem é uma
 * carta, e a carta tem raridade. Raridade maior aumenta o lado bom da peça
 * (o lado ruim fica igual) e custa mais no teto de gastos: um carro todo
 * mítico não cabe, então escolher onde pôr a mítica é o jogo.
 */

export const RARIDADES = ['comum', 'rara', 'epica', 'lendaria', 'mitica'] as const;

export type Raridade = (typeof RARIDADES)[number];

export interface DadosDaRaridade {
  /** Multiplica o lado bom da peça (os números positivos). */
  efeito: number;
  /** Quanto a carta soma no teto de gastos (US$ mi). */
  teto: number;
  /** Chance de sair num baú (somam 1). */
  chance: number;
  /** Fragmentos que uma carta repetida desta raridade vira. */
  repetida: number;
  /** Fragmentos para forjar a peça até esta raridade (a partir da anterior). */
  forja: number;
  /** Nível de maestria que a forja até esta raridade pede. */
  maestria: number;
}

export const DADOS_DA_RARIDADE: Record<Raridade, DadosDaRaridade> = {
  comum: { efeito: 1, teto: 0, chance: 0.684, repetida: 10, forja: 0, maestria: 1 },
  rara: { efeito: 1.15, teto: 0.5, chance: 0.25, repetida: 25, forja: 60, maestria: 1 },
  epica: { efeito: 1.3, teto: 1, chance: 0.05, repetida: 60, forja: 150, maestria: 2 },
  lendaria: { efeito: 1.45, teto: 1.5, chance: 0.012, repetida: 150, forja: 400, maestria: 3 },
  mitica: { efeito: 1.6, teto: 2, chance: 0.004, repetida: 400, forja: 1000, maestria: 5 },
};

export function indiceDaRaridade(raridade: Raridade) {
  return RARIDADES.indexOf(raridade);
}

export function maiorRaridade(a: Raridade, b: Raridade): Raridade {
  return indiceDaRaridade(a) >= indiceDaRaridade(b) ? a : b;
}

export function proximaRaridade(raridade: Raridade): Raridade | null {
  return RARIDADES[indiceDaRaridade(raridade) + 1] ?? null;
}

export const TIPOS_DE_BAU = ['boas-vindas', 'dia', 'missao', 'gp', 'teste'] as const;

export type TipoDeBau = (typeof TIPOS_DE_BAU)[number];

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
  /** A raridade escolhida para correr, quando é menor que a maior (para caber no teto). */
  emUso: z.record(chave, z.enum(RARIDADES)),
  /** Voltas corridas com cada peça (a maestria). */
  maestria: z.record(chave, z.number().int().min(0)),
  fragmentos: z.number().int().min(0),
  baus: z.array(bauSchema).max(MAXIMO_DE_BAUS),
  /** Baús abertos desde a última carta de cada raridade garantida. */
  garantia: z.object({
    epica: z.number().int().min(0),
    lendaria: z.number().int().min(0),
    mitica: z.number().int().min(0),
  }),
  abertos: z.number().int().min(0),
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

/** A raridade que corre com a peça (a escolhida, ou a maior). */
export function raridadeEmUso(oficina: OficinaDTO | undefined | null, chaveDaPeca: string) {
  return oficina?.emUso[chaveDaPeca] ?? oficina?.raridades[chaveDaPeca] ?? 'comum';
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

/* --------------------------------- Maestria --------------------------------- */

/** Voltas com a peça para chegar a cada nível de maestria (1 a 5). */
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

/** Evoluir a peça até o nível N pede maestria N − 1. */
export function maestriaParaEvoluir(nivelDaPeca: number) {
  return Math.max(1, nivelDaPeca - 1);
}
