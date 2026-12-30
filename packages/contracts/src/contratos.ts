import { z } from 'zod';
import { CIRCUITOS_DA_CORRIDA, sorteador } from './corrida.js';
import { numeroDoTexto } from './dias-da-corrida.js';

/**
 * Contratos: 3 objetivos curtos ao mesmo tempo ("ganhe 3 posições em Spa",
 * "termine no top 5 na chuva"). Valem em qualquer corrida sozinho (treino,
 * valendo, semana, carreira). Cumpriu, o prêmio fica para receber e entra
 * outro no lugar. Dá para trocar um contrato por dia.
 */

export const TIPOS_DE_CONTRATO = [
  'ganhar-posicoes',
  'top',
  'top-na-pista',
  'top-na-chuva',
  'volta-mais-rapida',
  'ultrapassagens',
  'frente-do-rival',
  'uma-parada',
] as const;

export type TipoDeContrato = (typeof TIPOS_DE_CONTRATO)[number];

export const contratoSchema = z.object({
  id: z.string(),
  tipo: z.enum(TIPOS_DE_CONTRATO),
  /** Quantas posições, até que posição ou quantas ultrapassagens. */
  alvo: z.number().int().optional(),
  /** A pista do contrato (no top-na-pista). */
  circuito: z.string().optional(),
  creditos: z.number().int(),
});

export type ContratoDTO = z.infer<typeof contratoSchema>;

export const CONTRATOS_ATIVOS = 3;
export const TROCAS_POR_DIA = 1;

/** O que aconteceu na corrida para conferir um contrato. */
export interface ResultadoParaContrato {
  posicao: number;
  largou: number;
  circuito: string;
  /** Choveu em alguma volta. */
  choveu: boolean;
  voltaMaisRapida: boolean;
  ultrapassagens: number;
  paradas: number;
  abandonou: boolean;
  /** Chegou na frente do rival da temporada (null se ele não correu). */
  frenteDoRival: boolean | null;
  /** Quantos carros largaram. */
  carros: number;
}

export function contratoCumprido(contrato: ContratoDTO, r: ResultadoParaContrato) {
  if (r.abandonou) return false;
  const alvo = contrato.alvo ?? 0;
  switch (contrato.tipo) {
    case 'ganhar-posicoes':
      return r.largou - r.posicao >= alvo;
    case 'top':
      return r.posicao <= alvo;
    case 'top-na-pista':
      return r.circuito === contrato.circuito && r.posicao <= alvo;
    case 'top-na-chuva':
      return r.choveu && r.posicao <= alvo;
    case 'volta-mais-rapida':
      return r.voltaMaisRapida;
    case 'ultrapassagens':
      return r.ultrapassagens >= alvo;
    case 'frente-do-rival':
      return r.frenteDoRival === true;
    case 'uma-parada':
      return r.paradas === 1 && r.posicao <= alvo;
  }
}

/** Créditos de cada tipo (o mais difícil paga mais). */
const PAGAMENTO: Record<TipoDeContrato, number> = {
  'ganhar-posicoes': 90,
  top: 110,
  'top-na-pista': 160,
  'top-na-chuva': 200,
  'volta-mais-rapida': 180,
  ultrapassagens: 120,
  'frente-do-rival': 150,
  'uma-parada': 130,
};

/** Um contrato novo, sorteado pela semente; `fora` evita repetir os tipos que já estão ativos. */
export function sortearContrato(
  semente: string,
  fora: readonly TipoDeContrato[] = [],
): ContratoDTO {
  const sorte = sorteador(1 + (numeroDoTexto(semente) % 2147483646));
  const tipos = TIPOS_DE_CONTRATO.filter((tipo) => !fora.includes(tipo));
  const tipo = tipos[Math.floor(sorte() * tipos.length)] ?? 'top';
  const pista = CIRCUITOS_DA_CORRIDA[Math.floor(sorte() * CIRCUITOS_DA_CORRIDA.length)];
  const escolha = <T>(lista: readonly T[]) => lista[Math.floor(sorte() * lista.length)] as T;
  const base = { id: `c${numeroDoTexto(`${semente}:id`).toString(36)}`, tipo };
  switch (tipo) {
    case 'ganhar-posicoes':
      return { ...base, alvo: escolha([3, 4, 5]), creditos: PAGAMENTO[tipo] };
    case 'top':
      return { ...base, alvo: escolha([5, 8, 10]), creditos: PAGAMENTO[tipo] };
    case 'top-na-pista':
      return {
        ...base,
        alvo: escolha([5, 10]),
        circuito: pista?.id ?? 'interlagos',
        creditos: PAGAMENTO[tipo],
      };
    case 'top-na-chuva':
      return { ...base, alvo: escolha([8, 10]), creditos: PAGAMENTO[tipo] };
    case 'ultrapassagens':
      return { ...base, alvo: escolha([3, 5, 8]), creditos: PAGAMENTO[tipo] };
    case 'uma-parada':
      return { ...base, alvo: 10, creditos: PAGAMENTO[tipo] };
    default:
      return { ...base, creditos: PAGAMENTO[tipo] };
  }
}

/** Os 3 contratos iniciais de alguém. */
export function contratosIniciais(semente: string) {
  const lista: ContratoDTO[] = [];
  for (let k = 0; lista.length < CONTRATOS_ATIVOS && k < 20; k += 1) {
    lista.push(
      sortearContrato(
        `${semente}:${k}`,
        lista.map((contrato) => contrato.tipo),
      ),
    );
  }
  return lista;
}
