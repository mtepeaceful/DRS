import { describe, expect, it } from 'vitest';
import { apelidoPermitido } from '../src/conta.js';

describe('apelidoPermitido', () => {
  it('aceita apelidos comuns, inclusive os que contêm pedaços parecidos com palavrões', () => {
    for (const apelido of [
      'Mello',
      'bortoleto_5',
      'computador',
      'cucamonga',
      'Pinto',
      'Sebastian',
    ]) {
      expect(apelidoPermitido(apelido), apelido).toBe(true);
    }
  });

  it('barra palavrões, também escritos com números ou _', () => {
    for (const apelido of ['porra', 'P0rr4_10', 'caralho123', 'fuck_you', 'cu', 'c_u', 'puta_1']) {
      expect(apelidoPermitido(apelido), apelido).toBe(false);
    }
  });

  it('barra nomes que parecem oficiais do site', () => {
    for (const apelido of ['admin', 'Admin_1', 'DRS', 'suporte']) {
      expect(apelidoPermitido(apelido), apelido).toBe(false);
    }
  });
});
