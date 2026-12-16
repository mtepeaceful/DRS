import { describe, expect, it } from 'vitest';
import {
  alvoDaPorca,
  duracaoMinimaDasPorcas,
  janelaDoAnel,
  notaDaParada,
  notaDaPorca,
  paradaJogadaSchema,
  tempoDaParadaJogada,
  tempoParado,
} from '../src/index.js';

describe('Pit Pop: aperte as porcas', () => {
  it('a nota de cada aperto sai do erro', () => {
    expect(notaDaPorca(0.02)).toBe('perfeito');
    expect(notaDaPorca(-0.045)).toBe('perfeito');
    expect(notaDaPorca(0.1)).toBe('bom');
    expect(notaDaPorca(-0.15)).toBe('ok');
    expect(notaDaPorca(0.21)).toBe('espanou');
    expect(notaDaPorca(null)).toBe('espanou');
  });

  it('equipe melhor: anel mais lento (mais fácil)', () => {
    expect(janelaDoAnel(tempoParado(0))).toBeCloseTo(0.5);
    expect(janelaDoAnel(tempoParado(100))).toBeCloseTo(0.64);
    expect(alvoDaPorca(2, 3)).toBeGreaterThan(alvoDaPorca(2, 0));
    expect(duracaoMinimaDasPorcas(2)).toBeGreaterThan(1);
  });

  it('tudo perfeito: 0,9 × o tempo da equipe; cada espanada custa 1,1 s', () => {
    const base = tempoParado(100);
    expect(tempoDaParadaJogada(base, { toques: [0, 0, 0, 0] }).parado).toBeCloseTo(1.8);
    const ruim = tempoDaParadaJogada(base, { toques: [0, 0, 0, null] });
    expect(ruim.espanadas).toBe(1);
    expect(ruim.perfeitas).toBe(3);
    expect(ruim.parado).toBeCloseTo(2 * (1.08 - 0.18 * 0.75) + 1.1);
    // Tudo espanado: o pior caso possível.
    expect(tempoDaParadaJogada(base, { toques: [null, null, null, null] }).parado).toBeCloseTo(
      2 * 1.08 + 4.4,
    );
  });

  it('o servidor recusa tempos impossíveis', () => {
    expect(paradaJogadaSchema.safeParse({ toques: [0, 0, 0] }).success).toBe(false);
    expect(paradaJogadaSchema.safeParse({ toques: [0.3, 0, 0, 0] }).success).toBe(false);
    expect(paradaJogadaSchema.safeParse({ toques: [0.1, null, -0.2, 0] }).success).toBe(true);
  });

  it('a nota da parada: de 0 a 3 estrelas', () => {
    expect(notaDaParada(1.9).estrelas).toBe(3);
    expect(notaDaParada(2.4).estrelas).toBe(2);
    expect(notaDaParada(3).estrelas).toBe(1);
    expect(notaDaParada(4).estrelas).toBe(0);
  });
});
