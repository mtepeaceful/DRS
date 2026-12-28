import { z } from 'zod';
import {
  CATEGORIAS,
  type Categoria,
  categoriaDaDivisao,
  divisaoDaCategoria,
  nomeDaCategoria,
} from './categorias.js';
import {
  DIVISOES,
  divisaoDosPontos,
  type ModoDaCorrida,
  PONTOS_DA_DERROTA,
  PONTOS_DA_VITORIA,
} from './corrida-da-garagem.js';
import { type Colecao, sortearCosmetico } from './cosmeticos.js';
import type { DivisaoDaCarreira } from './divisoes.js';
import { type Nivel, REGRAS_DAS_EQUIPES } from './garagem.js';
import type { Raridade } from './raridade.js';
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
    projetos,
  } satisfies CarroDoJogo;
}

/** O prêmio máximo do jogo. */
export const CARRO_DO_SENNA = 'carro:senna-mp4-4';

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
  })),
  // Na ordem em que os projetos montam: do mais fácil ao prêmio máximo.
  lendario('Lotus 97T do Senna', 'senna-lotus-97t', 'lendaria', 20),
  lendario('McLaren MP4/8 do Senna', 'senna-mp4-8', 'lendaria', 30),
  lendario('McLaren MP4/6 do Senna', 'senna-mp4-6', 'lendaria', 40),
  lendario('McLaren MP4/4 do Senna', 'senna-mp4-4', 'mitica', 60),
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

export type SituacaoDoCarro =
  | { podeCorrer: true; liga: Categoria }
  | { podeCorrer: false; motivo: 'nao-tem' }
  /** O carro é de um rank que a pessoa ainda não alcançou. */
  | { podeCorrer: false; motivo: 'rank-baixo'; precisa: Rank }
  /** Ela já pode pilotar, mas esta corrida é de outra liga. */
  | { podeCorrer: false; motivo: 'outra-liga'; liga: Categoria };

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

export function situacaoDoCarro(
  carro: CarroDoJogo,
  pessoa: { posse: PosseDeCarros; rank: Rank },
  modo: ModoDaCorrida,
  divisao?: DivisaoDaCarreira,
): SituacaoDoCarro {
  const { posse, rank } = pessoa;
  if (!temCarro(posse, rank, carro)) return { podeCorrer: false, motivo: 'nao-tem' };
  if (!alcanca(rank, carro.rankMinimoParaCorrer)) {
    return { podeCorrer: false, motivo: 'rank-baixo', precisa: carro.rankMinimoParaCorrer };
  }

  const liga = ligaDaCorrida(modo, rank, carro, divisao);
  return liga === carro.categoria
    ? { podeCorrer: true, liga }
    : { podeCorrer: false, motivo: 'outra-liga', liga };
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

/**
 * O carro que corre por você em cada liga (a vaga da garagem). É separado do
 * exposto: quem está no Kart e expõe o carro do Senna continua sendo sorteado
 * com o kart.
 */
export const escaladosSchema = z.partialRecord(z.enum(CATEGORIAS), z.number().int().min(0));

export type EscaladosDTO = z.infer<typeof escaladosSchema>;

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
  pronto: (veiculo: string) => boolean = veiculoPronto,
): CarroDoJogo | null {
  return (
    CARROS.find(
      (carro) =>
        carro.ehLendarioHistorico && pronto(carro.veiculo) && !((colecao?.[carro.id] ?? 0) > 0),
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
  | { tipo: 'projeto'; id: string; carro: string; tem: number; de: number; montou: boolean }
  | { tipo: 'cosmetico'; id: string; raridade: Raridade; repetida: boolean };

/**
 * O bônus de um baú da `liga`. `semProjeto` conta os baús desde o último
 * projeto; `sortear` devolve números de 0 a 1. Cosmético repetido volta com
 * `repetida` e quem abre o baú troca por fragmentos.
 */
export function sortearBonus(
  estado: { colecao: Colecao | null | undefined; semProjeto: number },
  liga: Categoria,
  sortear: () => number,
  pronto: (veiculo: string) => boolean = veiculoPronto,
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

  if (alvo && (semProjeto >= GARANTIA_DO_PROJETO || valor < CHANCE_DO_CARRO + chances.projeto)) {
    const ganho = ganharProjetos(colecao, alvo, 1);
    return {
      bonus: {
        tipo: 'projeto',
        id: idDoProjeto(alvo),
        carro: alvo.id,
        tem: ganho.tem,
        de: alvo.projetos ?? 0,
        montou: ganho.montou,
      },
      colecao: ganho.colecao,
      semProjeto: 0,
    };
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
