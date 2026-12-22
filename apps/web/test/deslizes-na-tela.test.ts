import { TIPOS_DE_DESLIZE } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { ANTES_DO_ERRO, DEPOIS_DO_ERRO, encenar } from '../src/features/corrida/ao-vivo/deslize';
import {
  dentroDaProxima,
  foraNoDeslize,
  ladoDoMotor,
} from '../src/features/corrida/ao-vivo/lado-da-curva';

describe('erros de pilotagem na tela', () => {
  it('o carro vai e volta sem pulo; quem bate ou quebra fica lá', () => {
    for (const tipo of TIPOS_DE_DESLIZE) {
      const dura = 2;
      const em = (desde: number) => encenar({ tipo, desde, dura, onde: 0.3 });
      const fica = tipo === 'batida' || tipo === 'parou';
      const de = fica ? -4 : -ANTES_DO_ERRO;
      const ate = fica ? 20 : dura + DEPOIS_DO_ERRO;
      expect(em(de).peso, tipo).toBeCloseTo(0);
      expect(em(ate).peso, tipo).toBeCloseTo(fica ? 1 : 0);
      let antes = em(de);
      for (let t = de; t <= ate; t += 1 / 60) {
        const agora = em(t);
        expect(Math.abs(agora.peso - antes.peso), tipo).toBeLessThan(0.03);
        expect(Math.abs(agora.giro - antes.giro), tipo).toBeLessThan(0.15);
        antes = agora;
      }
      // Rodou uma volta inteira: termina apontando para a frente de novo.
      if (tipo === 'rodada') expect(Math.cos(antes.giro)).toBeCloseTo(1);
    }
  });

  it('só levanta poeira quem sai do asfalto', () => {
    const meio = (tipo: 'zebra' | 'travada' | 'larga') =>
      encenar({ tipo, desde: 1, dura: 2, onde: 0.3 });
    expect(meio('zebra').poeira).toBe(0);
    expect(meio('travada').fumaca).toBe(1);
    expect(meio('larga').poeira).toBe(1);
    expect(meio('larga').borda).toBeGreaterThan(0.5);
  });
});

describe('dentro e fora viram um lado da pista', () => {
  // 100 amostras: curva para a esquerda no 20 e para a direita no 60.
  const curvaLisa = new Float64Array(100);
  curvaLisa.fill(0.02, 18, 23);
  curvaLisa.fill(-0.02, 58, 63);
  const tracado = { N: 100, curvaLisa };

  it('olha a próxima curva, também na emenda da volta', () => {
    expect(dentroDaProxima(tracado, 0.1)).toBe(1);
    expect(dentroDaProxima(tracado, 0.4)).toBe(-1);
    expect(dentroDaProxima(tracado, 0.9)).toBe(1);
    // Por dentro (−1 no motor) para uma curva à esquerda: o lado esquerdo da pista.
    const posicao = { progresso: 3.1, lado: -1, noBox: false, ativo: true };
    expect(ladoDoMotor(tracado, posicao)).toBe(1);
  });

  it('a travada abre para fora da curva que vem; a saída larga, da que passou', () => {
    const erro = { desde: 0, dura: 1, onde: 0.4 };
    expect(foraNoDeslize(tracado, { ...erro, tipo: 'travada' })).toBe(1);
    expect(foraNoDeslize(tracado, { ...erro, tipo: 'larga' })).toBe(-1);
  });
});
