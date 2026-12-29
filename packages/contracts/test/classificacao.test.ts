import { describe, expect, it } from 'vitest';
import {
  Classificacao,
  CorridaAoVivo,
  carroOficial,
  circuitoDaCorrida,
  EFEITOS_DA_CLASSIFICACAO,
  efeitoDaReacao,
  ESTRATEGIA_PADRAO,
  PUNICAO_DA_LARGADA,
  paraLargada,
  REGRAS_DAS_EQUIPES,
  refazerClassificacao,
} from '../src/index.js';

function existe<T>(valor: T | null | undefined): T {
  if (valor === null || valor === undefined) throw new Error('dados de teste');
  return valor;
}

const circuito = existe(circuitoDaCorrida('interlagos'));
// 11 equipes, 2 carros cada: 22 no grid, como na corrida de verdade.
const carros = [...REGRAS_DAS_EQUIPES, ...REGRAS_DAS_EQUIPES].map((equipe) =>
  paraLargada(existe(carroOficial(equipe.id, ESTRATEGIA_PADRAO)), 'medio', 'normal'),
);
const pedido = { semente: 42, circuito, voltas: 12, carros };

describe('classificação', () => {
  it('Q1 e Q2 cortam os mais lentos e o grid sai do Q3, depois dos eliminados', () => {
    const classificacao = new Classificacao(pedido);
    const q1 = classificacao.proximaSessao();
    expect(q1.sessao).toBe('Q1');
    expect(q1.tempos).toHaveLength(carros.length);
    expect(q1.eliminados).toHaveLength(carros.length - 17);
    // Os tempos vêm do mais rápido ao mais lento e os eliminados são os de trás.
    const tempos = q1.tempos.map((item) => item.tempo);
    expect(tempos).toEqual([...tempos].sort((a, b) => a - b));
    expect(q1.eliminados).toEqual(q1.tempos.slice(17).map((item) => item.carro));

    const q2 = classificacao.proximaSessao();
    expect(q2.tempos).toHaveLength(17);
    expect(q2.eliminados).toHaveLength(7);
    const q3 = classificacao.proximaSessao();
    expect(q3.tempos).toHaveLength(10);
    expect(classificacao.terminou).toBe(true);

    const grid = classificacao.grid();
    expect(grid).toEqual([
      ...q3.tempos.map((item) => item.carro),
      ...q2.eliminados,
      ...q1.eliminados,
    ]);
    expect([...grid].sort((a, b) => a - b)).toEqual(carros.map((_, indice) => indice));
  });

  it('a mesma semente e as mesmas escolhas dão a mesma classificação', () => {
    const escolhas = new Map([[0, [{ saida: 'tarde', volta: 'limite', pneu: 'poupar' } as const]]]);
    const a = refazerClassificacao(pedido, escolhas);
    const b = refazerClassificacao(pedido, escolhas);
    expect(a.sessoes).toEqual(b.sessoes);
    expect(a.sessoes[0]?.tempos.find((item) => item.carro === 0)).toMatchObject({
      escolhida: true,
      decisao: { saida: 'tarde', volta: 'limite', pneu: 'poupar' },
    });
  });

  it('cada escolha muda o tempo: sair tarde, volta no limite e poupar pneu', () => {
    const tempoCom = (decisao: Parameters<Classificacao['proximaSessao']>[0]) =>
      existe(
        new Classificacao(pedido).proximaSessao(decisao).tempos.find((item) => item.carro === 3),
      );
    const base = tempoCom(new Map([[3, { saida: 'cedo', volta: 'segura', pneu: 'novo' }]]));
    const tarde = tempoCom(new Map([[3, { saida: 'tarde', volta: 'segura', pneu: 'novo' }]]));
    const poupar = tempoCom(new Map([[3, { saida: 'cedo', volta: 'segura', pneu: 'poupar' }]]));
    const limite = tempoCom(new Map([[3, { saida: 'cedo', volta: 'limite', pneu: 'novo' }]]));

    const efeitoDaTarde = tarde.pegouAVermelha
      ? EFEITOS_DA_CLASSIFICACAO.tarde + EFEITOS_DA_CLASSIFICACAO.vermelha
      : EFEITOS_DA_CLASSIFICACAO.tarde;
    expect(tarde.tempo - base.tempo).toBeCloseTo(efeitoDaTarde, 2);
    expect(poupar.tempo - base.tempo).toBeCloseTo(EFEITOS_DA_CLASSIFICACAO.poupar, 2);
    expect(limite.tempo - base.tempo).toBeCloseTo(
      limite.anulada ? EFEITOS_DA_CLASSIFICACAO.anulada : EFEITOS_DA_CLASSIFICACAO.limite,
      2,
    );
  });

  it('a corrida larga na ordem do grid da classificação', () => {
    const grid = new Classificacao(pedido).grid();
    const largada = new CorridaAoVivo({ ...pedido, grid }).largada();
    expect(largada.ordem).toEqual(grid);
  });
});

describe('luzes da largada', () => {
  it('a reação vale tempo na 1ª volta: rápida ganha, lenta perde, cedo demais queima', () => {
    expect(efeitoDaReacao(null)).toEqual({ ganho: 0, queimou: false });
    expect(efeitoDaReacao(0.05).queimou).toBe(true);
    expect(efeitoDaReacao(-1).queimou).toBe(true);
    for (const reacao of [0.1, 0.35, 0.6]) expect(efeitoDaReacao(reacao).ganho).toBe(0.3);
    expect(efeitoDaReacao(0.8).ganho).toBeCloseTo(-0.2, 5);
    expect(efeitoDaReacao(2).ganho).toBeCloseTo(-0.5, 5);
  });

  it('a regra de antes continua nas corridas antigas e nos outros pilotos', () => {
    expect(efeitoDaReacao(0.1, false).ganho).toBeCloseTo(0.3, 5);
    expect(efeitoDaReacao(0.15, false).ganho).toBeCloseTo(0.15, 5);
    expect(efeitoDaReacao(0.3, false).ganho).toBe(0);
    expect(efeitoDaReacao(0.55, false).ganho).toBeCloseTo(-0.2, 5);

    const tempos = (facil?: boolean) => {
      const corrida = new CorridaAoVivo({ ...pedido, luzes: { reacoes: { 0: 0.55 }, facil } });
      corrida.largada();
      return corrida.proximaVolta(new Map()).carros.map(({ tempo }) => tempo ?? 0);
    };
    const antiga = tempos();
    const nova = tempos(true);
    expect(nova[0]).toBeLessThan(antiga[0] ?? 0);
  });

  it('largada queimada: aviso na 1ª volta e 5 s no fim', () => {
    const limpa = new CorridaAoVivo({ ...pedido, luzes: { reacoes: { 0: 0.25 } } });
    limpa.largada();
    limpa.terminar();
    const queimada = new CorridaAoVivo({ ...pedido, luzes: { reacoes: { 0: -1 } } });
    queimada.largada();
    const voltas = queimada.terminar();

    expect(voltas[0]?.eventos.some((e) => e.tipo === 'largada-queimada' && e.carro === 0)).toBe(
      true,
    );
    const punicao = voltas.at(-1)?.eventos.find((e) => e.tipo === 'punicao' && e.carro === 0);
    expect(punicao).toBeDefined();
    expect(PUNICAO_DA_LARGADA).toBe(5);
    // Na pista é a mesma corrida; só a chegada muda pela punição.
    expect(queimada.chegada.indexOf(0)).toBeGreaterThanOrEqual(limpa.chegada.indexOf(0));
  });

  it('uma reação rápida deixa o carro mais perto da frente na 1ª volta', () => {
    const tempo = (reacao: number | null) => {
      const corrida = new CorridaAoVivo({ ...pedido, luzes: { reacoes: { 0: reacao } } });
      corrida.largada();
      return existe(existe(corrida.proximaVolta().carros[0]).tempo);
    };
    expect(tempo(0.1)).toBeLessThan(tempo(null));
    expect(tempo(0.8)).toBeGreaterThan(tempo(null));
  });
});
