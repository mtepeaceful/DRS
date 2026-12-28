import { type CarroDeProva, correrNaProva, type CorridaDeProva } from './banco-de-provas.js';
import { CIRCUITOS_DA_CORRIDA } from './corrida.js';
import { type LadoDoTeste, type ResultadoDoTeste, SEMENTES_DO_TESTE } from './ficha-da-peca.js';

/**
 * A simulação do "Testar na pista". Separada da ficha da peça para a garagem
 * abrir sem baixar o motor da corrida: ele só desce quando a pessoa testa.
 */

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
