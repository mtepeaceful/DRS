import { IDS_DOS_CIRCUITOS } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { DEPOIS_DA_VOLTA_RAPIDA, naVoltaRapida } from '../src/features/corrida/ao-vivo/box';
import { pontoNaLinhaIdeal } from '../src/features/corrida/ao-vivo/linhaIdeal';
import { pistaDoCircuito } from '../src/features/corrida/pista';

describe('fim da volta rápida da classificação', () => {
  it('cruza a quadriculada desenhada e some logo depois dela, em todas as pistas', () => {
    for (const id of IDS_DOS_CIRCUITOS) {
      const pista = pistaDoCircuito(id);
      if (!pista) continue;
      // A linha do desenho é pista.pontoEm(0); o carro em progresso 1 tem de estar nela.
      const [lx, ly] = pista.pontoEm(0);
      const [cx, cy] = pontoNaLinhaIdeal(pista, naVoltaRapida(1, 0.3)?.progresso ?? 0);
      expect(Math.hypot(cx - lx, cy - ly), id).toBeLessThan(20);
      // O último quadro em que aparece: parado a menos de 2% da volta depois da linha.
      const ultimo = naVoltaRapida(1 + DEPOIS_DA_VOLTA_RAPIDA - 1e-6, 0.3);
      expect(ultimo?.progresso ?? 9).toBeLessThan(1.02);
      expect(ultimo?.alfa ?? 1).toBeLessThan(0.01);
      expect(naVoltaRapida(1 + DEPOIS_DA_VOLTA_RAPIDA, 0.3)).toBeNull();
    }
  });
});
