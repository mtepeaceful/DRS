import { RARIDADES, type Raridade } from './raridade.js';

/**
 * O que muda só a aparência: pinturas, acabamentos, adesivos, capacetes e o traje. É uma
 * lista só, para os baús, a garagem e o servidor falarem do mesmo item. A
 * posse fica no inventário (`colecao`: id → quantidade); aqui não há economia.
 *
 * O id é `classe:nome`. Em pintura, o nome é o id da pintura no site; em
 * acabamento, o nome usado na "sua pintura"; em capacete, o do desenho dele.
 */

export const CLASSES_DE_COSMETICO = [
  'pintura',
  'acabamento',
  'decalque',
  'skin',
  'capacete',
  'macacao',
  'luva',
  'cinto',
] as const;

export type ClasseDeCosmetico = (typeof CLASSES_DE_COSMETICO)[number];

export interface Cosmetico {
  id: string;
  classe: ClasseDeCosmetico;
  raridade: Raridade;
  /** Já é de todo mundo: não sai em baú. */
  gratis?: true;
  /** Só do VIP: vem com a compra, nunca sai em baú. */
  vip?: true;
}

/** O nível do VIP que traz cada item dele. */
const NIVEL_DO_ITEM_VIP: Record<string, number> = {
  'acabamento:perolado': 2,
  'macacao:vip': 4,
  'acabamento:diamantado': 5,
};

/** Os cosméticos que a pessoa ganhou: id → quantidade. */
export type Colecao = Readonly<Record<string, number>>;

/** O prêmio máximo dos baús. */
export const COSMETICO_DO_SENNA = 'pintura:tributo-senna';

type Lista = Partial<Record<Raridade | 'gratis' | 'vip', readonly string[]>>;

const POR_CLASSE: Partial<Record<ClasseDeCosmetico, Lista>> = {
  acabamento: {
    gratis: ['padrao', 'fosco', 'acetinado'],
    rara: ['metalico'],
    epica: ['cromado'],
    lendaria: ['iridescente'],
    vip: ['perolado', 'diamantado'],
  },
  decalque: {
    gratis: ['listras', 'drs', 'estrela'],
    comum: ['xadrez', 'raio', 'visa', 'att', 'cisco', 'shell'],
    rara: ['chamas', 'microsoft', 'crowdstrike', 'okx', 'etihad', 'gate'],
    epica: ['coroa', 'oracle', 'petronas', 'mastercard'],
    lendaria: ['faixas-do-capacete'],
  },
  pintura: {
    rara: [
      'mercedes-malasia-2026',
      'mercedes-austin-2026',
      'mclaren-silverstone-2026',
      'racing-bulls-miami-2026',
      'audi-monaco-2026',
      'williams-madri-2026',
      'williams-silverstone-2026',
      'ferrari-austin-2026',
    ],
    epica: [
      'aston-martin-austin-2026',
      'aston-martin-las-vegas-2026',
      'audi-singapura-2026',
      'cadillac-miami-2026',
      'cadillac-silverstone-2026',
      'cadillac-austin-2026',
      'racing-bulls-japao-2026',
      'racing-bulls-barcelona-2026',
      'haas-japao-2026',
      'haas-austin-2026',
    ],
    lendaria: [
      'audi-sao-paulo-2026',
      'ferrari-monza-2026',
      'mclaren-monaco-2026',
      'williams-las-vegas-2026',
      'aston-martin-monaco-2026',
      'cadillac-las-vegas-2026',
    ],
    mitica: ['tributo-senna'],
  },
  capacete: {
    rara: ['bandeirada', 'neon', 'camuflado', 'retro', 'brasil'],
    epica: ['chamas', 'tubarao', 'circuito', 'caveira', 'dragao'],
    lendaria: ['galaxia', 'cromado', 'ouro', 'senna'],
  },
  macacao: {
    rara: ['vermelho', 'noturno', 'artico'],
    epica: ['por-do-sol', 'carbono'],
    lendaria: ['ouro'],
    vip: ['vip'],
  },
  luva: {
    rara: ['vermelha', 'azul', 'neon'],
    epica: ['branca'],
    lendaria: ['ouro'],
  },
  cinto: {
    rara: ['vermelho', 'azul'],
    epica: ['amarelo'],
    lendaria: ['ouro'],
  },
};

export const COSMETICOS: readonly Cosmetico[] = CLASSES_DE_COSMETICO.flatMap((classe) =>
  (['gratis', ...RARIDADES, 'vip'] as const).flatMap((grupo) =>
    (POR_CLASSE[classe]?.[grupo] ?? []).map((nome): Cosmetico => ({
      id: `${classe}:${nome}`,
      classe,
      raridade: grupo === 'gratis' ? 'comum' : grupo === 'vip' ? 'lendaria' : grupo,
      ...(grupo === 'gratis' ? { gratis: true } : {}),
      ...(grupo === 'vip' ? { vip: true } : {}),
    })),
  ),
);

const POR_ID = new Map(COSMETICOS.map((item) => [item.id, item]));

/** Números de 0 a 99 são adesivos de todo mundo: `decalque:numero-12`. */
const NUMERO = /^decalque:numero-(0|[1-9]\d?)$/;

export function cosmeticoPorId(id: string): Cosmetico | null {
  if (NUMERO.test(id)) {
    return { id, classe: 'decalque', raridade: 'comum', gratis: true };
  }
  return POR_ID.get(id) ?? null;
}

/** A pessoa pode usar o item: é de todo mundo ou saiu num baú. */
export function temCosmetico(colecao: Colecao | null | undefined, id: string) {
  const item = cosmeticoPorId(id);
  return item !== null && (item.gratis === true || (colecao?.[id] ?? 0) > 0);
}

/**
 * Escolhe o cosmético de um baú, já com a raridade sorteada (`valor` de 0 a
 * 1). Os que a pessoa ainda não tem saem primeiro; repetido só quando ela já
 * tem todos daquela raridade. Devolve null se a raridade não tem nenhum.
 */
export function sortearCosmetico(
  colecao: Colecao | null | undefined,
  raridade: Raridade,
  valor: number,
): { cosmetico: Cosmetico; repetida: boolean } | null {
  const daRaridade = COSMETICOS.filter(
    (item) => !item.gratis && !item.vip && item.raridade === raridade,
  );
  const novos = daRaridade.filter((item) => !temCosmetico(colecao, item.id));
  const lista = novos.length > 0 ? novos : daRaridade;
  const cosmetico = lista[Math.min(lista.length - 1, Math.floor(valor * lista.length))];

  return cosmetico ? { cosmetico, repetida: novos.length === 0 } : null;
}

/** A coleção com o que o VIP traz até esse nível (sem repetir o que já está nela). */
export function comOsItensDoVip(colecao: Colecao | null | undefined, nivel: number): Colecao {
  return COSMETICOS.filter(
    (item) =>
      item.vip && (NIVEL_DO_ITEM_VIP[item.id] ?? 1) <= nivel && !temCosmetico(colecao, item.id),
  ).reduce<Colecao>((atual, { id }) => ganharCosmetico(atual, id), { ...colecao });
}

/** A coleção com mais uma unidade do item (sem mudar a original). */
export function ganharCosmetico(colecao: Colecao | null | undefined, id: string): Colecao {
  return { ...colecao, [id]: (colecao?.[id] ?? 0) + 1 };
}
