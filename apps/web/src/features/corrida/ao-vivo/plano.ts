import type { Clima, Composto } from '@drs/contracts';

/** Uma parada do plano da equipe: box no fim da volta `volta`, com o pneu `composto`. */
export interface ParadaPlanejada {
  volta: number;
  composto: Composto;
}

const SECOS: readonly Composto[] = ['macio', 'medio', 'duro'];

/**
 * O pneu que a equipe põe na parada do plano: o planejado, trocado pelo de
 * chuva (ou pelo seco) quando o tempo mudou desde o plano.
 */
export function pneuDoPlano(composto: Composto, clima: Clima | undefined): Composto {
  const chove = clima === 'leve' || clima === 'forte';
  if (chove && SECOS.includes(composto)) return clima === 'forte' ? 'chuva' : 'intermediario';
  if (!chove && !SECOS.includes(composto)) return 'medio';
  return composto;
}

/**
 * A parada do plano que vale ao pedir a volta `proxima` (o box no fim da
 * anterior), ou null: pula as canceladas e as que caem a menos de 4 voltas
 * de uma parada que você mesmo fez.
 */
export function paradaDoPlano(
  plano: readonly ParadaPlanejada[],
  proxima: number,
  canceladas: ReadonlySet<number>,
  ultimaParada: number | null,
): ParadaPlanejada | null {
  const parada = plano.find((item) => item.volta === proxima - 1);
  if (!parada || canceladas.has(parada.volta)) return null;
  if (ultimaParada !== null && parada.volta - ultimaParada < 4) return null;
  return parada;
}

/** A próxima parada do plano ainda por vir (para mostrar na tela). */
export function proximaDoPlano(
  plano: readonly ParadaPlanejada[],
  depoisDe: number,
  canceladas: ReadonlySet<number>,
): ParadaPlanejada | null {
  return plano.find((item) => item.volta >= depoisDe && !canceladas.has(item.volta)) ?? null;
}

/** O plano dentro da corrida: voltas entre a 1ª e a penúltima, na ordem. */
export function planoNaCorrida(plano: readonly ParadaPlanejada[], voltas: number) {
  return plano
    .map((parada) => ({ ...parada, volta: Math.min(voltas - 1, Math.max(1, parada.volta)) }))
    .sort((a, b) => a.volta - b.volta)
    .filter((parada, indice, todas) => todas[indice - 1]?.volta !== parada.volta);
}
