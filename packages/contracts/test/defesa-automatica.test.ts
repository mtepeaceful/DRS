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
  paraLargada,
  refazerCorridaAoVivo,
} from '../src/index.js';

const VOLTAS = 15;
const PISTAS = ['interlagos', 'monza', 'monaco', 'spa'];

function correr(id: string, semente: number, nota: number, decisoes: DecisaoDaVolta[]) {
  const circuito = circuitoDaCorrida(id);
  if (!circuito) throw new Error('sem pista');
  const meu = paraLargada(
    {
      id: 'voce',
      nome: 'Você',
      equipe: 'mclaren',
      atributos: Object.fromEntries(ATRIBUTOS_DO_CARRO.map((item) => [item, nota])) as Record<
        Atributo,
        number
      >,
      montagem: montagemPadrao(),
      estrategia: ESTRATEGIA_PADRAO,
    },
    'medio',
    'normal',
  );
  return refazerCorridaAoVivo(
    {
      semente,
      circuito,
      voltas: VOLTAS,
      carros: [meu, ...carrosOficiais(gridDeReserva(), circuito, semente, 'seco', 1)],
      clima: 'seco',
      jogadores: [0],
    },
    0,
    decisoes,
  );
}

/** A posição do meio nas corridas de teste, sem dar nenhuma ordem. */
function posicaoSemJogar(nota: number) {
  const posicoes = PISTAS.flatMap((id) =>
    [1, 2, 3].map((semente) => {
      const ultima = correr(id, semente, nota, []).historico.at(-1);
      return (ultima?.ordem.indexOf(0) ?? 0) + 1;
    }),
  ).sort((a, b) => a - b);
  return posicoes[Math.floor(posicoes.length / 2)] as number;
}

describe('defesa automática e corrida sem jogar (versões 28 e 29)', () => {
  it('sem jogar, o carro comum termina entre 18º e 22º e o carro melhor termina mais à frente', () => {
    const comum = posicaoSemJogar(73);
    const forte = posicaoSemJogar(90);
    const maximo = posicaoSemJogar(100);
    expect(comum).toBeGreaterThanOrEqual(18);
    expect(comum).toBeLessThanOrEqual(22);
    expect(forte).toBeLessThan(comum);
    expect(maximo).toBeLessThan(forte);
    // Nem o carro perfeito vence sozinho: quem ganha a corrida é quem joga.
    expect(maximo).toBeGreaterThan(3);
  }, 60_000);

  it('mandar defender não muda mais nada', () => {
    const ordem = (extra: Partial<DecisaoDaVolta>): DecisaoDaVolta[] =>
      Array.from({ length: VOLTAS }, (_, v) => ({
        box: v === 7 ? 'duro' : null,
        motor: 'normal',
        boost: v % 2 === 0,
        ...extra,
      }));
    const sem = correr('interlagos', 4, 73, ordem({}));
    const com = correr('interlagos', 4, 73, ordem({ defesa: 'fora', defesaEm: 10 }));
    expect(com.historico.at(-1)?.ordem).toEqual(sem.historico.at(-1)?.ordem);
  }, 30_000);
});
