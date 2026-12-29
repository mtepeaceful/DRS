import { CIRCUITOS_DA_CORRIDA, pontosDaVolta } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import {
  AVISO_DA_FREADA,
  escolhaInicial,
  VoltaJogada,
} from '../src/features/corrida/ao-vivo/volta-jogada';

const volta = { abre: 7, tempo: 80 };
const em = (fracao: number) => volta.abre + fracao * volta.tempo;
const previa = {
  passo: 0,
  jogos: 4,
  temUsado: false,
  podeFicar: true,
  risco: 0.1,
  vacuo: { ganho: 0.1, carros: [] },
  rival: null,
};

describe('a sua volta rápida', () => {
  it('em toda pista dá para soltar a bateria na maior reta e frear no ponto, de 1× a 8×', () => {
    for (const { id } of CIRCUITOS_DA_CORRIDA) {
      const { reta, freada } = pontosDaVolta(id);
      for (const ritmo of [1, 2, 4, 8]) {
        const jogada = new VoltaJogada(id, volta);
        const naReta = em(reta[0] + 0.002);
        const noPonto = em(freada);
        const apertos = [
          { t: naReta, qual: 'maiorReta' },
          { t: noPonto, qual: 'noPonto' },
        ].sort((a, b) => a.t - b.t);
        // Em 8× a janela da freada pode cobrir a reta: aí a bateria sai antes ou depois dela.
        const longe = Math.abs(naReta - noPonto) > AVISO_DA_FREADA * ritmo;
        if (!longe) continue;
        for (const { t, qual } of apertos)
          expect(jogada.apertar(t, ritmo)?.qual, `${id} ${ritmo}×`).toBe(qual);
        const acao = jogada.entregar(em(0.5));
        expect(acao?.freada, id).toBeCloseTo(0, 5);
        expect(acao?.bateria, id).toBeCloseTo(reta[0] + 0.002, 5);
        expect(jogada.entregar(em(1)), 'uma vez só').toBeNull();
      }
    }
  });

  it('o ponteiro avisa sempre 1,2 s de verdade antes, e quem não aperta não perde a volta', () => {
    const { freada } = pontosDaVolta('monza');
    for (const ritmo of [1, 8]) {
      const jogada = new VoltaJogada('monza', volta);
      const inicio = em(freada) - AVISO_DA_FREADA * ritmo;
      expect(jogada.momento(inicio - 0.05, ritmo).botao).toBe('bateria');
      expect(jogada.momento(inicio + 0.01, ritmo).botao).toBe('freada');
      // Trocar a velocidade no meio não faz o ponteiro pular.
      expect(jogada.momento(em(freada), 2).ponteiro).toBeCloseTo(0, 5);
      expect(jogada.momento(em(freada) + ritmo, ritmo).botao).toBe('bateria');
      expect(jogada.entregar(em(0.99))).toBeNull();
    }
    const tarde = new VoltaJogada('monza', volta);
    tarde.momento(em(freada) - 1, 1);
    expect(tarde.apertar(em(freada) + AVISO_DA_FREADA * 0.6, 1)).toMatchObject({
      qual: 'passou',
      tempo: null,
    });
  });

  it('já vem marcado sair com pneu novo; com tempo na segunda chance, ficar', () => {
    expect(escolhaInicial(previa)).toEqual({ sair: true, pneu: 'novo', vacuo: null });
    expect(escolhaInicial({ ...previa, passo: 1, jogos: 3 }).sair).toBe(false);
    expect(escolhaInicial({ ...previa, passo: 1, podeFicar: false }).sair).toBe(true);
    expect(escolhaInicial({ ...previa, passo: 4, jogos: 0 }).pneu).toBe('usado');
  });
});
