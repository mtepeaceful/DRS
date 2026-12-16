import { z } from 'zod';

/**
 * Pit Pop: "aperte as porcas". Na sua parada no box, um anel fecha em volta da
 * porca de cada roda (as 4 em ritmo) e você aperta quando ele encosta. As
 * regras ficam aqui para a tela e o servidor contarem igual.
 */

/** A ordem das rodas no minigame (dá a volta no carro). */
export const ORDEM_DAS_PORCAS = [2, 0, 1, 3] as const;
/** Quanto antes do 1º anel (os macacos levantando o carro), em s. */
export const INICIO_DAS_PORCAS = 0.18;
/** Entre um anel e o próximo (tá-tá-tá-tá): o mais rápido possível. */
export const PASSO_DAS_PORCAS = 0.2;
/** Apertar mais cedo que isto é ignorado (não pune o dedo nervoso). */
export const CEDO_DEMAIS = 0.22;
/** Passou disto sem apertar: espanou. */
export const TARDE_DEMAIS = 0.22;
/** A roda espanada fica presa este tempo a mais. */
export const PERDA_DA_ESPANADA = 1.1;

export const NOTAS_DA_PORCA = [
  { nota: 'perfeito', ate: 0.045, valor: 1 },
  { nota: 'bom', ate: 0.11, valor: 2 / 3 },
  { nota: 'ok', ate: 0.2, valor: 1 / 3 },
] as const;

export type NotaDaPorca = (typeof NOTAS_DA_PORCA)[number]['nota'] | 'espanou';

/** O erro de cada roda, em s (null = espanou). */
export const paradaJogadaSchema = z.object({
  toques: z.array(z.number().min(-CEDO_DEMAIS).max(TARDE_DEMAIS).nullable()).length(4),
});

export type ParadaJogada = z.infer<typeof paradaJogadaSchema>;

/** A nota de um aperto pelo erro (s). */
export function notaDaPorca(erro: number | null): NotaDaPorca {
  if (erro === null) return 'espanou';
  return NOTAS_DA_PORCA.find((item) => Math.abs(erro) <= item.ate)?.nota ?? 'espanou';
}

/** Quanto tempo o anel leva para fechar: equipe melhor, anel mais lento (mais fácil). */
export function janelaDoAnel(base: number) {
  // base: 2,0 s (mecânicos 100) a 3,2 s (mecânicos 0).
  const nota = Math.min(1, Math.max(0, (3.2 - base) / 1.2));
  return 0.5 + 0.14 * nota;
}

/**
 * O ritmo entre as porcas: a parada toda perfeita dura o tempo do motor (0,9 ×
 * o tempo da equipe), então equipe pior aperta mais devagar (de 0,2 a 0,7 s).
 */
export function passoDasPorcas(base: number) {
  const sobra = base * 0.9 - INICIO_DAS_PORCAS - janelaDoAnel(base) - 0.3;
  return Math.min(0.7, Math.max(PASSO_DAS_PORCAS, sobra / 3));
}

/** O momento (s desde que o carro parou) em que o anel da porca `k` encosta. */
export function alvoDaPorca(base: number, k: number) {
  return INICIO_DAS_PORCAS + janelaDoAnel(base) + k * passoDasPorcas(base);
}

/** O menor tempo possível do minigame (o servidor não aceita resposta antes disso). */
export function duracaoMinimaDasPorcas(base: number) {
  return alvoDaPorca(base, 3) - CEDO_DEMAIS;
}

/**
 * O tempo parado de uma parada jogada: base × (1,08 − 0,18 × precisão) +
 * 1,1 s por porca espanada. A precisão é a média das 4 notas (de 0 a 1).
 */
export function tempoDaParadaJogada(base: number, parada: ParadaJogada) {
  let soma = 0;
  let espanadas = 0;
  for (const erro of parada.toques) {
    const nota = notaDaPorca(erro);
    if (nota === 'espanou') espanadas += 1;
    else soma += NOTAS_DA_PORCA.find((item) => item.nota === nota)?.valor ?? 0;
  }
  const precisao = soma / 4;
  return {
    parado: base * (1.08 - 0.18 * precisao) + PERDA_DA_ESPANADA * espanadas,
    perfeitas: parada.toques.filter((erro) => notaDaPorca(erro) === 'perfeito').length,
    espanadas,
  };
}

/** A equipe sozinha (sem o jogador): bom, mas sem brilho. Erro da porca `k`. */
export function erroDaEquipe(base: number, k: number) {
  const nota = Math.min(1, Math.max(0, (3.2 - base) / 1.2));
  return ([0.07, 0.09, 0.06, 0.1][k] ?? 0.08) * (1.4 - nota);
}

/** A nota da parada pelo tempo parado: de 0 a 3 estrelas. */
export function notaDaParada(parado: number) {
  if (parado < 2.2) return { nota: 'perfeita', estrelas: 3 } as const;
  if (parado < 2.6) return { nota: 'rapida', estrelas: 2 } as const;
  if (parado < 3.3) return { nota: 'boa', estrelas: 1 } as const;
  return { nota: 'lenta', estrelas: 0 } as const;
}

/** A decisão sem a jogada das porcas (onde o servidor não confere a jogada). */
export function semAParada<T extends { parada?: unknown }>(decisao: T): Omit<T, 'parada'> {
  const copia = { ...decisao };
  delete copia.parada;
  return copia;
}
