/**
 * Os pontos e as divisões do ranking. Fica à parte de propósito:
 * as páginas que só precisam disto não baixam o motor da corrida inteiro.
 */

/** Pontos de quem corre valendo (a conta inteira fica em carros.ts: nunca cai de liga). */
export const PONTOS_DA_VITORIA = 30;
export const PONTOS_DA_DERROTA = 20;

export const DIVISOES = [
  { id: 'kart', nome: 'Kart', minimo: 0 },
  { id: 'f4', nome: 'F4', minimo: 300 },
  { id: 'f3', nome: 'F3', minimo: 600 },
  { id: 'f2', nome: 'F2', minimo: 1000 },
  { id: 'f1', nome: 'F1', minimo: 1500 },
] as const;

export type Divisao = (typeof DIVISOES)[number];

export function divisaoDosPontos(pontos: number): Divisao {
  return [...DIVISOES].reverse().find((divisao) => pontos >= divisao.minimo) ?? DIVISOES[0];
}

/** Quanto falta para a próxima divisão (null na F1). */
export function proximaDivisao(pontos: number) {
  const proxima = DIVISOES.find((divisao) => divisao.minimo > pontos);

  return proxima ? { divisao: proxima, faltam: proxima.minimo - pontos } : null;
}
