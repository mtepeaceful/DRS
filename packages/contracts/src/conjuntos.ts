import {
  type Atributo,
  type IdDaCategoria,
  type Montagem,
  REGRAS_DAS_CATEGORIAS,
} from './garagem.js';

/**
 * O bônus de equipe: cada peça paga vem de uma equipe, e juntar peças da mesma
 * equipe no carro soma no atributo forte dela. É conta pura sobre a montagem.
 */

export const EQUIPES_DE_PECAS = ['ferrari', 'mclaren', 'mercedes', 'red-bull-racing'] as const;

export type EquipeDaPeca = (typeof EQUIPES_DE_PECAS)[number];

/** O atributo que cada equipe reforça. */
export const FORCA_DA_EQUIPE: Record<EquipeDaPeca, Atributo> = {
  ferrari: 'reta',
  mclaren: 'curva',
  mercedes: 'tracao',
  'red-bull-racing': 'frenagem',
};

/** Peças da mesma equipe no carro e quantos pontos elas somam. */
export const DEGRAUS_DO_CONJUNTO = [
  { pecas: 3, bonus: 2 },
  { pecas: 5, bonus: 4 },
] as const;

const PECAS_DA_EQUIPE: Record<EquipeDaPeca, readonly string[]> = {
  ferrari: [
    'asa-dianteira:arrasto',
    'asa-traseira:arrasto',
    'laterais:rebaixo',
    'cambio:longas',
    'motor:evolucao',
    'ecu:agressivo',
  ],
  mclaren: [
    'asa-dianteira:carga',
    'asa-traseira:carga',
    'assoalho:canais',
    'suspensao-dianteira:pull-rod',
    'suspensao-traseira:dura',
    'cambio:carbono',
    'rodas:rigidas',
  ],
  mercedes: [
    'laterais:refrigeracao',
    'suspensao-dianteira:macia',
    'suspensao-traseira:pull-rod',
    'freios:ventilados',
    'cambio:curtas',
    'bateria:carga',
    'rodas:leves',
  ],
  'red-bull-racing': [
    'asa-dianteira:evolucao',
    'asa-traseira:evolucao',
    'assoalho:borda',
    'suspensao-dianteira:anti-mergulho',
    'freios:pincas',
    'freios:brake-by-wire',
    'motor:durabilidade',
    'bateria:recarga',
    'rodas:aquecimento',
  ],
};

const EQUIPE_POR_PECA = new Map<string, EquipeDaPeca>(
  EQUIPES_DE_PECAS.flatMap((equipe) =>
    PECAS_DA_EQUIPE[equipe].map((chave) => [chave, equipe] as const),
  ),
);

/** A equipe de uma peça (null nas peças de todo mundo). */
export function equipeDaPeca(categoria: IdDaCategoria, peca: string): EquipeDaPeca | null {
  return EQUIPE_POR_PECA.get(`${categoria}:${peca}`) ?? null;
}

export interface Conjunto {
  equipe: EquipeDaPeca;
  atributo: Atributo;
  /** Quantas peças da equipe estão no carro. */
  pecas: number;
  /** Pontos que já somam (0 antes do primeiro degrau). */
  bonus: number;
  /** O próximo degrau (null no último). */
  proximo: { pecas: number; bonus: number } | null;
}

/** As equipes com peça no carro, da que tem mais para a que tem menos. */
export function conjuntosDaMontagem(montagem: Partial<Montagem>): Conjunto[] {
  const quantas = new Map<EquipeDaPeca, number>();

  for (const { id } of REGRAS_DAS_CATEGORIAS) {
    const equipe = montagem[id] ? equipeDaPeca(id, montagem[id]) : null;
    if (equipe) quantas.set(equipe, (quantas.get(equipe) ?? 0) + 1);
  }

  return [...quantas]
    .map(([equipe, pecas]) => ({
      equipe,
      atributo: FORCA_DA_EQUIPE[equipe],
      pecas,
      bonus: DEGRAUS_DO_CONJUNTO.findLast((degrau) => pecas >= degrau.pecas)?.bonus ?? 0,
      proximo: DEGRAUS_DO_CONJUNTO.find((degrau) => pecas < degrau.pecas) ?? null,
    }))
    .sort((a, b) => b.pecas - a.pecas);
}
