import type { Clima, Composto } from '@drs/contracts';

/** Aderência do composto na pista certa (1 = médio no seco). */
const ADERENCIA: Readonly<Record<Composto, number>> = {
  macio: 1.02,
  medio: 1,
  duro: 0.985,
  intermediario: 0.95,
  chuva: 0.92,
};
/** Aderência de cada composto fora da pista dele. */
const FORA_DA_PISTA_DELE: Readonly<Record<Clima, (composto: Composto) => number>> = {
  seco: (composto) => (composto === 'intermediario' ? 0.92 : composto === 'chuva' ? 0.88 : 1),
  leve: (composto) => (composto === 'intermediario' ? 0.94 : composto === 'chuva' ? 0.92 : 0.8),
  forte: (composto) => (composto === 'chuva' ? 0.88 : composto === 'intermediario' ? 0.82 : 0.66),
};

/** Onde o pneu trabalha melhor (°C), quanto ele esfria na reta e o máximo na tela. */
export const TEMPERATURA = { ideal: 98, inicial: 82, ar: 70, maxima: 140 } as const;

export interface EstadoDoPneu {
  composto: Composto;
  /** De 0 a 1 (passa de 1 com o pneu no fim). */
  desgaste: number;
  temperatura: number;
}

/**
 * Quanto do pneu o carro tem agora (1 = médio novo na temperatura certa). O tempo da
 * volta já vem do motor da corrida com o desgaste dentro: isto muda ONDE o carro perde
 * (freia antes, passa mais devagar no meio da curva), e não quanto perde na volta.
 * `perdaNaChuva` é do piloto: quanto da falta de aderência no molhado ele sente (1 = toda).
 */
export function aderencia(pneu: EstadoDoPneu, clima: Clima, perdaNaChuva = 1) {
  const daPista = FORA_DA_PISTA_DELE[clima](pneu.composto);
  const gasto = Math.min(1.2, Math.max(0, pneu.desgaste));
  const longe = (pneu.temperatura - TEMPERATURA.ideal) / 40;
  return (
    ADERENCIA[pneu.composto] *
    (clima === 'seco' ? daPista : 1 - (1 - daPista) * perdaNaChuva) *
    (1 - 0.1 * gasto * gasto) *
    (1 - 0.04 * Math.min(1.5, longe * longe))
  );
}

/**
 * A temperatura um passo depois. Esquenta com a força no pneu (curva, freada, tração),
 * com o carro fora do traçado (arrasta de lado) e com a roda travada ou girando.
 */
export function esquentar(
  temperatura: number,
  carga: { gLateral: number; gLongitudinal: number; foraDaLinha: number; escorrega: number },
  dt: number,
  /** Quanto este piloto esquenta o pneu (1 = normal). */
  aquecimento = 1,
) {
  const trabalho =
    (Math.min(5, Math.abs(carga.gLateral)) * 9 +
      Math.min(5, Math.abs(carga.gLongitudinal)) * 4 +
      carga.foraDaLinha * 8 +
      carga.escorrega * 90) *
    aquecimento;
  const alvo = Math.min(TEMPERATURA.maxima, TEMPERATURA.ar + trabalho);
  // Esquenta mais rápido do que esfria.
  const ritmo = alvo > temperatura ? 0.12 : 0.05;
  return temperatura + (alvo - temperatura) * Math.min(1, ritmo * dt);
}
