import { CIRCUITOS_DA_CORRIDA, velocidadeMedia } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { maximaNaVolta, pistaDoCircuito } from '../src/features/corrida/pista';
import {
  RASPADAS_POR_VOLTA,
  pontoAqui,
  pontosDeRaspada,
} from '../src/features/corrida/primeira-pessoa/raspadas';
import { alturaDaPista } from '../src/features/corrida/primeira-pessoa/relevo';

describe('onde o assoalho raspa', () => {
  it.each(CIRCUITOS_DA_CORRIDA.map((c) => [c.id, c] as const))(
    '%s: pelo menos 3 pontos por volta, todos em alta velocidade',
    (id, circuito) => {
      const pista = pistaDoCircuito(id);
      const t = pista?.tracado;
      if (!pista || !t) throw new Error(`${id} sem traçado`);
      const comprimento = (circuito.comprimento ?? 5) * 1000;
      const { Y } = alturaDaPista(id, t.N, t.PASSO, t.X, t.Z);
      const media = velocidadeMedia(circuito, circuito.tempoDaVolta);
      const maxima = maximaNaVolta(circuito, media);
      const kmhEm = (s: number) =>
        pista.velocidadeNaVolta((((s / comprimento) % 1) + 1) % 1, media, maxima);
      const alturaEm = (s: number) => Y[((Math.floor(s / t.PASSO) % t.N) + t.N) % t.N] ?? 0;
      const pontos = pontosDeRaspada({ comprimento, kmhEm, alturaEm });
      expect(pontos.length).toBeGreaterThanOrEqual(3);
      expect(pontos.length).toBeLessThanOrEqual(RASPADAS_POR_VOLTA);
      for (const p of pontos) expect(kmhEm(p)).toBeGreaterThanOrEqual(200);
    },
  );

  it('reconhece o ponto nos 60 m depois dele, também na virada da volta', () => {
    expect(pontoAqui([100, 4980], 130, 5000)).toBe(0);
    expect(pontoAqui([100, 4980], 170, 5000)).toBe(-1);
    expect(pontoAqui([100, 4980], 10, 5000)).toBe(1);
  });
});
