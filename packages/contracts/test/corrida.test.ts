import { describe, expect, it } from 'vitest';
import {
  type CarroNaCorrida,
  CIRCUITOS_DA_CORRIDA,
  circuitoDaCorrida,
  ESTRATEGIA_PADRAO,
  ordemNaVolta,
  resultadoDaCorridaSchema,
  simularCorrida,
  sorteador,
} from '../src/corrida.js';
import { fichaDoCarro } from '../src/garagem.js';

function carro(equipe: string, estrategia = ESTRATEGIA_PADRAO): CarroNaCorrida {
  const ficha = fichaDoCarro({
    versao: 1,
    nome: equipe,
    base: { ano: 2026, equipe },
    pecas: {},
    pintura: null,
    volante: null,
  });
  if (!ficha) throw new Error('equipe de teste não existe');

  return {
    id: equipe,
    nome: equipe,
    equipe,
    atributos: ficha.atributos,
    montagem: ficha.montagem,
    estrategia,
  };
}

const interlagos = circuitoDaCorrida('interlagos');
if (!interlagos) throw new Error('sem Interlagos');

describe('simulador de corrida', () => {
  it('a mesma semente dá sempre a mesma corrida', () => {
    const pedido = {
      semente: 1234,
      circuito: interlagos,
      carros: [carro('ferrari'), carro('mclaren')],
    };

    expect(simularCorrida(pedido)).toEqual(simularCorrida(pedido));
    expect(simularCorrida({ ...pedido, semente: 99 })).not.toEqual(simularCorrida(pedido));
  });

  it('o sorteador é estável e fica entre 0 e 1', () => {
    const a = sorteador(7);
    const b = sorteador(7);
    const valores = Array.from({ length: 100 }, () => a());

    expect(valores).toEqual(Array.from({ length: 100 }, () => b()));
    expect(valores.every((valor) => valor >= 0 && valor < 1)).toBe(true);
  });

  it('o resultado segue o formato, com uma volta a mais (a largada) por carro', () => {
    const resultado = simularCorrida({
      semente: 5,
      circuito: interlagos,
      carros: [carro('ferrari'), carro('haas', { pneus: 'macio-medio-macio', motor: 'ataque' })],
    });

    expect(resultadoDaCorridaSchema.parse(resultado)).toEqual(resultado);
    expect(resultado.tempos.every((linha) => linha.length === interlagos.voltas + 1)).toBe(true);
    expect(resultado.ordem).toHaveLength(2);
    expect(
      resultado.eventos.filter((evento) => evento.tipo === 'parada' && evento.carro === 1),
    ).toHaveLength(2);
  });

  it('o carro melhor ganha quase sempre, mas não sempre', () => {
    let vitorias = 0;

    for (let semente = 1; semente <= 300; semente += 1) {
      const circuito = CIRCUITOS_DA_CORRIDA[semente % CIRCUITOS_DA_CORRIDA.length] ?? interlagos;
      const resultado = simularCorrida({
        semente,
        circuito,
        carros: [carro('ferrari'), carro('cadillac')],
      });
      if (resultado.ordem[0] === 0) vitorias += 1;
    }

    expect(vitorias).toBeGreaterThan(240);
    expect(vitorias).toBeLessThan(300);
  });

  it('quem quebra fica atrás de quem terminou', () => {
    const tempos = [
      [0, 80, null],
      [0.4, 81, 162],
    ];

    expect(ordemNaVolta(tempos, 2)).toEqual([1, 0]);
  });
});
