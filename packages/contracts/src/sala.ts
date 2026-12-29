import { z } from 'zod';
import { MODOS_DO_MOTOR } from './corrida.js';
import { ESCOLHAS_DE_CLIMA } from './corrida-clima.js';
import {
  corridaAoVivoSchema,
  decisaoDaVoltaSchema,
  voltaDaCorridaSchema,
} from './corrida-formatos.js';
import {
  COMPOSTOS_DA_CORRIDA,
  TAMANHOS_DA_CORRIDA,
  type TamanhoDaCorrida,
} from './corrida-regras.js';
import {
  acaoNaVoltaSchema,
  decisaoDaClassificacaoSchema,
  PASSOS_DA_CLASSIFICACAO,
  previaDaChanceSchema,
  resultadoDaSessaoSchema,
} from './classificacao.js';
import { fimDaCorridaSchema, respostaDaReacaoSchema } from './corrida-da-garagem.js';
import { carroMontadoSchema, LIMITE_DE_CARROS } from './garagem.js';

/**
 * A sala ao vivo: amigos entram por um link, veem o perfil e o carro uns dos
 * outros, escolhem o carro e correm a mesma corrida ao mesmo tempo. A sala
 * vive na memória da API e as mensagens vão e vêm por WebSocket.
 */

/** Quantas pessoas cabem numa sala (com quem criou). */
export const MAXIMO_DE_JOGADORES_NA_SALA = 6;

/** A sala some depois de tanto tempo sem ninguém conectado nem corrida. */
export const MINUTOS_DA_SALA_PARADA = 30;

/** Quanto dura a volta rápida de cada carro na tela da classificação da sala (ms). */
export const VOLTA_DA_CLASSIFICACAO_NA_TELA = 24000;

/** O intervalo entre um carro e o próximo saírem para a volta rápida (ms). */
export const SAIDA_ENTRE_CARROS_NA_CLASSIFICACAO = 800;

/**
 * A animação de cada chance da classificação na tela, antes da próxima (ms):
 * cada carro sai um tempo depois do anterior e o último ainda cruza a linha.
 * São duas chances por sessão, então cada uma é curta: 22 carros ≈ 42 s, 5 ≈ 28 s.
 * Sem ninguém na pista, só um respiro. A sala espera o mesmo tempo.
 */
export function animacaoDaSessao(carros: number): number {
  if (carros <= 0) return 1500;
  return VOLTA_DA_CLASSIFICACAO_NA_TELA + 300 + carros * SAIDA_ENTRE_CARROS_NA_CLASSIFICACAO;
}

/** Quanto tempo o servidor espera as reações depois de apagar as luzes (ms). */
export const JANELA_DA_REACAO = 3000;

/** Quanto tempo o servidor espera os outros pedirem a próxima volta (ms). */
export const ESPERA_DA_VOLTA_NA_SALA = 8000;

/**
 * Depois que a última volta anda, o resultado espera as telas chegarem ao fim
 * (ms): até lá ainda dá para abrir o DRS na última volta.
 */
export const ESPERA_DO_FIM_NA_SALA = 26_000;

/**
 * Com as voltas no tempo real, o resultado espera a última volta inteira na
 * tela (mais a folga de quem pediu a volta antes): pelo tempo da volta da pista.
 */
export function esperaDoFimNaSala(tempoDaVolta: number) {
  return Math.max(ESPERA_DO_FIM_NA_SALA, Math.round(tempoDaVolta * 1000 * 1.7) + 6000);
}

/** Quem caiu tem este tempo para voltar antes de o carro seguir no automático (ms). */
export const ESPERA_DE_QUEM_CAIU = 30_000;

/** O código da sala no link (/sala/:codigo). */
export const codigoDaSalaSchema = z.string().regex(/^[\w-]{6,16}$/);

const tamanhoSchema = z.enum(
  Object.keys(TAMANHOS_DA_CORRIDA) as [TamanhoDaCorrida, ...TamanhoDaCorrida[]],
);

/** O que quem criou escolhe: pista, clima e tamanho (todos veem, só quem criou muda). */
export const configuracaoDaSalaSchema = z.object({
  circuito: z.string().max(40),
  clima: z.enum(ESCOLHAS_DE_CLIMA),
  tamanho: tamanhoSchema,
});

export type ConfiguracaoDaSalaDTO = z.infer<typeof configuracaoDaSalaSchema>;

export const pedidoDeSalaSchema = configuracaoDaSalaSchema;

export type PedidoDeSalaDTO = ConfiguracaoDaSalaDTO;

export const salaCriadaSchema = z.object({ codigo: z.string() });

export type SalaCriadaDTO = z.infer<typeof salaCriadaSchema>;

/** O bilhete curto para abrir o WebSocket (o cookie da conta não vai para outro domínio). */
export const bilheteDaSalaSchema = z.object({ bilhete: z.string() });

export type BilheteDaSalaDTO = z.infer<typeof bilheteDaSalaSchema>;

export const FASES_DA_SALA = ['lobby', 'correndo'] as const;

export type FaseDaSala = (typeof FASES_DA_SALA)[number];

/** O resumo público do link, para quem ainda não entrou. */
export const resumoDaSalaSchema = z.object({
  codigo: z.string(),
  anfitriao: z.string(),
  configuracao: configuracaoDaSalaSchema,
  jogadores: z.number().int(),
  fase: z.enum(FASES_DA_SALA),
});

export type ResumoDaSalaDTO = z.infer<typeof resumoDaSalaSchema>;

/** Um jogador no lobby: apelido, números do perfil e o carro escolhido. */
export const jogadorNaSalaSchema = z.object({
  apelido: z.string(),
  anfitriao: z.boolean(),
  pronto: z.boolean(),
  conectado: z.boolean(),
  vaga: z.number().int().nullable(),
  pneu: z.enum(COMPOSTOS_DA_CORRIDA),
  motor: z.enum(MODOS_DO_MOTOR),
  carro: carroMontadoSchema.nullable(),
  nota: z.number().int().nullable(),
  /** Por que esse carro não pode correr (peça não comprada, base etc.). */
  problema: z.string().nullable(),
  perfil: z
    .object({
      pontos: z.number().int(),
      vitorias: z.number().int(),
      corridas: z.number().int(),
    })
    .nullable(),
});

export type JogadorNaSalaDTO = z.infer<typeof jogadorNaSalaSchema>;

/** A sala do jeito que cada um vê (com o placar de quem vê contra cada um). */
export const estadoDaSalaSchema = z.object({
  codigo: z.string(),
  fase: z.enum(FASES_DA_SALA),
  configuracao: configuracaoDaSalaSchema,
  jogadores: z.array(jogadorNaSalaSchema),
  /** Quem está vendo, pelo índice em `jogadores`. */
  eu: z.number().int(),
  /** Vitórias suas e do outro nos desafios entre vocês, pelo apelido do outro. */
  placar: z.record(z.string(), z.object({ voce: z.number().int(), ele: z.number().int() })),
});

export type EstadoDaSalaDTO = z.infer<typeof estadoDaSalaSchema>;

/** O que o navegador manda pela sala. */
export const mensagemParaASalaSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('configuracao'), configuracao: configuracaoDaSalaSchema }),
  z.object({
    tipo: z.literal('carro'),
    vaga: z
      .number()
      .int()
      .min(0)
      .max(LIMITE_DE_CARROS - 1),
    pneu: z.enum(COMPOSTOS_DA_CORRIDA),
    motor: z.enum(MODOS_DO_MOTOR),
  }),
  z.object({ tipo: z.literal('pronto'), pronto: z.boolean() }),
  z.object({ tipo: z.literal('largar') }),
  /** A decisão para a volta `numero` (e o pedido para ela andar). */
  z.object({
    tipo: z.literal('volta'),
    numero: z.number().int().min(1),
    decisao: decisaoDaVoltaSchema,
  }),
  /** Mudar a decisão de uma volta que já andou (o boost na hora, o box e o motor). */
  z.object({
    tipo: z.literal('decisao'),
    volta: z.number().int().min(1),
    decisao: decisaoDaVoltaSchema.partial(),
  }),
  z.object({ tipo: z.literal('sair') }),
  /** A escolha para o passo `passo` da classificação (null = a equipe decide). */
  z.object({
    tipo: z.literal('classificacao'),
    passo: z
      .number()
      .int()
      .min(0)
      .max(PASSOS_DA_CLASSIFICACAO - 1),
    decisao: decisaoDaClassificacaoSchema.nullable(),
  }),
  /** O que você fez na volta que está correndo (a bateria e a freada). */
  z.object({
    tipo: z.literal('acao'),
    passo: z
      .number()
      .int()
      .min(0)
      .max(PASSOS_DA_CLASSIFICACAO - 1),
    acao: acaoNaVoltaSchema,
  }),
  /** A reação às luzes, em segundos depois de apagar (queimou = apertou antes). */
  z.object({
    tipo: z.literal('reacao'),
    reacao: z.number().min(0).max(10).nullable(),
    queimou: z.boolean(),
  }),
]);

export type MensagemParaASala = z.infer<typeof mensagemParaASalaSchema>;

/** A corrida da sala: os carros dos jogadores vêm primeiro, pelo índice em `jogadores`. */
export const corridaDaSalaSchema = corridaAoVivoSchema;

/** O que o servidor manda pela sala. */
export const mensagemDaSalaSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('sala'), sala: estadoDaSalaSchema }),
  z.object({ tipo: z.literal('largada'), corrida: corridaDaSalaSchema }),
  z.object({
    tipo: z.literal('volta'),
    volta: voltaDaCorridaSchema,
    fim: fimDaCorridaSchema.nullable(),
  }),
  /** Voltas refeitas porque alguém mudou uma decisão (o boost na hora): valem a partir da primeira. */
  z.object({ tipo: z.literal('refeitas'), voltas: z.array(voltaDaCorridaSchema) }),
  /** Hora de escolher para o próximo passo da classificação (prazo em segundos). */
  z.object({
    tipo: z.literal('decidir'),
    passo: z.number().int(),
    prazo: z.number(),
    /** O que você sabe antes de escolher (null: está fora da disputa). */
    previa: previaDaChanceSchema.nullable(),
  }),
  /**
   * O resultado de um passo; depois do último, a nova largada (o grid da
   * classificação). Chega de novo quando a ação de alguém muda os tempos.
   */
  z.object({
    tipo: z.literal('sessao'),
    passo: z.number().int(),
    sessao: resultadoDaSessaoSchema,
    largada: voltaDaCorridaSchema.nullable(),
  }),
  /** As 5 luzes começam a acender (uma por segundo) na tela de todos. */
  z.object({ tipo: z.literal('luzes') }),
  /** As luzes apagaram: vale a reação a partir daqui. */
  z.object({ tipo: z.literal('apagar') }),
  /** As reações de todos os jogadores, pelo índice do carro, e a largada com elas. */
  z.object({
    tipo: z.literal('reacoes'),
    reacoes: z.array(respostaDaReacaoSchema.extend({ carro: z.number().int() })),
    largada: voltaDaCorridaSchema,
  }),
  /** O resultado, quando a última volta acaba na tela de todos. */
  z.object({ tipo: z.literal('fim'), fim: fimDaCorridaSchema.nullable() }),
  z.object({
    tipo: z.literal('erro'),
    codigo: z.string(),
    mensagem: z.string(),
    /** De quem o erro fala (ex.: quem falta ficar pronto). */
    apelido: z.string().optional(),
  }),
]);

export type MensagemDaSala = z.infer<typeof mensagemDaSalaSchema>;
