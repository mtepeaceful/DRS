import { z } from 'zod';
import { CIRCUITOS_DA_CORRIDA, sorteador } from './corrida.js';
import { ESCOLHAS_DE_CLIMA, type EscolhaDeClima, PONTOS_POR_POSICAO } from './corrida-ao-vivo.js';

/**
 * A temporada: o desafio da semana (a mesma pista, o mesmo clima e a mesma
 * corrida para todo mundo, até 3 tentativas, vale a melhor) e o modo carreira
 * (6 GPs com classificação, pontos da F1, um rival fixo e objetivos do chefe
 * de equipe).
 */

/** Um número de um texto (para a semente da semana sair do segredo do servidor). */
export function numeroDoTexto(texto: string) {
  let estado = 0x811c9dc5;
  for (const letra of texto) {
    estado = Math.imul(estado ^ (letra.codePointAt(0) ?? 0), 0x01000193) >>> 0;
  }
  return estado >>> 0;
}

const UM_DIA = 24 * 60 * 60 * 1000;

/** A segunda-feira (meia-noite em Brasília) da semana de `agora`, em UTC. */
function segundaDaSemana(agora: Date) {
  const brasilia = new Date(agora.getTime() - 3 * 60 * 60 * 1000);
  const diaDaSemana = (brasilia.getUTCDay() + 6) % 7;
  const segunda = Date.UTC(
    brasilia.getUTCFullYear(),
    brasilia.getUTCMonth(),
    brasilia.getUTCDate() - diaDaSemana,
  );
  return new Date(segunda + 3 * 60 * 60 * 1000);
}

/**
 * A semana do desafio (AAAA-MM-DD da segunda-feira, em Brasília). Começa toda
 * segunda à meia-noite.
 */
export function semanaDoDesafio(agora: Date) {
  return new Date(segundaDaSemana(agora).getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Quando a semana termina (a segunda seguinte, meia-noite em Brasília). */
export function fimDaSemana(semana: string) {
  return new Date(new Date(`${semana}T03:00:00.000Z`).getTime() + 7 * UM_DIA);
}

/** A semana anterior. */
export function semanaAnterior(semana: string) {
  return new Date(new Date(`${semana}T12:00:00.000Z`).getTime() - 7 * UM_DIA)
    .toISOString()
    .slice(0, 10);
}

export const TENTATIVAS_DA_SEMANA = 3;
/** Créditos extras para os 3 melhores da semana, pagos quando ela termina. */
export const PREMIOS_DA_SEMANA = [500, 300, 150] as const;
export const VOLTAS_DA_SEMANA = 12;

/** A pista, o clima e a semente da semana: iguais para todo mundo. */
export function desafioDaSemana(semana: string, segredo: string) {
  const sorte = sorteador(numeroDoTexto(`${segredo}:${semana}`));
  const circuito = CIRCUITOS_DA_CORRIDA[Math.floor(sorte() * CIRCUITOS_DA_CORRIDA.length)];
  const climas: EscolhaDeClima[] = ['seco', 'seco', 'seco', 'pista', 'leve'];
  return {
    semana,
    circuito: circuito?.id ?? 'interlagos',
    clima: climas[Math.floor(sorte() * climas.length)] ?? 'seco',
    voltas: VOLTAS_DA_SEMANA,
    semente: 1 + Math.floor(sorte() * 2147483646),
  };
}

export const linhaDaSemanaSchema = z.object({
  apelido: z.string(),
  /** A melhor chegada (1 = venceu a corrida) e a diferença para o vencedor (s). */
  posicao: z.number().int(),
  diferenca: z.number(),
  carro: z.string(),
  voce: z.boolean(),
});

export type LinhaDaSemanaDTO = z.infer<typeof linhaDaSemanaSchema>;

export const desafioDaSemanaSchema = z.object({
  semana: z.string(),
  circuito: z.string(),
  clima: z.enum(ESCOLHAS_DE_CLIMA),
  voltas: z.number().int(),
  terminaEm: z.string(),
  tentativas: z.object({
    usadas: z.number().int(),
    restantes: z.number().int(),
    melhor: z.object({ posicao: z.number().int(), diferenca: z.number() }).nullable(),
  }),
  ranking: z.array(linhaDaSemanaSchema),
  premios: z.array(z.number().int()),
  /** Os 3 primeiros da semana passada. */
  anterior: z.object({ semana: z.string(), vencedores: z.array(linhaDaSemanaSchema) }).nullable(),
});

export type DesafioDaSemanaDTO = z.infer<typeof desafioDaSemanaSchema>;

/** Ordem do ranking da semana: melhor chegada, depois a menor diferença para o vencedor. */
export function compararTentativas(
  a: { posicao: number; diferenca: number },
  b: { posicao: number; diferenca: number },
) {
  return a.posicao - b.posicao || a.diferenca - b.diferenca;
}

/* ---------------------------------- Carreira ---------------------------------- */

export const GPS_DA_CARREIRA = 6;
/** Créditos extras por objetivo cumprido e pelo título. */
export const BONUS_DO_OBJETIVO = 100;
export const BONUS_DO_TITULO = 1000;

export const TIPOS_DE_OBJETIVO = [
  'frente-do-rival',
  'top',
  'uma-parada',
  'ganhar-posicoes',
] as const;

export type TipoDeObjetivo = (typeof TIPOS_DE_OBJETIVO)[number];

export const objetivoSchema = z.object({
  tipo: z.enum(TIPOS_DE_OBJETIVO),
  /** No top: terminar até esta posição; em ganhar posições: quantas. */
  alvo: z.number().int().optional(),
});

export type ObjetivoDTO = z.infer<typeof objetivoSchema>;

/** Os 6 GPs da carreira: pistas sorteadas, na ordem do calendário. */
export function calendarioDaCarreira(semente: number) {
  const sorte = sorteador(semente);
  const pistas = CIRCUITOS_DA_CORRIDA.map((circuito) => ({ id: circuito.id, ordem: sorte() }))
    .sort((a, b) => a.ordem - b.ordem)
    .slice(0, GPS_DA_CARREIRA)
    .map((item) => item.id);
  return CIRCUITOS_DA_CORRIDA.map((circuito) => circuito.id).filter((id) => pistas.includes(id));
}

/**
 * O objetivo do chefe de equipe para um GP, pelo nível do carro (a posição
 * esperada pelo ritmo). Em 2 dos 6 GPs é chegar à frente do rival.
 */
export function objetivoDoGp(semente: number, gp: number, esperada: number): ObjetivoDTO {
  const sorte = sorteador(semente + gp * 7919);
  if (gp === 0 || gp === 3) return { tipo: 'frente-do-rival' };
  const valor = sorte();
  if (valor < 0.45) {
    const alvo = [1, 3, 5, 8, 10, 12, 15].find((limite) => limite >= esperada - 1) ?? 15;
    return { tipo: 'top', alvo };
  }
  if (valor < 0.7) return { tipo: 'uma-parada' };
  return { tipo: 'ganhar-posicoes', alvo: esperada > 6 ? 3 : 2 };
}

/** O que aconteceu no GP para conferir o objetivo. */
export interface ResultadoDoGp {
  posicao: number;
  posicaoDoRival: number;
  largou: number;
  paradas: number;
  abandonou: boolean;
}

export function cumpriuObjetivo(objetivo: ObjetivoDTO, r: ResultadoDoGp) {
  if (r.abandonou) return false;
  switch (objetivo.tipo) {
    case 'frente-do-rival':
      return r.posicao < r.posicaoDoRival;
    case 'top':
      return r.posicao <= (objetivo.alvo ?? 10);
    case 'uma-parada':
      return r.paradas === 1;
    case 'ganhar-posicoes':
      return r.largou - r.posicao >= (objetivo.alvo ?? 2);
  }
}

/** Os pontos da F1 pela chegada (do 1º ao 10º), sem quem abandonou. */
export function pontosDoGp(posicao: number, abandonou: boolean) {
  return abandonou ? 0 : (PONTOS_POR_POSICAO[posicao - 1] ?? 0);
}

export const gpDaCarreiraSchema = z.object({
  circuito: z.string(),
  posicao: z.number().int(),
  largou: z.number().int(),
  pontos: z.number().int(),
  objetivo: objetivoSchema,
  cumpriu: z.boolean(),
  creditos: z.number().int(),
  posicaoDoRival: z.number().int(),
});

export type GpDaCarreiraDTO = z.infer<typeof gpDaCarreiraSchema>;

export const linhaDoCampeonatoSchema = z.object({
  /** "voce" para o seu carro; o id do piloto para os oficiais. */
  id: z.string(),
  nome: z.string(),
  equipe: z.string(),
  pontos: z.number().int(),
  voce: z.boolean(),
  rival: z.boolean(),
});

export type LinhaDoCampeonatoDTO = z.infer<typeof linhaDoCampeonatoSchema>;

export const carreiraDoJogoSchema = z.object({
  id: z.string(),
  vaga: z.number().int(),
  carro: z.string(),
  calendario: z.array(z.string()),
  /** O próximo GP (0 a 5); 6 quando terminou. */
  gp: z.number().int(),
  rival: z.object({ id: z.string(), nome: z.string(), equipe: z.string() }),
  /** O objetivo do próximo GP (null quando terminou). */
  objetivo: objetivoSchema.nullable(),
  resultados: z.array(gpDaCarreiraSchema),
  campeonato: z.array(linhaDoCampeonatoSchema),
  terminada: z.boolean(),
  posicaoFinal: z.number().int().nullable(),
});

export type CarreiraDoJogoDTO = z.infer<typeof carreiraDoJogoSchema>;

export const pedidoDeCarreiraSchema = z.object({
  vaga: z.number().int().min(0).max(4),
  /** Abandona a carreira que estiver em andamento e começa outra. */
  recomecar: z.boolean().default(false),
});

export type PedidoDeCarreiraDTO = z.infer<typeof pedidoDeCarreiraSchema>;

export const campeaoDaCarreiraSchema = z.object({
  apelido: z.string(),
  carro: z.string(),
  pontos: z.number().int(),
  posicao: z.number().int(),
  vitorias: z.number().int(),
  terminadaEm: z.string(),
});

export type CampeaoDaCarreiraDTO = z.infer<typeof campeaoDaCarreiraSchema>;

export const campeoesDaCarreiraSchema = z.object({ campeoes: z.array(campeaoDaCarreiraSchema) });

/** O GP da carreira que está na pista, para a tela (objetivo no rádio, rival marcado). */
export const gpNaTelaSchema = z.object({
  gp: z.number().int(),
  total: z.number().int(),
  objetivo: objetivoSchema,
  /** O índice do carro do rival na corrida. */
  rival: z.number().int(),
});

export type GpNaTelaDTO = z.infer<typeof gpNaTelaSchema>;

/** O resultado do GP no fim da corrida. */
export const fimDoGpSchema = z.object({
  gp: z.number().int(),
  pontos: z.number().int(),
  cumpriu: z.boolean(),
  objetivo: objetivoSchema,
  posicaoNoCampeonato: z.number().int(),
  pontosNoCampeonato: z.number().int(),
  terminada: z.boolean(),
  campeao: z.boolean(),
});

export type FimDoGpDTO = z.infer<typeof fimDoGpSchema>;

/** A tentativa da semana no fim da corrida. */
export const fimDaSemanaSchema = z.object({
  tentativa: z.number().int(),
  restantes: z.number().int(),
  melhor: z.object({ posicao: z.number().int(), diferenca: z.number() }),
  /** A posição no ranking da semana com a melhor tentativa. */
  noRanking: z.number().int(),
});
