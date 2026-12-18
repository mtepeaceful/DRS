import { describe, expect, it } from 'vitest';
import {
  METROS_POR_UNIDADE,
  pistaDoCircuito,
  pistaEmEscalaReal,
} from '../src/features/corrida/pista';
import { TRACADOS } from '../src/features/corrida/tracados';

/** Comprimento do carro no 2D (unidades do mundo): 44 × 0,41. */
const CARRO = 44 * 0.41;

describe('corrida 2D na escala real', () => {
  it('carro e pista têm o tamanho de um F1 de verdade', () => {
    expect(CARRO * METROS_POR_UNIDADE).toBeCloseTo(5.6, 1);
    expect(40 * METROS_POR_UNIDADE).toBeGreaterThan(11);
    expect(40 * METROS_POR_UNIDADE).toBeLessThan(15);
  });

  it.each(Object.keys(TRACADOS))(
    '%s: a volta tem o comprimento real e o carro cabe nas curvas',
    (id) => {
      const base = pistaDoCircuito(id);
      if (!base) throw new Error(`sem traçado: ${id}`);
      const pista = pistaEmEscalaReal(base);
      expect(pista.mundo).toBeGreaterThan(1000);
      // A volta no mundo, em metros, bate com o comprimento de verdade (±3%).
      const n = 4000;
      let volta = 0;
      let menorRaio = Infinity;
      const ponto = (i: number) => pista.pontoEm(i / n);
      for (let i = 0; i < n; i += 1) {
        const [ax, ay] = ponto(i);
        const [bx, by] = ponto(i + 1);
        volta += Math.hypot(bx - ax, by - ay);
      }
      const passo = volta / n;
      const janela = Math.max(1, Math.round(CARRO / passo));
      for (let i = 0; i < n; i += 1) {
        const [ax, ay] = ponto(i - janela);
        const [bx, by] = ponto(i);
        const [cx, cy] = ponto(i + janela);
        let giro = Math.atan2(cy - by, cx - bx) - Math.atan2(by - ay, bx - ax);
        while (giro > Math.PI) giro -= Math.PI * 2;
        while (giro < -Math.PI) giro += Math.PI * 2;
        if (Math.abs(giro) > 1e-6)
          menorRaio = Math.min(menorRaio, (janela * passo) / Math.abs(giro));
      }
      const metros = (base.tracado?.N ?? 0) * (base.tracado?.PASSO ?? 0);
      expect(Math.abs(volta * METROS_POR_UNIDADE - metros) / metros).toBeLessThan(0.03);
      // Antes o carro era 3× a 9× maior que a curva mais fechada; agora a curva é maior que o carro.
      expect(menorRaio).toBeGreaterThan(CARRO * 0.9);
    },
  );
});
