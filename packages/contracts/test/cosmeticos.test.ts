import { describe, expect, it } from 'vitest';
import {
  type Colecao,
  COSMETICO_DO_SENNA,
  COSMETICOS,
  cosmeticoPorId,
  cosmeticosQueFaltam,
  decalquesSchema,
  ganharCosmetico,
  MAXIMO_DE_DECALQUES,
  sortearCosmetico,
  temCosmetico,
} from '../src/index.js';

const DECALQUE = {
  arte: 'oracle',
  ponto: [0, 0.5, 0.7],
  normal: [0, 0, 1],
  tamanho: 0.8,
  giro: 0,
  opacidade: 1,
  cor: null,
  acabamento: null,
  espelhado: true,
} as const;

describe('cosméticos', () => {
  it('cada id é único', () => {
    expect(new Set(COSMETICOS.map(({ id }) => id)).size).toBe(COSMETICOS.length);
  });

  it('a pintura do Senna é a única mítica', () => {
    expect(COSMETICOS.filter(({ raridade }) => raridade === 'mitica').map(({ id }) => id)).toEqual([
      COSMETICO_DO_SENNA,
    ]);
    expect(sortearCosmetico({}, 'mitica', 0.99)?.cosmetico.id).toBe(COSMETICO_DO_SENNA);
  });

  it('o que é de todo mundo não precisa de baú; o resto precisa', () => {
    expect(temCosmetico(undefined, 'acabamento:fosco')).toBe(true);
    expect(temCosmetico(undefined, 'decalque:numero-12')).toBe(true);
    expect(temCosmetico(undefined, 'acabamento:cromado')).toBe(false);
    expect(temCosmetico({ 'acabamento:cromado': 1 }, 'acabamento:cromado')).toBe(true);
    expect(temCosmetico({ 'decalque:inventado': 1 }, 'decalque:inventado')).toBe(false);
    expect(cosmeticoPorId('decalque:numero-100')).toBeNull();
  });

  it('só repete quando a pessoa já tem todos da raridade', () => {
    let colecao: Colecao = {};
    const raros = COSMETICOS.filter((item) => item.raridade === 'rara');
    for (let i = 0; i < raros.length; i += 1) {
      const saiu = sortearCosmetico(colecao, 'rara', 0.5);
      expect(saiu?.repetida).toBe(false);
      colecao = ganharCosmetico(colecao, saiu?.cosmetico.id ?? '');
    }
    expect(Object.keys(colecao)).toHaveLength(raros.length);
    expect(sortearCosmetico(colecao, 'rara', 0.5)?.repetida).toBe(true);
  });
});

describe('adesivos do carro', () => {
  it('aceita um adesivo do catálogo e recusa o que não existe ou sai do carro', () => {
    const com = (mudou: object) =>
      decalquesSchema.safeParse({ semOriginais: false, camadas: [{ ...DECALQUE, ...mudou }] })
        .success;
    expect(com({})).toBe(true);
    expect(com({ arte: 'inventado' })).toBe(false);
    expect(com({ ponto: [40, 0, 0] })).toBe(false);
    expect(com({ normal: [0, 0, 0] })).toBe(false);
    expect(com({ tamanho: 9 })).toBe(false);
  });

  it('tem um limite de camadas', () => {
    const camadas = Array.from({ length: MAXIMO_DE_DECALQUES + 1 }, () => DECALQUE);
    expect(decalquesSchema.safeParse({ semOriginais: false, camadas }).success).toBe(false);
  });

  it('diz o que o carro usa e a pessoa não tem', () => {
    const carro = {
      pintura: 'sua.ff8000.111114.f2f2f2.x.c.x.ffffff',
      decalques: decalquesSchema.parse({ semOriginais: true, camadas: [DECALQUE, DECALQUE] }),
    };
    expect(cosmeticosQueFaltam(carro, {})).toEqual(['acabamento:cromado', 'decalque:oracle']);
    expect(cosmeticosQueFaltam(carro, { 'acabamento:cromado': 1, 'decalque:oracle': 2 })).toEqual(
      [],
    );
    expect(cosmeticosQueFaltam({ pintura: null }, {})).toEqual([]);
    expect(cosmeticosQueFaltam({ pintura: 'tributo-senna' }, {})).toEqual([COSMETICO_DO_SENNA]);
  });
});
