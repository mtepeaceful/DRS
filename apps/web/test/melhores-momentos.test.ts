import type { EventoAoVivo, VoltaDaCorrida } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import {
  melhoresMomentos,
  podioDaCorrida,
  saldoDePosicoes,
} from '../src/features/corrida/ao-vivo/melhoresMomentos';

function volta(
  numero: number,
  ordem: number[],
  eventos: EventoAoVivo[] = [],
  tempos?: (number | null)[],
): VoltaDaCorrida {
  return {
    volta: numero,
    chuva: false,
    ordem,
    eventos,
    carros: ordem
      .map((carro) => carro)
      .sort((a, b) => a - b)
      .map((carro) => ({
        tempo: tempos ? (tempos[carro] ?? null) : numero * 90 + ordem.indexOf(carro),
        composto: 'medio' as const,
        desgaste: 0,
        bateria: 100,
        boosts: 0,
        motor: 'normal' as const,
        box: null,
        boost: false,
      })),
  };
}

describe('melhores momentos da corrida', () => {
  it('põe o que é do jogador e o que acontece no topo na frente', () => {
    const voltas = [
      volta(0, [0, 1, 2, 3, 4]),
      volta(1, [0, 1, 2, 3, 4], [{ volta: 1, tipo: 'ultrapassagem', carro: 4, alvo: 3 }]),
      volta(2, [0, 1, 2, 4, 3], [{ volta: 2, tipo: 'ultrapassagem', carro: 1, alvo: 0 }]),
      volta(3, [1, 0, 2, 4, 3], [{ volta: 3, tipo: 'batida', carro: 3 }]),
    ];
    const lista = melhoresMomentos(voltas, 4);
    const pesos = lista.map((momento) => `${momento.tipo}:${momento.volta}`);
    expect(pesos).toContain('batida:3');
    expect(lista.find((momento) => momento.tipo === 'ultrapassagem' && momento.seu)?.carro).toBe(4);
    // Em ordem de corrida.
    expect(lista.map((momento) => momento.volta)).toEqual(
      [...lista.map((momento) => momento.volta)].sort((a, b) => a - b),
    );
  });

  it('limita as ultrapassagens dos outros, mas sempre mostra as do jogador', () => {
    const eventos: EventoAoVivo[] = [];
    const voltas: VoltaDaCorrida[] = [volta(0, [0, 1, 2, 3, 4, 5])];
    for (let n = 1; n <= 8; n += 1) {
      voltas.push(
        volta(n, [0, 1, 2, 3, 4, 5], [{ volta: n, tipo: 'ultrapassagem', carro: 2, alvo: 3 }]),
      );
    }
    voltas.push(
      volta(9, [0, 1, 2, 3, 4, 5], [{ volta: 9, tipo: 'ultrapassagem', carro: 5, alvo: 4 }]),
    );
    expect(eventos).toHaveLength(0);
    const lista = melhoresMomentos(voltas, 5, 10);
    expect(
      lista.filter((momento) => momento.tipo === 'ultrapassagem' && !momento.seu),
    ).toHaveLength(3);
    expect(lista.some((momento) => momento.seu && momento.carro === 5)).toBe(true);
  });

  it('o pódio tem os 3 primeiros que terminaram e a diferença para o vencedor', () => {
    const final = volta(2, [2, 0, 1, 3], [], [92.5, 95, 90, null]);
    final.ordem = [2, 0, 1, 3];
    const podio = podioDaCorrida(final);
    expect(podio.map((linha) => linha.carro)).toEqual([2, 0, 1]);
    expect(podio[0]?.diferenca).toBe(0);
    expect(podio[1]?.diferenca).toBeCloseTo(2.5);
    expect(podioDaCorrida(undefined)).toEqual([]);
  });

  it('quem quebrou não sobe ao pódio', () => {
    const final = volta(2, [0, 1, 2, 3], [], [90, null, 91, 92]);
    expect(podioDaCorrida(final).map((linha) => linha.carro)).toEqual([0, 2, 3]);
  });

  it('conta as posições ganhas da largada à chegada', () => {
    const voltas = [volta(0, [0, 1, 2, 3]), volta(1, [2, 0, 1, 3])];
    expect(saldoDePosicoes(voltas, 2)).toEqual({ largada: 3, chegada: 1, saldo: 2 });
    expect(saldoDePosicoes(voltas, null)).toBeNull();
  });
});
