import { describe, expect, it } from 'vitest';
import {
  ATRIBUTOS_DO_CARRO,
  type Atributo,
  CIRCUITOS_DA_CORRIDA,
  CorridaAoVivo,
  carrosOficiais,
  dentroDaZona,
  type DecisaoDaVolta,
  ESTRATEGIA_PADRAO,
  gridDeReserva,
  juntarDecisao,
  freandoNoMapa,
  MARCOS_DA_VOLTA,
  mapaDaVolta,
  montagemPadrao,
  type PedidoDaCorridaAoVivo,
  paraLargada,
  refazerCorridaAoVivo,
  ritmoNoMapa,
  voltasDaCorrida,
} from '../src/index.js';

const reserva = gridDeReserva();
const pista = (id: string) => {
  const circuito = CIRCUITOS_DA_CORRIDA.find((c) => c.id === id);
  if (!circuito) throw new Error('sem pista');
  return circuito;
};

function voce(valor = 73) {
  return paraLargada(
    {
      id: 'voce',
      nome: 'Você',
      equipe: 'mclaren',
      atributos: Object.fromEntries(ATRIBUTOS_DO_CARRO.map((id) => [id, valor])) as Record<
        Atributo,
        number
      >,
      montagem: montagemPadrao(),
      estrategia: ESTRATEGIA_PADRAO,
    },
    'medio',
    'normal',
  );
}

function pedido(id: string, semente: number, extras: Partial<PedidoDaCorridaAoVivo> = {}) {
  const circuito = pista(id);
  return {
    semente,
    circuito,
    voltas: voltasDaCorrida(id, 'normal'),
    carros: [voce(), ...carrosOficiais(reserva, circuito, semente, 'seco', 1)],
    clima: 'seco' as const,
    ...extras,
  } satisfies PedidoDaCorridaAoVivo;
}

function correr(p: PedidoDaCorridaAoVivo) {
  const corrida = new CorridaAoVivo(p);
  corrida.largada();
  while (!corrida.terminou) corrida.proximaVolta(new Map());
  return corrida;
}

const ultrapassagens = (corrida: CorridaAoVivo) =>
  corrida.historico.flatMap((volta) => volta.eventos).filter((e) => e.tipo === 'ultrapassagem')
    .length;

describe('motor em tempo real (versões 24 e 25)', () => {
  it('cada volta traz 23 marcos em ordem e 25 lados; o último marco vem antes da chegada', () => {
    const corrida = correr(pedido('interlagos', 3));
    let comMarcos = 0;
    for (const volta of corrida.historico.slice(1)) {
      for (const [indice, carro] of volta.carros.entries()) {
        if (!carro.marcos || carro.tempo === null) continue;
        comMarcos += 1;
        const inicio = corrida.historico[volta.volta - 1]?.carros[indice]?.tempo ?? 0;
        expect(carro.marcos).toHaveLength(MARCOS_DA_VOLTA - 1);
        expect(carro.lados).toHaveLength(MARCOS_DA_VOLTA + 1);
        const tempos = [inicio + (carro.box ?? 0), ...carro.marcos, carro.tempo];
        for (let k = 1; k < tempos.length; k += 1) {
          expect(tempos[k] as number).toBeGreaterThanOrEqual((tempos[k - 1] as number) - 1e-3);
        }
        for (const lado of carro.lados ?? []) expect(Math.abs(lado)).toBeLessThanOrEqual(1);
      }
    }
    expect(comMarcos).toBeGreaterThan(500);
  });

  it('ninguém atravessa o outro: quem troca de posição entre dois marcos estava de lado', () => {
    for (const semente of [1, 2, 3]) {
      const corrida = correr(pedido('bahrain', semente));
      for (const volta of corrida.historico.slice(1)) {
        if ((volta.bandeira ?? 'verde') !== 'verde') continue;
        const carros = volta.carros
          .map((carro, indice) => ({ carro, indice }))
          .filter(({ carro }) => carro.marcos && carro.tempo !== null && carro.box === null);
        for (let k = 1; k < MARCOS_DA_VOLTA - 1; k += 1) {
          for (const a of carros) {
            for (const b of carros) {
              if (a.indice >= b.indice) continue;
              const antesA = a.carro.marcos?.[k - 1] as number;
              const antesB = b.carro.marcos?.[k - 1] as number;
              const depoisA = a.carro.marcos?.[k] as number;
              const depoisB = b.carro.marcos?.[k] as number;
              // Só os que andam juntos (menos de 1 s) e trocam de ordem neste trecho.
              if (Math.abs(antesA - antesB) > 1) continue;
              if (Math.sign(antesA - antesB) === Math.sign(depoisA - depoisB)) continue;
              if (Math.abs(depoisA - depoisB) < 0.02 || Math.abs(antesA - antesB) < 0.02) continue;
              const lados = [
                a.carro.lados?.[k] ?? 0,
                a.carro.lados?.[k + 1] ?? 0,
                b.carro.lados?.[k] ?? 0,
                b.carro.lados?.[k + 1] ?? 0,
              ];
              const deLado = Math.max(
                Math.abs((lados[0] as number) - (lados[2] as number)),
                Math.abs((lados[1] as number) - (lados[3] as number)),
              );
              expect(
                deLado,
                `volta ${volta.volta}, ${a.indice}×${b.indice}, marco ${k}`,
              ).toBeGreaterThan(0.25);
            }
          }
        }
      }
    }
  });

  it('o Overtake apertado no meio da volta não muda nada antes do aperto (sem teletransporte)', () => {
    const base = pedido('monza', 5);
    const sem = correr(base);
    const normal = (): DecisaoDaVolta => ({ box: null, motor: 'normal', boost: false });
    const semAperto = refazerCorridaAoVivo(
      base,
      0,
      Array.from({ length: sem.voltas }, normal),
      sem.voltas,
    );
    const aperto = 30;
    let testadas = 0;
    let ganhou = 0;
    for (let volta = 3; volta < sem.voltas - 1 && testadas < 6; volta += 1) {
      const decisoes = Array.from({ length: sem.voltas }, normal);
      decisoes[volta] = juntarDecisao(decisoes[volta], { boost: true, overtakeEm: aperto });
      const com = refazerCorridaAoVivo(base, 0, decisoes, sem.voltas);
      const antes = semAperto.historico[volta + 1];
      const depois = com.historico[volta + 1];
      // Só as voltas em que o Overtake ligou (liberado na linha).
      if (!depois?.carros[0]?.boost) continue;
      testadas += 1;
      const inicio = semAperto.historico[volta]?.carros[0]?.tempo ?? 0;
      const hora = inicio + aperto;
      for (const [indice, carro] of (antes?.carros ?? []).entries()) {
        const outro = depois.carros[indice];
        for (const [k, tempo] of (carro.marcos ?? []).entries()) {
          if (tempo >= hora - 0.1) break;
          expect(outro?.marcos?.[k], `volta ${volta}, carro ${indice}, marco ${k}`).toBeCloseTo(
            tempo,
            3,
          );
        }
      }
      // E depois do aperto o seu carro nunca anda mais devagar (colado no da frente,
      // sem zona de ataque, pode não ganhar nada, e o ar sujo de chegar antes tira uns
      // milésimos: o Overtake rende no fim das retas).
      expect(depois.carros[0]?.tempo ?? 0).toBeLessThan((antes?.carros[0]?.tempo ?? 0) + 0.05);
      if ((depois.carros[0]?.tempo ?? 0) < (antes?.carros[0]?.tempo ?? 0)) ganhou += 1;
    }
    expect(testadas).toBeGreaterThan(0);
    expect(ganhou).toBeGreaterThan(0);
  }, 60_000);

  it('cada pista perto das ultrapassagens de 2026: Mônaco poucas, Monza muitas', () => {
    const media = (id: string) =>
      [1, 2].reduce((soma, semente) => soma + ultrapassagens(correr(pedido(id, semente))), 0) / 2;
    const monaco = media('monaco');
    const monza = media('monza');
    // 2026 (OpenF1, sem box e largada), nas voltas do jogo: Mônaco ~35, Monza ~170.
    expect(monaco).toBeGreaterThan(15);
    expect(monaco).toBeLessThan(55);
    expect(monza).toBeGreaterThan(120);
    expect(monza).toBeGreaterThan(monaco * 3);
  }, 60_000);

  it('2026: quem é passado devolve na reta seguinte (yo-yo), sem trava de 10 s', () => {
    const corrida = correr(pedido('monza', 3));
    const passadas = corrida.historico.flatMap((v) =>
      v.eventos
        .filter((e) => e.tipo === 'ultrapassagem')
        .map((e) => ({ volta: v.volta, carro: e.carro, alvo: e.alvo })),
    );
    const devolvidas = passadas.filter((p, i) =>
      passadas
        .slice(i + 1)
        .some((q) => q.carro === p.alvo && q.alvo === p.carro && q.volta - p.volta <= 1),
    ).length;
    expect(devolvidas).toBeGreaterThan(3);
  }, 30_000);

  it('as zonas de ataque são as freadas fortes de cada pista', () => {
    const monza = mapaDaVolta('monza');
    const monaco = mapaDaVolta('monaco');
    expect(monza?.zonas).toHaveLength(3);
    expect(monaco?.zonas.length).toBeGreaterThanOrEqual(2);
    for (const zona of [...(monza?.zonas ?? []), ...(monaco?.zonas ?? [])]) {
      // A freada fica dentro da zona.
      expect(dentroDaZona(zona, zona.freada)).toBe(true);
    }
    if (monza) expect(monza.zonas.some((z) => freandoNoMapa(monza, z.freada + 0.003))).toBe(true);
    // Na reta o carro vai perto da máxima; no ápice, bem abaixo.
    const z = monza?.zonas[0];
    if (!monza || !z) throw new Error('sem mapa');
    expect(ritmoNoMapa(monza, z.freada - 0.005)).toBeGreaterThan(0.8);
    expect(ritmoNoMapa(monza, z.fim - 0.005)).toBeLessThan(0.5);
  });

  it('a mesma semente e as mesmas decisões dão a mesma corrida (replay)', () => {
    const a = correr(pedido('spa', 9));
    const b = correr(pedido('spa', 9));
    expect(b.historico).toEqual(a.historico);
  });

  it('as corridas antigas (até a versão 23) continuam sem marcos, por setores', () => {
    const antiga = correr(pedido('spa', 9, { tempoReal: false }));
    expect(antiga.historico.some((v) => v.carros.some((c) => c.marcos))).toBe(false);
    expect(antiga.historico.some((v) => v.carros.some((c) => c.parciais))).toBe(true);
  });
});
