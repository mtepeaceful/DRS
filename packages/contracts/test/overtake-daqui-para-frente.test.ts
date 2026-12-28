import { describe, expect, it } from 'vitest';
import {
  carrosOficiais,
  circuitoDaCorrida,
  type DecisaoDaVolta,
  gridDeReserva,
  type PedidoDaCorridaAoVivo,
  refazerCorridaAoVivo,
} from '../src/index.js';

const NORMAL: DecisaoDaVolta = { box: null, motor: 'normal', boost: false };

function pedido(circuito: string, semente: number, extra: Partial<PedidoDaCorridaAoVivo> = {}) {
  const pista = circuitoDaCorrida(circuito);
  if (!pista) throw new Error(circuito);
  const carros = carrosOficiais(gridDeReserva(), pista, semente, 'seco', 0);
  return { semente, circuito: pista, voltas: 20, carros, clima: 'seco' as const, ...extra };
}

/** As voltas até `ate`, sem Overtake e com ele apertado `em` segundos depois da linha. */
function comESem(corrida: PedidoDaCorridaAoVivo, carro: number, ate: number, em: number) {
  const antes = Array.from({ length: ate - 1 }, () => NORMAL);
  const rodar = (ultima: DecisaoDaVolta) =>
    refazerCorridaAoVivo(corrida, carro, [...antes, ultima], ate).historico;
  return {
    sem: rodar(NORMAL),
    com: rodar({ ...NORMAL, boost: true, overtakeEm: em }),
  };
}

/** Casos de Monza (semente, carro, volta) em que o sorteio antigo mudava o começo da volta. */
const CASOS: [semente: number, carro: number, volta: number][] = [
  [2, 14, 4],
  [3, 0, 4],
  [3, 10, 4],
  [3, 20, 3],
];

/** Quantos marcos de antes do aperto mudaram de hora, somando todos os carros. */
function mexeuNoPassado(
  [semente, carro, volta]: (typeof CASOS)[number],
  extra: Partial<PedidoDaCorridaAoVivo> = {},
) {
  const { sem, com } = comESem(pedido('monza', semente, extra), carro, volta, 65);
  const janela = com[volta]?.carros[carro]?.overtake;
  if (!janela) throw new Error('o Overtake não ligou');
  let mudou = 0;
  for (const [outro, dele] of (com[volta]?.carros ?? []).entries()) {
    for (const [k, marco] of (dele.marcos ?? []).entries()) {
      const era = sem[volta]?.carros[outro]?.marcos?.[k] ?? marco;
      if (Math.max(marco, era) < janela[0] - 0.2 && Math.abs(marco - era) > 0.002) mudou += 1;
    }
  }
  return mudou;
}

const VERSAO_27 = { overtakeDaquiParaFrente: false, defesaAutomatica: false };

describe('Overtake daqui para a frente', () => {
  it.each(CASOS)('apertar não muda o que já passou (semente %i, carro %i)', (...caso) => {
    expect(mexeuNoPassado(caso)).toBe(0);
    // As corridas guardadas antes disso continuam com o sorteio delas.
    expect(mexeuNoPassado(caso, VERSAO_27)).toBeGreaterThan(0);
  });

  it('depois de voltas sem ordens, apertar também não muda o começo da volta', () => {
    let ligou = 0;
    for (const volta of [5, 6, 7, 8]) {
      const { sem, com } = comESem(pedido('losail', 8, { jogadores: [8] }), 8, volta, 40);
      const antes = sem[volta]?.carros[8];
      const depois = com[volta]?.carros[8];
      if (!depois?.overtake) continue;
      ligou += 1;
      const desde = depois.overtake[0];
      for (const [k, marco] of (depois.marcos ?? []).entries())
        if (marco < desde - 0.2) expect(marco).toBeCloseTo(antes?.marcos?.[k] ?? 0, 2);
    }
    expect(ligou).toBeGreaterThan(0);
  });

  it('quem ainda gasta o da volta passada pode ligar outro quando ele acaba', () => {
    let conferidos = 0;
    for (const semente of [3, 8]) {
      const corrida = pedido('zandvoort', semente);
      for (let volta = 3; volta <= 8; volta += 1) {
        const ate = (extra: DecisaoDaVolta) =>
          refazerCorridaAoVivo(
            corrida,
            8,
            [
              ...Array.from({ length: volta - 2 }, () => NORMAL),
              { ...NORMAL, boost: true, overtakeEm: 68 },
              extra,
            ],
            volta,
          ).historico;
        const sem = ate(NORMAL);
        const comeco = sem[volta - 1]?.carros[8]?.tempo ?? 0;
        // Só interessa quando sobrou para a volta nova e ele passou na linha perto de alguém.
        const sobrou = (sem[volta]?.carros[8]?.overtake?.[1] ?? 0) - comeco;
        const com = ate({ ...NORMAL, boost: true, overtakeEm: 30 })[volta]?.carros[8]?.overtake;
        if (sobrou <= 0 || !com || com[0] < comeco) continue;
        conferidos += 1;
        expect(com[0]).toBeCloseTo(comeco + 30, 2);
        expect(com[1] - com[0]).toBeCloseTo(11, 2);
        // Antes de acabar o primeiro, apertar de novo não faz nada.
        const cedo = ate({ ...NORMAL, boost: true, overtakeEm: Math.max(0, sobrou - 0.5) });
        expect(cedo[volta]?.carros[8]?.overtake).toEqual(sem[volta]?.carros[8]?.overtake);
      }
    }
    expect(conferidos).toBeGreaterThan(0);
  }, 20_000);
});
