import { describe, expect, it } from 'vitest';
import {
  passoDoZoom,
  ZOOM_LONGE,
  ZOOM_PERTO,
  ZOOM_POR_SEGUNDO,
  zoomPelaVelocidade,
} from '../src/features/corrida/ao-vivo/cameraCalma';

describe('câmera calma', () => {
  it('o zoom fica numa faixa estreita em qualquer velocidade e pista', () => {
    for (const kmh of [0, 60, 110, 200, 290, 340])
      for (const pista of [0.88, 1, 1.15]) {
        const zoom = zoomPelaVelocidade(kmh, pista);
        expect(zoom).toBeGreaterThanOrEqual(ZOOM_LONGE);
        expect(zoom).toBeLessThanOrEqual(ZOOM_PERTO);
      }
    expect(zoomPelaVelocidade(80)).toBeGreaterThan(zoomPelaVelocidade(320));
  });

  it('seguindo o carro, o zoom anda no máximo 0,6 por segundo', () => {
    let zoom = ZOOM_LONGE;
    for (let quadro = 0; quadro < 60; quadro++) {
      const proximo = passoDoZoom(zoom, ZOOM_PERTO, 1 / 60);
      expect(proximo - zoom).toBeLessThanOrEqual(ZOOM_POR_SEGUNDO / 60 + 1e-9);
      zoom = proximo;
    }
    expect(zoom).toBeLessThanOrEqual(ZOOM_LONGE + ZOOM_POR_SEGUNDO + 1e-9);
  });

  it('a troca para a pista inteira não fica presa no limite', () => {
    const zoom = passoDoZoom(ZOOM_LONGE, 1, 0.5);
    expect(zoom).toBeLessThan(ZOOM_LONGE - 1);
  });
});
