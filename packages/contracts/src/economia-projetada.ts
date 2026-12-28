import { premioDaCorrida, type TipoDeCorrida } from './corrida-da-garagem.js';
import {
  CREDITOS_INICIAIS,
  CUSTO_DA_EVOLUCAO,
  NIVEL_MAXIMO_DA_PECA,
  pecaGratis,
  precoDaPeca,
} from './economia.js';
import {
  type Montagem,
  montagemDoEstilo,
  REGRAS_DAS_CATEGORIAS,
  regraDaEquipe,
  regraDaPeca,
} from './garagem.js';
import { BONUS_DA_SEQUENCIA, PREMIO_DA_MISSAO } from './recompensas.js';

/**
 * A conta da economia (T10): quanto tempo um jogador de todo dia leva para
 * comprar a 1ª peça boa, fechar a melhor montagem e levar todas as peças dela
 * ao nível 5. Os testes usam esta conta para segurar as metas.
 */

export interface PerfilDeJogador {
  /** Corridas padrão por dia, por tipo. */
  corridas: Partial<Record<TipoDeCorrida, number>>;
  /** Posição média de chegada com o carro padrão e com a melhor montagem (de 24). */
  posicaoSemPecas: number;
  posicaoComPecas: number;
  /** Créditos das conquistas (ultrapassagens, box rápido...) por dia. */
  conquistas: number;
  /** Missões cumpridas por dia (de 3). */
  missoes: number;
}

/** ~6 corridas padrão por dia (uns 45 min): 3 treinos, 2 GPs da carreira e o desafio da semana. */
export const JOGADOR_DE_TODO_DIA: PerfilDeJogador = {
  corridas: { treino: 3, carreira: 2, semana: 1 },
  posicaoSemPecas: 10,
  posicaoComPecas: 6,
  conquistas: 30,
  missoes: 2,
};

const CARROS_NO_GRID = 24;

/** Os créditos de um dia com o carro em `progresso` (0 = sem peças, 1 = melhor montagem). */
export function rendaDoDia(perfil: PerfilDeJogador, dia: number, progresso: number) {
  const posicao = Math.round(
    perfil.posicaoSemPecas + (perfil.posicaoComPecas - perfil.posicaoSemPecas) * progresso,
  );
  let creditos = 0;
  let feitas = 0;
  for (const [tipo, quantas] of Object.entries(perfil.corridas) as [TipoDeCorrida, number][]) {
    for (let vez = 0; vez < quantas; vez += 1) {
      creditos += premioDaCorrida(tipo, posicao, CARROS_NO_GRID, feitas);
      feitas += 1;
    }
  }
  return (
    creditos +
    perfil.conquistas +
    perfil.missoes * PREMIO_DA_MISSAO.creditos +
    BONUS_DA_SEQUENCIA * Math.min(7, dia)
  );
}

export interface ProjecaoDaEconomia {
  /** Dia em que dá para comprar a peça mais cara da melhor montagem, indo direto nela. */
  primeiraPeca: number;
  /** Dia em que a melhor montagem fica completa. */
  melhorMontagem: number;
  /** Dia em que todas as peças da melhor montagem chegam ao nível 5. */
  evolucaoTotal: number;
  /** Créditos que a melhor montagem custa e que as evoluções dela custam. */
  custoDaMontagem: number;
  custoDasEvolucoes: number;
  /** Renda do 1º dia e de um dia com a melhor montagem. */
  rendaInicial: number;
  rendaFinal: number;
}

/** A melhor montagem (maior nota dentro das regras) da equipe. */
export function melhorMontagem(equipe: string): Montagem {
  const regra = regraDaEquipe(equipe);
  if (!regra) throw new Error(`Equipe desconhecida: ${equipe}`);
  return montagemDoEstilo(regra, 'nota');
}

/**
 * Simula dia a dia: ganha a renda do dia e compra as peças da melhor
 * montagem (a mais barata primeiro), depois evolui uma de cada vez.
 */
export function projecaoDaEconomia(
  equipe = 'mclaren',
  perfil: PerfilDeJogador = JOGADOR_DE_TODO_DIA,
): ProjecaoDaEconomia {
  const montagem = melhorMontagem(equipe);
  const precos = REGRAS_DAS_CATEGORIAS.map(({ id }) => regraDaPeca(montagem, id))
    .filter((peca) => !pecaGratis(peca))
    .map((peca) => precoDaPeca(peca))
    .sort((a, b) => a - b);
  const custoDaMontagem = precos.reduce((a, b) => a + b, 0);
  const porPeca = Object.entries(CUSTO_DA_EVOLUCAO)
    .filter(([nivel]) => Number(nivel) <= NIVEL_MAXIMO_DA_PECA)
    .reduce((soma, [, custo]) => soma + custo, 0);
  const custoDasEvolucoes = porPeca * precos.length;
  const maisCara = precos.at(-1) ?? 0;

  let saldo = CREDITOS_INICIAIS;
  let guardado = CREDITOS_INICIAIS;
  let gasto = 0;
  let primeiraPeca = 0;
  let completa = 0;
  let evolucaoTotal = 0;
  const comprar = [...precos];

  for (let dia = 1; dia <= 365 && evolucaoTotal === 0; dia += 1) {
    const progresso = Math.min(1, gasto / Math.max(1, custoDaMontagem));
    saldo += rendaDoDia(perfil, dia, progresso);
    guardado += rendaDoDia(perfil, dia, 0);
    if (!primeiraPeca && guardado >= maisCara) primeiraPeca = dia;
    while (comprar.length && saldo >= (comprar[0] as number)) {
      const preco = comprar.shift() as number;
      saldo -= preco;
      gasto += preco;
    }
    if (!comprar.length && !completa) completa = dia;
    if (completa && saldo >= custoDasEvolucoes - (gasto - custoDaMontagem)) {
      evolucaoTotal = dia;
    } else if (completa) {
      // O que sobra vai para as evoluções.
      gasto += saldo;
      saldo = 0;
    }
  }

  return {
    primeiraPeca,
    melhorMontagem: completa,
    evolucaoTotal,
    custoDaMontagem,
    custoDasEvolucoes,
    rendaInicial: rendaDoDia(perfil, 1, 0),
    rendaFinal: rendaDoDia(perfil, 7, 1),
  };
}
