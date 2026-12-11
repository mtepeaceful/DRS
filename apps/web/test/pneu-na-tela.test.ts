import type { VoltaDaCorrida } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { pneuNaTela } from '../src/features/corrida/ao-vivo/relogio';

function volta(composto: 'macio' | 'medio' | 'duro', desgaste: number, box: number | null) {
  return { carros: [{ tempo: 0, composto, desgaste, box }] } as unknown as VoltaDaCorrida;
}

// Largada, volta 1 de médio, e o servidor já mandou a volta 2 com box para macio.
const voltas = [volta('medio', 0, null), volta('medio', 30, null), volta('macio', 12, 14)];

describe('pneu na tela', () => {
  it('não troca o pneu antes de o carro chegar ao box', () => {
    expect(pneuNaTela(voltas, 0, { progresso: 0.5, noBox: false, ativo: true })).toEqual({
      composto: 'medio',
      desgaste: 15,
    });
    expect(pneuNaTela(voltas, 0, { progresso: 1, noBox: true, ativo: true })).toEqual({
      composto: 'medio',
      desgaste: 30,
    });
  });

  it('põe o pneu novo depois da parada e gasta junto com a volta', () => {
    expect(pneuNaTela(voltas, 0, { progresso: 1.5, noBox: false, ativo: true })).toEqual({
      composto: 'macio',
      desgaste: 6,
    });
  });
});
