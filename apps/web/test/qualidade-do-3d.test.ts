import { describe, expect, it } from 'vitest';
import {
  ORCAMENTO_DE_PIXELS,
  ULTIMO_DEGRAU,
  resolucaoCheia,
  resolucaoNoDegrau,
  resolucaoParada,
} from '../src/features/garagem/qualidade';

const forte = { densidade: 1, forte: true, leve: false };
const comum = { densidade: 1, forte: false, leve: false };

describe('resolução do palco 3D', () => {
  it('desenha com o dobro de pixels num aparelho forte, mesmo em monitor comum', () => {
    expect(resolucaoCheia(800, 450, forte)).toBe(2);
  });

  it('fica na densidade da tela num aparelho comum e em 1x por software', () => {
    expect(resolucaoCheia(800, 450, comum)).toBe(1);
    expect(resolucaoCheia(800, 450, { ...comum, densidade: 1.5 })).toBe(1.5);
    expect(resolucaoCheia(800, 450, { densidade: 3, forte: true, leve: true })).toBe(1);
  });

  it('respeita o orçamento de pixels num palco grande, sem descer de 1x', () => {
    const cheia = resolucaoCheia(1920, 1080, forte);
    expect(cheia).toBeLessThan(2);
    expect(1920 * 1080 * cheia * cheia).toBeLessThanOrEqual(ORCAMENTO_DE_PIXELS + 1);
    expect(resolucaoCheia(3840, 2160, forte)).toBe(1);
  });

  it('desce a resolução em movimento a cada degrau, até 1x', () => {
    expect(resolucaoNoDegrau(2, 0)).toBe(2);
    expect(resolucaoNoDegrau(2, 1)).toBe(1.5);
    expect(resolucaoNoDegrau(2, 2)).toBe(1);
    expect(resolucaoNoDegrau(2, ULTIMO_DEGRAU)).toBe(1);
    expect(resolucaoNoDegrau(1, 1)).toBe(1);
  });

  it('no médio, parado, desenha 1,5x mais nítido dentro do orçamento; leve e forte não mudam', () => {
    expect(resolucaoParada(800, 450, comum)).toBe(1.5);
    expect(resolucaoParada(800, 450, { ...comum, densidade: 2 })).toBe(2);
    expect(resolucaoParada(800, 450, forte)).toBe(2);
    expect(resolucaoParada(800, 450, { ...comum, leve: true })).toBe(1);
    const grande = resolucaoParada(1920, 1080, comum);
    expect(1920 * 1080 * grande * grande).toBeLessThanOrEqual(ORCAMENTO_DE_PIXELS + 1);
    expect(grande).toBeGreaterThanOrEqual(1);
  });
});
