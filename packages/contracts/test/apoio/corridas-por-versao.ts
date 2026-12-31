import {
  type Atributo,
  ATRIBUTOS_DO_CARRO,
  carrosOficiais,
  circuitoDaCorrida,
  criarStats,
  type DecisaoDaVolta,
  type EscolhaDeClima,
  ESTRATEGIA_PADRAO,
  gridDeReserva,
  montagemPadrao,
  type PedidoDaCorridaAoVivo,
  paraLargada,
  refazerCorridaAoVivo,
  refazerCorridaDaSala,
  resolverPiloto,
} from '../../src/index.js';
import { hash } from './hash.js';

/**
 * As versões com o motor realista. Cada número é o da corrida sozinha; a sala
 * usa o seguinte (13, 15…) com as mesmas regras. Versão nova entra aqui.
 */
export const VERSOES_REALISTAS = [12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34] as const;

const VOLTAS = 15;

/** As mesmas regras por versão de quando a API refaz uma corrida guardada. */
export function regrasDaVersao(versao: number): Partial<PedidoDaCorridaAoVivo> {
  return {
    incidentes: true,
    boostQueRecarrega: true,
    bandeirasPeloRegulamento: true,
    regras2026: true,
    realista: true,
    asaAtiva: versao >= 14,
    pecasComCusto: versao >= 16,
    desgasteDasPecas: versao >= 18,
    overtakeNaHora: versao >= 20,
    overtakeNaPista: versao >= 22,
    tempoReal: versao >= 24,
    errosNaPista: versao >= 26,
    defesaAutomatica: versao >= 28,
    overtakeDaquiParaFrente: versao >= 28,
    chuvaQuePara: versao >= 30,
    pitCompleto: versao >= 32,
    combustivel: versao >= 34,
  };
}

/** Pista seca, chuva leve, chuva forte e chuva que começa no meio (e para, na versão 30). */
const CENARIOS: readonly { pista: string; semente: number; clima: EscolhaDeClima }[] = [
  { pista: 'monza', semente: 1, clima: 'seco' },
  { pista: 'monaco', semente: 7, clima: 'leve' },
  { pista: 'interlagos', semente: 42, clima: 'forte' },
  { pista: 'spa', semente: 4, clima: 'pista' },
];

const NOTAS = { monza: 73, monaco: 68, interlagos: 80, spa: 73 } as Record<string, number>;

/** Quem joga: usa box, conserto, porcas, boost, DRS, Overtake e defesa. */
function decisoes(desvio: number): DecisaoDaVolta[] {
  return Array.from({ length: VOLTAS }, (_, indice) => {
    const v = indice + desvio;
    return {
      box: v === 8 ? 'duro' : v === 12 ? 'intermediario' : null,
      motor: v % 3 === 0 ? 'ataque' : v % 3 === 1 ? 'normal' : 'economico',
      boost: v % 2 === 0,
      drs: v > 3 ? 0.8 : null,
      ataque: v % 2 ? 'dentro' : 'fora',
      overtakeEm: 5 + v,
      ...(v % 2 ? { defesa: v % 4 === 1 ? 'dentro' : 'fora', defesaEm: 10 } : {}),
      ...(v === 8 ? { parada: { toques: [0, 0.05, -0.04, null] }, conserto: true } : {}),
    } satisfies DecisaoDaVolta;
  });
}

function existe<T>(valor: T | null | undefined): T {
  if (valor === null || valor === undefined) throw new Error('dados de teste');
  return valor;
}

/** Refaz as corridas de uma versão: o hash de cada uma, por pista e jeito de jogar. */
export function corridasDaVersao(versao: number) {
  const saida: Record<string, string> = {};
  for (const { pista, semente, clima } of CENARIOS) {
    const circuito = existe(circuitoDaCorrida(pista));
    const jogador = (id: string) =>
      paraLargada(
        {
          id,
          nome: 'mclaren',
          equipe: 'mclaren',
          atributos: Object.fromEntries(
            ATRIBUTOS_DO_CARRO.map((item) => [item, existe(NOTAS[pista])]),
          ) as Record<Atributo, number>,
          montagem: montagemPadrao(),
          estrategia: ESTRATEGIA_PADRAO,
        },
        'medio',
        'normal',
      );
    const oficiais = carrosOficiais(gridDeReserva(), circuito, semente, 'seco', 1);
    const pedido = { semente, circuito, voltas: VOLTAS, clima, ...regrasDaVersao(versao) };
    const sozinho = {
      ...pedido,
      carros: [jogador('voce'), ...oficiais],
      ...(versao >= 28 ? { jogadores: [0] } : {}),
    };
    // A sala leva junto o que veio depois: luzes, grid da classificação, pneus guardados e
    // o piloto com atributos.
    const [primeiro, segundo] = [jogador('voce'), jogador('amigo')];
    const carros = [
      versao >= 30
        ? { ...primeiro, modificadores: resolverPiloto(criarStats(() => 64)) }
        : primeiro,
      segundo,
      ...oficiais,
    ];
    const sala = {
      ...pedido,
      carros,
      grid: carros.map((_, indice) => (indice + 5) % carros.length),
      luzes: { reacoes: { 0: 0.24, 1: 0.05 }, facil: versao >= 30 },
      ...(versao >= 28 ? { jogadores: [0, 1] } : {}),
      ...(versao >= 30 ? { jogosGuardados: carros.map((_, indice) => indice % 4) } : {}),
    };
    for (const [modo, corrida] of [
      ['auto', refazerCorridaAoVivo(sozinho, 0, [])],
      ['jogando', refazerCorridaAoVivo(sozinho, 0, decisoes(0))],
      ['sala', refazerCorridaDaSala(sala, [decisoes(0), decisoes(1)])],
    ] as const) {
      saida[`v${versao}-${pista}-${modo}`] = hash(JSON.stringify(corrida.historico));
    }
  }
  return saida;
}
