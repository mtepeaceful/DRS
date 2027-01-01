import { describe, expect, it } from 'vitest';
import { comOsItensDoVip, sortearCosmetico, temCosmetico } from '../src/cosmeticos.js';
import { podeUsarVisual, visualDoPerfil, visualDoVip } from '../src/titulos.js';
import { comBonusDoVip, NIVEL_MAXIMO_DO_VIP, PRECOS_DO_VIP } from '../src/vip.js';

const vazio = { pecas: {}, bases: [] };

describe('VIP', () => {
  it('tem 6 níveis, cada um mais caro e com +5% de créditos', () => {
    expect(NIVEL_MAXIMO_DO_VIP).toBe(6);
    expect([...PRECOS_DO_VIP]).toEqual([...PRECOS_DO_VIP].sort((a, b) => a - b));
    expect(comBonusDoVip(100, undefined)).toBe(100);
    expect(comBonusDoVip(100, 1)).toBe(105);
    expect(comBonusDoVip(100, 6)).toBe(130);
  });

  it('só usa o título e a borda quem chegou ao nível deles', () => {
    for (let nivel = 1; nivel <= 6; nivel += 1) {
      expect(podeUsarVisual(visualDoVip(nivel), 1, { ...vazio, vip: nivel })).toBe(true);
    }
    expect(podeUsarVisual(visualDoVip(1), 99, vazio)).toBe(false);
    expect(podeUsarVisual(visualDoVip(3), 1, { ...vazio, vip: 2 })).toBe(false);
    expect(visualDoPerfil(vazio, 99).titulo).not.toBe('vip');
  });

  it('cada item chega no seu nível, uma vez, e não sai em baú', () => {
    expect(temCosmetico(comOsItensDoVip({}, 1), 'acabamento:perolado')).toBe(false);
    expect(temCosmetico(comOsItensDoVip({}, 2), 'acabamento:perolado')).toBe(true);
    expect(temCosmetico(comOsItensDoVip({}, 4), 'macacao:vip')).toBe(true);
    const tudo = comOsItensDoVip({}, 6);
    expect(temCosmetico(tudo, 'acabamento:diamantado')).toBe(true);
    expect(comOsItensDoVip(tudo, 6)).toEqual(tudo);
    for (let valor = 0; valor < 1; valor += 0.02) {
      expect(sortearCosmetico({}, 'lendaria', valor)?.cosmetico.vip).toBeUndefined();
    }
  });
});
