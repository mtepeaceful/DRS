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
  /** O apelido do dono do outro carro (null no treino). */
  adversario: z.string().nullable(),
  /** No desafio de amigo: vitórias de cada lado nos desafios entre os dois. */
  placar: z.object({ voce: z.number().int(), adversario: z.number().int() }).nullable(),
});

export type CorridaFeitaDTO = z.infer<typeof corridaFeitaSchema>;

/** Pontos de ranking de quem desafia: ganha na vitória e perde na derrota (mínimo 0). */
export const PONTOS_DA_VITORIA = 30;
export const PONTOS_DA_DERROTA = 20;

export function pontosDaCorrida(pontos: number, venceu: boolean) {
  return venceu ? PONTOS_DA_VITORIA : -Math.min(pontos, PONTOS_DA_DERROTA);
}

/** O adversário é sorteado entre quem tem pontos e nota parecidos. */
export const FAIXA_DE_PONTOS = 150;
export const FAIXA_DE_NOTA = 8;

export const DIVISOES = [
  { id: 'kart', nome: 'Kart', minimo: 0 },
  { id: 'f4', nome: 'F4', minimo: 300 },
  { id: 'f3', nome: 'F3', minimo: 600 },
  { id: 'f2', nome: 'F2', minimo: 1000 },
  { id: 'f1', nome: 'F1', minimo: 1500 },
] as const;

export type Divisao = (typeof DIVISOES)[number];

export function divisaoDosPontos(pontos: number): Divisao {
  return [...DIVISOES].reverse().find((divisao) => pontos >= divisao.minimo) ?? DIVISOES[0];
}

/** Quanto falta para a próxima divisão (null na F1). */
export function proximaDivisao(pontos: number) {
  const proxima = DIVISOES.find((divisao) => divisao.minimo > pontos);

  return proxima ? { divisao: proxima, faltam: proxima.minimo - pontos } : null;
}

export const pedidoDeCorridaValendoSchema = z.object({
  vaga: z
    .number()
    .int()
    .min(0)
    .max(LIMITE_DE_CARROS - 1),
  circuito: z.string().max(40),
  estrategia: estrategiaSchema,
});

export type PedidoDeCorridaValendoDTO = z.infer<typeof pedidoDeCorridaValendoSchema>;

/** Uma corrida guardada, aberta para qualquer um ver o replay. */
export const corridaGuardadaSchema = z.object({
  id: z.string(),
  tipo: z.enum(['ranking', 'desafio']),
  criadaEm: z.string(),
  /** Apelido de quem largou a corrida (null se a conta foi excluída). */
  piloto: z.string().nullable(),
  adversario: z.string().nullable(),
  resultado: resultadoDaCorridaSchema,
  /** Pontos que o piloto ganhou ou perdeu (só no ranking). */
  pontos: z.number().int().nullable(),
});

export type CorridaGuardadaDTO = z.infer<typeof corridaGuardadaSchema>;

/** Uma linha do histórico de corridas do perfil, do ponto de vista do dono. */
export const corridaNoHistoricoSchema = z.object({
  id: z.string(),
  tipo: z.enum(['ranking', 'desafio']),
  criadaEm: z.string(),
  circuito: z.string(),
  /** O apelido do outro lado. */
  contra: z.string().nullable(),
  venceu: z.boolean(),
  /** Quem largou foi o dono do perfil (no ranking, só ele ganha ou perde pontos). */
  largou: z.boolean(),
  pontos: z.number().int().nullable(),
});

export type CorridaNoHistoricoDTO = z.infer<typeof corridaNoHistoricoSchema>;

export const pilotoNoRankingSchema = z.object({
  apelido: z.string(),
  pontos: z.number().int(),
  vitorias: z.number().int(),
  corridas: z.number().int(),
});

export type PilotoNoRankingDTO = z.infer<typeof pilotoNoRankingSchema>;

export const rankingSchema = z.object({ pilotos: z.array(pilotoNoRankingSchema) });

export const TAMANHO_DO_RANKING = 100;

/** Desafios entre a mesma dupla que pagam créditos por dia. */
export const DESAFIOS_PREMIADOS_POR_DUPLA = 3;

/** Por quantos dias um link de desafio vale. */
export const DIAS_DO_LINK_DE_DESAFIO = 7;

export const pedidoDeDesafioSchema = z.object({
  vaga: z
    .number()
    .int()
    .min(0)
    .max(LIMITE_DE_CARROS - 1),
  circuito: z.string().max(40),
  estrategia: estrategiaSchema,
});

export type PedidoDeDesafioDTO = z.infer<typeof pedidoDeDesafioSchema>;

/** Desafiar direto o carro exposto de um perfil. */
export const pedidoDeDesafioAoPerfilSchema = pedidoDeDesafioSchema.extend({
  apelido: z.string().max(40),
});

export type PedidoDeDesafioAoPerfilDTO = z.infer<typeof pedidoDeDesafioAoPerfilSchema>;

/** Aceitar um link de desafio: o carro e a estratégia de quem aceita. */
export const aceiteDeDesafioSchema = pedidoDeDesafioSchema.omit({ circuito: true });

export type AceiteDeDesafioDTO = z.infer<typeof aceiteDeDesafioSchema>;

/** Um link de desafio, aberto para quem tem o código. */
export const desafioSchema = z.object({
  codigo: z.string(),
  criador: z.string(),
  circuito: z.string(),
  carro: z.object({ nome: z.string(), equipe: z.string(), nota: z.number().int() }),
  expiraEm: z.string(),
});

export type DesafioDTO = z.infer<typeof desafioSchema>;
