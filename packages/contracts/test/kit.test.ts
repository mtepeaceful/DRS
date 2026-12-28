import { describe, expect, it } from 'vitest';
import {
  type CarroMontadoDTO,
  carroMontadoSchema,
  carroNaLargadaSchema,
  carroNaTela,
  carroNaTelaSchema,
  carroParaCorrida,
  ESTRATEGIA_PADRAO,
  kitConferido,
  kitDeTexto,
  kitDoVeiculo,
  kitParaTexto,
  KITS,
  paraLargada,
} from '../src/index.js';

const KART: CarroMontadoDTO = {
  versao: 1,
  nome: 'Kart',
  carro: 'carro:kart-padrao',
  base: { ano: 2026, equipe: 'cadillac' },
  pecas: {},
  pintura: null,
  volante: null,
};

describe('kit do veículo', () => {
  it('vai e volta pelo texto, e o de fábrica não ocupa nada', () => {
    const kit = kitDeTexto('kart-padrao', 'traseira-asa.rodas-raios');
    expect(kit).toEqual({
      bico: 'largo',
      traseira: 'asa',
      volante: 'redondo',
      rodas: 'raios',
    });
    expect(kitParaTexto('kart-padrao', kit)).toBe('traseira-asa.rodas-raios');
    expect(kitParaTexto('kart-padrao', kitDeTexto('kart-padrao', null))).toBeNull();
  });

  it('o que não existe volta para a de fábrica, e carro sem kit não troca nada', () => {
    expect(kitConferido('kart-padrao', 'bico-foguete.asa-x')).toBeNull();
    expect(kitDoVeiculo('f1-2026')).toEqual([]);
    expect(kitConferido('f1-2026', 'bico-asa')).toBeNull();
    expect(kitConferido(null, 'bico-asa')).toBeNull();
  });

  it('todas as peças trocadas cabem no carro guardado', () => {
    const maior = KITS['kart-padrao']?.map(({ id, opcoes }) => `${id}-${opcoes.at(-1)}`).join('.');
    expect(carroMontadoSchema.safeParse({ ...KART, kit: maior }).success).toBe(true);
    expect(carroMontadoSchema.safeParse({ ...KART, kit: '<b>oi</b>' }).success).toBe(false);
  });

  it('vai do carro guardado até a tela da corrida, sem mudar os números', () => {
    const correr = (carro: CarroMontadoDTO) => {
      const pronto = carroParaCorrida('voce', carro, null, ESTRATEGIA_PADRAO);
      if (!pronto) throw new Error('dados de teste');
      return paraLargada(pronto, 'medio', 'normal');
    };
    const { kit, ...largada } = correr({ ...KART, kit: 'bico-asa' });
    expect(kit).toBe('bico-asa');
    expect(largada).toEqual(correr(KART));
    expect(carroNaLargadaSchema.parse({ ...largada, kit }).kit).toBe('bico-asa');
    expect(carroNaTelaSchema.parse(carroNaTela({ ...largada, kit }, 'mello')).kit).toBe('bico-asa');
    // O kit de um kart num F1 não chega à pista.
    const f1 = { ...KART, carro: undefined };
    expect('kit' in correr({ ...f1, kit: 'bico-asa' })).toBe(false);
  });
});
