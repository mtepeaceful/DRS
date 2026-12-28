import { describe, expect, it } from 'vitest';
import {
  type Atributo,
  ATRIBUTOS_DO_CARRO,
  carrosOficiais,
  circuitoDaCorrida,
  type DecisaoDaVolta,
  ESTRATEGIA_PADRAO,
  gridDeReserva,
  montagemPadrao,
  type PedidoDaCorridaAoVivo,
  paraLargada,
  refazerCorridaAoVivo,
} from '../src/index.js';
import { REPLAYS_V26 } from './fixtures/replays-v26.js';
import { REPLAYS_ATE_V11 } from './fixtures/replays-ate-v11.js';

/**
 * Regressão dos replays: as corridas guardadas até a versão 11 (motor sem o
 * modo realista) têm de refazer exatamente iguais às do main de 15/12 (4eb226d).
 * fixtures/replays-ate-v11.ts tem o hash de cada corrida feita lá: 4 pistas × 3 sementes × 4
 * versões × (automático e jogando).
 */
const GUARDADOS = REPLAYS_ATE_V11;

/** cyrb53: um hash curto de um texto (o mesmo usado para gerar o arquivo). */
function hash(texto: string) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < texto.length; i += 1) {
    const ch = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

const VERSOES: Record<string, Partial<PedidoDaCorridaAoVivo>> = {
  v3: {
    incidentes: false,
    boostQueRecarrega: false,
    bandeirasPeloRegulamento: false,
    regras2026: false,
  },
  v6: { boostQueRecarrega: true, bandeirasPeloRegulamento: false, regras2026: false },
  v8: { boostQueRecarrega: true, bandeirasPeloRegulamento: true, regras2026: false },
  v10: { boostQueRecarrega: true, bandeirasPeloRegulamento: true, regras2026: true },
};

function existe<T>(valor: T | null | undefined): T {
  if (valor === null || valor === undefined) throw new Error('dados de teste');
  return valor;
}

function hashes(extra: Partial<PedidoDaCorridaAoVivo>) {
  const saida: Record<string, string> = {};
  for (const id of ['interlagos', 'monza', 'monaco', 'spa']) {
    const circuito = existe(circuitoDaCorrida(id));
    for (const semente of [1, 7, 42]) {
      // O carro padrão da McLaren como era no main (base 68 em tudo).
      const meu = paraLargada(
        {
          id: 'oficial:mclaren',
          nome: 'mclaren',
          equipe: 'mclaren',
          atributos: Object.fromEntries(ATRIBUTOS_DO_CARRO.map((id) => [id, 68])) as Record<
            Atributo,
            number
          >,
          montagem: montagemPadrao(),
          estrategia: ESTRATEGIA_PADRAO,
        },
        'medio',
        'normal',
      );
      const carros = [
        { ...meu, id: 'voce' },
        ...carrosOficiais(gridDeReserva(), circuito, semente, 'seco', 1),
      ];
      for (const [nome, flags] of Object.entries(VERSOES)) {
        const decisoes: DecisaoDaVolta[] = Array.from({ length: 12 }, (_, v) => ({
          box: v === 6 ? 'duro' : null,
          motor: v % 3 === 0 ? 'ataque' : 'normal',
          boost: v % 2 === 0,
          drs: v > 3 ? 0.8 : null,
          ataque: 'dentro',
          defesa: 'fora',
        }));
        for (const [modo, lista] of [
          ['auto', []],
          ['jogando', decisoes],
        ] as const) {
          const corrida = refazerCorridaAoVivo(
            { semente, circuito, voltas: 12, carros, clima: 'pista', ...flags, ...extra },
            0,
            lista,
          );
          saida[`${id}-${semente}-${nome}-${modo}`] = hash(JSON.stringify(corrida.historico));
        }
      }
    }
  }
  return saida;
}

describe('replays antigos', () => {
  it('as versões até 11 refazem iguais ao main de antes do motor realista', () => {
    expect(Object.keys(GUARDADOS)).toHaveLength(96);
    expect(hashes({ realista: false })).toEqual(GUARDADOS);
  }, 60_000);

  it('o motor realista (versão 12) é outro motor', () => {
    const novo = hashes({});
    expect(novo['interlagos-1-v10-auto']).not.toBe(GUARDADOS['interlagos-1-v10-auto']);
    // Sem as regras da temporada não existe o realista: as versões antigas seguem iguais.
    expect(novo['monza-7-v8-jogando']).toBe(GUARDADOS['monza-7-v8-jogando']);
  }, 60_000);

  it('as versões 26 e 27 (com a defesa manual) refazem iguais', () => {
    const saida: Record<string, string> = {};
    for (const id of ['interlagos', 'monza', 'monaco', 'spa']) {
      const circuito = existe(circuitoDaCorrida(id));
      for (const semente of [1, 7]) {
        const meu = paraLargada(
          {
            id: 'voce',
            nome: 'mclaren',
            equipe: 'mclaren',
            atributos: Object.fromEntries(ATRIBUTOS_DO_CARRO.map((item) => [item, 73])) as Record<
              Atributo,
              number
            >,
            montagem: montagemPadrao(),
            estrategia: ESTRATEGIA_PADRAO,
          },
          'medio',
          'normal',
        );
        const carros = [meu, ...carrosOficiais(gridDeReserva(), circuito, semente, 'seco', 1)];
        const jogando: DecisaoDaVolta[] = Array.from({ length: 15 }, (_, v) => ({
          box: v === 8 ? 'duro' : null,
          motor: v % 3 === 0 ? 'ataque' : 'normal',
          boost: v % 2 === 0,
          overtakeEm: 5,
          ...(v % 2 ? { defesa: v % 4 === 1 ? 'dentro' : 'fora', defesaEm: 10 } : {}),
        }));
        for (const [modo, lista] of [
          ['auto', []],
          ['jogando', jogando],
        ] as const) {
          const corrida = refazerCorridaAoVivo(
            {
              semente,
              circuito,
              voltas: 15,
              carros,
              clima: 'pista',
              defesaAutomatica: false,
              overtakeDaquiParaFrente: false,
            },
            0,
            lista,
          );
          saida[`${id}-${semente}-${modo}`] = hash(JSON.stringify(corrida.historico));
        }
      }
    }
    expect(saida).toEqual(REPLAYS_V26);
  }, 60_000);
});
