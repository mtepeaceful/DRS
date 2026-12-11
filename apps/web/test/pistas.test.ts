import { CIRCUITOS_DA_CORRIDA } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { pistaDoCircuito } from '../src/features/corrida/pista';

describe('traçados das pistas', () => {
  it('toda pista da corrida tem traçado dentro do quadro de 1000 × 1000', () => {
    for (const { id } of CIRCUITOS_DA_CORRIDA) {
      const pista = pistaDoCircuito(id);

      expect(pista, id).not.toBeNull();
      expect(pista?.pontos.length, id).toBeGreaterThan(50);
      expect(
        pista?.pontos.every(([x, y]) => x >= 0 && x <= 1000 && y >= 0 && y <= 1000),
        id,
      ).toBe(true);
    }
  });

  it('a posição na volta começa e termina no mesmo ponto', () => {
    const pista = pistaDoCircuito('interlagos');

    expect(pista?.pontoEm(0)).toEqual(pista?.pontos[0]);
    expect(pista?.pontoEm(1)).toEqual(pista?.pontos[0]);
    expect(pista?.pontoEm(0.5)).not.toEqual(pista?.pontos[0]);
  });
});
