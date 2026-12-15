import { CIRCUITOS_DA_CORRIDA } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { CENARIOS } from '../src/features/corrida/ao-vivo/cenario';

describe('cenário das pistas', () => {
  it('todas as pistas do calendário têm cenário e curvas na ordem da volta', () => {
    for (const circuito of CIRCUITOS_DA_CORRIDA) {
      const cenario = CENARIOS[circuito.id];
      expect(cenario, circuito.id).toBeDefined();
      const fracoes = cenario?.curvas.map(([, fracao]) => fracao) ?? [];
      expect(fracoes.length, circuito.id).toBeGreaterThan(0);
      expect(
        [...fracoes].sort((a, b) => a - b),
        circuito.id,
      ).toEqual(fracoes);
    }
  });

  it('as corridas de noite e o entardecer são os da F1 de verdade', () => {
    const noite = Object.entries(CENARIOS)
      .filter(([, cenario]) => cenario.hora === 'noite')
      .map(([id]) => id)
      .sort();
    expect(noite).toEqual(['bahrain', 'jeddah', 'losail', 'marina_bay', 'vegas']);
    expect(CENARIOS.yas_marina?.hora).toBe('entardecer');
    expect(CENARIOS.monaco?.extras?.some((extra) => extra.tipo === 'tunel')).toBe(true);
  });
});
