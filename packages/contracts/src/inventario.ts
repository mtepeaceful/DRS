import { z } from 'zod';
import {
  type AutovendaDTO,
  chaveDaPeca,
  type InventarioDTO,
  regraDaPecaPorId,
  valorDeVenda,
} from './economia.js';
import { type CarroMontadoDTO, fichaDoCarro, REGRAS_DAS_CATEGORIAS } from './garagem.js';
import {
  type AberturaDTO,
  cartasDaPeca,
  oficinaDe,
  saiuDeBau,
  venderNaOficina,
} from './oficina.js';
import { precoDaCarta } from './progressao-diaria.js';
import type { Raridade } from './raridade.js';

/**
 * O espaço do inventário: cada peça fora dos carros e cada repetida ocupam um
 * lugar. Cheio, nada novo entra: nem baú aberto, nem compra. A pessoa vende o
 * que não quer, à mão ou com a venda automática das raridades que escolher.
 */

export const ESPACO_DO_INVENTARIO = 50;

/** Cada repetida vendida devolve esta parte do que ela custa na loja do dia. */
const PARTE_DA_REPETIDA = 0.2;

type Carros = readonly (CarroMontadoDTO | null)[];

/** As peças dos carros guardados (as do god mode não são da pessoa). */
export function pecasNosCarros(carros: Carros): ReadonlySet<string> {
  const chaves = new Set<string>();

  for (const carro of carros) {
    const montagem = carro && !carro.godMode ? fichaDoCarro(carro)?.montagem : null;
    if (!montagem) continue;
    for (const { id } of REGRAS_DAS_CATEGORIAS) chaves.add(chaveDaPeca(id, montagem[id]));
  }

  return chaves;
}

/** Quanto do inventário está ocupado. As peças que estão num carro não contam. */
export function espacoDoInventario(inventario: InventarioDTO, nosCarros: ReadonlySet<string>) {
  const pecas = Object.keys(inventario.pecas).filter((chave) => !nosCarros.has(chave)).length;
  const repetidas = Object.entries(inventario.oficina?.cartas ?? {})
    .filter(([chave]) => chave in inventario.pecas)
    .reduce((soma, [, quantas]) => soma + quantas, 0);
  const usado = pecas + repetidas;

  return { usado, limite: ESPACO_DO_INVENTARIO, cheio: usado >= ESPACO_DO_INVENTARIO };
}

function regraDaChave(chave: string) {
  const [categoria = '', peca = ''] = chave.split(':');
  return regraDaPecaPorId(categoria, peca);
}

/** Créditos por repetida desta peça. */
export function valorDaRepetida(chave: string) {
  const regra = regraDaChave(chave);
  return regra ? Math.max(1, Math.round(precoDaCarta(regra.peca) * PARTE_DA_REPETIDA)) : 0;
}

/** Créditos pela peça inteira, sem as repetidas. A que saiu de baú vale como uma repetida. */
export function valorDaPeca(inventario: InventarioDTO, chave: string) {
  const regra = regraDaChave(chave);
  const nivel = inventario.pecas[chave];
  if (!regra || nivel === undefined) return 0;

  const deBau = saiuDeBau(inventario, chave);
  return valorDeVenda(regra.peca, nivel, deBau) + (deBau ? valorDaRepetida(chave) : 0);
}

export const itemDaVendaSchema = z.object({
  /** A chave da peça no inventário (`categoria:peça`). */
  chave: z.string().max(60),
  /** Quantas repetidas saem. */
  repetidas: z.number().int().min(0).max(100_000),
  /** Vai a peça também, com todas as repetidas dela. */
  inteira: z.boolean(),
});

export type ItemDaVendaDTO = z.infer<typeof itemDaVendaSchema>;

export const pedidoDeVendaSchema = z.object({ itens: z.array(itemDaVendaSchema).min(1).max(60) });

export type PedidoDeVendaDTO = z.infer<typeof pedidoDeVendaSchema>;

/** Quanto rende um item da venda. */
export function valorDoItem(
  inventario: InventarioDTO,
  { chave, repetidas, inteira }: ItemDaVendaDTO,
) {
  const quantas = inteira ? cartasDaPeca(inventario.oficina, chave) : repetidas;
  return quantas * valorDaRepetida(chave) + (inteira ? valorDaPeca(inventario, chave) : 0);
}

/** Vende as repetidas ou a peça inteira. Null se a pessoa não tem o que pediu para vender. */
export function venderItem(
  inventario: InventarioDTO,
  item: ItemDaVendaDTO,
): { inventario: InventarioDTO; creditos: number } | null {
  const { chave, repetidas, inteira } = item;
  const oficina = oficinaDe(inventario);
  const tem = cartasDaPeca(oficina, chave);
  if (!(chave in inventario.pecas) || (!inteira && (repetidas < 1 || repetidas > tem))) return null;

  const creditos = valorDoItem(inventario, item);
  if (!inteira) {
    const cartas = { ...oficina.cartas, [chave]: tem - repetidas };
    return { inventario: { ...inventario, oficina: { ...oficina, cartas } }, creditos };
  }

  return {
    creditos,
    inventario: {
      ...inventario,
      pecas: Object.fromEntries(
        Object.entries(inventario.pecas).filter(([item]) => item !== chave),
      ),
      oficina: venderNaOficina(inventario, chave).oficina,
    },
  };
}

/* ------------------------------ Venda automática ------------------------------ */

/** As raridades que dá para vender sozinhas: lendária e mítica, só à mão. */
export const RARIDADES_DA_AUTOVENDA = [
  'comum',
  'rara',
  'epica',
] as const satisfies readonly Raridade[];

export const AUTOVENDA_DESLIGADA: AutovendaDTO = { raridades: [], guardarDosCarros: true };

export function autovendaDe(inventario: InventarioDTO | null | undefined) {
  return inventario?.autovenda ?? AUTOVENDA_DESLIGADA;
}

/**
 * Vende na hora o que saiu do baú nas raridades escolhidas. Fica sempre com a
 * pessoa: a peça que ela nunca teve, a que deixou uma peça mais forte e, se
 * ela quiser, as repetidas das peças que estão nos carros.
 */
export function autovender(
  inventario: InventarioDTO,
  abertura: AberturaDTO,
  nosCarros: ReadonlySet<string>,
): { inventario: InventarioDTO; abertura: AberturaDTO; creditos: number } {
  const { raridades, guardarDosCarros } = autovendaDe(inventario);
  if (raridades.length === 0) return { inventario, abertura, creditos: 0 };

  let atual = inventario;
  let creditos = 0;
  const cartas = [...abertura.cartas];

  // De trás para a frente: a repetida sai antes da peça que chegou no mesmo baú.
  for (let indice = cartas.length - 1; indice >= 0; indice -= 1) {
    const carta = cartas[indice];
    if (carta?.tipo !== 'peca' || !(raridades as readonly Raridade[]).includes(carta.raridade)) {
      continue;
    }
    const chave = `${carta.categoria}:${carta.peca}`;
    if (guardarDosCarros && nosCarros.has(chave)) continue;

    const oficina = oficinaDe(atual);
    const peca =
      carta.resultado === 'nova' &&
      !carta.albumNovo &&
      !nosCarros.has(chave) &&
      cartasDaPeca(oficina, chave) === 0 &&
      (oficina.raridades[chave] ?? 'comum') === carta.raridade;
    if (!peca && carta.cartas === 0) continue;

    const vendida = venderItem(atual, { chave, repetidas: carta.cartas, inteira: peca });
    if (!vendida) continue;
    atual = vendida.inventario;
    creditos += vendida.creditos;
    cartas[indice] = { ...carta, vendida: vendida.creditos };
  }

  return { inventario: atual, abertura: { ...abertura, cartas }, creditos };
}
