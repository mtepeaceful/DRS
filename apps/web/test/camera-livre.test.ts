import { describe, expect, it } from 'vitest';
import {
  ZOOM_MAXIMO,
  aplicarZoom,
  arrastar,
  novaCameraLivre,
  zoomNoPonto,
} from '../src/features/corrida/ao-vivo/cameraLivre';
import { vistaDaCamera } from '../src/features/corrida/ao-vivo/desenhar';

const L = 1200;
const A = 800;

describe('câmera livre da corrida 2D', () => {
  it('o ponto embaixo do ponteiro fica no lugar no zoom', () => {
    const antes = { x: 400, y: 450, zoom: 3 };
    const [px, py] = [900, 200];
    const v0 = vistaDaCamera(L, A, antes);
    const mundoX = v0.centroX + (px - L / 2) / v0.escala;
    const mundoY = v0.centroY + (py - A / 2) / v0.escala;
    const depois = zoomNoPonto(antes, 1.5, px, py, L, A);
    const v1 = vistaDaCamera(L, A, depois);
    expect(depois.zoom).toBeCloseTo(4.5);
    expect(v1.centroX + (px - L / 2) / v1.escala).toBeCloseTo(mundoX, 6);
    expect(v1.centroY + (py - A / 2) / v1.escala).toBeCloseTo(mundoY, 6);
  });

  it('o zoom fica entre a pista inteira e o máximo', () => {
    expect(zoomNoPonto({ x: 500, y: 500, zoom: 2 }, 0.01, 0, 0, L, A).zoom).toBe(1);
    expect(zoomNoPonto({ x: 500, y: 500, zoom: 10 }, 100, 0, 0, L, A).zoom).toBe(ZOOM_MAXIMO);
  });

  it('arrastar leva a pista junto com o dedo e não passa da borda', () => {
    const cam = { x: 500, y: 500, zoom: 4 };
    const { escala } = vistaDaCamera(L, A, cam);
    const movida = arrastar(cam, 100, -50, L, A);
    expect(movida.x).toBeCloseTo(500 - 100 / escala);
    expect(movida.y).toBeCloseTo(500 + 50 / escala);
    const longe = arrastar(cam, 1e6, 1e6, L, A);
    expect(longe.x).toBeGreaterThan(-60);
    expect(arrastar(longe, 1e6, 1e6, L, A)).toEqual(longe);
  });

  it('seguindo o carro, o zoom vira zoom extra; na pista inteira, solta a câmera', () => {
    const estado = { current: novaCameraLivre() };
    let soltou = 0;
    const opcoes = (seguindo: boolean, zoom: number) => ({
      estado,
      atual: { current: { x: 500, y: 500, zoom } },
      seguindo: () => seguindo,
      aoSoltar: () => (soltou += 1),
    });
    aplicarZoom(opcoes(true, 5), 2, L, A);
    expect(estado.current.zoomExtra).toBeCloseTo(2);
    expect(estado.current.livre).toBeNull();
    aplicarZoom(opcoes(false, 1), 2, L, A);
    expect(estado.current.livre?.zoom).toBeCloseTo(2);
    expect(soltou).toBe(1);
  });
});
