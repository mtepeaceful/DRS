import { z } from 'zod';
import { carteiraSchema, chaveDaPeca, type InventarioDTO, pecaGratis } from './economia.js';
import {
  type Atributo,
  type IdDaCategoria,
  type Montagem,
  REGRAS_DAS_CATEGORIAS,
  type RegraDaPeca,
  regraDaPeca,
} from './garagem.js';
import {
  type BauDTO,
  DADOS_DA_RARIDADE,
  GARANTIA_DOS_BAUS,
  indiceDaRaridade,
  MAXIMO_DE_BAUS,
  nivelDaMaestria,
  type OficinaDTO,
  oficinaVazia,
  proximaRaridade,
  RARIDADES,
  type Raridade,
  TIPOS_DE_BAU,
  type TipoDeBau,
  VOLTAS_DA_MAESTRIA,
} from './raridade.js';

/**
 * Oficina Lendária: abrir baús (com garantia visível, sem compra com
 * dinheiro), forjar peças com fragmentos, escolher a raridade que corre e
 * ganhar maestria correndo. Tudo aqui é conta pura; a sorte vem de fora.
 */

/** O objeto sem uma chave (sem apagar a chave do original). */
function semAChave<T>(objeto: Record<string, T>, chave: string): Record<string, T> {
  return Object.fromEntries(Object.entries(objeto).filter(([item]) => item !== chave));
}

/** A oficina da pessoa (quem nunca entrou ganha a vazia, com os baús de boas-vindas). */
export function oficinaDe(inventario: InventarioDTO | null | undefined): OficinaDTO {
  return inventario?.oficina ?? oficinaVazia();
}

/** As cartas que podem sair do baú: todas as peças pagas. */
export const CARTAS_DO_BAU: readonly { categoria: IdDaCategoria; peca: RegraDaPeca }[] =
  REGRAS_DAS_CATEGORIAS.flatMap(({ id, pecas }) =>
    pecas.filter((peca) => !pecaGratis(peca)).map((peca) => ({ categoria: id, peca })),
  );

/** Quantas cartas o álbum tem (peças pagas × raridades). */
export const CARTAS_DO_ALBUM = CARTAS_DO_BAU.length * RARIDADES.length;

export function chaveDoAlbum(categoria: string, peca: string, raridade: Raridade) {
  return `${categoria}:${peca}:${raridade}`;
}

/** Quanto falta para cada garantia (1 = o próximo baú garante). */
export function faltaParaAGarantia(oficina: OficinaDTO) {
  return {
    epica: GARANTIA_DOS_BAUS.epica - oficina.garantia.epica,
    lendaria: GARANTIA_DOS_BAUS.lendaria - oficina.garantia.lendaria,
    mitica: GARANTIA_DOS_BAUS.mitica - oficina.garantia.mitica,
  };
}

/** Sorteia a raridade de um baú (`valor` de 0 a 1), com as garantias. */
export function sortearRaridade(garantia: OficinaDTO['garantia'], valor: number) {
  let acumulado = 0;
  let sorteada: Raridade = 'comum';

  // Da mais rara para a mais comum: valor baixo = carta rara.
  for (const raridade of [...RARIDADES].reverse()) {
    acumulado += DADOS_DA_RARIDADE[raridade].chance;
    if (valor < acumulado) {
      sorteada = raridade;
      break;
    }
  }

  let garantida: Raridade | null = null;
  const contar = {
    epica: garantia.epica + 1,
    lendaria: garantia.lendaria + 1,
    mitica: garantia.mitica + 1,
  };

  for (const raridade of ['mitica', 'lendaria', 'epica'] as const) {
    if (
      contar[raridade] >= GARANTIA_DOS_BAUS[raridade] &&
      indiceDaRaridade(sorteada) < indiceDaRaridade(raridade)
    ) {
      sorteada = raridade;
      garantida = raridade;
      break;
    }
  }

  // Épica e lendária zeram ao sair (por sorte ou garantia). A mítica só zera
  // quando a garantia dispara: a sorte nunca atrasa a garantida.
  const nova = {
    epica: indiceDaRaridade(sorteada) >= indiceDaRaridade('epica') ? 0 : contar.epica,
    lendaria: indiceDaRaridade(sorteada) >= indiceDaRaridade('lendaria') ? 0 : contar.lendaria,
    mitica: garantida === 'mitica' ? 0 : contar.mitica,
  };

  return { raridade: sorteada, garantida, garantia: nova };
}

export const RESULTADOS_DA_ABERTURA = ['nova', 'subiu', 'repetida'] as const;

export const aberturaSchema = z.object({
  tipo: z.enum(TIPOS_DE_BAU),
  categoria: z.string(),
  peca: z.string(),
  raridade: z.enum(RARIDADES),
  /** nova: a peça entrou no inventário; subiu: a raridade subiu; repetida: virou fragmentos. */
  resultado: z.enum(RESULTADOS_DA_ABERTURA),
  /** A raridade que a pessoa tinha antes (null se não tinha a peça). */
  antes: z.enum(RARIDADES).nullable(),
  fragmentos: z.number().int(),
  /** A raridade que saiu pela garantia (null se saiu por sorte). */
  garantida: z.enum(RARIDADES).nullable(),
  /** A carta é nova no álbum. */
  albumNovo: z.boolean(),
  /** A carta subiu, mas não cabe no teto de um carro guardado: fica a anterior correndo. */
  guardada: z.string().nullable(),
});

export type AberturaDTO = z.infer<typeof aberturaSchema>;

/**
 * Abre o baú mais antigo. `sortear` devolve números de 0 a 1 (o primeiro
 * escolhe a raridade, o segundo a peça). Devolve null sem baú.
 */
export function abrirBau(inventario: InventarioDTO, sortear: () => number) {
  const oficina = oficinaDe(inventario);
  const [bau, ...resto] = oficina.baus;

  if (!bau) return null;

  const { raridade, garantida, garantia } = sortearRaridade(oficina.garantia, sortear());
  const carta =
    CARTAS_DO_BAU[Math.min(CARTAS_DO_BAU.length - 1, Math.floor(sortear() * CARTAS_DO_BAU.length))];
  if (!carta) return null;

  const chave = chaveDaPeca(carta.categoria, carta.peca.id);
  const tem = chave in inventario.pecas;
  const antes: Raridade | null = tem ? (oficina.raridades[chave] ?? 'comum') : null;
  const resultado =
    antes === null
      ? 'nova'
      : indiceDaRaridade(raridade) > indiceDaRaridade(antes)
        ? 'subiu'
        : 'repetida';
  const fragmentos = resultado === 'repetida' ? DADOS_DA_RARIDADE[raridade].repetida : 0;
  const doAlbum = chaveDoAlbum(carta.categoria, carta.peca.id, raridade);
  const albumNovo = !oficina.album.includes(doAlbum);

  let raridades = oficina.raridades;
  let emUso = oficina.emUso;
  if (resultado !== 'repetida') {
    raridades =
      raridade === 'comum' ? semAChave(raridades, chave) : { ...raridades, [chave]: raridade };
    emUso = semAChave(emUso, chave);
  }

  const novo: InventarioDTO = {
    ...inventario,
    pecas: resultado === 'nova' ? { ...inventario.pecas, [chave]: 1 } : inventario.pecas,
    oficina: {
      ...oficina,
      raridades,
      emUso,
      fragmentos: oficina.fragmentos + fragmentos,
      baus: resto,
      garantia,
      abertos: oficina.abertos + 1,
      album: albumNovo ? [...oficina.album, doAlbum] : oficina.album,
    },
  };

  const abertura: AberturaDTO = {
    tipo: bau.tipo,
    categoria: carta.categoria,
    peca: carta.peca.id,
    raridade,
    resultado,
    antes,
    fragmentos,
    garantida,
    albumNovo,
    guardada: null,
  };

  return { inventario: novo, abertura };
}

/** Guarda baús novos (os que passam do máximo se perdem). */
export function ganharBaus(inventario: InventarioDTO, tipos: readonly TipoDeBau[], dia: string) {
  const oficina = oficinaDe(inventario);
  const novos: BauDTO[] = tipos.map((tipo) => ({ tipo, dia }));

  return {
    ...inventario,
    oficina: { ...oficina, baus: [...oficina.baus, ...novos].slice(0, MAXIMO_DE_BAUS) },
  };
}

export type ErroDaOficina =
  | 'NAO_TEM_A_PECA'
  | 'RARIDADE_MAXIMA'
  | 'FALTA_MAESTRIA'
  | 'FALTAM_FRAGMENTOS'
  | 'RARIDADE_QUE_NAO_TEM';

/** O que a forja da peça até a próxima raridade pede (null na mítica). */
export function pedidoDaForja(inventario: InventarioDTO, categoria: IdDaCategoria, peca: string) {
  const oficina = oficinaDe(inventario);
  const chave = chaveDaPeca(categoria, peca);
  const atual = oficina.raridades[chave] ?? 'comum';
  const proxima = proximaRaridade(atual);

  if (!proxima) return null;

  return {
    de: atual,
    para: proxima,
    fragmentos: DADOS_DA_RARIDADE[proxima].forja,
    maestria: DADOS_DA_RARIDADE[proxima].maestria,
    temMaestria:
      nivelDaMaestria(oficina.maestria[chave] ?? 0) >= DADOS_DA_RARIDADE[proxima].maestria,
    temFragmentos: oficina.fragmentos >= DADOS_DA_RARIDADE[proxima].forja,
  };
}

/** Forja a peça até a próxima raridade: gasta fragmentos e pede maestria. */
export function forjar(
  inventario: InventarioDTO,
  categoria: IdDaCategoria,
  peca: string,
  gratis = false,
): { inventario: InventarioDTO; raridade: Raridade } | { erro: ErroDaOficina } {
  const chave = chaveDaPeca(categoria, peca);
  if (!(chave in inventario.pecas)) return { erro: 'NAO_TEM_A_PECA' };

  const pedido = pedidoDaForja(inventario, categoria, peca);
  if (!pedido) return { erro: 'RARIDADE_MAXIMA' };
  if (!gratis && !pedido.temMaestria) return { erro: 'FALTA_MAESTRIA' };
  if (!gratis && !pedido.temFragmentos) return { erro: 'FALTAM_FRAGMENTOS' };

  const oficina = oficinaDe(inventario);
  const emUso = semAChave(oficina.emUso, chave);
  const doAlbum = chaveDoAlbum(categoria, peca, pedido.para);

  return {
    raridade: pedido.para,
    inventario: {
      ...inventario,
      oficina: {
        ...oficina,
        raridades: { ...oficina.raridades, [chave]: pedido.para },
        emUso,
        fragmentos: oficina.fragmentos - (gratis ? 0 : pedido.fragmentos),
        album: oficina.album.includes(doAlbum) ? oficina.album : [...oficina.album, doAlbum],
      },
    },
  };
}

/** Escolhe a raridade que corre com a peça (até a maior que a pessoa tem). */
export function usarRaridade(
  inventario: InventarioDTO,
  categoria: IdDaCategoria,
  peca: string,
  raridade: Raridade,
): { inventario: InventarioDTO } | { erro: ErroDaOficina } {
  const chave = chaveDaPeca(categoria, peca);
  if (!(chave in inventario.pecas)) return { erro: 'NAO_TEM_A_PECA' };

  const oficina = oficinaDe(inventario);
  const maior = oficina.raridades[chave] ?? 'comum';
  if (indiceDaRaridade(raridade) > indiceDaRaridade(maior)) return { erro: 'RARIDADE_QUE_NAO_TEM' };

  const emUso =
    raridade === maior ? semAChave(oficina.emUso, chave) : { ...oficina.emUso, [chave]: raridade };

  return { inventario: { ...inventario, oficina: { ...oficina, emUso } } };
}

/** Na venda, a carta rara volta como fragmentos (a maestria fica: é o que a pessoa aprendeu). */
export function venderNaOficina(inventario: InventarioDTO, chave: string) {
  const oficina = oficinaDe(inventario);
  const raridade = oficina.raridades[chave];
  const raridades = semAChave(oficina.raridades, chave);
  const emUso = semAChave(oficina.emUso, chave);
  const fragmentos = raridade ? DADOS_DA_RARIDADE[raridade].repetida : 0;

  return {
    fragmentos,
    oficina: { ...oficina, raridades, emUso, fragmentos: oficina.fragmentos + fragmentos },
  };
}

/** Pesos da pista (como os do motor). */
export interface PesosDaMaestria {
  reta: number;
  curva: number;
  tracao: number;
  frenagem: number;
}

const ATRIBUTOS_DE_PISTA = ['reta', 'curva', 'tracao', 'frenagem'] as const;

/** A peça "combina" com a pista quando o que ela mais melhora é o que a pista mais pede: vale ×2. */
export function pecaCombinaComAPista(peca: RegraDaPeca, pesos: PesosDaMaestria) {
  let principal: Atributo | null = null;
  let maior = 0;
  for (const [atributo, valor] of Object.entries(peca.efeito) as [Atributo, number][]) {
    if (valor > maior) {
      principal = atributo;
      maior = valor;
    }
  }
  const daPista = ATRIBUTOS_DE_PISTA.reduce((a, b) => (pesos[b] > pesos[a] ? b : a));

  return principal === daPista;
}

export const ganhoDeMaestriaSchema = z.object({
  categoria: z.string(),
  peca: z.string(),
  voltas: z.number().int(),
  antes: z.number().int(),
  depois: z.number().int(),
  /** A pista combinou com a peça (×2). */
  combinou: z.boolean(),
});

export type GanhoDeMaestriaDTO = z.infer<typeof ganhoDeMaestriaSchema>;

/** Soma as voltas da corrida na maestria das peças pagas do carro que a pessoa tem. */
export function ganharMaestria(
  inventario: InventarioDTO,
  montagem: Partial<Montagem>,
  voltas: number,
  pesos: PesosDaMaestria,
) {
  const oficina = oficinaDe(inventario);
  const maestria = { ...oficina.maestria };
  const ganhos: GanhoDeMaestriaDTO[] = [];

  if (voltas <= 0) return { inventario, ganhos };

  for (const { id } of REGRAS_DAS_CATEGORIAS) {
    if (!montagem[id]) continue;
    const peca = regraDaPeca(montagem as Montagem, id);
    const chave = chaveDaPeca(id, peca.id);
    if (pecaGratis(peca) || !(chave in inventario.pecas)) continue;

    const combinou = pecaCombinaComAPista(peca, pesos);
    const antes = maestria[chave] ?? 0;
    const ganho = voltas * (combinou ? 2 : 1);
    const depois = Math.min(VOLTAS_DA_MAESTRIA[5] * 5, antes + ganho);
    maestria[chave] = depois;
    ganhos.push({ categoria: id, peca: peca.id, voltas: ganho, antes, depois, combinou });
  }

  return { inventario: { ...inventario, oficina: { ...oficina, maestria } }, ganhos };
}

/** O que a corrida rendeu na Oficina, para a tela do fim. */
export const oficinaDaCorridaSchema = z.object({
  baus: z.array(z.enum(TIPOS_DE_BAU)),
  maestria: z.array(ganhoDeMaestriaSchema),
  /** Baús fechados esperando depois desta corrida. */
  fechados: z.number().int(),
});

export type OficinaDaCorridaDTO = z.infer<typeof oficinaDaCorridaSchema>;

export const pedidoDaRaridadeSchema = z.object({
  categoria: z.string().max(40),
  peca: z.string().max(40),
  raridade: z.enum(RARIDADES),
});

/** A resposta de abrir um baú: a carteira nova e a carta que saiu. */
export const respostaDaAberturaSchema = z.object({
  carteira: carteiraSchema,
  abertura: aberturaSchema,
});

export type RespostaDaAberturaDTO = z.infer<typeof respostaDaAberturaSchema>;
