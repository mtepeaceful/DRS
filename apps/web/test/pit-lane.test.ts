import {
  carroParaCorrida,
  carrosOficiais,
  CIRCUITOS_DA_CORRIDA,
  CorridaAoVivo,
  ESTRATEGIA_PADRAO,
  gridDeReserva,
  IDS_DOS_CIRCUITOS,
  paraLargada,
} from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { boxDaEquipe, equipesNaOrdem } from '../src/features/corrida/ao-vivo/box';
import {
  corridaNoPit,
  dentroDoPit,
  encostam,
  noPlano,
  paradasDaCorrida,
  pitDaPista,
  refazerParada,
} from '../src/features/corrida/ao-vivo/pit-lane';
import { posicaoNoRelogio } from '../src/features/corrida/ao-vivo/relogio';
import { pistaDoCircuito } from '../src/features/corrida/pista';

/** Uma corrida curta com as paradas planejadas. `comVoce`: mais um carro no box da McLaren. */
function correr(id: string, semente = 5, clima: 'seco' | 'forte' = 'seco', comVoce = false) {
  const circuito = CIRCUITOS_DA_CORRIDA.find((item) => item.id === id);
  const pista = pistaDoCircuito(id);
  if (!circuito || !pista) throw new Error('dados de teste');
  const carros = carrosOficiais(gridDeReserva(), circuito, semente, clima, comVoce ? 1 : 0);
  if (comVoce) {
    const base = { ano: 2026 as const, equipe: 'mclaren' };
    const montado = {
      versao: 1 as const,
      nome: 'Eu',
      base,
      pecas: {},
      pintura: null,
      volante: null,
    };
    const meu = carroParaCorrida('voce', montado, null, ESTRATEGIA_PADRAO);
    if (!meu) throw new Error('dados de teste');
    carros.unshift(paraLargada(meu, clima === 'seco' ? 'medio' : 'chuva', 'normal'));
  }
  const corrida = new CorridaAoVivo({ semente, circuito, voltas: 12, carros, clima });
  corrida.largada();
  corrida.terminar();
  const doPit = corridaNoPit(pista, circuito, corrida.historico);
  const equipes = equipesNaOrdem(carros.map((carro) => ({ equipe: carro.equipe ?? '' })));
  const vagas = carros.map((carro) => boxDaEquipe(equipes, carro.equipe ?? ''));
  return { circuito, doPit, paradas: paradasDaCorrida(doPit, vagas) };
}

describe('pit lane de cada pista', () => {
  it('em todas: linhas, rampa e boxes na ordem, 80 km/h (60 em Mônaco)', () => {
    for (const id of IDS_DOS_CIRCUITOS) {
      const pista = pistaDoCircuito(id);
      const circuito = CIRCUITOS_DA_CORRIDA.find((item) => item.id === id);
      if (!pista?.tracado || !circuito) continue;
      const lane = pitDaPista(pista, circuito);
      expect(lane.liga, id).toBeLessThan(lane.primeiroBox);
      expect(lane.ultimoBox, id).toBeLessThan(lane.desliga);
      expect(lane.limite * 3.6, id).toBeCloseTo(id === 'monaco' ? 60 : 80);
      expect(dentroDoPit(lane, lane.liga - lane.rampa - 1), id).toBe(0);
      expect(dentroDoPit(lane, (lane.liga + lane.desliga) / 2), id).toBe(1);
    }
  });

  it.each(['red_bull_ring', 'monaco'])(
    '%s: sem pulo, no limitador entre as linhas e parado o tempo do motor',
    (id) => {
      const { doPit, paradas } = correr(id);
      const { lane, comprimento } = doPit;
      let vistas = 0;
      paradas.forEach((lista, carro) =>
        lista.forEach((parada) => {
          vistas += 1;
          const { plano } = parada;
          const naCorrida = (t: number) =>
            (posicaoNoRelogio(doPit.voltas, carro, t, doPit.tempoDaVolta, doPit.mapa).progresso -
              plano.volta +
              1) *
            comprimento;
          // Sai da corrida e volta para ela no mesmo lugar.
          expect(noPlano(lane, plano, plano.entrada).x).toBeCloseTo(naCorrida(plano.entrada), 0);
          expect(
            Math.abs(noPlano(lane, plano, plano.saida).x - naCorrida(plano.saida)),
          ).toBeLessThan(4);
          let antes = noPlano(lane, plano, plano.entrada);
          for (let t = plano.entrada + 0.05; t < plano.saida; t += 0.05) {
            const agora = noPlano(lane, plano, t);
            const pulo = Math.abs(agora.x - antes.x - ((agora.v + antes.v) / 2) * 0.05);
            expect(pulo).toBeLessThan(0.35);
            expect(agora.x).toBeGreaterThanOrEqual(antes.x - 1e-6);
            if (agora.x > lane.liga + 1 && agora.x < lane.desliga - 1)
              expect(agora.v).toBeLessThanOrEqual(lane.limite + 0.1);
            antes = agora;
          }
          const { trabalho, saiu } = plano;
          expect(saiu - trabalho).toBeCloseTo(parada.parado);
          expect(noPlano(lane, plano, (trabalho + saiu) / 2)).toMatchObject({ v: 0, parado: true });
          expect(noPlano(lane, plano, (trabalho + saiu) / 2).trabalho).toBeCloseTo(0.5);
        }),
      );
      expect(vistas).toBeGreaterThan(10);
    },
  );
});

/** Por quantos segundos dois carros ocupam o mesmo lugar entre as linhas do limitador. */
function sobrepostos({ doPit, paradas }: ReturnType<typeof correr>) {
  const { lane } = doPit;
  const planos = paradas.flatMap((lista) => lista.map((parada) => parada.plano));
  let segundos = 0;
  planos.forEach((a, i) =>
    planos.slice(i + 1).forEach((b) => {
      const ate = Math.min(a.saida, b.saida);
      for (let t = Math.max(a.entrada, b.entrada); t < ate; t += 0.05) {
        const [xa, xb] = [noPlano(lane, a, t).x, noPlano(lane, b, t).x];
        if (Math.min(xa, xb) < lane.liga || Math.max(xa, xb) > lane.desliga) continue;
        if (encostam(doPit, a, b, t)) segundos += 0.05;
      }
    }),
  );
  return segundos;
}

describe('carros no box', () => {
  // Três carros no box da mesma equipe, e na chuva quase todos param na mesma volta.
  it.each([
    ['bahrain', 5, 'seco'],
    ['zandvoort', 7, 'seco'],
    ['silverstone', 11, 'forte'],
    ['spa', 5, 'forte'],
    ['monaco', 3, 'forte'],
  ] as const)('%s (%i, %s): ninguém ocupa o lugar do outro', (id, semente, clima) => {
    const corrida = correr(id, semente, clima, true);
    expect(corrida.paradas.flat().length).toBeGreaterThan(15);
    // Em Mônaco os boxes são colados: sobra um raspão de um décimo.
    expect(sobrepostos(corrida)).toBeLessThan(0.5);
  });

  it('o colega só entra na vaga depois que o outro sai, sem mudar a troca', () => {
    const { paradas } = correr('bahrain', 5, 'seco', true);
    const doBox = paradas
      .flat()
      .filter((parada) => parada.vaga === paradas[0]?.[0]?.vaga)
      .sort((a, b) => a.plano.naLinha - b.plano.naLinha);
    const naFila = doBox.filter((parada) => parada.plano.fila > 0);
    expect(naFila.length).toBeGreaterThan(0);
    for (const parada of naFila) {
      const antes = doBox[doBox.indexOf(parada) - 1];
      expect(parada.plano.trabalho).toBeGreaterThanOrEqual((antes?.plano.largou ?? 0) + 2 - 1e-6);
      expect(parada.plano.saiu - parada.plano.trabalho).toBeCloseTo(parada.parado);
    }
  });

  it('solto mais tarde no minigame, o carro ainda espera quem passa', () => {
    const { doPit, paradas } = correr('zandvoort', 7, 'seco', true);
    const parada = paradas[0]?.[0];
    if (!parada) throw new Error('dados de teste');
    const outros = paradas
      .flat()
      .filter((outra) => outra.vaga !== parada.vaga)
      .map((outra) => outra.plano);
    for (const atraso of [0.5, 2, 4, 6]) {
      const liberado = parada.plano.saiu + atraso;
      const plano = refazerParada(doPit, 0, parada, outros, { liberado });
      expect(plano.saiu).toBeCloseTo(liberado);
      expect(plano.largou).toBeGreaterThanOrEqual(liberado - 1e-6);
      for (let t = plano.largou; t < plano.tDesliga; t += 0.1)
        for (const outro of outros)
          if (t > outro.entrada && t < outro.saida)
            expect(encostam(doPit, plano, outro, t)).toBe(false);
    }
  });
});
