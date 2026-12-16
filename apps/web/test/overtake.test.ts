import { describe, expect, it } from 'vitest';
import type { VoltaDaCorrida } from '@drs/contracts';
import {
  distanciaNoSetor,
  overtakeNoRelogio,
  segundosNaVolta,
} from '../src/features/corrida/ao-vivo/overtake';
import { parteNosSetores } from '../src/features/corrida/ao-vivo/relogio';

const carro = (tempo: number, extras: object = {}) =>
  ({
    tempo,
    composto: 'medio',
    desgaste: 0,
    bateria: 80,
    boosts: 0,
    motor: 'normal',
    box: null,
    boost: false,
    ...extras,
  }) as VoltaDaCorrida['carros'][number];

const voltas = [
  {
    volta: 0,
    chuva: false,
    overtakeNaHora: true,
    carros: [carro(0.5), carro(0)],
    ordem: [1, 0],
    eventos: [],
  },
  {
    volta: 1,
    chuva: false,
    carros: [
      carro(90.2, { parciais: [30.3, 60.1], boost: true, overtake: [40, 51] }),
      carro(90, { parciais: [30, 61] }),
    ],
    ordem: [1, 0],
    eventos: [],
  },
] as unknown as VoltaDaCorrida[];

describe('Overtake de 11 s na tela', () => {
  it('a distância vale no começo do setor', () => {
    expect(distanciaNoSetor(voltas, 0, 1, 0)).toBeCloseTo(0.5);
    expect(distanciaNoSetor(voltas, 0, 1, 1)).toBeCloseTo(0.3);
    // No 3º setor o carro 0 já passou: ninguém na frente.
    expect(distanciaNoSetor(voltas, 0, 1, 2)).toBeNull();
  });

  it('manda a hora do aperto desde o começo da volta', () => {
    expect(segundosNaVolta(voltas, 0, 1, 40.5)).toBeCloseTo(40);
  });

  it('a barra esvazia em 11 s', () => {
    expect(overtakeNoRelogio(voltas, 0, 1, 39)).toBeNull();
    expect(overtakeNoRelogio(voltas, 0, 1, 45.5)?.fracao).toBeCloseTo(0.5);
    expect(overtakeNoRelogio(voltas, 0, 1, 51)).toBeNull();
  });

  it('o carro não pula quando liga: só acelera dali', () => {
    const semOvertake = parteNosSetores(39.9, 0.5, [30.3, 60.9], 91);
    const com = parteNosSetores(39.9, 0.5, [30.3, 60.1], 90.2, { overtake: [40, 51] });
    expect(com).toBeCloseTo(semOvertake, 3);
  });
});
