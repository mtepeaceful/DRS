import { describe, expect, it } from 'vitest';
import {
  carrosOficiais,
  circuitoDaCorrida,
  climasDaCorrida,
  CorridaAoVivo,
  gridDeReserva,
  tempoDaCorrida,
} from '../src/index.js';

const circuito = circuitoDaCorrida('spa') ?? circuitoDaCorrida('interlagos');
if (!circuito) throw new Error('dados de teste');
const VOLTAS = 20;
const tempos = Array.from({ length: 400 }, (_, semente) => ({
  semente,
  ...tempoDaCorrida(semente, circuito, VOLTAS, 'pista'),
}));
const comFim = tempos.filter(({ para }) => para !== null);

function correr(semente: number, chuvaQuePara: boolean) {
  if (!circuito) throw new Error('dados de teste');
  const corrida = new CorridaAoVivo({
    semente,
    circuito,
    voltas: VOLTAS,
    carros: carrosOficiais(gridDeReserva(), circuito, semente, 'seco', 0),
    clima: 'pista',
    chuvaQuePara,
  });
  return [corrida.largada(), ...corrida.terminar()];
}

describe('a chuva que para', () => {
  it('às vezes para, e aí a pista só seca, volta a volta, até o fim', () => {
    expect(comFim.length).toBeGreaterThan(10);
    for (const { climas, molhada, comeca, para } of comFim) {
      if (comeca === null || para === null) throw new Error('sem chuva');
      expect(para).toBeGreaterThanOrEqual(comeca + 2);
      expect(para).toBeLessThanOrEqual(VOLTAS - 2);
      let agua = 1;
      for (let volta = para; volta <= VOLTAS; volta += 1) {
        const agora = molhada[volta] ?? 0;
        expect(agora).toBeLessThanOrEqual(agua);
        agua = agora;
      }
      expect(climas.at(-1)).toBe('seco');
      expect(climas.slice(comeca, para)).not.toContain('seco');
    }
  });

  it('não muda quando começa a chover, nem as corridas secas', () => {
    for (const { semente, climas, comeca } of tempos) {
      const antes = climasDaCorrida(semente, circuito, VOLTAS, 'pista');
      const primeira = antes.findIndex((clima) => clima !== 'seco');
      expect(comeca).toBe(primeira < 0 ? null : primeira);
      if (primeira < 0) expect(climas).toEqual(antes);
    }
  });

  it('a chuva escolhida no treino vale a corrida inteira', () => {
    for (const { semente } of tempos.slice(0, 50)) {
      const tempo = tempoDaCorrida(semente, circuito, VOLTAS, 'forte');
      expect(tempo.para).toBeNull();
      expect(tempo.climas).toEqual(climasDaCorrida(semente, circuito, VOLTAS, 'forte'));
    }
  });

  it('a equipe avisa antes da chuva, quando ela para e na hora do pneu liso', () => {
    const caso = comFim.find(({ comeca }) => (comeca ?? 0) > 3);
    if (!caso) throw new Error('sem caso');
    const voltas = correr(caso.semente, true);
    const quando = (tipo: string) =>
      voltas.flatMap(({ volta, eventos }) => (eventos.some((e) => e.tipo === tipo) ? [volta] : []));
    expect(quando('chuva-vem')).toEqual([(caso.comeca ?? 0) - 2]);
    expect(quando('chuva')).toEqual([caso.comeca]);
    expect(quando('chuva-para')).toEqual([caso.para]);
    expect(quando('pista-seca')).toHaveLength(1);
    expect(voltas[caso.para ?? 0]?.chuva).toBeFalsy();
    expect(voltas[caso.para ?? 0]?.molhada).toBeGreaterThan(0);
  });

  it('desligada (motores antigos), nada disso aparece', () => {
    for (const { semente } of comFim.slice(0, 5)) {
      const voltas = correr(semente, false);
      expect(voltas.some(({ molhada }) => molhada !== undefined)).toBe(false);
      const tipos = voltas.flatMap(({ eventos }) => eventos.map(({ tipo }) => tipo as string));
      for (const novo of ['chuva-vem', 'chuva-para', 'pista-seca'])
        expect(tipos).not.toContain(novo);
      expect(voltas.at(-1)?.chuva).toBe(true);
    }
  });
});
