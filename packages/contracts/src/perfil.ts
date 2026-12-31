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
  /** Curtidas que a garagem da pessoa já recebeu. */
  curtidas: z.number().int().min(0).optional(),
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
  /** Curtidas recebidas; nos rankings, só as do período. */
  curtidas: z.number().int().min(0),
});

export type CarroNaVitrineDTO = z.infer<typeof carroNaVitrineSchema>;

export const vitrineSchema = z.object({ carros: z.array(carroNaVitrineSchema) });

export type VitrineDTO = z.infer<typeof vitrineSchema>;

/** Quantos carros a vitrine mostra de uma vez. */
export const TAMANHO_DA_VITRINE = 60;

/** Rankings da vitrine: as curtidas de hoje ou dos últimos 7 dias. */
export const PERIODOS_DO_RANKING = ['dia', 'semana'] as const;

export type PeriodoDoRanking = (typeof PERIODOS_DO_RANKING)[number];

export const pedidoDeCurtidaSchema = z.object({
  apelido: z.string().min(1).max(40),
  curtir: z.boolean(),
});

/** Os apelidos (em minúsculas) das garagens que quem pergunta curtiu. */
export const minhasCurtidasSchema = z.object({ apelidos: z.array(z.string()) });

/** Depois de curtir ou descurtir: o total da garagem. */
export const curtidaSchema = z.object({ curtidas: z.number().int().min(0) });
