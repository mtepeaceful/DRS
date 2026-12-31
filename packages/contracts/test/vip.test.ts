import { describe, expect, it } from 'vitest';
import { comOsItensDoVip, sortearCosmetico, temCosmetico } from '../src/cosmeticos.js';
import { podeUsarVisual, visualDoPerfil } from '../src/titulos.js';

const VIP = { titulo: 'vip', borda: 'vip' } as const;

describe('VIP', () => {
  it('só quem comprou usa o título e a borda', () => {
    expect(podeUsarVisual(VIP, 99, { pecas: {}, bases: [] })).toBe(false);
    expect(podeUsarVisual(VIP, 1, { pecas: {}, bases: [], vip: 1 })).toBe(true);
  });

  it('não entra sozinho no perfil pelo nível', () => {
    expect(visualDoPerfil({ pecas: {}, bases: [] }, 99).titulo).not.toBe('vip');
  });

  it('traz o brilho perolado uma vez, e ele não sai em baú', () => {
    const colecao = comOsItensDoVip({});
    expect(temCosmetico(colecao, 'acabamento:perolado')).toBe(true);
    expect(comOsItensDoVip(colecao)).toEqual(colecao);
    for (let valor = 0; valor < 1; valor += 0.02) {
      expect(sortearCosmetico({}, 'lendaria', valor)?.cosmetico.vip).toBeUndefined();
    }
  });
});
