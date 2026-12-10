import { describe, expect, it } from 'vitest';
import {
  carroMontadoSchema,
  pinturaGuardavel,
  type SuaPintura,
  suaPinturaDeTexto,
  suaPinturaParaTexto,
} from '../src/index.js';

const PINTURA: SuaPintura = {
  principal: '#ff8000',
  secundaria: '#111114',
  detalhes: '#f2f2f2',
  logos: null,
  acabamento: 'metalico',
  desenho: 'listras',
  corDoDesenho: '#ffffff',
};

describe('Sua pintura', () => {
  it('vira um código curto e volta igual', () => {
    const texto = suaPinturaParaTexto(PINTURA);
    expect(texto).toBe('sua.ff8000.111114.f2f2f2.x.m.li.ffffff');
    expect(texto.length).toBeLessThanOrEqual(60);
    expect(suaPinturaDeTexto(texto)).toEqual(PINTURA);
    expect(
      suaPinturaDeTexto(suaPinturaParaTexto({ ...PINTURA, logos: '#000000', desenho: null })),
    ).toEqual({ ...PINTURA, logos: '#000000', desenho: null });
  });

  it('recusa códigos quebrados ou com texto livre', () => {
    for (const texto of [
      'sua.ff8000.111114.f2f2f2.x.m.li',
      'sua.ff8000.111114.f2f2f2.x.z.li.ffffff',
      'sua.ff8000.111114.f2f2f2.x.m.zz.ffffff',
      'sua.FF8000.111114.f2f2f2.x.m.li.ffffff',
      'sua.palavrao.111114.f2f2f2.x.m.li.ffffff',
      'ff8000.111114',
    ]) {
      expect(suaPinturaDeTexto(texto), texto).toBeNull();
    }
  });

  it('o carro guardado aceita pintura especial, sua pintura ou nenhuma', () => {
    expect(pinturaGuardavel(null)).toBe(true);
    expect(pinturaGuardavel('audi-sao-paulo-2026')).toBe(true);
    expect(pinturaGuardavel(suaPinturaParaTexto(PINTURA))).toBe(true);
    expect(pinturaGuardavel('Qualquer texto!')).toBe(false);
    expect(pinturaGuardavel('sua.quebrada')).toBe(false);

    const carro = {
      versao: 1,
      nome: 'Laranja',
      base: { ano: 2026, equipe: 'mclaren' },
      pecas: {},
      pintura: suaPinturaParaTexto(PINTURA),
      volante: null,
    };
    expect(carroMontadoSchema.safeParse(carro).success).toBe(true);
    expect(carroMontadoSchema.safeParse({ ...carro, pintura: 'Olá <b>mundo</b>' }).success).toBe(
      false,
    );
  });
});
