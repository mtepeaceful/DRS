import { describe, expect, it } from 'vitest';
import {
  conquistasDaCorrida,
  construtoresDoCampeonato,
  missoesDoDia,
  nivelDoXp,
  TAMANHOS_PARA_ESCOLHER,
  valorDasConquistas,
  type VoltaDaCorrida,
  voltasDaCorrida,
} from '../src/index.js';

describe('voltas da corrida', () => {
  it('o padrão fica entre 30 e 50 voltas pelo tamanho da pista, e a curta é 1/3', () => {
    for (const circuito of ['monaco', 'interlagos', 'monza', 'spa', 'silverstone']) {
      const padrao = voltasDaCorrida(circuito);
      expect(padrao).toBeGreaterThanOrEqual(30);
      expect(padrao).toBeLessThanOrEqual(50);
      expect(voltasDaCorrida(circuito, 'curta')).toBe(Math.max(10, Math.round(padrao / 3)));
    }
    // Mais voltas de verdade (pista curta) = mais voltas no jogo.
    expect(voltasDaCorrida('monaco')).toBeGreaterThan(voltasDaCorrida('spa'));
    expect(TAMANHOS_PARA_ESCOLHER).toEqual(['curta', 'normal']);
  });
});

/** Uma volta mínima: só a ordem, os eventos e o estado dos carros que as regras olham. */
function volta(
  numero: number,
  ordem: number[],
  eventos: VoltaDaCorrida['eventos'] = [],
  asaAberta?: number,
): VoltaDaCorrida {
  return {
    volta: numero,
    ordem,
    eventos,
    carros: ordem.map((_, indice) => ({
      ...(indice === 0 && asaAberta !== undefined ? { asaAberta } : {}),
    })),
  } as unknown as VoltaDaCorrida;
}

describe('recompensas', () => {
  it('cada acerto vale XP, e acertos seguidos somam combo até ×3', () => {
    const voltas = [
      volta(0, [2, 1, 0]),
      // Largada boa (ganhou posição na 1ª volta) + ultrapassagem.
      volta(1, [2, 0, 1], [{ tipo: 'ultrapassagem', carro: 0, volta: 1 } as never]),
      volta(2, [0, 2, 1], [{ tipo: 'ultrapassagem', carro: 0, volta: 2 } as never], 0.97),
      volta(6, [0, 2, 1], [{ tipo: 'ultrapassagem', carro: 0, volta: 6 } as never]),
    ];
    const lista = conquistasDaCorrida(voltas, 0);
    const semFim = lista.filter((item) => item.tipo !== 'posicoes');
    expect(semFim.map((item) => [item.tipo, item.combo])).toEqual([
      ['ultrapassagem', 1],
      ['largada-boa', 2],
      ['ultrapassagem', 3],
      ['drs-perfeito', 3],
      // Longe demais da anterior: o combo volta a 1.
      ['ultrapassagem', 1],
    ]);
    // Ganhou 2 posições da largada à chegada.
    expect(lista.filter((item) => item.tipo === 'posicoes')).toHaveLength(2);
    expect(valorDasConquistas(lista).xp).toBeGreaterThan(0);
  });

  it('o nível sobe com o XP (100 × nível para o próximo)', () => {
    expect(nivelDoXp(0)).toEqual({ nivel: 1, noNivel: 0, paraOProximo: 100 });
    expect(nivelDoXp(99).nivel).toBe(1);
    expect(nivelDoXp(100)).toEqual({ nivel: 2, noNivel: 0, paraOProximo: 200 });
    expect(nivelDoXp(350)).toEqual({ nivel: 3, noNivel: 50, paraOProximo: 300 });
  });

  it('3 missões diferentes por dia, as mesmas para todo mundo', () => {
    const hoje = missoesDoDia('2026-12-14');
    expect(new Set(hoje).size).toBe(3);
    expect(missoesDoDia('2026-12-14')).toEqual(hoje);
  });
});

describe('construtores da carreira', () => {
  it('cada equipe soma os pontos dos seus carros, e os seus vão para a equipe do seu carro', () => {
    const tabela = construtoresDoCampeonato([
      { id: 'voce', nome: 'Flecha', equipe: 'ferrari', pontos: 18, voce: true, rival: false },
      { id: 'lec', nome: 'Leclerc', equipe: 'ferrari', pontos: 25, voce: false, rival: false },
      { id: 'ver', nome: 'Verstappen', equipe: 'red-bull', pontos: 30, voce: false, rival: true },
    ]);
    expect(tabela).toEqual([
      { equipe: 'ferrari', pontos: 43, sua: true },
      { equipe: 'red-bull', pontos: 30, sua: false },
    ]);
  });
});
