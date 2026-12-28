import { z } from 'zod';
import { APELIDO } from './conta.js';
import { type InventarioDTO, NIVEL_MAXIMO_DA_PECA, regraDaPecaPorId } from './economia.js';
import { cartasDaPeca, chaveDoAlbum, oficinaDe } from './oficina.js';

/**
 * A troca entre amigos: 5 cartas de uma peça por 5 cartas de outra. Ninguém
 * ganha nem perde quantidade, então não há como juntar cartas em uma conta só.
 */

export const CARTAS_POR_TROCA = 5;
/** Trocas feitas por dia, por pessoa. */
export const TROCAS_COM_AMIGOS_POR_DIA = 3;
/** Convites sem resposta ao mesmo tempo, por pessoa. */
export const CONVITES_ABERTOS = 3;

const chaveSchema = z.string().max(60);

export const pedidoDeTrocaSchema = z.object({
  apelido: z.string().min(APELIDO.minimo).max(APELIDO.maximo).regex(APELIDO.formato),
  /** A peça de quem convida. */
  da: chaveSchema,
  /** A peça do amigo. */
  quer: chaveSchema,
});

export type PedidoDeTrocaDTO = z.infer<typeof pedidoDeTrocaSchema>;

export const trocaSchema = z.object({
  id: z.string(),
  /** O apelido da outra pessoa. */
  amigo: z.string(),
  /** Quem convidou fui eu. */
  minha: z.boolean(),
  /** O que sai da minha conta e o que entra nela. */
  da: chaveSchema,
  recebe: chaveSchema,
});

export type TrocaDTO = z.infer<typeof trocaSchema>;

export const trocasSchema = z.object({
  abertas: z.array(trocaSchema),
  restamHoje: z.number().int(),
});

export type TrocasDTO = z.infer<typeof trocasSchema>;

/** As peças de um amigo que dá para pedir. */
export const cartasDoAmigoSchema = z.object({ apelido: z.string(), pecas: z.array(chaveSchema) });

export type CartasDoAmigoDTO = z.infer<typeof cartasDoAmigoSchema>;

function regraDaChave(chave: string) {
  const [categoria = '', peca = ''] = chave.split(':');
  return regraDaPecaPorId(categoria, peca);
}

/** As peças com cartas bastantes para trocar. */
export function pecasParaTrocar(inventario: InventarioDTO) {
  return Object.entries(oficinaDe(inventario).cartas ?? {})
    .filter(([chave, cartas]) => cartas >= CARTAS_POR_TROCA && regraDaChave(chave))
    .map(([chave]) => chave);
}

/** As cartas desta peça servem para a pessoa (no nível máximo, não servem mais). */
export function aproveitaCartas(inventario: InventarioDTO, chave: string) {
  return regraDaChave(chave) !== null && inventario.pecas[chave] !== NIVEL_MAXIMO_DA_PECA;
}

/**
 * Tira as cartas que saem e põe as que entram. Quem ainda não tem a peça ganha
 * ela com a primeira carta. Null se faltam cartas ou se as novas não servem.
 */
export function trocarCartas(
  inventario: InventarioDTO,
  { da, recebe }: { da: string; recebe: string },
): InventarioDTO | null {
  const oficina = oficinaDe(inventario);
  const minhas = cartasDaPeca(oficina, da);
  if (da === recebe || minhas < CARTAS_POR_TROCA || !aproveitaCartas(inventario, recebe)) {
    return null;
  }

  const nova = !(recebe in inventario.pecas);
  const [categoria = '', peca = ''] = recebe.split(':');
  const doAlbum = chaveDoAlbum(categoria, peca, 'comum');

  return {
    ...inventario,
    pecas: nova ? { ...inventario.pecas, [recebe]: 1 } : inventario.pecas,
    oficina: {
      ...oficina,
      cartas: {
        ...oficina.cartas,
        [da]: minhas - CARTAS_POR_TROCA,
        [recebe]: cartasDaPeca(oficina, recebe) + CARTAS_POR_TROCA - (nova ? 1 : 0),
      },
      ganhas: nova ? [...(oficina.ganhas ?? []), recebe] : (oficina.ganhas ?? []),
      album: nova && !oficina.album.includes(doAlbum) ? [...oficina.album, doAlbum] : oficina.album,
    },
  };
}
