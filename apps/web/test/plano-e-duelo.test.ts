import { describe, expect, it } from 'vitest';
import { janelaDoDrs } from '../src/features/corrida/ao-vivo/duelo';
import {
  paradaDoPlano,
  planoNaCorrida,
  pneuDoPlano,
  proximaDoPlano,
} from '../src/features/corrida/ao-vivo/plano';

const zona = { deteccao: 0.54, inicio: 0.6, fim: 0.7 };

describe('janela do Duelo de DRS', () => {
  it('antes da detecção está longe; entre a detecção e a zona, antes; na zona vale mais no começo', () => {
    expect(janelaDoDrs(zona, 2.3).fase).toBe('longe');
    const antes = janelaDoDrs(zona, 2.57);
    expect(antes.fase).toBe('antes');
    expect(antes.qualidade).toBe(0);
    expect(antes.volta).toBe(3);
    const cedo = janelaDoDrs(zona, 2.605);
    const tarde = janelaDoDrs(zona, 2.69);
    expect(cedo.fase).toBe('zona');
    expect(cedo.qualidade).toBe(1);
    expect(tarde.qualidade).toBeLessThan(0.5);
    expect(tarde.qualidade).toBeGreaterThan(0);
    expect(cedo.barra).toBeLessThan(tarde.barra);
  });

  it('a zona que passa pela linha de chegada conta na volta certa', () => {
    const virada = { deteccao: 0.9, inicio: 0.96, fim: 0.04 };
    expect(janelaDoDrs(virada, 4.97).volta).toBe(5);
    expect(janelaDoDrs(virada, 5.01).volta).toBe(5);
    expect(janelaDoDrs(virada, 5.01).fase).toBe('zona');
  });
});

describe('plano de paradas', () => {
  it('fica dentro da corrida, na ordem e sem voltas repetidas', () => {
    expect(
      planoNaCorrida(
        [
          { volta: 30, composto: 'duro' },
          { volta: 0, composto: 'medio' },
          { volta: 1, composto: 'macio' },
        ],
        12,
      ),
    ).toEqual([
      { volta: 1, composto: 'medio' },
      { volta: 11, composto: 'duro' },
    ]);
  });

  it('a equipe para na volta do plano, menos cancelada ou logo depois de uma parada sua', () => {
    const plano = [{ volta: 6, composto: 'duro' as const }];
    expect(paradaDoPlano(plano, 7, new Set(), null)).toEqual(plano[0]);
    expect(paradaDoPlano(plano, 6, new Set(), null)).toBeNull();
    expect(paradaDoPlano(plano, 7, new Set([6]), null)).toBeNull();
    expect(paradaDoPlano(plano, 7, new Set(), 4)).toBeNull();
    expect(proximaDoPlano(plano, 3, new Set())).toEqual(plano[0]);
    expect(proximaDoPlano(plano, 3, new Set([6]))).toBeNull();
  });

  it('com chuva, troca o pneu seco do plano pelo de chuva (e o contrário)', () => {
    expect(pneuDoPlano('duro', 'leve')).toBe('intermediario');
    expect(pneuDoPlano('duro', 'forte')).toBe('chuva');
    expect(pneuDoPlano('chuva', 'seco')).toBe('medio');
    expect(pneuDoPlano('macio', 'seco')).toBe('macio');
  });
});
