import { describe, expect, it } from 'vitest';
import { placaDedicada } from '../src/features/garagem/nivel-do-3d';

describe('nível do 3D', () => {
  it('placa integrada de PC de trabalho não ganha o modo máximo', () => {
    for (const nome of [
      'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'Mali-G78',
      'Adreno (TM) 650',
      '',
    ]) {
      expect(placaDedicada(nome), nome).toBe(false);
    }
  });

  it('placa dedicada ou chip da Apple ganha', () => {
    for (const nome of [
      'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'ANGLE (AMD, AMD Radeon RX 6700 XT Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Pro, Unspecified Version)',
    ]) {
      expect(placaDedicada(nome), nome).toBe(true);
    }
  });
});
