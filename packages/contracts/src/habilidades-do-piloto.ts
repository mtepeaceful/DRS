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
  'rocket-start',
  'divebomb',
  'safe-hands',
  'smooth-driver',
  'full-send',
  'strong-finish',
  'front-runner',
  'comeback',
  'professor',
  'relentless',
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
  /** Pontos de ritmo só na hora certa: nas primeiras voltas e no fim da corrida. */
  comeco: number;
  fim: number;
  /** Entre os 3 primeiros e do 10º para trás. */
  naFrente: number;
  atras: number;
  /** Com o motor em Ataque. */
  noAtaque: number;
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
  /** A bateria gasta por volta. */
  bateria: number;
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
    // O do Senna: cinco efeitos que se ajudam, da volta rápida à chuva.
    stats: { wetWeather: 20, control: 10 },
    soma: { chuva: 1, pico: 0.8, comeco: 3, ataque: 0.25, ritmo: 0.5 },
    tira: { errosNaChuva: 0.35, perdaNaChuva: 0.3, erros: 0.25, desvioNoPico: 0.3 },
  },
  'late-braker': {
    stats: { braking: 12, overtaking: 12 },
    soma: { ataque: 0.25, ritmo: 0.7 },
    tira: { freada: -0.02, foraNaDisputa: 0.4 },
  },
  'tyre-whisperer': {
    stats: { tyreManagement: 10 },
    soma: { ritmo: 0.7 },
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
  'rocket-start': {
    stats: {},
    soma: { comeco: 4 },
  },
  divebomb: {
    stats: { overtaking: 6 },
    soma: { ataque: 0.25, ritmo: 0.1 },
    tira: { foraNaDisputa: 0.25 },
  },
  'safe-hands': {
    stats: { control: 12 },
    soma: { ritmo: 0.1 },
    tira: { erros: 0.45 },
  },
  'smooth-driver': {
    stats: { tyreManagement: 8 },
    soma: { ritmo: 0.4 },
    tira: { desgaste: 0.12, aquecimento: 0.1 },
  },
  'full-send': {
    stats: {},
    soma: { noAtaque: 4 },
  },
  'strong-finish': {
    stats: { control: 5 },
    soma: { fim: 5 },
    tira: { penhasco: 0.2 },
  },
  'front-runner': {
    stats: { pace: 3 },
    soma: { naFrente: 3 },
  },
  comeback: {
    stats: { overtaking: 6 },
    soma: { atras: 3 },
  },
  professor: {
    stats: { tyreManagement: 8, control: 8 },
    soma: { ritmo: 0.6 },
    tira: { desgaste: 0.12, bateria: 0.15, erros: 0.3 },
  },
  relentless: {
    stats: { pace: 5 },
    soma: { ritmo: 1.2, noAtaque: 1.5 },
    tira: { desgasteNoAtaque: 0.15 },
  },
};

/** A força da habilidade pelo nível do token: 1, 1,25 e 1,5. */
export function forcaDaHabilidade(nivel: number) {
  return 1 + (Math.min(3, Math.max(1, nivel)) - 1) * 0.25;
}
