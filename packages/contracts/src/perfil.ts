import { z } from 'zod';
import { carroMontadoSchema } from './garagem.js';

/** O perfil aberto de um usuário com email confirmado: o apelido e o carro exposto. */
export const perfilPublicoSchema = z.object({
  apelido: z.string(),
  /** Quando a conta foi criada (ISO). */
  desde: z.string(),
  carro: carroMontadoSchema.nullable(),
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
