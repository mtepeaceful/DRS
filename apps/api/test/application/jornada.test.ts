import { describe, expect, it } from 'vitest';
import {
  conferirContratos,
  jornadaNova,
  rivalNovo,
  somarDuelo,
  trocarContrato,
  trocasRestantes,
  virarMesDoRival,
} from '../../src/application/corrida/jornada.js';

const resultado = {
  posicao: 1,
  largou: 10,
  circuito: 'monza',
  choveu: true,
  voltaMaisRapida: true,
  ultrapassagens: 9,
  paradas: 1,
  abandonou: false,
  frenteDoRival: true,
  carros: 22,
};

describe('jornada', () => {
  it('começa no Kart com 3 contratos e troca um por dia', () => {
    const jornada = jornadaNova('u1', '2026-12-18');
    expect(jornada.divisao).toBe('kart');
    expect(jornada.contratos.ativos).toHaveLength(3);
    expect(trocasRestantes(jornada, '2026-12-18')).toBe(1);
    const id = jornada.contratos.ativos[0]?.id ?? '';
    const trocada = trocarContrato(jornada, id, '2026-12-18', 's');
    expect(trocada?.contratos.ativos.map((c) => c.id)).not.toContain(id);
    expect(trocada && trocasRestantes(trocada, '2026-12-18')).toBe(0);
    expect(trocada && trocarContrato(trocada, 'outro', '2026-12-18', 's2')).toBeNull();
    expect(trocada && trocasRestantes(trocada, '2026-12-19')).toBe(1);
  });

  it('os contratos cumpridos pagam e dão lugar a outros', () => {
    const jornada = jornadaNova('u1', '2026-12-18');
    const { jornada: depois, cumpridos, creditos } = conferirContratos(jornada, resultado, 'c');
    expect(cumpridos.length).toBeGreaterThan(0);
    expect(creditos).toBe(cumpridos.reduce((soma, c) => soma + c.creditos, 0));
    expect(depois.contratos.ativos).toHaveLength(3);
    expect(depois.contratos.cumpridos).toBe(cumpridos.length);
  });

  it('o mês do rival vira: paga quem venceu com duelos suficientes', () => {
    let rival = rivalNovo(
      { id: 'verstappen', nome: 'Max', equipe: 'red-bull-racing', tipo: 'piloto' },
      '2026-11',
    );
    for (const [voce, ele] of [
      [1, 2],
      [3, 1],
      [2, 5],
    ] as const) {
      rival = somarDuelo(rival, { quando: '2026-11-20', circuito: 'monza', voce, ele });
    }
    expect(rival).toMatchObject({ vitorias: 2, derrotas: 1 });
    expect(virarMesDoRival(rival, '2026-11').premio).toBe(0);
    const virada = virarMesDoRival(rival, '2026-12');
    expect(virada.premio).toBe(500);
    expect(virada.rival).toBeNull();
    expect(virada.anteriores[0]).toMatchObject({ temporada: '2026-11', vitorias: 2, premio: 500 });

    const amigo = { ...rival, tipo: 'amigo' as const, vitorias: 1, derrotas: 0 };
    const doAmigo = virarMesDoRival(amigo, '2026-12');
    expect(doAmigo.premio).toBe(0);
    expect(doAmigo.rival).toMatchObject({ id: 'verstappen', temporada: '2026-12', vitorias: 0 });
  });
});
