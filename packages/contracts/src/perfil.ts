import { z } from 'zod';
import { corridaNoHistoricoSchema } from './corrida-da-garagem.js';
import { carroMontadoSchema } from './garagem.js';
import { rivalSchema } from './jornada.js';
import { visualDoPerfilSchema } from './titulos.js';

/** O perfil aberto de um usuário com email confirmado: o apelido e o carro exposto. */
export const perfilPublicoSchema = z.object({
  apelido: z.string(),
  /** Quando a conta foi criada (ISO). */
  desde: z.string(),
  carro: carroMontadoSchema.nullable(),
  /** O nível do jogador, pelo XP das corridas. */
  nivel: z.number().int().min(1).optional(),
  /** Pontos, vitórias e as últimas corridas (quando há corridas no site). */
  corridas: z
    .object({
      pontos: z.number().int(),
      vitorias: z.number().int(),
      corridas: z.number().int(),
      historico: z.array(corridaNoHistoricoSchema),
    })
    .optional(),
  /** O título embaixo do apelido e a borda do carro exposto. */
  visual: visualDoPerfilSchema.optional(),
  /** O rival do mês e o placar cara a cara (quando há). */
  rival: rivalSchema.nullable().optional(),
});

export type PerfilPublicoDTO = z.infer<typeof perfilPublicoSchema>;

/** Um carro exposto na vitrine de /garagens. */
export const carroNaVitrineSchema = z.object({
  apelido: z.string(),
  carro: carroMontadoSchema,
  /** Quando a garagem mudou pela última vez (ISO). */
  atualizadoEm: z.string(),
});

export type CarroNaVitrineDTO = z.infer<typeof carroNaVitrineSchema>;

export const vitrineSchema = z.object({ carros: z.array(carroNaVitrineSchema) });

export type VitrineDTO = z.infer<typeof vitrineSchema>;

/** Quantos carros a vitrine mostra de uma vez. */
export const TAMANHO_DA_VITRINE = 60;
