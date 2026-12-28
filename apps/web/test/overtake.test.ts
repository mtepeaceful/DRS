import { describe, expect, it } from 'vitest';
import type { VoltaDaCorrida } from '@drs/contracts';
import {
  bandeiraSemOvertake,
  distanciaNaLinha,
  distanciaNoSetor,
  overtakeNoRelogio,
  usouNaVolta,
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

describe('Overtake na linha (motor 22 e 23)', () => {
  const naLinha = [
    voltas[0],
    {
      volta: 1,
      chuva: false,
      // Você (0) cruza 0,6 s depois de um retardatário (2), uma volta inteira atrás.
      carros: [carro(190.6), carro(185), carro(100)],
      ordem: [1, 0, 2],
      eventos: [],
    },
  ] as unknown as VoltaDaCorrida[];

  it('vale o carro logo à frente na pista, retardatário incluído', () => {
    expect(distanciaNaLinha(naLinha, 0, 2, 90)).toBeCloseTo(0.6);
    // O líder (1) não tem ninguém perto: o mais próximo na pista está a 84,4 s.
    expect(distanciaNaLinha(naLinha, 1, 2, 90)).toBeCloseTo(84.4);
  });

  it('VSC, safety car e a volta depois da vermelha não deixam ligar', () => {
    const comBandeira = (anterior: string, atual?: string) =>
      [
        { bandeira: anterior },
        ...(atual ? [{ bandeira: atual }] : []),
      ] as unknown as VoltaDaCorrida[];
    expect(bandeiraSemOvertake(comBandeira('verde', 'amarela'), 1)).toBe(false);
    expect(bandeiraSemOvertake(comBandeira('verde', 'vsc'), 1)).toBe(true);
    expect(bandeiraSemOvertake(comBandeira('sc'), 1)).toBe(true);
    expect(bandeiraSemOvertake(comBandeira('vermelha', 'verde'), 1)).toBe(true);
  });
});

describe('o Overtake que passa da linha', () => {
  const carro = (tempo: number, overtake?: [number, number], boost = Boolean(overtake)) =>
    ({ carros: [{ tempo, boost, box: null, ...(overtake ? { overtake } : {}) }] }) as never;

  it('continua ligado na volta seguinte, e não conta como o desta volta', () => {
    const voltas = [carro(0), carro(90, [84, 95]), carro(180, [84, 95])];
    expect(overtakeNoRelogio(voltas, 0, 2, 92)?.falta).toBeCloseTo(3);
    expect(usouNaVolta(voltas, 0, 1)).toBe(true);
    expect(usouNaVolta(voltas, 0, 2)).toBe(false);
  });

  it('ligando outro depois, o começo da volta ainda mostra o que sobrou', () => {
    const voltas = [carro(0), carro(90, [84, 95]), carro(180, [120, 131])];
    expect(overtakeNoRelogio(voltas, 0, 2, 92)?.falta).toBeCloseTo(3);
    expect(overtakeNoRelogio(voltas, 0, 2, 100)).toBeNull();
    expect(usouNaVolta(voltas, 0, 2)).toBe(true);
  });

  it('box ou bandeira desligam na linha', () => {
    const voltas = [carro(0), carro(90, [84, 95]), carro(200)];
    expect(overtakeNoRelogio(voltas, 0, 1, 88)).not.toBeNull();
    expect(overtakeNoRelogio(voltas, 0, 2, 92)).toBeNull();
  });
});
