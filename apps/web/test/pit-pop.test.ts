import { alvoDaPorca, type VoltaDaCorrida } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import {
  boxDaEquipe,
  equipesNaOrdem,
  MEIA_DO_PIT,
  naVoltaRapida,
  ondeNoPit,
  paradaNoRelogio,
} from '../src/features/corrida/ao-vivo/box';
import { CenaDoPitPop, type DadosDoPitPop } from '../src/features/corrida/ao-vivo/pitPop';
import { posicaoNoRelogio } from '../src/features/corrida/ao-vivo/relogio';
import { TEXTOS_DO_PIT_POP } from '../src/features/corrida/ao-vivo/pitPopNaTela';

const carro = (tempo: number, box: number | null = null) => ({
  tempo,
  box,
  composto: 'medio' as const,
  desgaste: 0,
  motor: 'normal' as const,
});

/** 3 voltas de 60 s; o carro 0 para no começo da volta 2 (20 s no box, 2,5 s parado). */
function voltas(): VoltaDaCorrida[] {
  return [
    { volta: 0, ordem: [0, 1], carros: [carro(0), carro(0)], eventos: [] },
    { volta: 1, ordem: [0, 1], carros: [carro(60), carro(61)], eventos: [] },
    {
      volta: 2,
      ordem: [1, 0],
      carros: [carro(140, 20), carro(121)],
      eventos: [{ volta: 2, tipo: 'parada', carro: 0, composto: 'duro', parado: 2.5 }],
    },
    { volta: 3, ordem: [1, 0], carros: [carro(200), carro(181)], eventos: [] },
  ] as unknown as VoltaDaCorrida[];
}

describe('pit lane na tela', () => {
  it('a parada cabe na janela do box, sem mudar o progresso de ninguém', () => {
    const lista = voltas();
    const parada = paradaNoRelogio(lista, 0, 70, 60, 0.5);
    expect(parada).not.toBeNull();
    if (!parada) return;
    expect(parada.volta).toBe(2);
    expect(parada.novo).toBe('duro');
    // Entra ~3,5% antes da linha e volta ~3,5% depois do box.
    expect(posicaoNoRelogio(lista, 0, parada.entrada, 60).progresso).toBeCloseTo(
      1 - MEIA_DO_PIT,
      2,
    );
    expect(posicaoNoRelogio(lista, 0, parada.saida, 60).progresso).toBeCloseTo(1 + MEIA_DO_PIT, 2);
    expect(parada.saiu - parada.trabalho).toBeCloseTo(2.5);
    // Freia até o box, fica parado e acelera até a saída, sem pulo.
    expect(ondeNoPit(parada, parada.entrada).s).toBeCloseTo(0);
    expect(ondeNoPit(parada, parada.chegou + 0.1).s).toBeCloseTo(0.5);
    expect(ondeNoPit(parada, parada.chegou + 0.1).kmh).toBe(0);
    expect(ondeNoPit(parada, parada.saida).s).toBeCloseTo(1);
    expect(ondeNoPit(parada, parada.trabalho + 1.25).trabalho).toBeCloseTo(0.5);
    // Fora da janela e para quem não parou: nada.
    expect(paradaNoRelogio(lista, 0, 20, 60, 0.5)).toBeNull();
    expect(paradaNoRelogio(lista, 1, 70, 60, 0.5)).toBeNull();
  });

  it('na classificação, o carro sai do box pelo pit lane antes da volta rápida', () => {
    const saindo = naVoltaRapida(-0.1, 0.3);
    expect(saindo?.pit?.s).toBeGreaterThan(0.3);
    expect(saindo?.pit?.s).toBeLessThan(1);
    expect(naVoltaRapida(0, 0.3)?.progresso).toBeCloseTo(MEIA_DO_PIT);
    expect(naVoltaRapida(1, 0.3)?.progresso).toBeCloseTo(1);
    expect(naVoltaRapida(-1, 0.3)).toBeNull();
    expect(naVoltaRapida(1.5, 0.3)).toBeNull();
  });

  it('cada equipe para no seu box', () => {
    const equipes = equipesNaOrdem([
      { equipe: 'mclaren' },
      { equipe: 'mclaren' },
      { equipe: 'ferrari' },
    ]);
    expect(equipes).toEqual(['mclaren', 'ferrari']);
    expect(boxDaEquipe(equipes, 'ferrari')).toBeGreaterThan(boxDaEquipe(equipes, 'mclaren'));
  });
});

const dados = (extra: Partial<DadosDoPitPop> = {}): DadosDoPitPop => ({
  foto: {
    imagem: null,
    proporcao: 0.36,
    rodas: [
      [0.7, 0.83, 0.8, 1],
      [0.7, 0.83, 0, 0.2],
      [0.07, 0.2, 0.79, 0.99],
      [0.07, 0.2, 0.01, 0.21],
    ],
  },
  cor: '#ff8000',
  cor2: '#17171b',
  base: 2.6,
  parado: 2.7,
  lenta: false,
  antigo: 'medio',
  novo: 'duro',
  jogavel: true,
  hora: 'dia',
  leve: false,
  textos: TEXTOS_DO_PIT_POP.pt,
  ...extra,
});

describe('Pit Pop: aperte as porcas', () => {
  it('sem apertar nada, a equipe faz sozinha com o tempo do motor', () => {
    const cena = new CenaDoPitPop(dados());
    for (let u = 0; u < 5; u += 0.016) cena.atualizar(u);
    expect(cena.jogou).toBe(false);
    expect(cena.jogada()).toBeNull();
    expect(cena.paradoFinal).toBe(2.7);
    expect(cena.liberado).toBeCloseTo(2.7, 1);
  });

  it('4 perfeitas: a jogada vai para o servidor e a parada fica mais rápida', () => {
    const cena = new CenaDoPitPop(dados());
    for (let k = 0; k < 4; k += 1) {
      const alvo = alvoDaPorca(2.6, k);
      cena.atualizar(alvo - 0.01);
      expect(cena.apertar(alvo + 0.01)).toBe(true);
    }
    cena.atualizar(5);
    expect(cena.notas()).toEqual(['perfeito', 'perfeito', 'perfeito', 'perfeito']);
    expect(cena.jogada()?.toques).toEqual([0.01, 0.01, 0.01, 0.01]);
    expect(cena.paradoFinal).toBeCloseTo(2.6 * 0.9);
  });

  it('apertar cedo demais é ignorado; não apertar depois de jogar espana', () => {
    const cena = new CenaDoPitPop(dados());
    expect(cena.apertar(0.05)).toBe(false);
    const alvo = alvoDaPorca(2.6, 0);
    cena.atualizar(alvo - 0.05);
    expect(cena.apertar(alvo - 0.03)).toBe(true);
    for (let u = alvo; u < 6; u += 0.016) cena.atualizar(u);
    expect(cena.notas()).toEqual(['perfeito', 'espanou', 'espanou', 'espanou']);
    expect(cena.jogada()?.toques).toEqual([-0.03, null, null, null]);
    expect(cena.paradoFinal).toBeGreaterThan(5);
  });

  it('na parada automática (ou na sala) não dá para apertar', () => {
    const cena = new CenaDoPitPop(dados({ jogavel: false, lenta: true, parado: 7 }));
    expect(cena.apertar(alvoDaPorca(2.6, 0))).toBe(false);
    for (let u = 0; u < 8; u += 0.016) cena.atualizar(u);
    // Pneu preso: o carro só sai no tempo do motor.
    expect(cena.liberado).toBeCloseTo(7, 1);
  });
});
