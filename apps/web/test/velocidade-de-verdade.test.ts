import { CIRCUITOS_DA_CORRIDA, velocidadeMedia } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { pistaDoCircuito, velocidadeDeVerdade } from '../src/features/corrida/pista';

describe('velocidade de verdade na tela', () => {
  it('cada pista chega perto da máxima real e nunca passa muito dela', () => {
    for (const circuito of CIRCUITOS_DA_CORRIDA) {
      const pista = pistaDoCircuito(circuito.id);
      if (!pista || !circuito.velocidadeMaxima) continue;
      const media = velocidadeMedia(circuito, circuito.tempoDaVolta);
      const velocidades = Array.from({ length: 400 }, (_, i) =>
        velocidadeDeVerdade(pista, circuito, i / 400, media),
      );
      const maxima = Math.max(...velocidades);
      expect(maxima, circuito.id).toBeLessThanOrEqual(circuito.velocidadeMaxima);
      // A máxima vem da volta da pole (telemetria a ~4 Hz corta um pouco o pico).
      expect(maxima, circuito.id).toBeGreaterThan(circuito.velocidadeMaxima - 20);
      expect(Math.min(...velocidades), circuito.id).toBeGreaterThanOrEqual(40); // grampo de Mônaco ~48 km/h na pole real
    }
  });

  it('Monza fica nos ~350 km/h, não nos 400', () => {
    const monza = CIRCUITOS_DA_CORRIDA.find((c) => c.id === 'monza');
    const pista = pistaDoCircuito('monza');
    if (!monza || !pista) throw new Error('Monza');
    const rapida = velocidadeMedia(monza, monza.tempoDaVolta - 2);
    const maxima = Math.max(
      ...Array.from({ length: 400 }, (_, i) => velocidadeDeVerdade(pista, monza, i / 400, rapida)),
    );
    expect(maxima).toBeGreaterThan(345);
    expect(maxima).toBeLessThanOrEqual(364);
  });
});
