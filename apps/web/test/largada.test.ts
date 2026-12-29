import { describe, expect, it } from 'vitest';
import {
  ARRANQUE,
  FOLGA_DA_LARGADA,
  gridDaPista,
  limiteDoRelogio,
  posicaoNoRelogio,
} from '../src/features/corrida/ao-vivo/relogio';
import { pistaDoCircuito } from '../src/features/corrida/pista';
import { corridaTerminada } from './corrida-de-teste';

const CIRCUITOS = ['monza', 'monaco', 'spa'];

function largada(circuito: string) {
  const corrida = corridaTerminada({ circuito, semente: 5 });
  const pista = pistaDoCircuito(circuito);
  if (!pista) throw new Error('sem pista');
  const voltas = corrida.voltasDaCorrida;
  const onde = (quantas: number, carro: number, t: number) =>
    posicaoNoRelogio(
      voltas.slice(0, quantas),
      carro,
      t,
      corrida.tempoDaVolta,
      pista.distanciaNoTempo,
      gridDaPista(pista),
    ).progresso;
  return { voltas, onde, metros: circuito === 'monaco' ? 3337 : 5000 };
}

describe('a largada antes de a 1ª volta chegar', () => {
  it.each(CIRCUITOS)('em %s ninguém para no meio da arrancada', (circuito) => {
    const { voltas, onde } = largada(circuito);
    expect(limiteDoRelogio(voltas.slice(0, 1))).toBeCloseTo(FOLGA_DA_LARGADA, 5);
    voltas[0]?.carros.forEach((_, carro) => {
      let antes = onde(1, carro, -ARRANQUE);
      for (let t = -ARRANQUE + 0.1; t <= FOLGA_DA_LARGADA; t += 0.1) {
        const agora = onde(1, carro, t);
        expect(agora).toBeGreaterThan(antes);
        antes = agora;
      }
    });
  });

  it.each(CIRCUITOS)('em %s a 1ª volta chega tarde e os carros quase não mudam de lugar', (c) => {
    const { voltas, onde, metros } = largada(c);
    voltas[0]?.carros.forEach((_, carro) => {
      for (const t of [0, 1, 2, 4]) {
        expect(Math.abs(onde(1, carro, t) - onde(2, carro, t)) * metros).toBeLessThan(60);
      }
    });
  });

  it('com a 1ª volta na mão, o limite volta a ser o que o motor já decidiu', () => {
    const { voltas } = largada('monza');
    const tempos = (voltas[1]?.carros ?? []).flatMap(({ tempo }) => (tempo === null ? [] : tempo));
    expect(limiteDoRelogio(voltas.slice(0, 2))).toBe(Math.min(...tempos));
  });
});
