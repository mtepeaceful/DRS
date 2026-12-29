import type { Clima } from './corrida-clima.js';
import type { Composto } from './corrida-regras.js';
import type { ATRIBUTOS_DE_RITMO } from './grid-oficial.js';

/**
 * O que só o motor da corrida ao vivo usa (não sai no index): números das
 * versões antigas, a sorte por canal e contas pequenas.
 */

/** A partir daqui a neutralização dura mais e cabem mais safety cars. */
export const VOLTAS_DE_CORRIDA_LONGA = 24;

/** O tempo que o DRS perfeito ganha na volta e quanto diminui o que precisa para passar. */
export const GANHO_DO_DRS = 0.25;

export const AJUDA_DO_DRS = 0.65;

/** Defesa do mesmo lado do ataque: segura melhor. Do lado errado: abre a porta. */
export const DEFESA_CERTA = 0.3;

export const DEFESA_ERRADA = 0.1;

export const SEM_DEFESA = 0.05;

/** O erro que o Overtake provoca aparece no mínimo tanto tempo (s) depois do aperto. */
export const AVISO_DO_ERRO = 2.5;

/** Quantos segundos de [inicio, fim] caem dentro de [de, ate]. */
export function sobreposicao(inicio: number, fim: number, de: number, ate: number) {
  return Math.max(0, Math.min(fim, ate) - Math.max(inicio, de));
}

/**
 * Ultrapassagem por setores (motor realista): a volta tem 3 setores de mesmo
 * tempo. O 1º é a reta principal (DRS e Overtake Mode); o 2º e o 3º, as
 * freadas. Em cada setor o carro de trás colado tenta e passa ou desiste.
 * Quanto do "precisa" da volta vale em cada setor.
 */
export const PESO_DO_SETOR = [0.45, 0.35, 0.35] as const;

/** O defensor em clipping fica vulnerável na reta (setor 1). */
export const VULNERAVEL_NO_CLIPPING = 0.15;

/** Acima disto (% da bateria) o aviso de bateria vazia volta a valer. */
export const BATERIA_RECUPERADA = 25;

export const limitarAcerto = (valor: number) => Math.min(5, Math.max(1, valor));

/** Quanto mais rápido o pneu gasta em cada clima (pneu de chuva no seco derrete). */
export const DESGASTE_NO_CLIMA: Record<Clima, Record<Composto, number>> = {
  seco: { macio: 1, medio: 1, duro: 1, intermediario: 2.2, chuva: 3 },
  leve: { macio: 0.8, medio: 0.8, duro: 0.8, intermediario: 1, chuva: 1.6 },
  forte: { macio: 0.7, medio: 0.7, duro: 0.7, intermediario: 1.2, chuva: 1 },
};

export type PesosDeRitmo = Record<(typeof ATRIBUTOS_DE_RITMO)[number], number>;

/** Pontos de ritmo por ponto da nota do piloto acima de 50 (±3 pontos ≈ ±0,27 s). */
export const RITMO_POR_PONTO_DO_PILOTO = 0.06;

export const CHUVA_NOS_PESOS: Record<Clima, number> = { seco: 0, leve: 0.5, forte: 0.8 };

/** Distância mínima que o carro de trás fica do da frente quando não consegue passar (s). */
export const COLADO = 0.3;

export type Neutralizacao = 'vsc' | 'sc';

/** Voltas de cada neutralização, na corrida normal (12) e na longa (24). */
export const DURACAO: Record<Neutralizacao, { normal: number; longa: number }> = {
  vsc: { normal: 1, longa: 2 },
  sc: { normal: 2, longa: 3 },
};

/** O tempo da volta neutralizada, em vezes o tempo normal da pista. */
export const LENTIDAO: Record<Neutralizacao, number> = { vsc: 1.35, sc: 1.4 };

/** Mistura números numa semente (para a sorte de cada volta e carro). */
export function misturar(...partes: number[]) {
  let estado = 0x9e3779b9;
  for (const parte of partes) {
    estado = Math.imul(estado ^ (parte >>> 0), 0x85ebca6b);
    estado = (estado ^ (estado >>> 13)) >>> 0;
    estado = Math.imul(estado, 0xc2b2ae35) >>> 0;
  }
  return (estado ^ (estado >>> 16)) >>> 0;
}

/** Uma variação com média 0 e desvio de mais ou menos 1. */
export function ruido(sortear: () => number) {
  return (sortear() + sortear() + sortear() - 1.5) * 2;
}

/** A capacidade da bateria, que cresce com o atributo energia. */
export function capacidadeDaBateria(energia: number) {
  return 80 + Math.min(100, Math.max(0, energia)) * 0.3;
}
