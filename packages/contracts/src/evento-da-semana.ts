import type { BauDeCorrida, DiarioDTO, EventoGuardadoDTO } from './diario.js';
import { semanaDoDesafio } from './dias-da-corrida.js';

/**
 * O evento da semana: um tema por semana, igual para todo mundo, que soma nas
 * corridas de qualquer modo e dá três prêmios. Vira segunda à meia-noite.
 */

/** `conta`: o que soma, nos nomes de `contagemDaCorrida`. */
export const EVENTOS = [
  { id: 'ultrapassagens', conta: 'ultrapassagem', metas: [10, 25, 50] },
  { id: 'maratona', conta: 'corrida', metas: [3, 8, 15] },
  { id: 'escalada', conta: 'posicoes', metas: [10, 30, 60] },
  { id: 'podios', conta: 'podio', metas: [1, 3, 6] },
  { id: 'box', conta: 'box-rapido', metas: [2, 5, 10] },
] as const;

export type IdDoEvento = (typeof EVENTOS)[number]['id'];

export type PremioDoEvento =
  | { tipo: 'fragmentos'; quantos: number }
  | { tipo: 'bau'; bau: BauDeCorrida }
  | { tipo: 'trofeus'; quantos: number };

/** Os três prêmios, na ordem das metas. O baú abre na hora. */
export const PREMIOS_DO_EVENTO: readonly [PremioDoEvento, PremioDoEvento, PremioDoEvento] = [
  { tipo: 'fragmentos', quantos: 60 },
  { tipo: 'bau', bau: 'ouro' },
  { tipo: 'trofeus', quantos: 2 },
];

const SEMANA = 7 * 24 * 60 * 60 * 1000;

/** O tema da semana (AAAA-MM-DD da segunda-feira). */
export function eventoDaSemana(semana: string) {
  const numero = Math.floor(Date.parse(`${semana}T12:00:00.000Z`) / SEMANA);
  return EVENTOS[numero % EVENTOS.length] as (typeof EVENTOS)[number];
}

/** O que a pessoa já fez no evento desta semana (o da semana passada não conta). */
export function eventoDeAgora(diario: DiarioDTO | undefined, agora: number): EventoGuardadoDTO {
  const semana = semanaDoDesafio(new Date(agora));
  return diario?.evento?.semana === semana ? diario.evento : { semana, feito: 0, pegos: 0 };
}

/** Soma uma corrida no evento. */
export function contarNoEvento(
  diario: DiarioDTO,
  contagem: Readonly<Record<string, number>>,
  agora: number,
): DiarioDTO {
  const evento = eventoDeAgora(diario, agora);
  const { conta } = eventoDaSemana(evento.semana);

  return { ...diario, evento: { ...evento, feito: evento.feito + (contagem[conta] ?? 0) } };
}

/** Pega o próximo prêmio do evento. Null se a meta dele ainda não chegou. */
export function pegarPremioDoEvento(diario: DiarioDTO, agora: number) {
  const evento = eventoDeAgora(diario, agora);
  const premio = PREMIOS_DO_EVENTO[evento.pegos];
  const meta = eventoDaSemana(evento.semana).metas[evento.pegos];
  if (!premio || meta === undefined || evento.feito < meta) return null;

  return { premio, diario: { ...diario, evento: { ...evento, pegos: evento.pegos + 1 } } };
}
