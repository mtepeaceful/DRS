import { describe, expect, it } from 'vitest';
import { gridDaPista } from '../src/features/corrida/ao-vivo/quadro';
import { quadroDaCorrida } from '../src/features/corrida/ao-vivo/quadro';
import {
  DESACELERACAO,
  fimDoRelogio,
  posicaoNoRelogio,
} from '../src/features/corrida/ao-vivo/relogio';
import { pistaDoCircuito } from '../src/features/corrida/pista';
import { corridaTerminada } from './corrida-de-teste';

/**
 * A corrida do motor em tempo real na tela: cada carro anda sem pular nem
 * voltar, a corrida inteira, e depois da quadriculada segue na volta de
 * desaceleração, cada um no seu lugar (antes paravam todos em cima da linha).
 */
describe('motor em tempo real na tela', () => {
  for (const circuito of ['interlagos', 'monaco']) {
    it(`${circuito}: ninguém pula nem anda para trás, do grid à volta de desaceleração`, () => {
      const corrida = corridaTerminada({ circuito, semente: 4 });
      const pista = pistaDoCircuito(corrida.circuito);
      if (!pista) throw new Error('sem pista');
      const voltas = corrida.voltasDaCorrida;
      const fim = fimDoRelogio(voltas);
      const grid = gridDaPista(pista);
      const passo = 0.1;
      // Mais rápido que isto (voltas por segundo) é teletransporte: 2,5× o ritmo médio.
      const maximo = (2.5 / corrida.tempoDaVolta) * passo;
      const antes = new Map<number, number>();
      let pior = 0;
      for (let t = 0; t <= fim + 20; t += passo) {
        for (let indice = 0; indice < corrida.carros.length; indice += 1) {
          const posicao = posicaoNoRelogio(
            voltas,
            indice,
            t,
            corrida.tempoDaVolta,
            pista.distanciaNoTempo,
            grid,
          );
          if (!posicao.ativo) {
            antes.delete(indice);
            continue;
          }
          const anterior = antes.get(indice);
          if (anterior !== undefined) {
            const andou = posicao.progresso - anterior;
            expect(andou, `carro ${indice} em ${t.toFixed(1)} s`).toBeGreaterThanOrEqual(-1e-9);
            pior = Math.max(pior, andou);
          }
          antes.set(indice, posicao.progresso);
        }
      }
      expect(pior).toBeLessThan(maximo);
    });
  }

  it('depois da quadriculada: todos passam da linha, na ordem de chegada, sem amontoar', () => {
    const corrida = corridaTerminada({ circuito: 'interlagos', semente: 4 });
    const pista = pistaDoCircuito(corrida.circuito);
    if (!pista) throw new Error('sem pista');
    const voltas = corrida.voltasDaCorrida;
    const t = fimDoRelogio(voltas) + 3;
    const quadro = quadroDaCorrida(corrida, voltas, t, pista, pista.distanciaNoTempo, {
      voce: 0,
    });
    const chegada = voltas.at(-1)?.ordem ?? [];
    const naPista = quadro.carros.filter((carro) => carro.ativo);
    // Ninguém parado na linha: todos já andaram depois dela.
    for (const carro of naPista) expect(carro.progresso).toBeGreaterThan(corrida.voltas);
    // A ordem na tela é a da chegada.
    expect(quadro.ordem.slice(0, naPista.length)).toEqual(
      chegada.filter((indice) => quadro.carros[indice]?.ativo),
    );
    // Cada um num lugar diferente (antes estavam todos no mesmo ponto).
    const lugares = new Set(naPista.map((carro) => carro.progresso.toFixed(5)));
    expect(lugares.size).toBe(naPista.length);
    // O velocímetro mostra a desaceleração (não os 330 km/h de antes).
    const lider = quadro.carros[chegada[0] ?? 0];
    expect(lider?.kmh ?? 999).toBeLessThan(250);
    expect(DESACELERACAO.ritmoFinal).toBeLessThan(1);
  });
});
