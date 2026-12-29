import { CorridaAoVivo } from './corrida-ao-vivo.js';
import type {
  CarroNaTela,
  DecisaoDaVolta,
  EventoAoVivo,
  PedidoDaCorridaAoVivo,
  VoltaDaCorrida,
} from './corrida-formatos.js';
import type { ResultadoDaCorrida } from './corrida.js';

/**
 * Depois da corrida: refazer uma corrida guardada e somar os construtores.
 */

/**
 * Refaz uma corrida ao vivo do começo ao fim (ou até a volta `ate`): a
 * semente, os carros e as decisões de quem jogou (uma por volta, a partir da
 * volta 1). Também serve para mudar a decisão de uma volta que já andou (o
 * boost na hora): refaz com a decisão nova e a corrida segue dali.
 */
export function refazerCorridaAoVivo(
  pedido: PedidoDaCorridaAoVivo,
  jogador: number | null,
  decisoes: readonly (DecisaoDaVolta | null)[],
  ate = pedido.voltas,
) {
  const corrida = new CorridaAoVivo(pedido);
  corrida.largada();
  for (let volta = 1; volta <= ate; volta += 1) {
    const decisao = decisoes[volta - 1];
    corrida.proximaVolta(jogador !== null && decisao ? new Map([[jogador, decisao]]) : new Map());
  }
  return corrida;
}

/**
 * Refaz uma corrida da sala ao vivo (até a volta `ate`): as decisões de todos
 * os jogadores, pelo índice do carro, uma por volta a partir da volta 1.
 */
export function refazerCorridaDaSala(
  pedido: PedidoDaCorridaAoVivo,
  porCarro: readonly (readonly (DecisaoDaVolta | null)[])[],
  ate = pedido.voltas,
) {
  const corrida = new CorridaAoVivo(pedido);
  corrida.largada();
  for (let volta = 1; volta <= ate; volta += 1) {
    const decisoes = new Map<number, DecisaoDaVolta>();
    porCarro.forEach((doCarro, indice) => {
      const decisao = doCarro[volta - 1];
      if (decisao) decisoes.set(indice, decisao);
    });
    corrida.proximaVolta(decisoes);
  }
  return corrida;
}

/** Pontos da corrida de verdade, do 1º ao 10º. */
export const PONTOS_POR_POSICAO = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1] as const;

export interface LinhaDosConstrutores {
  /** O id da equipe (oficiais) ou do carro (usuário). */
  chave: string;
  equipe: string;
  /** Os carros da equipe, pelo índice. */
  carros: number[];
  pontos: number;
}

/**
 * A classificação de construtores da corrida: os pontos dos dois pilotos de
 * cada equipe somados. O carro de um usuário conta como equipe própria.
 */
export function construtoresDaCorrida(
  carros: readonly Pick<CarroNaTela, 'id' | 'equipe' | 'nomeDaEquipe'>[],
  chegada: readonly number[],
  abandonos: ReadonlySet<number> = new Set(),
): LinhaDosConstrutores[] {
  const linhas = new Map<string, LinhaDosConstrutores>();
  // Nas divisões de base vale o nome de verdade da equipe, não o da pintura.
  const nomeDa = (carro: (typeof carros)[number]) => carro.nomeDaEquipe ?? carro.equipe;
  const chaveDe = (carro: (typeof carros)[number]) =>
    carro.id.startsWith('oficial:') ? `equipe:${nomeDa(carro)}` : `carro:${carro.id}`;
  for (const [indice, carro] of carros.entries()) {
    const chave = chaveDe(carro);
    const linha = linhas.get(chave) ?? { chave, equipe: nomeDa(carro), carros: [], pontos: 0 };
    linha.carros.push(indice);
    linhas.set(chave, linha);
  }
  for (const [posicao, indice] of chegada.entries()) {
    if (abandonos.has(indice)) continue;
    const carro = carros[indice];
    if (!carro) continue;
    const chave = chaveDe(carro);
    const linha = linhas.get(chave);
    if (linha) linha.pontos += PONTOS_POR_POSICAO[posicao] ?? 0;
  }
  return [...linhas.values()].sort(
    (a, b) =>
      b.pontos - a.pontos ||
      Math.min(...a.carros.map((i) => chegada.indexOf(i))) -
        Math.min(...b.carros.map((i) => chegada.indexOf(i))),
  );
}

/** Converte uma corrida antiga (simulação de uma vez) para a tela nova. */
export function voltasDaCorridaAntiga(resultado: ResultadoDaCorrida): VoltaDaCorrida[] {
  return Array.from({ length: resultado.voltas + 1 }, (_, volta) => {
    const ordem = resultado.tempos
      .map((linha, indice) => ({ indice, tempo: linha[volta] ?? null }))
      .sort((a, b) => (a.tempo === null ? 1 : b.tempo === null ? -1 : a.tempo - b.tempo))
      .map(({ indice }) => indice);
    return {
      volta,
      chuva: resultado.chuva !== null && volta >= resultado.chuva,
      carros: resultado.tempos.map((linha) => ({
        tempo: linha[volta] ?? null,
        composto: 'medio' as const,
        desgaste: 0,
        bateria: 100,
        boosts: 0,
        motor: 'normal' as const,
        box: null,
        boost: false,
      })),
      ordem,
      eventos: resultado.eventos
        .filter((evento) => evento.volta === volta)
        .map((evento) => ({ ...evento })) as EventoAoVivo[],
    };
  });
}
