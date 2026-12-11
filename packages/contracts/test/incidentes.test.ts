import { describe, expect, it } from 'vitest';
import {
  CIRCUITOS_DA_CORRIDA,
  carrosOficiais,
  CorridaAoVivo,
  type FatoresDeRisco,
  gridDeReserva,
  multiplicadorDeRisco,
  nivelDeRisco,
  refazerCorridaAoVivo,
  type VoltaDaCorrida,
} from '../src/index.js';

const reserva = gridDeReserva();

function correr(semente: number, voltas = 12, incidentes = true) {
  const circuito = CIRCUITOS_DA_CORRIDA[semente % CIRCUITOS_DA_CORRIDA.length];
  if (!circuito) throw new Error('dados de teste');
  const carros = carrosOficiais(reserva, circuito, semente, 'seco', 0);
  const corrida = new CorridaAoVivo({ semente, circuito, voltas, carros, incidentes });
  corrida.largada();
  return { corrida, voltas: corrida.terminar(), circuito, carros };
}

const neutro: FatoresDeRisco = {
  consistencia: 50,
  clima: 'seco',
  composto: 'medio',
  desgaste: 20,
  distancia: 2,
  perto: 0,
  motor: 'normal',
  boost: false,
  momento: 'normal',
  tracao: 50,
  dano: false,
};

describe('incidentes, safety car e bandeiras', () => {
  const corridas = Array.from({ length: 300 }, (_, indice) => correr(indice + 1));
  const todas = corridas.flatMap((item) => item.voltas);
  const eventos = (tipo: string) =>
    todas.flatMap((volta) => volta.eventos).filter((e) => e.tipo === tipo);

  it('desligados, é o motor da versão 3: sem bandeira nem incidente', () => {
    const { voltas } = correr(7, 12, false);
    expect(voltas.every((volta) => volta.bandeira === undefined)).toBe(true);
    const tipos = new Set(voltas.flatMap((volta) => volta.eventos.map((e) => e.tipo)));
    for (const tipo of ['erro', 'batida', 'safety-car', 'vsc', 'bandeira-vermelha']) {
      expect(tipos.has(tipo as never)).toBe(false);
    }
  });

  it('a mesma semente e as mesmas decisões dão a mesma corrida, com incidentes', () => {
    const { circuito, carros } = correr(11);
    const pedido = { semente: 11, circuito, voltas: 12, carros };
    const decisoes = Array.from({ length: 12 }, () => ({
      box: null,
      motor: 'ataque' as const,
      boost: true,
    }));
    expect(refazerCorridaAoVivo(pedido, 0, decisoes).historico).toEqual(
      refazerCorridaAoVivo(pedido, 0, decisoes).historico,
    );
  });

  it('acontecem erros, batidas, VSC, safety car e (raramente) vermelha', () => {
    const com = (tipo: string) =>
      corridas.filter((item) => item.voltas.some((v) => v.eventos.some((e) => e.tipo === tipo)))
        .length / corridas.length;
    expect(eventos('erro').length).toBeGreaterThan(100);
    expect(eventos('batida').length).toBeGreaterThan(50);
    expect(com('safety-car')).toBeGreaterThan(0.2);
    expect(com('safety-car')).toBeLessThan(0.5);
    expect(com('vsc')).toBeGreaterThan(0.15);
    expect(com('vsc')).toBeLessThan(0.45);
    expect(com('bandeira-vermelha')).toBeLessThan(0.08);
  });

  it('sob VSC e safety car ninguém ultrapassa, e no safety car o pelotão anda junto', () => {
    const neutras = todas.filter((volta) => volta.bandeira === 'sc' || volta.bandeira === 'vsc');
    expect(neutras.length).toBeGreaterThan(0);
    for (const volta of neutras) {
      expect(volta.eventos.filter((e) => e.tipo === 'ultrapassagem')).toEqual([]);
    }
    for (const volta of todas.filter((item) => item.bandeira === 'sc')) {
      const tempos = volta.ordem
        .map((indice) => volta.carros[indice]?.tempo)
        .filter((tempo): tempo is number => tempo !== null && tempo !== undefined);
      for (let i = 1; i < tempos.length; i += 1) {
        expect((tempos[i] ?? 0) - (tempos[i - 1] ?? 0)).toBeLessThan(1);
      }
    }
  });

  it('nas 2 últimas voltas não sai safety car, e nada sai depois do limite', () => {
    for (const { voltas } of corridas) {
      const marcados = voltas
        .flatMap((volta) => volta.eventos)
        .filter((e) => ['safety-car', 'vsc', 'bandeira-vermelha'].includes(e.tipo));
      expect(marcados.length).toBeLessThanOrEqual(2);
      for (const evento of marcados) {
        if (evento.tipo === 'safety-car') expect(evento.volta).toBeLessThan(10);
      }
    }
  });

  it('depois da vermelha: relargada com troca de pneu grátis', () => {
    const achada = corridas.find((item) =>
      item.voltas.some((v) => v.bandeira === 'vermelha' && v.volta < 12),
    );
    expect(achada).toBeDefined();
    const vermelha = achada?.voltas.find((v) => v.bandeira === 'vermelha') as VoltaDaCorrida;
    const seguinte = achada?.voltas.find((v) => v.volta === vermelha.volta + 1) as VoltaDaCorrida;
    expect(seguinte.eventos.some((e) => e.tipo === 'relargada')).toBe(true);
    const paradas = seguinte.eventos.filter((e) => e.tipo === 'parada');
    expect(paradas.length).toBeGreaterThan(0);
    expect(paradas.every((e) => e.parado === 0)).toBe(true);
  });

  it('asa danificada: o carro vai ao box e o dano some', () => {
    const danos = todas.flatMap((volta) => volta.eventos).filter((e) => e.tipo === 'dano');
    expect(danos.length).toBeGreaterThan(0);
    for (const { voltas } of corridas) {
      for (const evento of voltas.flatMap((v) => v.eventos).filter((e) => e.tipo === 'dano')) {
        const depois = voltas.filter((v) => v.volta > evento.volta + 1);
        const consertou = depois.some((v) =>
          v.eventos.some((e) => e.tipo === 'parada' && e.carro === evento.carro),
        );
        const ficou = depois.at(-1)?.carros[evento.carro ?? -1];
        if (depois.length > 1 && ficou?.tempo !== null)
          expect(consertou || !ficou?.dano).toBe(true);
      }
    }
  });

  it('o risco sobe com ataque, boost, briga colada, chuva e pneu gasto', () => {
    expect(multiplicadorDeRisco(neutro)).toBeCloseTo(1);
    expect(nivelDeRisco(multiplicadorDeRisco(neutro))).toBe('baixo');
    const briga = { ...neutro, motor: 'ataque' as const, boost: true, distancia: 0.3, perto: 2 };
    expect(multiplicadorDeRisco(briga)).toBeGreaterThan(2);
    expect(multiplicadorDeRisco({ ...neutro, desgaste: 95 })).toBeGreaterThan(1.5);
    const chuva = { ...neutro, clima: 'forte' as const, composto: 'chuva' as const };
    expect(multiplicadorDeRisco({ ...chuva, consistencia: 20 })).toBeGreaterThan(
      multiplicadorDeRisco({ ...chuva, consistencia: 80 }) * 2,
    );
    expect(nivelDeRisco(multiplicadorDeRisco({ ...chuva, composto: 'macio' }))).toBe('alto');
    expect(multiplicadorDeRisco({ ...neutro, momento: 'neutralizada' })).toBeLessThan(0.5);
  });
});
