import { describe, expect, it } from 'vitest';
import { parteDoTamanho, premioDaCorrida } from '../src/corrida-da-garagem.js';
import { voltasDaCorrida } from '../src/corrida-regras.js';
import { JOGADOR_DE_TODO_DIA, projecaoDaEconomia } from '../src/economia-projetada.js';

describe('economia recalibrada (T10)', () => {
  it.each(['mclaren', 'williams', 'cadillac'])(
    '%s: a peça mais cara em até 2 dias, carro com todas as peças boas em ~2 semanas, nível 5 em 1 a 2 meses e meio',
    (equipe) => {
      const projecao = projecaoDaEconomia(equipe, JOGADOR_DE_TODO_DIA);

      expect(projecao.primeiraPeca).toBeLessThanOrEqual(2);
      expect(projecao.melhorMontagem).toBeGreaterThanOrEqual(5);
      expect(projecao.melhorMontagem).toBeLessThanOrEqual(16);
      expect(projecao.evolucaoTotal).toBeGreaterThanOrEqual(30);
      expect(projecao.evolucaoTotal).toBeLessThanOrEqual(76);
    },
  );

  it('o prêmio acompanha o tamanho da corrida: a curta paga ~1/3', () => {
    const padrao = voltasDaCorrida('monza', 'normal');
    const curta = voltasDaCorrida('monza', 'curta');
    const cheio = premioDaCorrida('treino', 1, 24, 0);
    const daCurta = premioDaCorrida('treino', 1, 24, 0, parteDoTamanho(curta, padrao));

    expect(parteDoTamanho(padrao, padrao)).toBe(1);
    expect(daCurta / cheio).toBeGreaterThan(0.28);
    expect(daCurta / cheio).toBeLessThan(0.4);
    // Três curtas (o tempo de uma padrão) não rendem mais que uma padrão.
    expect(3 * daCurta).toBeLessThanOrEqual(cheio + 1);
  });

  it('a parte nunca passa de 1 nem cai abaixo de 1/5', () => {
    expect(parteDoTamanho(80, 40)).toBe(1);
    expect(parteDoTamanho(1, 40)).toBe(0.2);
    expect(parteDoTamanho(10, 0)).toBe(1);
  });
});
