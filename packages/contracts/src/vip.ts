/**
 * O VIP em níveis: cada um se compra em ordem, com créditos (que só se ganham
 * jogando), aumenta os créditos das corridas, missões e contratos e traz um
 * visual. Nada aqui muda o carro na pista.
 */

/** O preço de subir para cada nível (o primeiro da lista é o nível 1). */
export const PRECOS_DO_VIP = [15_000, 25_000, 40_000, 55_000, 75_000, 100_000] as const;

export const NIVEL_MAXIMO_DO_VIP = PRECOS_DO_VIP.length;

/** Cada nível soma isto aos créditos ganhos jogando. */
export const BONUS_DE_CREDITOS_POR_NIVEL_VIP = 0.05;

/** Os créditos com o bônus do nível (sem VIP: os mesmos). */
export function comBonusDoVip(creditos: number, nivel: number | undefined) {
  return Math.round(creditos * (1 + BONUS_DE_CREDITOS_POR_NIVEL_VIP * (nivel ?? 0)));
}
