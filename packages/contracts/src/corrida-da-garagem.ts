import { z } from 'zod';
import {
  type CarroNaCorrida,
  type EstrategiaDTO,
  estrategiaSchema,
  resultadoDaCorridaSchema,
} from './corrida.js';
import { fichaComInventario, type InventarioDTO } from './economia.js';
import { ANO_PADRAO, type CarroMontadoDTO, LIMITE_DE_CARROS, regraDaEquipe } from './garagem.js';

/**
 * As corridas da garagem: treino contra os carros oficiais, corrida valendo
 * pontos contra outro usuário e desafio de amigo. Aqui ficam os prêmios e
 * como o carro guardado vira um carro de corrida.
 */

export type TipoDeCorrida = 'treino' | 'ranking' | 'desafio';

/** Créditos por corrida: vitória e derrota. */
export const PREMIOS: Record<TipoDeCorrida, { vitoria: number; derrota: number }> = {
  treino: { vitoria: 30, derrota: 10 },
  ranking: { vitoria: 120, derrota: 40 },
  desafio: { vitoria: 20, derrota: 20 },
};

/** Corridas por dia com prêmio cheio. Depois delas, o prêmio cai para 10%. */
export const CORRIDAS_PREMIADAS_POR_DIA = 10;

/** O máximo de corridas por dia, somando todos os tipos. */
export const LIMITE_DE_CORRIDAS_POR_DIA = 60;

export function premioDaCorrida(tipo: TipoDeCorrida, venceu: boolean, corridasHoje: number) {
  const cheio = venceu ? PREMIOS[tipo].vitoria : PREMIOS[tipo].derrota;

  return corridasHoje < CORRIDAS_PREMIADAS_POR_DIA ? cheio : Math.ceil(cheio / 10);
}

/** O dia da conta de corridas, no fuso de Brasília (AAAA-MM-DD). */
export function diaDaCorrida(agora: Date) {
  return new Date(agora.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** O carro guardado pronto para correr, com as evoluções do inventário do dono. */
export function carroParaCorrida(
  id: string,
  carro: CarroMontadoDTO,
  inventario: InventarioDTO | null,
  estrategia: EstrategiaDTO,
): CarroNaCorrida | null {
  const ficha = fichaComInventario(carro, inventario);

  return (
    ficha && {
      id,
      nome: carro.nome,
      equipe: carro.base.equipe,
      atributos: ficha.atributos,
      montagem: ficha.montagem,
      estrategia,
    }
  );
}

/** O carro oficial de uma equipe, com a montagem padrão. O id começa com "oficial:". */
export function carroOficial(equipe: string, estrategia: EstrategiaDTO): CarroNaCorrida | null {
  if (!regraDaEquipe(equipe)) {
    return null;
  }

  return carroParaCorrida(
    `oficial:${equipe}`,
    {
      versao: 1,
      nome: equipe,
      base: { ano: ANO_PADRAO, equipe },
      pecas: {},
      pintura: null,
      volante: null,
    },
    null,
    estrategia,
  );
}

export const pedidoDeTreinoSchema = z.object({
  /** A vaga da garagem com o carro que vai correr. */
  vaga: z
    .number()
    .int()
    .min(0)
    .max(LIMITE_DE_CARROS - 1),
  circuito: z.string().max(40),
  estrategia: estrategiaSchema,
  /** A equipe do carro oficial adversário. */
  adversario: z.string().max(40),
});

export type PedidoDeTreinoDTO = z.infer<typeof pedidoDeTreinoSchema>;

/** Uma corrida feita: o resultado, qual carro é o seu e o que você ganhou. */
export const corridaFeitaSchema = z.object({
  /** Id da corrida guardada, quando ela fica guardada (corridas entre usuários). */
  id: z.string().nullable(),
  tipo: z.enum(['treino', 'ranking', 'desafio']),
  resultado: resultadoDaCorridaSchema,
  /** O índice do seu carro em `resultado.carros`. */
  voce: z.number().int(),
  venceu: z.boolean(),
  creditosGanhos: z.number().int(),
  creditos: z.number().int(),
  /** Pontos de ranking que mudaram (só nas corridas valendo). */
  pontosGanhos: z.number().int().nullable(),
});

export type CorridaFeitaDTO = z.infer<typeof corridaFeitaSchema>;
