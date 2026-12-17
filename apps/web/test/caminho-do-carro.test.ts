import { CIRCUITOS_DA_CORRIDA } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import {
  ladoNaLinhaIdeal,
  limitesDoLado,
  pontoNoCaminho,
  rumoNoCaminho,
} from '../src/features/corrida/ao-vivo/linhaIdeal';
import { pistaDoCircuito } from '../src/features/corrida/pista';

const giro = (a: number, b: number) => {
  let g = b - a;
  while (g > Math.PI) g -= Math.PI * 2;
  while (g < -Math.PI) g += Math.PI * 2;
  return Math.abs(g);
};

describe('caminho do carro na vista de cima', () => {
  it('em nenhuma pista o carro anda para trás nem gira de repente (linha ideal e as bordas)', () => {
    for (const { id } of CIRCUITOS_DA_CORRIDA) {
      const pista = pistaDoCircuito(id);
      if (!pista) continue;
      const lados = [
        (f: number) => ladoNaLinhaIdeal(pista, f),
        (f: number) => limitesDoLado(pista, f)[0],
        (f: number) => limitesDoLado(pista, f)[1],
      ];
      for (const lado of lados) {
        const n = 3000;
        let antes: [number, number, number] | null = null;
        for (let i = 0; i <= n; i += 1) {
          const f = i / n;
          const [x, y] = pontoNoCaminho(pista, f, lado(f));
          const rumo = rumoNoCaminho(pista, f, lado(f));
          if (antes) {
            const andou = Math.atan2(y - antes[1], x - antes[0]);
            // Anda para a frente (nunca de ré) e o rumo muda pouco a cada passo.
            if (Math.hypot(x - antes[0], y - antes[1]) > 1e-6) {
              expect(giro(rumo, andou), `${id} ${f}`).toBeLessThan(Math.PI / 2);
            }
            expect(giro(antes[2], rumo), `${id} ${f}`).toBeLessThan(0.9);
          }
          antes = [x, y, rumo];
        }
      }
    }
  });

  it('o carro fica dentro do asfalto', () => {
    for (const { id } of CIRCUITOS_DA_CORRIDA) {
      const pista = pistaDoCircuito(id);
      if (!pista) continue;
      for (let i = 0; i < 500; i += 1) {
        const f = i / 500;
        for (const lado of [-100, ladoNaLinhaIdeal(pista, f), 100]) {
          const [x, y] = pontoNoCaminho(pista, f, lado);
          const [cx, cy] = pista.pontoEm(f);
          expect(Math.hypot(x - cx, y - cy), `${id} ${f}`).toBeLessThanOrEqual(
            pista.largura / 2 - 4,
          );
        }
      }
    }
  });

  it('Mônaco larga na reta dos boxes, no 2D e no 3D', () => {
    const monaco = pistaDoCircuito('monaco');
    // A Sainte Dévote (a primeira curva) fica logo depois da linha, não no meio da volta.
    const rumo = (f: number) => {
      const [a, b] = monaco?.pontoEm(f) ?? [0, 0];
      const [c, d] = monaco?.pontoEm(f + 0.002) ?? [0, 0];
      return Math.atan2(d - b, c - a);
    };
    expect(giro(rumo(0.03), rumo(0.1))).toBeGreaterThan(1);
  });
});
