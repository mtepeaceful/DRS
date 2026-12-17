import {
  type CarroDeProva,
  correrNaProva,
  type CorridaDeProva,
  type TipoDePista,
} from './banco-de-provas.js';
import { CIRCUITOS_DA_CORRIDA } from './corrida.js';
import { EFEITOS_PROVADOS } from './efeitos-provados.js';
import type { IdDaCategoria } from './garagem.js';

/**
 * A ficha da peça (T11): o efeito provado no banco de provas (segundos por
 * volta em cada tipo de pista, posições e quebra) e o "Testar na pista", uma
 * simulação rápida do carro novo contra o atual numa pista.
 */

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

function lado(corridas: readonly CorridaDeProva[]): LadoDoTeste {
  const ritmos = corridas.flatMap((c) => (c.ritmo === null ? [] : [c.ritmo]));
  return {
    posicao: corridas.reduce((soma, c) => soma + c.posicao, 0) / Math.max(1, corridas.length),
    ritmo: ritmos.length ? ritmos.reduce((a, b) => a + b, 0) / ritmos.length : null,
    abandonos: corridas.filter((c) => c.abandonou).length,
  };
}

/**
 * Uma corrida do teste (para a tela ir uma de cada vez, sem travar):
 * o carro atual e o novo com a mesma semente.
 */
export function rodadaDoTeste(
  atual: CarroDeProva,
  novo: CarroDeProva,
  circuito: string,
  semente: number,
) {
  const pista = CIRCUITOS_DA_CORRIDA.find((c) => c.id === circuito);
  if (!pista) throw new Error(`Pista desconhecida: ${circuito}`);
  return {
    atual: correrNaProva(atual, pista, semente, 'curta'),
    novo: correrNaProva(novo, pista, semente, 'curta'),
  };
}

/** Junta as rodadas no resultado do teste. */
export function resultadoDoTeste(
  circuito: string,
  rodadas: readonly { atual: CorridaDeProva; novo: CorridaDeProva }[],
): ResultadoDoTeste {
  const atual = lado(rodadas.map((r) => r.atual));
  const novo = lado(rodadas.map((r) => r.novo));
  const pares = rodadas.filter((r) => r.atual.ritmo !== null && r.novo.ritmo !== null);
  return {
    circuito,
    corridas: rodadas.length,
    atual,
    novo,
    diferenca: pares.length
      ? pares.reduce((soma, r) => soma + (r.novo.ritmo as number) - (r.atual.ritmo as number), 0) /
        pares.length
      : null,
  };
}

/** O teste inteiro de uma vez (testes e script). */
export function testarNaPista(atual: CarroDeProva, novo: CarroDeProva, circuito: string) {
  return resultadoDoTeste(
    circuito,
    SEMENTES_DO_TESTE.map((semente) => rodadaDoTeste(atual, novo, circuito, semente)),
  );
}
