import { describe, expect, it } from 'vitest';
import {
  sortearCosmetico,
  ganharCosmetico,
  NIVEL_VIP,
  premiosVipQueFaltam,
  temCosmetico,
} from '../src/cosmeticos.js';

describe('VIP', () => {
  it('só entrega as cores a partir do nível, e uma vez', () => {
    expect(premiosVipQueFaltam({}, NIVEL_VIP - 1)).toEqual([]);
    const faltam = premiosVipQueFaltam({}, NIVEL_VIP);
    expect(faltam).toEqual(['acabamento:perolado']);
    const colecao = faltam.reduce(ganharCosmetico, {});
    expect(temCosmetico(colecao, 'acabamento:perolado')).toBe(true);
    expect(premiosVipQueFaltam(colecao, NIVEL_VIP)).toEqual([]);
  });

  it('não sai em baú', () => {
    for (let valor = 0; valor < 1; valor += 0.02) {
      expect(sortearCosmetico({}, 'lendaria', valor)?.cosmetico.vip).toBeUndefined();
    }
  });
});
