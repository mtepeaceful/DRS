import { z } from 'zod';
import { CARRO_DO_SENNA, carroPorId, carroSorteado, type Pronto } from './carros.js';
import type { InventarioDTO } from './economia.js';
import {
  type AberturaDTO,
  type CartaAbertaDTO,
  oficinaDe,
  raridadeDaTabela,
  receberSorteada,
} from './oficina.js';
import {
  CHANCES_COMUNS,
  CHANCES_DE_OURO,
  GARANTIA_DOS_BAUS,
  indiceDaRaridade,
  NIVEIS_DE_GIRO,
  type NivelDeGiro,
  type OficinaDTO,
  type Raridade,
} from './raridade.js';
import { veiculoPronto } from './veiculos.js';

/**
 * Os giros: cada um traz um item na hora, sem espera. Custam só créditos, que se
 * ganham jogando. Quanto mais caro o nível, mais itens raros saem, e cada nível
 * tem a sua garantia à mostra.
 */

export const QUANTIDADES_DE_GIRO = [1, 10, 50] as const;

export type QuantidadeDeGiro = (typeof QUANTIDADES_DE_GIRO)[number];

export interface RegraDoGiro {
  /** O preço de um giro. */
  preco: number;
  /** O preço de cada leva: a de 50 sai mais barata. */
  levas: Record<QuantidadeDeGiro, number>;
  /** A chance de cada raridade (somam 1). A mítica só sai pela garantia. */
  chances: Record<Raridade, number>;
  /** A cada tantos giros deste nível, um item desta raridade sai com certeza. */
  garantia: { raridade: 'epica' | 'lendaria'; giros: number };
}

export const REGRAS_DOS_GIROS: Record<NivelDeGiro, RegraDoGiro> = {
  normal: {
    preco: 20,
    levas: { 1: 20, 10: 200, 50: 800 },
    chances: CHANCES_COMUNS,
    garantia: { raridade: 'epica', giros: 50 },
  },
  ouro: {
    preco: 60,
    levas: { 1: 60, 10: 600, 50: 2500 },
    chances: CHANCES_DE_OURO,
    garantia: { raridade: 'lendaria', giros: 50 },
  },
  diamante: {
    preco: 200,
    levas: { 1: 200, 10: 2000, 50: 9000 },
    chances: { comum: 0.3, rara: 0.45, epica: 0.2, lendaria: 0.05, mitica: 0 },
    garantia: { raridade: 'lendaria', giros: 20 },
  },
};

/** Tantos créditos em giros valem um baú na conta da garantia mítica e na sorte do carro. */
export const CREDITOS_POR_TENTATIVA = 500;

/** A cada tantos giros de diamante, um troféu para a roleta dos pilotos. */
export const GIROS_POR_TROFEU = 10;

export const pedidoDeGiroSchema = z.object({
  nivel: z.enum(NIVEIS_DE_GIRO),
  quantos: z.union([z.literal(1), z.literal(10), z.literal(50)]),
});

export type PedidoDeGiroDTO = z.infer<typeof pedidoDeGiroSchema>;

type Contas = NonNullable<OficinaDTO['giros']>;

function contasDe(oficina: OficinaDTO | null | undefined): Contas {
  return oficina?.giros ?? { normal: 0, ouro: 0, diamante: 0, paraOTrofeu: 0, gasto: 0 };
}

/** Quantos giros faltam para a garantia do nível (1 = o próximo). */
export function faltaNoGiro(oficina: OficinaDTO | null | undefined, nivel: NivelDeGiro) {
  return Math.max(1, REGRAS_DOS_GIROS[nivel].garantia.giros - contasDe(oficina)[nivel]);
}

/** Quantos giros de diamante faltam para o próximo troféu. */
export function faltaParaOTrofeu(oficina: OficinaDTO | null | undefined) {
  return GIROS_POR_TROFEU - contasDe(oficina).paraOTrofeu;
}

/**
 * Gira `quantos` vezes. Cada giro é um item: um carro inteiro (raro), uma peça ou
 * um visual. `sortear` devolve números de 0 a 1; na conta, eles saem do servidor.
 */
export function girarCaixa(
  inventario: InventarioDTO,
  { nivel, quantos }: PedidoDeGiroDTO,
  sortear: () => number,
  { pronto = veiculoPronto }: { pronto?: Pronto } = {},
): { inventario: InventarioDTO; abertura: AberturaDTO; trofeus: number } {
  const { preco, chances, garantia } = REGRAS_DOS_GIROS[nivel];
  const senna = carroPorId(CARRO_DO_SENNA);
  const carroMitico = senna && pronto(senna.veiculo) ? senna.id : null;
  const cartas: CartaAbertaDTO[] = [];
  let atual = inventario;
  let garantida: Raridade | null = null;
  let trofeus = 0;

  for (let vez = 0; vez < quantos; vez += 1) {
    const oficina = oficinaDe(atual);
    const contas = { ...contasDe(oficina) };
    let { mitica } = oficina.garantia;

    contas[nivel] += 1;
    contas.gasto += preco;
    if (contas.gasto >= CREDITOS_POR_TENTATIVA) {
      contas.gasto -= CREDITOS_POR_TENTATIVA;
      mitica += 1;
    }
    if (nivel === 'diamante') {
      contas.paraOTrofeu += 1;
      if (contas.paraOTrofeu >= GIROS_POR_TROFEU) {
        contas.paraOTrofeu = 0;
        trofeus += 1;
      }
    }

    let raridade = raridadeDaTabela(chances, sortear());
    if (mitica >= GARANTIA_DOS_BAUS.mitica) {
      raridade = 'mitica';
      garantida = raridade;
      mitica = 0;
    } else if (
      contas[nivel] >= garantia.giros &&
      indiceDaRaridade(raridade) < indiceDaRaridade(garantia.raridade)
    ) {
      raridade = garantia.raridade;
      garantida ??= raridade;
    }
    if (indiceDaRaridade(raridade) >= indiceDaRaridade(garantia.raridade)) contas[nivel] = 0;

    atual = {
      ...atual,
      oficina: { ...oficina, giros: contas, garantia: { ...oficina.garantia, mitica } },
    };

    // O carro não tira o lugar do item garantido.
    const carro =
      indiceDaRaridade(raridade) < indiceDaRaridade('epica')
        ? carroSorteado(atual.colecao, sortear(), sortear, {
            pronto,
            tentativas: preco / CREDITOS_POR_TENTATIVA,
          })
        : null;
    if (carro) {
      atual = { ...atual, colecao: { ...atual.colecao, [carro.id]: 1 } };
      cartas.push({ tipo: 'carro', id: carro.id, raridade: carro.raridade });
      continue;
    }

    const recebida = receberSorteada(atual, raridade, sortear(), false, carroMitico);
    atual = recebida.inventario;
    cartas.push(recebida.carta);
  }

  return { inventario: atual, abertura: { bau: `giro-${nivel}`, cartas, garantida }, trofeus };
}
