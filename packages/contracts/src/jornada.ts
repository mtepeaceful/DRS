import { z } from 'zod';
import { contratoSchema } from './contratos.js';
import { DIVISOES_DA_CARREIRA } from './divisoes.js';
import { maestriaDaPecaSchema } from './maestria.js';

/**
 * A jornada do piloto: a divisão da carreira já liberada, a maestria das
 * peças, os contratos e o rival do mês (com o placar cara a cara).
 */

/** Créditos por vencer o rival no mês (mais vitórias que derrotas contra ele). */
export const PREMIO_DO_RIVAL = 500;
/** Corridas contra ele que precisam ter acontecido no mês para valer o prêmio. */
export const MINIMO_DE_DUELOS = 3;

/** A temporada do rival: o mês (AAAA-MM, em Brasília). */
export function temporadaDoRival(agora: Date) {
  return new Date(agora.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 7);
}

export const dueloSchema = z.object({
  quando: z.string(),
  circuito: z.string(),
  voce: z.number().int(),
  ele: z.number().int(),
});

export const rivalSchema = z.object({
  /** Id do piloto do grid ou apelido do amigo. */
  id: z.string(),
  nome: z.string(),
  equipe: z.string(),
  tipo: z.enum(['piloto', 'amigo']),
  temporada: z.string(),
  vitorias: z.number().int(),
  derrotas: z.number().int(),
  /** Os últimos duelos (o mais novo primeiro). */
  duelos: z.array(dueloSchema),
  /** Temporadas anteriores contra os rivais de cada mês. */
  anteriores: z.array(
    z.object({
      temporada: z.string(),
      nome: z.string(),
      vitorias: z.number().int(),
      derrotas: z.number().int(),
      premio: z.number().int(),
    }),
  ),
});

export type RivalDTO = z.infer<typeof rivalSchema>;

export const jornadaSchema = z.object({
  divisao: z.enum(DIVISOES_DA_CARREIRA),
  maestria: z.array(maestriaDaPecaSchema),
  contratos: z.object({
    ativos: z.array(contratoSchema),
    trocasRestantes: z.number().int(),
    cumpridos: z.number().int(),
  }),
  rival: rivalSchema.nullable(),
});

export type JornadaDTO = z.infer<typeof jornadaSchema>;

/** O que a corrida rendeu na jornada (vai no fim da corrida). */
export const jornadaNaCorridaSchema = z.object({
  /** Cumpridos nesta corrida: o prêmio de cada um fica para receber. */
  contratos: z.array(contratoSchema),
  /** O mês do rival que acabou de fechar, se você venceu (créditos). */
  premioDoRival: z.number().int().optional(),
  /** O duelo contra o rival do mês (null se ele não estava na corrida). */
  rival: z
    .object({
      nome: z.string(),
      venceu: z.boolean(),
      vitorias: z.number().int(),
      derrotas: z.number().int(),
    })
    .nullable(),
});

export type JornadaNaCorridaDTO = z.infer<typeof jornadaNaCorridaSchema>;

export const pedidoDeRivalSchema = z.object({
  /** Apelido do amigo; vazio volta para o piloto do grid sorteado. */
  apelido: z.string().trim().max(40).optional(),
});

export const pedidoDeTrocaDeContratoSchema = z.object({ id: z.string().max(40) });
