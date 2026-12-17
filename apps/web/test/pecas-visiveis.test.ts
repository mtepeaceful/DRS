import { carroNaTela, montagemPadrao, paraLargada } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { pecasVisiveis } from '../src/features/corrida/ao-vivo/pecasVisiveis';

describe('peças que aparecem no carro (proposta 4)', () => {
  it('asa baixa em Monza, alta em Mônaco e sidepod pela refrigeração', () => {
    expect(pecasVisiveis({ 'asa-traseira': 'arrasto', 'asa-dianteira': 'arrasto' })).toEqual({
      asaTraseira: -1,
      asaDianteira: -1,
      sidepod: 0,
    });
    expect(pecasVisiveis({ 'asa-traseira': 'carga', laterais: 'refrigeracao' })).toMatchObject({
      asaTraseira: 1,
      sidepod: 1,
    });
    expect(pecasVisiveis({ laterais: 'rebaixo' }).sidepod).toBe(-1);
    expect(pecasVisiveis(undefined)).toEqual({ asaTraseira: 0, asaDianteira: 0, sidepod: 0 });
  });

  it('o acerto da asa também mexe no desenho, sem passar dos limites', () => {
    const baixa = pecasVisiveis({}, { asa: 1, altura: 3, suspensao: 3 });
    const alta = pecasVisiveis({ 'asa-traseira': 'carga' }, { asa: 5, altura: 3, suspensao: 3 });

    expect(baixa.asaTraseira).toBeLessThan(0);
    expect(alta.asaTraseira).toBe(1);
  });

  it('o carro da tela leva as peças visíveis da montagem e o acerto da asa', () => {
    const carro = paraLargada(
      {
        id: 'voce',
        nome: 'Teste',
        equipe: 'ferrari',
        atributos: {
          reta: 70,
          curva: 70,
          tracao: 70,
          frenagem: 70,
          energia: 70,
          confiabilidade: 70,
        },
        montagem: { ...montagemPadrao(), 'asa-traseira': 'arrasto', laterais: 'refrigeracao' },
        estrategia: { pneus: 'medio-duro', motor: 'normal' },
        acerto: { asa: 2, altura: 3, suspensao: 3 },
      },
      'medio',
      'normal',
    );

    expect(carroNaTela(carro, null).aparencia).toEqual({
      'asa-traseira': 'arrasto',
      'asa-dianteira': 'padrao',
      laterais: 'refrigeracao',
      asa: 2,
    });
  });
});
