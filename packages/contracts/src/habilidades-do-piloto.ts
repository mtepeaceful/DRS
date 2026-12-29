import type { AtributoDoPiloto } from './atributos-do-piloto.js';

/**
 * As habilidades dos Tokens de Piloto. Cada uma muda a corrida de verdade; o
 * que ela faz está todo aqui, e modificadores.ts junta tudo num objeto por carro.
 * Habilidade nova: uma linha nesta lista e o nome dela num token.
 */

export const HABILIDADES = [
  'rain-master',
  'late-braker',
  'tyre-whisperer',
  'quali-ace',
  'iron-defense',
] as const;

export type IdDaHabilidade = (typeof HABILIDADES)[number];

/** Os efeitos que somam (0 = nada) e os que multiplicam (1 = nada). */
export interface EfeitosQueSomam {
  /** Pontos de ritmo, no seco e na chuva. */
  ritmo: number;
  /** Pontos de ritmo a mais com o pneu novo ou a bateria cheia. */
  pico: number;
  /** Pontos de ritmo na chuva. */
  chuva: number;
  /** Quanto precisa de menos para passar, e quanto cobra a mais de quem ataca. */
  ataque: number;
  defesa: number;
}

export interface EfeitosQueMultiplicam {
  /** Desgaste por volta, sempre e com o motor em Ataque. */
  desgaste: number;
  desgasteNoAtaque: number;
  /** O tempo que o pneu no fim custa. */
  penhasco: number;
  /** A frequência dos erros: todos, os da chuva e cada tipo. */
  erros: number;
  errosNaChuva: number;
  travada: number;
  larga: number;
  zebra: number;
  /** Quem não é comandado: cuidado com a bateria e uso do Overtake. */
  gestao: number;
  overtake: number;
  /** Física: velocidade de curva, saída e ponto de freada. */
  curva: number;
  saida: number;
  freada: number;
  /** O quanto foge do traçado ideal, sempre e no pico (pneu novo ou bateria cheia). */
  desvio: number;
  desvioNoPico: number;
  /** O que perde fora do traçado, sempre e lado a lado. */
  foraDaLinha: number;
  foraNaDisputa: number;
  /** O calor do pneu e a aderência perdida no molhado. */
  aquecimento: number;
  perdaNaChuva: number;
}

export interface EfeitoDaHabilidade {
  /** Pontos nos atributos do piloto. */
  stats: Partial<Record<AtributoDoPiloto, number>>;
  soma?: Partial<EfeitosQueSomam>;
  /** Quanto tira de cada multiplicador (0,2 = 20% a menos; negativo = a mais). */
  tira?: Partial<EfeitosQueMultiplicam>;
}

export const EFEITOS_DAS_HABILIDADES: Readonly<Record<IdDaHabilidade, EfeitoDaHabilidade>> = {
  'rain-master': {
    stats: { wetWeather: 20 },
    soma: { chuva: 1 },
    tira: { errosNaChuva: 0.35, perdaNaChuva: 0.3 },
  },
  'late-braker': {
    stats: { braking: 12, overtaking: 12 },
    soma: { ataque: 0.25, ritmo: 0.7 },
    tira: { freada: -0.02, foraNaDisputa: 0.4 },
  },
  'tyre-whisperer': {
    stats: { tyreManagement: 10 },
    soma: { ritmo: 0.4 },
    tira: { desgaste: 0.2, penhasco: 0.4, aquecimento: 0.1 },
  },
  'quali-ace': {
    stats: { pace: 4 },
    soma: { pico: 0.9 },
    tira: { desvioNoPico: 0.35 },
  },
  'iron-defense': {
    stats: { overtaking: 10 },
    soma: { defesa: 0.55, ritmo: 0.6 },
  },
};

/** A força da habilidade pelo nível do token: 1, 1,25 e 1,5. */
export function forcaDaHabilidade(nivel: number) {
  return 1 + (Math.min(3, Math.max(1, nivel)) - 1) * 0.25;
}
