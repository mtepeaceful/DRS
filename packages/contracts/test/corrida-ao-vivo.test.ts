import { describe, expect, it } from 'vitest';
import {
  CARGAS_DE_BOOST,
  CARGAS_DE_BOOST_SEM_RECARGA,
  CorridaAoVivo,
  carroOficial,
  circuitoDaCorrida,
  ESTRATEGIA_PADRAO,
  paraLargada,
  premioDaCorrida,
  REGRAS_DAS_EQUIPES,
  refazerCorridaAoVivo,
  simularCorrida,
  voltasDaCorridaAntiga,
  VOLTAS_PARA_RECARREGAR_O_BOOST,
} from '../src/index.js';

function existe<T>(valor: T | null | undefined): T {
  if (valor === null || valor === undefined) throw new Error('dados de teste');
  return valor;
}

const circuito = existe(circuitoDaCorrida('interlagos'));
const carros = REGRAS_DAS_EQUIPES.map((equipe) =>
  paraLargada(existe(carroOficial(equipe.id, ESTRATEGIA_PADRAO)), 'medio', 'normal'),
);

function nova(semente = 42, voltas = 12, regras2026 = true) {
  const corrida = new CorridaAoVivo({ semente, circuito, voltas, carros, regras2026 });
  corrida.largada();
  return corrida;
}

describe('corrida ao vivo', () => {
  it('anda volta a volta até o fim, com todos os carros e a ordem de chegada', () => {
    const corrida = nova();
    const voltas = corrida.terminar();

    expect(voltas).toHaveLength(12);
    expect(corrida.terminou).toBe(true);
    expect(corrida.chegada.sort((a, b) => a - b)).toEqual(carros.map((_, indice) => indice));
    expect(voltas.at(-1)?.eventos.some((evento) => evento.tipo === 'volta-mais-rapida')).toBe(true);
  });

  it('a mesma semente e as mesmas decisões dão a mesma corrida', () => {
    const decisoes = Array.from({ length: 12 }, (_, volta) => ({
      box: volta === 5 ? ('duro' as const) : null,
      motor: 'ataque' as const,
      boost: true,
    }));
    const a = refazerCorridaAoVivo({ semente: 7, circuito, voltas: 12, carros }, 0, decisoes);
    const b = refazerCorridaAoVivo({ semente: 7, circuito, voltas: 12, carros }, 0, decisoes);
    const c = refazerCorridaAoVivo({ semente: 8, circuito, voltas: 12, carros }, 0, decisoes);

    expect(a.historico).toEqual(b.historico);
    expect(a.historico).not.toEqual(c.historico);
  });

  it('o box troca o pneu, zera o desgaste e custa tempo', () => {
    const corrida = nova();
    corrida.proximaVolta(new Map([[0, { box: null, motor: 'normal', boost: false }]]));
    const volta = corrida.proximaVolta(
      new Map([[0, { box: 'macio', motor: 'normal', boost: false }]]),
    );

    expect(volta.carros[0]).toMatchObject({ composto: 'macio', box: expect.any(Number) });
    expect(volta.carros[0]?.desgaste).toBeLessThan(25);
    expect(volta.eventos).toContainEqual(expect.objectContaining({ tipo: 'parada', carro: 0 }));
  });

  it('o boost (corridas antigas) só vale colado no carro da frente e recarrega', () => {
    const corrida = nova(3, 12, false);
    const usos: number[] = [];

    for (let volta = 1; volta <= 12; volta += 1) {
      const podia = corrida.podeUsarBoost(5);
      const resultado = corrida.proximaVolta(
        new Map([[5, { box: null, motor: 'normal', boost: true }]]),
      );
      const carro = resultado.carros[5];
      if (carro?.boost) {
        expect(podia).toBe(true);
        expect(carro.recargaDoBoost).toBe(0);
        usos.push(volta);
      }
    }

    // Uma carga: entre um uso e outro passam as voltas da recarga.
    expect(usos.length).toBeGreaterThan(1);
    for (const [i, volta] of usos.slice(1).entries()) {
      expect(volta - (usos[i] ?? 0)).toBeGreaterThan(VOLTAS_PARA_RECARREGAR_O_BOOST);
    }
    expect(CARGAS_DE_BOOST).toBe(1);
  });

  it('as corridas guardadas antes da recarga continuam com 3 cargas', () => {
    const corrida = new CorridaAoVivo({
      semente: 3,
      circuito,
      voltas: 12,
      carros,
      boostQueRecarrega: false,
      regras2026: false,
    });
    const largada = corrida.largada();
    expect(largada.carros[0]?.boosts).toBe(CARGAS_DE_BOOST_SEM_RECARGA);
    expect(largada.carros[0]?.recargaDoBoost).toBeUndefined();
  });

  it('o prêmio cai com a posição e vale cheio só nas 10 primeiras do dia', () => {
    expect(premioDaCorrida('treino', 1, 12, 0)).toBe(40);
    expect(premioDaCorrida('treino', 12, 12, 0)).toBe(10);
    expect(premioDaCorrida('ranking', 1, 13, 0)).toBe(120);
    expect(premioDaCorrida('ranking', 1, 13, 10)).toBe(12);
    expect(premioDaCorrida('desafio', 7, 13, 0)).toBe(20);
  });

  it('converte as corridas antigas para a tela nova', () => {
    const resultado = simularCorrida({
      semente: 1,
      circuito,
      carros: [
        existe(carroOficial('ferrari', ESTRATEGIA_PADRAO)),
        existe(carroOficial('mercedes', ESTRATEGIA_PADRAO)),
      ],
    });
    const voltas = voltasDaCorridaAntiga(resultado);

    expect(voltas).toHaveLength(resultado.voltas + 1);
    expect(voltas.at(-1)?.ordem).toEqual(resultado.ordem);
  });
});
