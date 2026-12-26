import { EFEITOS_PROVADOS } from './efeitos-provados.js';
import type { IdDaCategoria } from './garagem.js';

/**
 * A ficha da peça (T11): o efeito provado no banco de provas (segundos por
 * volta em cada tipo de pista, posições e quebra) e o "Testar na pista", uma
 * simulação rápida do carro novo contra o atual numa pista. A simulação em si
 * fica em teste-na-pista.ts, porque usa o motor da corrida.
 */

export const TIPOS_DE_PISTA = ['reta', 'mista', 'travada'] as const;
export type TipoDePista = (typeof TIPOS_DE_PISTA)[number];

export interface EfeitoProvado {
  /** s/volta por tipo de pista (negativo = mais rápido). */
  reta: number;
  mista: number;
  travada: number;
  /** Posições ganhas na média (positivo = chega mais na frente). */
  posicoes: number;
  /** Pontos de % de abandono (positivo = quebra mais). */
  quebra: number;
}

/** O efeito medido da peça trocada sozinha no carro padrão, ou null (peça padrão ou só estética). */
export function efeitoProvado(categoria: IdDaCategoria, peca: string): EfeitoProvado | null {
  return EFEITOS_PROVADOS[`${categoria}:${peca}`] ?? null;
}

/** Uma pista de exemplo de cada tipo, para a ficha falar a língua de quem joga. */
export const PISTA_DE_EXEMPLO: Record<TipoDePista, string> = {
  reta: 'monza',
  mista: 'interlagos',
  travada: 'monaco',
};

/** Sementes do "Testar na pista": 8 corridas curtas de cada carro (~0,2 s no navegador). */
export const SEMENTES_DO_TESTE = [11, 23, 37, 41, 53, 67, 79, 97] as const;

export interface LadoDoTeste {
  /** Posição média de chegada. */
  posicao: number;
  /** Ritmo médio em voltas limpas (s), ou null. */
  ritmo: number | null;
  /** Corridas abandonadas. */
  abandonos: number;
}

export interface ResultadoDoTeste {
  circuito: string;
  corridas: number;
  atual: LadoDoTeste;
  novo: LadoDoTeste;
  /** s/volta do novo menos o atual (negativo = o novo é mais rápido). */
  diferenca: number | null;
}
