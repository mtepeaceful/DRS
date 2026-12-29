import { CALENDARIO_DE_2027 } from './calendario-2027.js';
import {
  CATEGORIAS,
  type Categoria,
  categoriaDaDivisao,
  divisaoDaCategoria,
  nomeDaCategoria,
} from './categorias.js';
import type { ModoDaCorrida } from './corrida-da-garagem.js';
import { DIVISOES, divisaoDosPontos, PONTOS_DA_DERROTA, PONTOS_DA_VITORIA } from './ranking.js';
import { type Colecao, sortearCosmetico } from './cosmeticos.js';
import type { DivisaoDaCarreira } from './divisoes.js';
import { type InventarioDTO, problemaNoInventario } from './economia.js';
import {
  ANO_PADRAO,
  type CarroMontadoDTO,
  fichaDoCarro,
  type GaragemDoUsuarioDTO,
  type Nivel,
  REGRAS_DAS_EQUIPES,
} from './garagem.js';
import { abrirBau, type AberturaDTO, type CartaAbertaDTO, oficinaDe } from './oficina.js';
import { type Bau, DADOS_DA_RARIDADE, type Raridade } from './raridade.js';
import { veiculoPronto } from './veiculos.js';

/**
 * Os carros que a pessoa coleciona, do Kart à F1, e a regra de quem corre com
 * o quê: ganhou, expõe na hora; para pilotar, precisa do rank do carro; e
 * corrida valendo é só com carro da liga. O corpo do carro (medidas, rodas,
 * câmera) fica em veiculos.ts; aqui só entra o id dele.
 */

type Idioma = 'pt' | 'en';

/** O rank do jogador é a categoria da liga em que ele está. */
export type Rank = Categoria;

export interface CarroDoJogo {
  /** O id na coleção: `carro:nome`. */
  id: string;
  nome: string;
  /** O chassi em veiculos.ts (vários carros usam o mesmo). */
  veiculo: string;
  categoria: Categoria;
  rankMinimoParaCorrer: Rank;
  podeExporNoPerfil: boolean;
  ehLendarioHistorico: boolean;
  raridade: Raridade;
  /** Força da base (1 a 3), a mesma régua das equipes de 2026. */
  tecnologia: Nivel;
  /** liga: vem de graça ao chegar na liga; base: liberado na garagem; bau: só em baú ou evento. */
  origem: 'liga' | 'base' | 'bau';
  /** A equipe em `inventario.bases` (carros de 2026). */
  equipe?: string;
  /** A equipe de 2026 que dá as regras de peças e a força (vai em `base` do carro guardado). */
  regra: string;
  /** Quantos projetos montam o carro (só os lendários). */
  projetos?: number;
}

function carroDaLiga(categoria: Exclude<Categoria, 'F1'>): CarroDoJogo {
  const divisao = divisaoDaCategoria(categoria);
  return {
    id: `carro:${divisao}-padrao`,
    nome: `${nomeDaCategoria(categoria)} da escola`,
    veiculo: `${divisao}-padrao`,
    categoria,
    rankMinimoParaCorrer: categoria,
    podeExporNoPerfil: true,
    ehLendarioHistorico: false,
    raridade: 'comum',
    tecnologia: 1,
    origem: 'liga',
    regra: 'cadillac',
  };
}

/** O lendário iguala a melhor base de 2026 e nunca passa dela: é mais bonito, não mais rápido. */
function lendario(nome: string, veiculo: string, raridade: Raridade, projetos: number) {
  return {
    id: `carro:${veiculo}`,
    nome,
    veiculo,
    categoria: 'F1',
    rankMinimoParaCorrer: 'F1',
    podeExporNoPerfil: true,
    ehLendarioHistorico: true,
    raridade,
    tecnologia: 3,
    origem: 'bau',
    regra: 'mclaren',
    projetos,
  } satisfies CarroDoJogo;
}

/** Carro de outra temporada: sai inteiro do baú, com a força de uma base média. */
function historico(nome: string, veiculo: string): CarroDoJogo {
  return {
    id: `carro:${veiculo}`,
    nome,
    veiculo,
    categoria: 'F1',
    rankMinimoParaCorrer: 'F1',
    podeExporNoPerfil: true,
    ehLendarioHistorico: false,
    raridade: 'epica',
    tecnologia: 2,
    origem: 'bau',
    regra: 'williams',
  };
}

/** O prêmio máximo do jogo. */
export const CARRO_DO_SENNA = 'carro:senna-mp4-5';

export const CARROS: readonly CarroDoJogo[] = [
  carroDaLiga('KART'),
  carroDaLiga('F4'),
  carroDaLiga('F3'),
  carroDaLiga('F2'),
  ...REGRAS_DAS_EQUIPES.map(({ id, tecnologia }): CarroDoJogo => ({
    id: `carro:f1-2026-${id}`,
    nome: `F1 2026 ${id}`,
    veiculo: 'f1-2026',
    categoria: 'F1',
    rankMinimoParaCorrer: 'F1',
    podeExporNoPerfil: true,
    ehLendarioHistorico: false,
    raridade: 'comum',
    tecnologia,
    origem: 'base',
    equipe: id,
    regra: id,
  })),
  // Na ordem em que os projetos montam: do mais fácil ao prêmio máximo.
  lendario('Lotus 98T do Senna', 'senna-lotus-98t', 'lendaria', 25),
  lendario('Williams FW16 do Senna', 'senna-fw16', 'lendaria', 35),
  lendario('McLaren MP4/4 do Senna', 'senna-mp4-4', 'lendaria', 45),
  lendario('McLaren MP4/5 do Senna', 'senna-mp4-5', 'mitica', 60),
  historico('McLaren MCL39 (2025)', 'historico-mcl39'),
  historico('Red Bull RB19 (2023)', 'historico-rb19'),
  historico('Aston Martin AMR23 (2023)', 'historico-amr23'),
  historico('Alpine A523 (2023)', 'historico-a523'),
  historico('McLaren MCL35M (2021)', 'historico-mcl35m'),
  historico('Ferrari SF90 (2019)', 'historico-sf90'),
  historico('Red Bull RB9 (2013)', 'historico-rb9'),
  historico('Ferrari F138 (2013)', 'historico-f138'),
  historico('Mercedes W04 (2013)', 'historico-w04'),
  historico('McLaren MP4-28 (2013)', 'historico-mp4-28'),
  historico('Lotus E21 (2013)', 'historico-e21'),
  historico('Williams FW35 (2013)', 'historico-fw35'),
  historico('Force India VJM06 (2013)', 'historico-vjm06'),
  historico('Sauber C32 (2013)', 'historico-c32'),
  historico('Toro Rosso STR8 (2013)', 'historico-str8'),
  historico('Caterham CT03 (2013)', 'historico-ct03'),
  historico('Marussia MR02 (2013)', 'historico-mr02'),
];

const POR_ID = new Map(CARROS.map((carro) => [carro.id, carro]));

export function carroPorId(id: string): CarroDoJogo | null {
  return POR_ID.get(id) ?? null;
}

/* ---------------------------------- Posse ---------------------------------- */

/** O pedaço do inventário que diz quais carros são da pessoa. */
export interface PosseDeCarros {
  bases: readonly string[];
  colecao?: Colecao | null | undefined;
}

function alcanca(rank: Rank, minimo: Rank) {
  return CATEGORIAS.indexOf(rank) >= CATEGORIAS.indexOf(minimo);
}

export function temCarro(posse: PosseDeCarros, rank: Rank, carro: CarroDoJogo) {
  if ((posse.colecao?.[carro.id] ?? 0) > 0) return true;
  if (carro.origem === 'liga') return alcanca(rank, carro.categoria);
  return carro.equipe !== undefined && posse.bases.includes(carro.equipe);
}

/** Expor não olha o rank: ganhou, mostra. */
export function podeExpor(posse: PosseDeCarros, rank: Rank, carro: CarroDoJogo) {
  return carro.podeExporNoPerfil && temCarro(posse, rank, carro);
}

/* ------------------------------ Quem pode correr ----------------------------- */

type Pronto = (veiculo: string) => boolean;

/**
 * A categoria dos carros que vão para a pista numa liga. A trava por categoria
 * liga sozinha quando o carro da liga ganha modelo 3D; até lá, a liga corre com
 * os F1 de 2026.
 */
export function categoriaNaPista(liga: Categoria, pronto: Pronto = veiculoPronto): Categoria {
  return liga === 'F1' || pronto(`${divisaoDaCategoria(liga)}-padrao`) ? liga : 'F1';
}

export type SituacaoDoCarro =
  | { podeCorrer: true; liga: Categoria }
  | { podeCorrer: false; motivo: 'nao-tem' }
  /** O carro é de um rank que a pessoa ainda não alcançou. */
  | { podeCorrer: false; motivo: 'rank-baixo'; precisa: Rank }
  /** Ela já pode pilotar, mas esta corrida é de outra liga. */
  | { podeCorrer: false; motivo: 'outra-liga'; liga: Categoria };

/** O rank deixa pilotar o carro (os F1 de 2026 abrem nas ligas ainda sem carro próprio). */
function podePilotar(carro: CarroDoJogo, rank: Rank, pronto: Pronto) {
  return (
    alcanca(rank, carro.rankMinimoParaCorrer) ||
    (carro.origem === 'base' && categoriaNaPista(rank, pronto) === carro.categoria)
  );
}

/**
 * A liga da corrida. Valendo e desafio da semana: a do rank. Carreira: a
 * divisão escolhida. Treino e amigo: a do próprio carro (o grid vai junto).
 */
export function ligaDaCorrida(
  modo: ModoDaCorrida,
  rank: Rank,
  carro: CarroDoJogo,
  divisao?: DivisaoDaCarreira,
): Categoria {
  if (modo === 'valendo' || modo === 'semana') return rank;
  if (modo === 'carreira') return divisao ? categoriaDaDivisao(divisao) : rank;
  return carro.categoria;
}

/** Se o carro (que a pessoa tem) corre neste modo. */
export function situacaoNaPista(
  carro: CarroDoJogo,
  rank: Rank,
  modo: ModoDaCorrida,
  { divisao, pronto = veiculoPronto }: { divisao?: DivisaoDaCarreira; pronto?: Pronto } = {},
): SituacaoDoCarro {
  if (!podePilotar(carro, rank, pronto)) {
    return { podeCorrer: false, motivo: 'rank-baixo', precisa: carro.rankMinimoParaCorrer };
  }

  const liga = ligaDaCorrida(modo, rank, carro, divisao);
  return categoriaNaPista(liga, pronto) === carro.categoria
    ? { podeCorrer: true, liga }
    : { podeCorrer: false, motivo: 'outra-liga', liga };
}

export function situacaoDoCarro(
  carro: CarroDoJogo,
  pessoa: { posse: PosseDeCarros; rank: Rank },
  modo: ModoDaCorrida,
  opcoes: { divisao?: DivisaoDaCarreira; pronto?: Pronto } = {},
): SituacaoDoCarro {
  return temCarro(pessoa.posse, pessoa.rank, carro)
    ? situacaoNaPista(carro, pessoa.rank, modo, opcoes)
    : { podeCorrer: false, motivo: 'nao-tem' };
}

/** A frase curta do cartão do carro: sempre diz o que dá para fazer agora. */
export function avisoDoCarro(situacao: SituacaoDoCarro, idioma: Idioma = 'pt') {
  const pt = idioma === 'pt';
  if (situacao.podeCorrer) return pt ? 'Pronto para correr!' : 'Ready to race!';

  switch (situacao.motivo) {
    case 'nao-tem':
      return pt ? 'Abra baús para ganhar este carro!' : 'Open chests to win this car!';
    case 'rank-baixo': {
      const rank = nomeDaCategoria(situacao.precisa, idioma);
      return pt
        ? `Exponha no perfil agora — alcance o Rank ${rank} para pilotar!`
        : `Show it on your profile now — reach ${rank} Rank to drive it!`;
    }
    case 'outra-liga': {
      const liga = nomeDaCategoria(situacao.liga, idioma);
      return pt
        ? `Esta corrida é de ${liga}. Use este carro no treino ou contra um amigo!`
        : `This is a ${liga} race. Use this car in practice or against a friend!`;
    }
  }
}

/** Dois carros podem dividir a pista: só da mesma categoria. */
export function mesmaLiga(a: CarroDoJogo, b: CarroDoJogo) {
  return a.categoria === b.categoria;
}

/* ------------------------------ Carro na garagem ----------------------------- */

/** De que carro é um carro guardado numa vaga. */
export function carroDoMontado({ carro, base }: Pick<CarroMontadoDTO, 'carro' | 'base'>) {
  return carroPorId(carro ?? `carro:f1-2026-${base.equipe}`);
}

/** O carro da coleção como entra numa vaga, sem peças. */
export function montarDaColecao({ id, nome, regra }: CarroDoJogo): CarroMontadoDTO {
  return {
    versao: 1,
    nome,
    carro: id,
    base: { ano: ANO_PADRAO, equipe: regra },
    pecas: {},
    pintura: null,
    volante: null,
  };
}

/** O carro guardado respeita a coleção: existe e usa a regra (e a força) dele. */
export function colecaoValida(carro: CarroMontadoDTO) {
  return !carro.carro || carroPorId(carro.carro)?.regra === carro.base.equipe;
}

/**
 * O carro que corre por alguém numa liga: o escalado; sem um que valha, o
 * exposto, o primeiro da garagem que pode correr e, por fim, o carro da liga.
 */
export function carroEscalado(
  { vagas, exposto, escalados }: GaragemDoUsuarioDTO,
  rank: Rank,
  { liga = rank, pronto = veiculoPronto }: { liga?: Categoria; pronto?: Pronto } = {},
): CarroMontadoDTO | null {
  const divisao = divisaoDaCategoria(liga);
  const serve = (carro: CarroMontadoDTO | null | undefined): carro is CarroMontadoDTO => {
    const doJogo = carro && carroDoMontado(carro);
    return Boolean(
      doJogo && situacaoNaPista(doJogo, rank, 'carreira', { divisao, pronto }).podeCorrer,
    );
  };
  const guardado = [vagas[escalados?.[liga] ?? -1], vagas[exposto ?? -1], ...vagas].find(serve);
  if (guardado) return guardado;

  const daLiga = CARROS.find(({ origem, categoria }) => origem === 'liga' && categoria === liga);
  return daLiga && pronto(daLiga.veiculo) ? montarDaColecao(daLiga) : null;
}

export type QuemCorre =
  { carro: CarroMontadoDTO } | { carro: null; motivo: 'rank-baixo'; situacao: SituacaoDoCarro };

/**
 * O F1 de quem chegou a uma liga de F1 sem ter um: sai grátis e sem peças, como o
 * Kart da escola, para ninguém ficar sem correr. É de uma equipe que a pessoa já tem
 * liberada ou, sem nenhuma, da mais simples.
 */
function f1DaEscola(inventario?: InventarioDTO): CarroMontadoDTO {
  return {
    versao: 1,
    nome: 'F1 da escola',
    base: { ano: ANO_PADRAO, equipe: inventario?.bases[0] ?? 'cadillac' },
    pecas: {},
    pintura: null,
    volante: null,
  };
}

/**
 * O carro que vai para a pista quando a pessoa escolhe o da vaga. O servidor e
 * a tela usam a mesma conta: carro de baú de rank mais alto não corre; carro de
 * outra liga dá lugar ao escalado. `categoria`: a do carro do amigo, no link.
 */
export function quemCorre(
  garagem: GaragemDoUsuarioDTO,
  vaga: number,
  rank: Rank,
  modo: ModoDaCorrida,
  {
    divisao,
    categoria,
    inventario,
    livre = false,
    pronto = veiculoPronto,
  }: {
    divisao?: DivisaoDaCarreira;
    categoria?: Categoria;
    inventario?: InventarioDTO;
    /** O god mode da conta está ligado. */
    livre?: boolean | undefined;
    pronto?: Pronto;
  } = {},
): QuemCorre {
  const carro = garagem.vagas[vaga] ?? null;
  const doJogo = carro && carroDoMontado(carro);
  const liga = categoria ?? (modo === 'carreira' && divisao ? categoriaDaDivisao(divisao) : rank);
  // Vaga vazia não impede de correr: vai o carro da liga (o Kart da escola, no começo).
  const daLiga = carroEscalado(garagem, rank, { liga, pronto }) ?? f1DaEscola(inventario);
  if (!carro) return { carro: daLiga };
  // O god mode corre com o que quiser, onde quiser.
  if (!doJogo || carro.godMode || livre) return { carro };

  const situacao = situacaoNaPista(doJogo, rank, modo, { ...(divisao ? { divisao } : {}), pronto });
  if (!situacao.podeCorrer && situacao.motivo === 'rank-baixo' && doJogo.origem === 'bau') {
    return { carro: null, motivo: 'rank-baixo', situacao };
  }
  if (situacao.podeCorrer && (!categoria || doJogo.categoria === categoria)) return { carro };

  if (garagem.vagas.includes(daLiga)) return { carro: daLiga };

  // O carro da liga que ainda não está numa vaga leva a pintura, o capacete e as peças do escolhido
  // (as peças, se couberem), mas o nome é o dele: a tela diz qual carro corre.
  const { pintura, decalques, capacete, volante, pecas, acerto } = carro;
  const seu = {
    ...daLiga,
    pintura,
    volante,
    ...(decalques ? { decalques } : {}),
    ...(capacete ? { capacete } : {}),
  };
  const comPecas = { ...seu, pecas, ...(acerto ? { acerto } : {}) };
  const cabe = inventario
    ? !problemaNoInventario(comPecas, inventario)
    : fichaDoCarro(comPecas) !== null;
  return { carro: cabe ? comPecas : seu };
}

/** Os carros da coleção que já têm modelo 3D: só eles aparecem para a pessoa. */
export function carrosDaColecao(pronto: Pronto = veiculoPronto) {
  return CARROS.filter(({ origem, veiculo }) => origem !== 'base' && pronto(veiculo));
}

/** O nome do carro na tela ("Lotus 98T do Senna", "Senna's Lotus 98T"). */
export function nomeDoCarro({ nome }: CarroDoJogo, idioma: Idioma = 'pt') {
  return idioma === 'en' ? nome.replace(/^(.*) do Senna$/, "Senna's $1") : nome;
}

/** Põe na coleção o carro de cada liga já alcançada (os que têm modelo). */
export function comCarrosDaLiga(
  inventario: InventarioDTO,
  rank: Rank,
  pronto: Pronto = veiculoPronto,
): InventarioDTO {
  const novos = CARROS.filter(
    ({ id, origem, categoria, veiculo }) =>
      origem === 'liga' && alcanca(rank, categoria) && pronto(veiculo) && !inventario.colecao?.[id],
  );
  return novos.length === 0
    ? inventario
    : {
        ...inventario,
        colecao: { ...inventario.colecao, ...Object.fromEntries(novos.map(({ id }) => [id, 1])) },
      };
}

/* ----------------------------------- Rank ----------------------------------- */

/** Um rank só: os pontos dizem a liga. */
export function rankDosPontos(pontos: number): Rank {
  return categoriaDaDivisao(divisaoDosPontos(pontos).id);
}

/** Os pontos em que a liga começa. */
export function pisoDaLiga(rank: Rank) {
  return DIVISOES.find(({ id }) => id === divisaoDaCategoria(rank))?.minimo ?? 0;
}

/** Os pontos depois de uma corrida valendo: derrota tira pontos, mas nunca derruba de liga. */
export function pontosDepoisDaCorrida(pontos: number, venceu: boolean, contraPiloto = false) {
  // Sem gente na liga, entra um piloto do computador valendo metade.
  const parte = contraPiloto ? 0.5 : 1;
  const novos = pontos + parte * (venceu ? PONTOS_DA_VITORIA : -PONTOS_DA_DERROTA);
  return Math.max(pisoDaLiga(rankDosPontos(pontos)), novos);
}

/**
 * Os pontos de quem subiu pela carreira: entra no começo da liga nova. Também
 * junta as duas escadas de quem já joga (fica com a mais alta).
 */
export function pontosComACarreira(pontos: number, divisao: DivisaoDaCarreira) {
  return Math.max(pontos, pisoDaLiga(categoriaDaDivisao(divisao)));
}

/* ------------------------------ Bônus dos baús ------------------------------ */

/**
 * O bônus é uma segunda carta que às vezes sai junto da peça. As chances e
 * garantias do baú não mudam; só o bônus melhora com a liga.
 */
export const BONUS_DO_BAU: Record<Categoria, { cosmetico: number; projeto: number }> = {
  KART: { cosmetico: 0.25, projeto: 0.1 },
  F4: { cosmetico: 0.28, projeto: 0.12 },
  F3: { cosmetico: 0.3, projeto: 0.14 },
  F2: { cosmetico: 0.33, projeto: 0.16 },
  F1: { cosmetico: 0.35, projeto: 0.2 },
};

/** Sorte grande, em qualquer liga: o carro lendário inteiro. */
export const CHANCE_DO_CARRO = 0.005;

/** Um carro de outra temporada que a pessoa ainda não tem, inteiro. */
export const CHANCE_DO_HISTORICO = 0.03;

/** A cada tantos baús, pelo menos um projeto. */
export const GARANTIA_DO_PROJETO = 10;

const RARIDADE_DO_COSMETICO: readonly (readonly [Raridade, number])[] = [
  ['lendaria', 0.04],
  ['epica', 0.14],
  ['rara', 0.32],
  ['comum', 0.5],
];

/** O id dos projetos de um carro na coleção: `projeto:nome`. */
export function idDoProjeto(carro: CarroDoJogo) {
  return carro.id.replace(/^carro:/, 'projeto:');
}

/** O lendário que os projetos estão montando agora (null: tem todos, ou nenhum está pronto). */
export function lendarioDaVez(
  colecao: Colecao | null | undefined,
  pronto: Pronto = veiculoPronto,
): CarroDoJogo | null {
  return (
    CARROS.find(
      (carro) =>
        carro.projetos !== undefined && pronto(carro.veiculo) && !((colecao?.[carro.id] ?? 0) > 0),
    ) ?? null
  );
}

/** Soma projetos; ao completar, eles viram o carro e o que sobra se guarda. */
export function ganharProjetos(
  colecao: Colecao | null | undefined,
  carro: CarroDoJogo,
  quantos: number,
): { colecao: Colecao; tem: number; montou: boolean } {
  const id = idDoProjeto(carro);
  const total = (colecao?.[id] ?? 0) + quantos;
  const preciso = carro.projetos ?? Infinity;

  if (total < preciso || (colecao?.[carro.id] ?? 0) > 0) {
    return { colecao: { ...colecao, [id]: total }, tem: total, montou: false };
  }
  return {
    colecao: { ...colecao, [id]: total - preciso, [carro.id]: 1 },
    tem: preciso,
    montou: true,
  };
}

export type BonusDoBau =
  | { tipo: 'carro'; id: string }
  | {
      tipo: 'projeto';
      id: string;
      carro: string;
      quantos: number;
      tem: number;
      de: number;
      montou: boolean;
    }
  | { tipo: 'cosmetico'; id: string; raridade: Raridade; repetida: boolean };

/**
 * O bônus de um baú da `liga`. `semProjeto` conta os baús desde o último
 * projeto; `sortear` devolve números de 0 a 1. Cosmético repetido volta com
 * `repetida` e quem abre o baú troca por fragmentos. `deEvento`: projetos que
 * este baú dá com certeza, por causa da data.
 */
export function sortearBonus(
  estado: { colecao: Colecao | null | undefined; semProjeto: number },
  liga: Categoria,
  sortear: () => number,
  pronto: Pronto = veiculoPronto,
  deEvento = 0,
): { bonus: BonusDoBau | null; colecao: Colecao; semProjeto: number } {
  const colecao = estado.colecao ?? {};
  const alvo = lendarioDaVez(colecao, pronto);
  const chances = BONUS_DO_BAU[liga];
  const valor = sortear();
  const semProjeto = alvo ? estado.semProjeto + 1 : 0;

  if (alvo && valor < CHANCE_DO_CARRO) {
    return {
      bonus: { tipo: 'carro', id: alvo.id },
      colecao: { ...colecao, [alvo.id]: 1 },
      semProjeto,
    };
  }

  const saiuProjeto =
    deEvento > 0 || semProjeto >= GARANTIA_DO_PROJETO || valor < CHANCE_DO_CARRO + chances.projeto;
  if (alvo && saiuProjeto) {
    const quantos = Math.max(1, deEvento);
    const ganho = ganharProjetos(colecao, alvo, quantos);
    return {
      bonus: {
        tipo: 'projeto',
        id: idDoProjeto(alvo),
        carro: alvo.id,
        quantos,
        tem: ganho.tem,
        de: alvo.projetos ?? 0,
        montou: ganho.montou,
      },
      colecao: ganho.colecao,
      semProjeto: 0,
    };
  }

  const historicos = CARROS.filter(
    ({ id, origem, projetos, veiculo }) =>
      origem === 'bau' && !projetos && pronto(veiculo) && !((colecao[id] ?? 0) > 0),
  );
  // Logo abaixo da faixa dos cosméticos, para não mudar a chance de nada.
  const doHistorico = 1 - chances.cosmetico - CHANCE_DO_HISTORICO;
  if (historicos.length > 0 && valor >= doHistorico && valor < doHistorico + CHANCE_DO_HISTORICO) {
    const { id } = historicos[Math.floor(sortear() * historicos.length)] as CarroDoJogo;
    return { bonus: { tipo: 'carro', id }, colecao: { ...colecao, [id]: 1 }, semProjeto };
  }

  if (valor >= 1 - chances.cosmetico) {
    const raridade = raridadeDoCosmetico(sortear());
    const saiu = sortearCosmetico(colecao, raridade, sortear());
    if (saiu) {
      const { id } = saiu.cosmetico;
      return {
        bonus: { tipo: 'cosmetico', id, raridade, repetida: saiu.repetida },
        colecao: saiu.repetida ? colecao : { ...colecao, [id]: 1 },
        semProjeto,
      };
    }
  }

  return { bonus: null, colecao, semProjeto };
}

function raridadeDoCosmetico(valor: number): Raridade {
  let acumulado = 0;
  for (const [raridade, chance] of RARIDADE_DO_COSMETICO) {
    acumulado += chance;
    if (valor < acumulado) return raridade;
  }
  return 'comum';
}

/** Projetos a mais no baú grátis dos dias do Senna. */
export const PROJETOS_DO_EVENTO = 3;

/** O aniversário dele, o dia 1º de maio e a corrida em Interlagos. */
export function projetosDoEvento(dia: string) {
  const noAno = dia.slice(5);
  const emInterlagos = CALENDARIO_DE_2027.some(
    ({ circuitoId, inicio }) => circuitoId === 'interlagos' && inicio?.slice(0, 10) === dia,
  );
  return noAno === '03-21' || noAno === '05-01' || emInterlagos ? PROJETOS_DO_EVENTO : 0;
}

function cartaDoBonus(bonus: BonusDoBau): CartaAbertaDTO {
  if (bonus.tipo === 'cosmetico') {
    const fragmentos = bonus.repetida ? DADOS_DA_RARIDADE[bonus.raridade].repetida : 0;
    return { ...bonus, fragmentos, bonus: true };
  }
  const carro = carroPorId(bonus.tipo === 'carro' ? bonus.id : bonus.carro);
  return { ...bonus, raridade: carro?.raridade ?? 'lendaria' };
}

/** Abre um baú com a carta bônus da liga e a segunda mítica valendo o prêmio máximo. */
export function abrirBauDaLiga(
  inventario: InventarioDTO,
  bau: Bau,
  sortear: () => number,
  {
    liga,
    deEvento = 0,
    pronto = veiculoPronto,
  }: { liga: Categoria; deEvento?: number; pronto?: Pronto },
): { inventario: InventarioDTO; abertura: AberturaDTO } {
  const mitico = carroPorId(CARRO_DO_SENNA);
  const aberto = abrirBau(
    inventario,
    bau,
    sortear,
    mitico && pronto(mitico.veiculo) ? mitico.id : null,
  );
  const oficina = oficinaDe(aberto.inventario);
  const { bonus, colecao, semProjeto } = sortearBonus(
    { colecao: aberto.inventario.colecao, semProjeto: oficina.garantia.projeto ?? 0 },
    liga,
    sortear,
    pronto,
    deEvento,
  );
  const carta = bonus && cartaDoBonus(bonus);

  return {
    inventario: {
      ...aberto.inventario,
      ...(bonus ? { colecao } : {}),
      oficina: {
        ...oficina,
        fragmentos: oficina.fragmentos + (carta?.tipo === 'cosmetico' ? carta.fragmentos : 0),
        garantia: { ...oficina.garantia, projeto: semProjeto },
      },
    },
    abertura: carta
      ? { ...aberto.abertura, cartas: [...aberto.abertura.cartas, carta] }
      : aberto.abertura,
  };
}
