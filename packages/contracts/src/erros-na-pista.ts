/**
 * Os erros de pilotagem com lugar e duração (motor das versões 26 e 27).
 *
 * Antes um erro era só tempo somado na volta: nada acontecia na tela. Agora o
 * motor diz o que foi (`tipo`), onde começa e acaba (fração do tempo da volta)
 * e quando (tempo de corrida). O 2D e o 3D encenam a mesma coisa.
 */
import { z } from 'zod';
import { type MapaDaVolta, PONTOS_DO_MAPA } from './volta-real.js';

/**
 * - zebra: passou por cima da zebra na saída da curva;
 * - travada: travou a roda na freada e passou um pouco do ponto;
 * - larga: abriu demais na saída e foi com as rodas na grama ou na brita;
 * - rodada: perdeu o carro, rodou e voltou;
 * - muro: encostou a asa no muro e seguiu;
 * - batida: bateu e ficou ali;
 * - parou: quebrou e encostou fora da pista.
 */
export const TIPOS_DE_DESLIZE = [
  'zebra',
  'travada',
  'larga',
  'rodada',
  'muro',
  'batida',
  'parou',
] as const;

export type TipoDeDeslize = (typeof TIPOS_DE_DESLIZE)[number];

export const deslizeSchema = z.object({
  tipo: z.enum(TIPOS_DE_DESLIZE),
  /** Onde começa e onde acaba, em fração do tempo da volta (0 a 1). */
  onde: z.number(),
  fim: z.number(),
  /** Quando começa e quando acaba, no tempo de corrida (s). */
  em: z.number(),
  ate: z.number(),
});

export type Deslize = z.infer<typeof deslizeSchema>;

/**
 * Chance de um erro pequeno por carro e volta (corrida de 12 voltas, tudo
 * neutro). Dá 25 a 40 por corrida com o grid cheio: pressão, pneu gasto, chuva
 * e a nota do piloto aumentam (multiplicadorDeRisco).
 */
export const CHANCE_DE_DESLIZE = 0.075;
/** Quanto do risco dos erros grandes vira rodada, asa no muro e batida (soma 1). */
export const ERROS_GRANDES = { vezes: 1.45, rodada: 0.68, muro: 0.2 } as const;

/** O que cada erro pequeno custa (s, do menor ao maior) e quanto aparece. */
export const DESLIZES_PEQUENOS = [
  { tipo: 'zebra', peso: 0.42, perde: [0.2, 0.45] },
  { tipo: 'travada', peso: 0.33, perde: [0.25, 0.8] },
  { tipo: 'larga', peso: 0.25, perde: [0.5, 1.5] },
] as const satisfies readonly {
  tipo: TipoDeDeslize;
  peso: number;
  perde: readonly [number, number];
}[];

/** A fração do ritmo com que o carro anda enquanto paga cada erro. */
export const RITMO_NO_ERRO: Readonly<Record<TipoDeDeslize, number>> = {
  zebra: 0.75,
  travada: 0.6,
  larga: 0.5,
  rodada: 0.1,
  muro: 0.55,
  batida: 0,
  parou: 0,
};

/** Um erro que já está marcado para acontecer nesta volta. */
export interface ErroMarcado {
  tipo: TipoDeDeslize;
  onde: number;
  /** Segundos que custa. */
  perde: number;
}

const CURVAS = new WeakMap<MapaDaVolta, { freada: number; apice: number; forca: number }[]>();

/** As freadas da volta (fração do tempo): onde começa, onde fica o ápice e o quanto tira. */
function curvasDoMapa(mapa: MapaDaVolta) {
  let curvas = CURVAS.get(mapa);
  if (curvas) return curvas;
  const n = PONTOS_DO_MAPA;
  const ritmo = (i: number) => mapa.ritmo[((i % n) + n) % n] ?? 1;
  const freio = (i: number) => mapa.freio[((i % n) + n) % n] === 1;
  curvas = [];
  for (let i = 0; i < n; i += 1) {
    if (!freio(i) || freio(i - 1)) continue;
    let apice = i;
    while (apice < i + 40 && ritmo(apice + 1) <= ritmo(apice) + 0.004) apice += 1;
    const forca = ritmo(i) - ritmo(apice);
    if (forca >= 0.12) curvas.push({ freada: i / n, apice: (apice % n) / n, forca });
  }
  CURVAS.set(mapa, curvas);
  return curvas;
}

/**
 * Em que ponto da volta o erro acontece: a travada, na freada; a zebra, a
 * saída larga e a rodada, logo depois do ápice. As freadas mais fortes erram
 * mais. Sem telemetria da pista, em qualquer lugar.
 */
export function ondeErra(mapa: MapaDaVolta | null, tipo: TipoDeDeslize, a: number, b: number) {
  const curvas = mapa ? curvasDoMapa(mapa) : [];
  const total = curvas.reduce((soma, curva) => soma + curva.forca, 0);
  const preso = (x: number) => Math.min(0.94, Math.max(0.03, x));
  if (total <= 0) return preso(0.08 + a * 0.84);
  let alvo = a * total;
  let curva = curvas[0];
  for (const item of curvas) {
    curva = item;
    alvo -= item.forca;
    if (alvo <= 0) break;
  }
  if (!curva) return preso(a);
  if (tipo === 'travada' || tipo === 'muro' || tipo === 'batida')
    return preso(curva.freada + 0.003 + b * 0.006);
  return preso(curva.apice + 0.002 + b * 0.006);
}

/** O temperamento do piloto (0 a 1): o quanto ele arrisca numa disputa. */
export function ousadiaDoPiloto(notas: { ataque: number; consistencia: number }) {
  return Math.min(1, Math.max(0, 0.5 + (notas.ataque - 70) / 60 - (notas.consistencia - 75) / 160));
}
