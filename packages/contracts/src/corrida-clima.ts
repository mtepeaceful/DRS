import { misturar } from './corrida-interno.js';
import { type CircuitoDaCorrida, sorteador } from './corrida.js';

/**
 * O clima da corrida ao vivo: seco ou chuva, volta a volta, e a chuva que para.
 */

/** O tempo na pista em cada volta. */
export const CLIMAS = ['seco', 'leve', 'forte'] as const;

export type Clima = (typeof CLIMAS)[number];

/** O que se escolhe na largada: um clima fixo ou o da pista (sorteado pela chance real). */
export const ESCOLHAS_DE_CLIMA = ['pista', 'seco', 'leve', 'forte'] as const;

export type EscolhaDeClima = (typeof ESCOLHAS_DE_CLIMA)[number];

/** O clima de cada volta (índice 0 = largada). */
export function climasDaCorrida(
  semente: number,
  circuito: CircuitoDaCorrida,
  voltas: number,
  escolha: EscolhaDeClima,
): Clima[] {
  if (escolha !== 'pista') return Array.from({ length: voltas + 1 }, () => escolha);
  const sorte = sorteador(misturar(semente, 0, 0, 1));
  const comeco =
    sorte() < circuito.chanceDeChuva ? 2 + Math.floor(sorte() * Math.max(1, voltas - 4)) : null;
  const forte = sorteador(misturar(semente, 0, 0, 9))() < 0.35;
  return Array.from({ length: voltas + 1 }, (_, volta) =>
    comeco !== null && volta >= comeco ? (forte ? 'forte' : 'leve') : 'seco',
  );
}

/**
 * Chuva que para (versões 30 e 31): a chance de parar, quanto dura (parte da
 * corrida), em quantas voltas a pista seca numa corrida de 40 e com quantas
 * voltas de aviso a equipe vê a chuva chegando.
 */
export const CHUVA_QUE_PARA = {
  chance: 0.7,
  dura: [0.15, 0.4],
  secaEm: 6,
  secaEmForte: 8,
  aviso: 2,
} as const;

/** O tempo da corrida inteira, volta a volta (índice 0 = largada). */
export interface TempoDaCorrida {
  climas: Clima[];
  /** Só nas voltas em que parou de chover e a pista ainda não secou: de 1 a 0. */
  molhada: (number | null)[];
  /** A volta em que começa a chover e a em que para (null: não acontece). */
  comeca: number | null;
  para: number | null;
}

/** O clima com a chuva que pode parar: a pista seca aos poucos depois dela. */
export function tempoDaCorrida(
  semente: number,
  circuito: CircuitoDaCorrida,
  voltas: number,
  escolha: EscolhaDeClima,
): TempoDaCorrida {
  const climas = climasDaCorrida(semente, circuito, voltas, escolha);
  const molhada: (number | null)[] = climas.map(() => null);
  const comeca = escolha === 'pista' ? climas.findIndex((clima) => clima !== 'seco') : -1;
  if (comeca < 0) return { climas, molhada, comeca: null, para: null };
  const sorte = sorteador(misturar(semente, 0, 0, 42));
  const { chance, dura, secaEm, secaEmForte } = CHUVA_QUE_PARA;
  const vaiParar = sorte() < chance;
  const para = comeca + Math.max(2, Math.round((dura[0] + sorte() * (dura[1] - dura[0])) * voltas));
  // Perto do fim não dá tempo de aproveitar a pista seca: chove até a bandeirada.
  if (!vaiParar || para > voltas - 2) return { climas, molhada, comeca, para: null };
  const seca = Math.max(
    2,
    Math.round(((climas[comeca] === 'forte' ? secaEmForte : secaEm) * voltas) / 40),
  );
  for (let volta = para; volta <= voltas; volta += 1) {
    const agua = 1 - (volta - para + 1) / (seca + 1);
    climas[volta] = agua >= 0.5 ? 'leve' : 'seco';
    molhada[volta] = agua > 0.001 ? Math.round(agua * 1000) / 1000 : null;
  }
  return { climas, molhada, comeca, para };
}
