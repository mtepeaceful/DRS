import type { EventoAoVivo, VoltaDaCorrida } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import {
  type Cabeca,
  mexerCabeca,
  novaCabeca,
} from '../src/features/corrida/primeira-pessoa/capacete';
import {
  type CorridaDoReplay,
  horaDaUltrapassagem,
  ritmoDoReplay,
  roteiro,
  trechoAoVivo,
  trechosDaCorrida,
} from '../src/features/corrida/primeira-pessoa/diretor';
import {
  type CarroFilmado,
  criarDrone,
  vistaDoDrone,
} from '../src/features/corrida/primeira-pessoa/drone';

/** Os tempos de cada carro ao fim de cada volta; a ordem sai deles. */
function volta(numero: number, tempos: (number | null)[], eventos: EventoAoVivo[] = []) {
  const ordem = tempos
    .map((tempo, carro) => ({ carro, tempo: tempo ?? Infinity }))
    .sort((a, b) => a.tempo - b.tempo)
    .map(({ carro }) => carro);
  return {
    volta: numero,
    chuva: false,
    ordem,
    eventos,
    carros: tempos.map((tempo) => ({
      tempo,
      composto: 'medio' as const,
      desgaste: 0,
      bateria: 100,
      boosts: 0,
      motor: 'normal' as const,
      box: null,
      boost: false,
    })),
  } satisfies VoltaDaCorrida;
}
/** O carro 0 larga 1 s atrás do 1 e passa por ele na metade da volta 2. */
const corrida: CorridaDoReplay = {
  tempoDaVolta: 90,
  voltas: [
    volta(0, [1, 0, 3]),
    volta(1, [91, 90, 93]),
    volta(2, [180, 181, 183], [{ volta: 2, tipo: 'ultrapassagem', carro: 0, alvo: 1 }]),
    volta(3, [270, 272, 274], [{ volta: 3, tipo: 'volta-mais-rapida', carro: 0, tempo: 90 }]),
  ],
};

describe('diretor do replay', () => {
  it('acha a hora da ultrapassagem no meio da volta', () => {
    const hora = horaDaUltrapassagem(corrida, 2, 0, 1);
    expect(hora).toBeGreaterThan(130);
    expect(hora).toBeLessThan(142);
    // Quem não terminou a volta na frente não passou.
    expect(horaDaUltrapassagem(corrida, 2, 2, 1)).toBeNull();
  });

  it('durante a corrida mostra o último lance e nunca o que ainda não aconteceu', () => {
    const hora = horaDaUltrapassagem(corrida, 2, 0, 1) ?? 0;
    const antes = trechoAoVivo(corrida, 0, hora - 10);
    expect(antes.tipo).toBe('ao-vivo');
    expect(antes.ate).toBe(hora - 10);
    const depois = trechoAoVivo(corrida, 0, hora + 2);
    expect(depois).toMatchObject({ tipo: 'ultrapassagem', carro: 0, alvo: 1, ate: hora + 2 });
    expect(trechoAoVivo(corrida, 0, hora + 80).tipo).toBe('ao-vivo');
  });

  it('no fim vai da largada à chegada, em ordem e sem repetir pedaço', () => {
    const trechos = trechosDaCorrida(corrida, 0);
    expect(trechos.map((t) => t.tipo)).toEqual(['largada', 'ultrapassagem', 'chegada']);
    trechos.slice(1).forEach((t, i) => expect(t.de).toBeGreaterThanOrEqual(trechos[i]?.ate ?? 0));
  });

  it('só mostra lance de carro que está na cena, e quem abandonou vê o vencedor chegar', () => {
    const { voltas } = corrida;
    const quebrei = { ...corrida, voltas: [...voltas.slice(0, 3), volta(3, [null, 272, 274])] };
    const trechos = trechosDaCorrida(quebrei, 0, (carro) => carro !== 0);
    expect(trechos.map((t) => [t.tipo, t.carro])).toEqual([
      ['largada', 0],
      ['chegada', 1],
    ]);
  });

  it('os planos cobrem o trecho inteiro sem repetir a câmera, com e sem T-Cam', () => {
    const lances = [...trechosDaCorrida(corrida, 0), trechoAoVivo(corrida, 0, 60)];
    for (const trecho of lances)
      for (const vez of [0, 1])
        for (const temTcam of [true, false]) {
          const planos = roteiro(trecho, vez, temTcam);
          expect(planos[0]?.de).toBe(trecho.de);
          expect(planos.at(-1)?.ate).toBeCloseTo(trecho.ate, 9);
          planos.slice(1).forEach((p, i) => {
            expect(p.de).toBeCloseTo(planos[i]?.ate ?? NaN, 9);
            expect(p.camera).not.toBe(planos[i]?.camera);
          });
          if (!temTcam) expect(planos.some((p) => p.camera === 'tcam')).toBe(false);
        }
  });

  it('a câmera lenta é só em volta do lance', () => {
    const trecho = { de: 0, ate: 10, instante: 6, carro: 0, volta: 1, tipo: 'batida' as const };
    expect(ritmoDoReplay(trecho, 6)).toBeCloseTo(0.4);
    expect(ritmoDoReplay(trecho, 2)).toBe(1);
    expect(ritmoDoReplay({ ...trecho, tipo: 'ao-vivo', instante: undefined } as never, 6)).toBe(1);
  });
});

const livre = {
  livre: (x: number, z: number) => ({ x, z, chao: 0, teto: Infinity }),
  carroPerto: () => false,
};
const reta = (x: number): CarroFilmado => ({
  x,
  y: 0,
  z: 0,
  rumo: 0,
  kmh: 300,
  gLado: 0,
  gReta: 0,
});

describe('câmera de drone', () => {
  it('dá a volta no carro sem pulo, inclusive na emenda', () => {
    for (let t = 0; t < 60; t += 1 / 60) {
      const a = vistaDoDrone(t);
      const b = vistaDoDrone(t + 1 / 60);
      expect(b.azimute - a.azimute).toBeGreaterThanOrEqual(0);
      expect(b.azimute - a.azimute).toBeLessThan(0.03);
      expect(Math.abs(b.altura - a.altura)).toBeLessThan(0.03);
    }
  });

  it('fica sempre fora do carro, perto dele e acima do chão', () => {
    const drone = criarDrone();
    for (let k = 0; k < 1800; k += 1) {
      const x = k * 1.4;
      const { posicao } = drone.voar(reta(x), livre, 1 / 60);
      const d = Math.hypot(posicao.x - x, posicao.z);
      expect(d).toBeGreaterThan(3.4);
      expect(d).toBeLessThan(8);
      expect(posicao.y).toBeGreaterThanOrEqual(0.45);
    }
  });

  it('deita para dentro da curva; com movimento reduzido fica reto e atrás', () => {
    const curva = { ...reta(0), gLado: 4 };
    const drone = criarDrone();
    const calmo = criarDrone();
    let vista = drone.voar(curva, livre, 1 / 60);
    let quieta = calmo.voar(curva, livre, 1 / 60, true);
    for (let k = 0; k < 90; k += 1) {
      vista = drone.voar(curva, livre, 1 / 60);
      quieta = calmo.voar(curva, livre, 1 / 60, true);
    }
    // Curva para a esquerda, carro para +x: a esquerda é −z.
    expect(vista.cima.z).toBeLessThan(-0.15);
    expect(quieta.cima.z).toBeCloseTo(0);
    expect(quieta.posicao.x).toBeLessThan(-4);
  });

  it('não atravessa o muro nem o teto do túnel e sobe quando passa por cima de outro carro', () => {
    const apertado = {
      livre: (x: number, z: number) => ({ x, z: Math.max(-3, Math.min(3, z)), chao: 0, teto: 2 }),
      carroPerto: () => true,
    };
    const drone = criarDrone();
    for (let k = 0; k < 1500; k += 1) {
      const { posicao } = drone.voar(reta(k), apertado, 1 / 60);
      expect(Math.abs(posicao.z)).toBeLessThan(3.3);
      expect(posicao.y).toBeLessThanOrEqual(2);
      if (k > 60) expect(posicao.y).toBeGreaterThan(1.9);
    }
  });
});

describe('câmera do capacete', () => {
  const forcas = { gLado: 4, gReta: -5, esterco: 0.2, zebra: 0 };
  const segurar = (c: Cabeca, calmo: boolean) => {
    for (let k = 0; k < 120; k += 1) mexerCabeca(c, forcas, 1 / 60, calmo);
    return c;
  };
  it('deita de 5° a 10° para dentro da curva e cai para a frente na freada', () => {
    const c = segurar(novaCabeca(), false);
    const graus = (c.deita * 180) / Math.PI;
    expect(graus).toBeGreaterThan(5);
    expect(graus).toBeLessThan(10);
    expect(c.vira).toBeGreaterThan(0);
    expect(c.frente).toBeGreaterThan(0.02);
  });
  it('não mexe com movimento reduzido', () => {
    expect(segurar(novaCabeca(), true)).toEqual(novaCabeca());
  });
});
