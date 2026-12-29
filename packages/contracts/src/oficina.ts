import { z } from 'zod';
import {
  COSMETICO_DO_SENNA,
  ganharCosmetico,
  sortearCosmetico,
  temCosmetico,
} from './cosmeticos.js';
import { BAUS_DE_CORRIDA } from './diario.js';
import {
  CARTAS_DA_MAESTRIA,
  chaveDaPeca,
  CUSTO_DA_EVOLUCAO,
  FRAGMENTOS_POR_CARTA,
  type InventarioDTO,
  NIVEL_MAXIMO_DA_PECA,
  pecaGratis,
} from './economia.js';
import {
  type Atributo,
  type IdDaCategoria,
  type Montagem,
  REGRAS_DAS_CATEGORIAS,
  type RegraDaPeca,
  regraDaPeca,
} from './garagem.js';
import {
  type Bau,
  BAUS,
  type BauDTO,
  DADOS_DA_RARIDADE,
  GARANTIA_DOS_BAUS,
  indiceDaRaridade,
  MAXIMO_DE_BAUS,
  type OficinaDTO,
  oficinaVazia,
  RARIDADES,
  type Raridade,
  REGRAS_DOS_BAUS,
  type TipoDeBau,
  valeNaGarantia,
  VOLTAS_DA_MAESTRIA,
} from './raridade.js';

/**
 * A oficina: abrir baús (com garantia visível, sem compra com dinheiro), subir
 * a maestria das peças com cartas e créditos, escolher a raridade que corre e
 * somar rodagem correndo. Tudo aqui é conta pura; a sorte vem de fora.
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
interface CartaDoBau {
  categoria: IdDaCategoria;
  peca: RegraDaPeca;
}

export const CARTAS_DO_BAU: readonly CartaDoBau[] = REGRAS_DAS_CATEGORIAS.flatMap(({ id, pecas }) =>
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

/** Uma raridade pela tabela (`valor` de 0 a 1; valor baixo = carta rara). */
export function raridadeDaTabela(chances: Record<Raridade, number>, valor: number): Raridade {
  let acumulado = 0;

  for (const raridade of [...RARIDADES].reverse()) {
    acumulado += chances[raridade];
    if (valor < acumulado) return raridade;
  }

  return 'comum';
}

/**
 * As raridades de um baú inteiro. A garantia conta por baú: se chegou a vez
 * dela e nada tão raro saiu, a última carta sobe até a raridade garantida.
 */
export function sortearCartas(
  garantia: OficinaDTO['garantia'],
  bau: Bau,
  sortear: () => number,
): { raridades: Raridade[]; garantida: Raridade | null; garantia: OficinaDTO['garantia'] } {
  const regra = REGRAS_DOS_BAUS[bau];
  const raridades = Array.from({ length: regra.cartas }, (_, indice) =>
    raridadeDaTabela(indice === 0 ? (regra.primeira ?? regra.chances) : regra.chances, sortear()),
  );
  const maior = () => Math.max(...raridades.map(indiceDaRaridade));
  const vale = valeNaGarantia(bau);
  const contar = {
    epica: garantia.epica + vale,
    lendaria: garantia.lendaria + vale,
    mitica: garantia.mitica + vale,
  };

  let garantida: Raridade | null = null;
  for (const raridade of ['mitica', 'lendaria', 'epica'] as const) {
    if (contar[raridade] >= GARANTIA_DOS_BAUS[raridade] && maior() < indiceDaRaridade(raridade)) {
      raridades[raridades.length - 1] = raridade;
      garantida = raridade;
      break;
    }
  }

  return {
    raridades,
    garantida,
    garantia: {
      ...garantia,
      epica: maior() >= indiceDaRaridade('epica') ? 0 : contar.epica,
      lendaria: maior() >= indiceDaRaridade('lendaria') ? 0 : contar.lendaria,
      mitica: maior() >= indiceDaRaridade('mitica') ? 0 : contar.mitica,
    },
  };
}

export const RESULTADOS_DA_CARTA = ['nova', 'subiu', 'repetida'] as const;

const cartaDePecaSchema = z.object({
  tipo: z.literal('peca'),
  categoria: z.string(),
  peca: z.string(),
  raridade: z.enum(RARIDADES),
  /** nova: a peça entrou no inventário; subiu: a raridade subiu; repetida: virou cartas. */
  resultado: z.enum(RESULTADOS_DA_CARTA),
  /** A raridade que a pessoa tinha antes (null se não tinha a peça). */
  antes: z.enum(RARIDADES).nullable(),
  /** Cartas que a repetida somou na peça. */
  cartas: z.number().int(),
  /** Fragmentos (a repetida de uma peça que já está no nível máximo). */
  fragmentos: z.number().int(),
  /** A carta é nova no álbum. */
  albumNovo: z.boolean(),
  /** A raridade subiu, mas não cabe no teto deste carro guardado: fica a anterior correndo. */
  guardada: z.string().nullable(),
  /** Créditos que ela rendeu na venda automática (sem isto: ficou no inventário). */
  vendida: z.number().int().optional(),
});

export type CartaDePecaDTO = z.infer<typeof cartaDePecaSchema>;

/** Pintura, acabamento ou decalque que saiu do baú (vai para `inventario.colecao`). */
const cartaDeCosmeticoSchema = z.object({
  tipo: z.literal('cosmetico'),
  id: z.string(),
  raridade: z.enum(RARIDADES),
  repetida: z.boolean(),
  fragmentos: z.number().int(),
  /** Saiu como carta bônus, além das cartas do baú. */
  bonus: z.boolean().optional(),
});

/** Projetos de um carro lendário: juntando `de`, eles viram o carro. */
const cartaDeProjetoSchema = z.object({
  tipo: z.literal('projeto'),
  id: z.string(),
  raridade: z.enum(RARIDADES),
  /** O carro que os projetos montam. */
  carro: z.string(),
  quantos: z.number().int(),
  tem: z.number().int(),
  de: z.number().int(),
  /** Com estes projetos, o carro ficou pronto. */
  montou: z.boolean(),
});

/** O carro lendário inteiro. */
const cartaDeCarroSchema = z.object({
  tipo: z.literal('carro'),
  id: z.string(),
  raridade: z.enum(RARIDADES),
});

export const cartaAbertaSchema = z.discriminatedUnion('tipo', [
  cartaDePecaSchema,
  cartaDeCosmeticoSchema,
  cartaDeProjetoSchema,
  cartaDeCarroSchema,
]);

export type CartaAbertaDTO = z.infer<typeof cartaAbertaSchema>;

export const aberturaSchema = z.object({
  bau: z.enum(BAUS),
  cartas: z.array(cartaAbertaSchema),
  /** A raridade que saiu pela garantia (null se saiu tudo por sorte). */
  garantida: z.enum(RARIDADES).nullable(),
});

export type AberturaDTO = z.infer<typeof aberturaSchema>;

/** Põe uma carta sorteada no inventário e diz o que ela virou. */
function receberCarta(
  inventario: InventarioDTO,
  { categoria, peca }: { categoria: IdDaCategoria; peca: RegraDaPeca },
  raridade: Raridade,
): { inventario: InventarioDTO; carta: CartaDePecaDTO } {
  const oficina = oficinaDe(inventario);
  const chave = chaveDaPeca(categoria, peca.id);
  const nivel = inventario.pecas[chave];
  const antes: Raridade | null = nivel === undefined ? null : (oficina.raridades[chave] ?? 'comum');
  const resultado =
    antes === null
      ? 'nova'
      : indiceDaRaridade(raridade) > indiceDaRaridade(antes)
        ? 'subiu'
        : 'repetida';
  const noMaximo = nivel === NIVEL_MAXIMO_DA_PECA;
  const dados = DADOS_DA_RARIDADE[raridade];
  const cartas = resultado === 'repetida' && !noMaximo ? dados.copias : 0;
  const fragmentos = resultado === 'repetida' && noMaximo ? dados.repetida : 0;
  const doAlbum = chaveDoAlbum(categoria, peca.id, raridade);
  const albumNovo = !oficina.album.includes(doAlbum);
  const mudaRaridade = resultado !== 'repetida';

  return {
    inventario: {
      ...inventario,
      pecas: resultado === 'nova' ? { ...inventario.pecas, [chave]: 1 } : inventario.pecas,
      oficina: {
        ...oficina,
        raridades: !mudaRaridade
          ? oficina.raridades
          : raridade === 'comum'
            ? semAChave(oficina.raridades, chave)
            : { ...oficina.raridades, [chave]: raridade },
        emUso: mudaRaridade ? semAChave(oficina.emUso, chave) : oficina.emUso,
        cartas: cartas
          ? { ...oficina.cartas, [chave]: cartasDaPeca(oficina, chave) + cartas }
          : (oficina.cartas ?? {}),
        ganhas: resultado === 'nova' ? [...(oficina.ganhas ?? []), chave] : (oficina.ganhas ?? []),
        fragmentos: oficina.fragmentos + fragmentos,
        album: albumNovo ? [...oficina.album, doAlbum] : oficina.album,
      },
    },
    carta: {
      tipo: 'peca',
      categoria,
      peca: peca.id,
      raridade,
      resultado,
      antes,
      cartas,
      fragmentos,
      albumNovo,
      guardada: null,
    },
  };
}

/** Quantas cartas da peça a pessoa já juntou para o próximo nível. */
export function cartasDaPeca(oficina: OficinaDTO | undefined | null, chave: string) {
  return oficina?.cartas?.[chave] ?? 0;
}

/** A parte das cartas que vem como pintura, acabamento ou adesivo (o resto é peça). */
export const CHANCE_DE_COSMETICO = 0.2;

/**
 * Põe na coleção o cosmético da raridade sorteada (null se não há nenhum dela).
 * O repetido vira fragmentos.
 */
function receberCosmetico(
  inventario: InventarioDTO,
  raridade: Raridade,
  valor: number,
): { inventario: InventarioDTO; carta: CartaAbertaDTO } | null {
  const sorteado = sortearCosmetico(inventario.colecao, raridade, valor);
  if (!sorteado) return null;

  const { cosmetico, repetida } = sorteado;
  const fragmentos = repetida ? DADOS_DA_RARIDADE[raridade].repetida : 0;
  const oficina = oficinaDe(inventario);

  return {
    inventario: {
      ...inventario,
      colecao: { ...ganharCosmetico(inventario.colecao, cosmetico.id) },
      oficina: { ...oficina, fragmentos: oficina.fragmentos + fragmentos },
    },
    carta: { tipo: 'cosmetico', id: cosmetico.id, raridade, repetida, fragmentos },
  };
}

/**
 * Uma carta do baú. A primeira mítica é sempre o tributo ao Senna, e a segunda,
 * o `carroMitico` (o prêmio máximo, quando o modelo dele existe); as outras são peças, com uma parte de cosméticos. `soPeca`: a carta que o baú promete
 * como peça.
 */
function receberSorteada(
  inventario: InventarioDTO,
  raridade: Raridade,
  valor: number,
  soPeca: boolean,
  carroMitico: string | null,
): { inventario: InventarioDTO; carta: CartaAbertaDTO } {
  if (raridade === 'mitica' && !temCosmetico(inventario.colecao, COSMETICO_DO_SENNA)) {
    const senna = receberCosmetico(inventario, raridade, valor);
    if (senna) return senna;
  }
  if (raridade === 'mitica' && carroMitico && !inventario.colecao?.[carroMitico]) {
    return {
      inventario: { ...inventario, colecao: { ...inventario.colecao, [carroMitico]: 1 } },
      carta: { tipo: 'carro', id: carroMitico, raridade },
    };
  }
  if (!soPeca && raridade !== 'mitica' && valor < CHANCE_DE_COSMETICO) {
    const cosmetico = receberCosmetico(inventario, raridade, valor / CHANCE_DE_COSMETICO);
    if (cosmetico) return cosmetico;
  }

  // O resto da sorte escolhe a peça.
  const daPeca =
    soPeca || raridade === 'mitica'
      ? valor
      : Math.max(0, (valor - CHANCE_DE_COSMETICO) / (1 - CHANCE_DE_COSMETICO));
  const indice = Math.min(CARTAS_DO_BAU.length - 1, Math.floor(daPeca * CARTAS_DO_BAU.length));
  return receberCarta(inventario, CARTAS_DO_BAU[indice] as CartaDoBau, raridade);
}

/**
 * Abre um baú: sorteia as raridades pela tabela dele (com as garantias) e uma
 * peça ou um cosmético para cada carta. `sortear` devolve números de 0 a 1; na conta, eles
 * saem do servidor. A carta bônus entra por `abrirBauDaLiga` (carros.ts).
 */
export function abrirBau(
  inventario: InventarioDTO,
  bau: Bau,
  sortear: () => number,
  carroMitico: string | null = null,
): { inventario: InventarioDTO; abertura: AberturaDTO } {
  const oficina = oficinaDe(inventario);
  const { raridades, garantida, garantia } = sortearCartas(oficina.garantia, bau, sortear);
  let novo: InventarioDTO = {
    ...inventario,
    oficina: { ...oficina, garantia, abertos: oficina.abertos + 1 },
  };
  const cartas: CartaAbertaDTO[] = [];

  for (const [indice, raridade] of raridades.entries()) {
    const soPeca = indice === 0 && REGRAS_DOS_BAUS[bau].primeira !== undefined;
    const recebida = receberSorteada(novo, raridade, sortear(), soPeca, carroMitico);
    novo = recebida.inventario;
    cartas.push(recebida.carta);
  }

  return { inventario: novo, abertura: { bau, cartas, garantida } };
}

/** Tira o baú guardado mais antigo (os que abrem na hora). Null sem baú. */
export function tirarBauGuardado(inventario: InventarioDTO): InventarioDTO | null {
  const oficina = oficinaDe(inventario);
  const [primeiro, ...baus] = oficina.baus;

  return primeiro ? { ...inventario, oficina: { ...oficina, baus } } : null;
}

/** Abre o baú guardado mais antigo. Null sem baú. */
export function abrirBauGuardado(inventario: InventarioDTO, sortear: () => number) {
  const semEle = tirarBauGuardado(inventario);
  return semEle && abrirBau(semEle, 'guardado', sortear);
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
  | 'NIVEL_MAXIMO'
  | 'FALTAM_CARTAS'
  | 'CREDITOS_INSUFICIENTES'
  | 'RARIDADE_QUE_NAO_TEM';

/** O que o próximo nível de maestria da peça pede (null sem a peça ou no nível máximo). */
export function pedidoDaMaestria(inventario: InventarioDTO, chave: string) {
  const nivel = inventario.pecas[chave];
  if (nivel === undefined || nivel >= NIVEL_MAXIMO_DA_PECA) return null;

  const oficina = oficinaDe(inventario);
  const cartas = cartasDaPeca(oficina, chave);
  const precisa = CARTAS_DA_MAESTRIA[nivel + 1] ?? 0;
  const faltam = Math.max(0, precisa - cartas);

  return {
    para: nivel + 1,
    cartas,
    precisa,
    faltam,
    creditos: CUSTO_DA_EVOLUCAO[nivel + 1] ?? 0,
    /** Fragmentos que completam as cartas que faltam. */
    fragmentos: faltam * FRAGMENTOS_POR_CARTA,
    completaComFragmentos: faltam > 0 && oficina.fragmentos >= faltam * FRAGMENTOS_POR_CARTA,
  };
}

/**
 * Sobe a maestria da peça: gasta as cartas repetidas e os créditos do nível.
 * Com `comFragmentos`, os fragmentos completam as cartas que faltam. No nível
 * máximo, as cartas que sobraram viram fragmentos.
 */
export function tentarSubirMaestria(
  inventario: InventarioDTO,
  creditos: number,
  chave: string,
  { comFragmentos = false, gratis = false } = {},
): { inventario: InventarioDTO; creditos: number; nivel: number } | { erro: ErroDaOficina } {
  if (!(chave in inventario.pecas)) return { erro: 'NAO_TEM_A_PECA' };

  const pedido = pedidoDaMaestria(inventario, chave);
  if (!pedido) return { erro: 'NIVEL_MAXIMO' };
  if (!gratis && pedido.faltam > 0 && !(comFragmentos && pedido.completaComFragmentos)) {
    return { erro: 'FALTAM_CARTAS' };
  }
  if (!gratis && creditos < pedido.creditos) return { erro: 'CREDITOS_INSUFICIENTES' };

  const oficina = oficinaDe(inventario);
  const sobra = gratis ? pedido.cartas : Math.max(0, pedido.cartas - pedido.precisa);
  const noMaximo = pedido.para >= NIVEL_MAXIMO_DA_PECA;
  const cartas = semAChave(oficina.cartas ?? {}, chave);

  return {
    nivel: pedido.para,
    creditos: creditos - (gratis ? 0 : pedido.creditos),
    inventario: {
      ...inventario,
      pecas: { ...inventario.pecas, [chave]: pedido.para },
      oficina: {
        ...oficina,
        cartas: sobra > 0 && !noMaximo ? { ...cartas, [chave]: sobra } : cartas,
        fragmentos:
          oficina.fragmentos -
          (gratis ? 0 : pedido.fragmentos) +
          (noMaximo ? sobra * FRAGMENTOS_POR_CARTA : 0),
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

/** A peça saiu de um baú (a venda dela não devolve o preço de compra). */
export function saiuDeBau(inventario: InventarioDTO, chave: string) {
  return oficinaDe(inventario).ganhas?.includes(chave) ?? false;
}

/** Na venda, a raridade volta como fragmentos (a rodagem fica; as repetidas viram créditos). */
export function venderNaOficina(inventario: InventarioDTO, chave: string) {
  const oficina = oficinaDe(inventario);
  const raridade = oficina.raridades[chave];
  const fragmentos = raridade ? DADOS_DA_RARIDADE[raridade].repetida : 0;

  return {
    fragmentos,
    oficina: {
      ...oficina,
      raridades: semAChave(oficina.raridades, chave),
      emUso: semAChave(oficina.emUso, chave),
      cartas: semAChave(oficina.cartas ?? {}, chave),
      ganhas: (oficina.ganhas ?? []).filter((item) => item !== chave),
      fragmentos: oficina.fragmentos + fragmentos,
    },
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

/** Soma as voltas da corrida na rodagem das peças pagas do carro que a pessoa tem. */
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

/** O que a corrida rendeu na oficina, para a tela do fim. */
export const oficinaDaCorridaSchema = z.object({
  /** O baú que foi para uma vaga (null: abandonou ou não havia vaga livre). */
  bau: z.enum(BAUS_DE_CORRIDA).nullable(),
  /** Ganhou um baú, mas as 4 vagas estavam cheias. */
  semVaga: z.boolean(),
  maestria: z.array(ganhoDeMaestriaSchema),
  /** Vagas de baú ocupadas depois desta corrida. */
  vagas: z.number().int(),
});

export type OficinaDaCorridaDTO = z.infer<typeof oficinaDaCorridaSchema>;

export const pedidoDaRaridadeSchema = z.object({
  categoria: z.string().max(40),
  peca: z.string().max(40),
  raridade: z.enum(RARIDADES),
});
