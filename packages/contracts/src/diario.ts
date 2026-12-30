import { z } from 'zod';
import { premioAReceberSchema } from './premios.js';

/**
 * O que a progressão diária guarda de cada pessoa (dentro do inventário, na
 * conta). Todo horário é o do servidor, em milissegundos: mudar o relógio do
 * aparelho não adianta nada. As regras ficam em progressao-diaria.ts.
 */

export const HORA = 60 * 60 * 1000;

/** O baú grátis volta depois de tanto tempo do último resgate. */
export const ESPERA_DO_BAU_GRATIS = 24 * HORA;

export const VAGAS_DE_BAU = 4;

/** Os baús que se ganham correndo e quanto cada um demora para abrir. */
export const BAUS_DE_CORRIDA = ['comum', 'ouro', 'lendario'] as const;

export type BauDeCorrida = (typeof BAUS_DE_CORRIDA)[number];

export const TEMPO_DO_BAU: Record<BauDeCorrida, number> = {
  comum: 3 * HORA,
  ouro: 8 * HORA,
  lendario: 12 * HORA,
};

/** Créditos por hora (começada) que falta, para abrir um baú sem esperar. */
export const PRECO_DA_HORA = 30;

const instante = z.number().int().min(0);

/** Um baú numa das 4 vagas. `abreEm` é null enquanto a abertura não começou. */
export const bauNaVagaSchema = z.object({
  id: z.string().max(40),
  tipo: z.enum(BAUS_DE_CORRIDA),
  ganhoEm: instante,
  abreEm: instante.nullable(),
  /** A liga em que o baú foi ganho: ela decide a chance da carta bônus. */
  liga: z.enum(['KART', 'F4', 'F3', 'F2', 'F1']).optional(),
});

export type BauNaVagaDTO = z.infer<typeof bauNaVagaSchema>;

/**
 * Uma oferta da loja do dia: cartas avulsas de uma peça que a pessoa já tem,
 * ou uma peça nova com desconto.
 */
export const ofertaDiariaSchema = z.object({
  id: z.string().max(100),
  tipo: z.enum(['cartas', 'peca']),
  categoria: z.string().max(40),
  peca: z.string().max(40),
  /** Créditos por carta (ou pela peça). */
  preco: z.number().int().min(0),
  estoque: z.number().int().min(1),
  compradas: z.number().int().min(0),
});

export type OfertaDiariaDTO = z.infer<typeof ofertaDiariaSchema>;

export const lojaDiariaSchema = z.object({
  dia: z.string().max(10),
  ofertas: z.array(ofertaDiariaSchema).max(6),
});

export type LojaDiariaDTO = z.infer<typeof lojaDiariaSchema>;

export const checkInDiarioSchema = z.object({
  /** O último dia do calendário resgatado (0 = nenhum ainda; de 1 a 7). */
  dia: z.number().int().min(0).max(7),
  /** A data (AAAA-MM-DD, em Brasília) do último resgate. */
  ultimo: z.string().max(10).nullable(),
  /** Dias seguidos (não zera no dia 7). */
  sequencia: z.number().int().min(0),
});

export type CheckInDiarioDTO = z.infer<typeof checkInDiarioSchema>;

export const eventoGuardadoSchema = z.object({
  /** A segunda-feira (AAAA-MM-DD) da semana. */
  semana: z.string().max(10),
  feito: z.number().int().min(0),
  /** Quantos dos 3 prêmios já foram pegos. */
  pegos: z.number().int().min(0).max(3),
});

export type EventoGuardadoDTO = z.infer<typeof eventoGuardadoSchema>;

export const diarioSchema = z.object({
  /** Quando o baú grátis foi resgatado pela última vez. */
  bauGratis: instante.nullable(),
  checkIn: checkInDiarioSchema,
  contratos: z.object({
    dia: z.string().max(10),
    /** Peças melhoradas (ou reforçadas com cartas da loja) hoje. */
    melhorias: z.number().int().min(0),
    /** O prêmio do contrato de garagem de hoje já foi ganho. */
    pago: z.boolean(),
    /** O Baú do Patrocinador de hoje já foi aberto. */
    patrocinador: z.boolean(),
  }),
  loja: lojaDiariaSchema.nullable(),
  vagas: z.array(bauNaVagaSchema.nullable()).length(VAGAS_DE_BAU),
  /** O evento da semana (sem ele: nada feito ainda). */
  evento: eventoGuardadoSchema.optional(),
  /** Prêmios de missões e contratos (contas antigas não têm: já receberam na hora). */
  premios: z.array(premioAReceberSchema).optional(),
});

export type DiarioDTO = z.infer<typeof diarioSchema>;

export function diarioVazio(): DiarioDTO {
  return {
    bauGratis: null,
    checkIn: { dia: 0, ultimo: null, sequencia: 0 },
    contratos: { dia: '', melhorias: 0, pago: false, patrocinador: false },
    loja: null,
    vagas: Array.from({ length: VAGAS_DE_BAU }, () => null),
  };
}
