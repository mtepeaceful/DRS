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
  type ResultadoDaSessao,
  ganhoDoVacuo,
  pontosDaVolta,
  efeitoDaBateria,
  CIRCUITOS_DA_CORRIDA,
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

const NOVO = { sair: true, pneu: 'novo', vacuo: null } as const;
const FICAR = { sair: false, pneu: 'usado', vacuo: null } as const;
const EU = 3;
const meu = (r: ResultadoDaSessao) => existe(r.tempos.find((item) => item.carro === EU));
/** Um pedido com (ou sem) a segunda chance do Q1 estragada. */
function comEstrago(procurado: ResultadoDaSessao['estrago']) {
  for (let semente = 1; semente < 500; semente += 1) {
    const c = new Classificacao({ ...pedido, semente });
    c.proximaSessao();
    if (c.proximaSessao().estrago === procurado) return { ...pedido, semente, jogadores: [EU] };
  }
  throw new Error('sem semente');
}

describe('classificação', () => {
  it('cada sessão tem duas chances, corta na segunda, e o grid sai do Q3', () => {
    const classificacao = new Classificacao(pedido);
    classificacao.terminar();
    expect(classificacao.sessoes.map((r) => `${r.sessao}.${r.chance}`)).toEqual([
      'Q1.1',
      'Q1.2',
      'Q2.1',
      'Q2.2',
      'Q3.1',
      'Q3.2',
    ]);
    const [q1a, q1, q2a, q2, , q3] = classificacao.sessoes.map(existe);
    expect(existe(q1a).eliminados).toEqual([]);
    expect(existe(q1).eliminados).toHaveLength(carros.length - 17);
    expect(existe(q2a).tempos).toHaveLength(17);
    expect(existe(q2).eliminados).toHaveLength(7);
    for (const r of classificacao.sessoes) {
      const tempos = r.tempos.map((item) => item.tempo ?? Infinity);
      expect(tempos).toEqual([...tempos].sort((a, b) => a - b));
    }
    const grid = classificacao.grid();
    expect(grid).toEqual([
      ...existe(q3).tempos.map((item) => item.carro),
      ...existe(q2).eliminados,
      ...existe(q1).eliminados,
    ]);
    expect([...grid].sort((a, b) => a - b)).toEqual(carros.map((_, indice) => indice));
    expect(new CorridaAoVivo({ ...pedido, grid }).largada().ordem).toEqual(grid);
  });

  it('a mesma semente, as mesmas escolhas e ações dão a mesma classificação', () => {
    const correr = () => {
      const c = new Classificacao({ ...pedido, jogadores: [EU] });
      while (!c.terminou) {
        c.proximaSessao(new Map([[EU, NOVO]]));
        c.agir(EU, { bateria: 0.4, freada: 0.05 });
      }
      return [c.sessoes, c.grid(), c.jogosGuardados()];
    };
    expect(correr()).toEqual(correr());
  });

  it('pneu novo gasta um jogo, ficar não gasta, e o jogo que acabou vira usado', () => {
    const c = new Classificacao(comEstrago(null));
    expect(c.previa(EU)).toMatchObject({ jogos: 4, temUsado: false, podeFicar: true });
    // Ninguém tem pneu usado antes da primeira volta.
    expect(meu(c.proximaSessao(new Map([[EU, { ...NOVO, pneu: 'usado' }]]))).decisao.pneu).toBe(
      'novo',
    );
    expect(c.previa(EU)).toMatchObject({ jogos: 3, temUsado: true, podeFicar: true });
    const ficou = meu(c.proximaSessao(new Map([[EU, FICAR]])));
    expect(ficou).toMatchObject({ volta: null, jogos: 3 });
    expect(ficou.tempo).not.toBeNull();
  });

  it('quem espera a pista melhorar tem de sair na segunda chance', () => {
    const c = new Classificacao(comEstrago(null));
    expect(meu(c.proximaSessao(new Map([[EU, FICAR]]))).tempo).toBeNull();
    expect(c.previa(EU)?.podeFicar).toBe(false);
    expect(meu(c.proximaSessao(new Map([[EU, FICAR]]))).volta).not.toBeNull();
  });

  it('a vermelha tira a volta da segunda chance; a primeira continua valendo', () => {
    const c = new Classificacao(comEstrago('vermelha'));
    const antes = meu(c.proximaSessao(new Map([[EU, NOVO]]))).tempo;
    expect(meu(c.proximaSessao(new Map([[EU, NOVO]]))).tempo).toBe(antes);
  });

  it('a ação na volta vale uma vez: freada no ponto ganha, tarde demais anula', () => {
    const correr = (freada: number | null) => {
      const c = new Classificacao({ ...pedido, jogadores: [EU] });
      const base = meu(c.proximaSessao(new Map([[EU, NOVO]])));
      const depois = c.agir(EU, { bateria: null, freada });
      expect(c.agir(EU, { bateria: null, freada: 0 })).toBeNull();
      return { base, depois: meu(existe(depois)) };
    };
    const boa = correr(0);
    expect(existe(boa.depois.tempo) - existe(boa.base.tempo)).toBeCloseTo(
      EFEITOS_DA_CLASSIFICACAO.freadaNoPonto,
      3,
    );
    const cedo = correr(-1);
    expect(existe(cedo.depois.tempo)).toBeGreaterThan(existe(cedo.base.tempo));
    expect(correr(0.9).depois).toMatchObject({ tempo: null, anulada: true });
    // Nos boxes não há o que fazer.
    const parado = new Classificacao(pedido);
    parado.proximaSessao(new Map([[EU, FICAR]]));
    expect(parado.agir(EU, { bateria: 0.5, freada: 0 })).toBeNull();
  });

  it('o vácuo vale na reta, só atrás de quem sai, e cai junto se ele erra', () => {
    const ganho = ganhoDoVacuo('monza');
    expect(ganho).toBeGreaterThan(ganhoDoVacuo('monaco') + 0.1);
    const monza = existe(circuitoDaCorrida('monza'));
    let juntos = 0;
    let limpos = 0;
    for (let semente = 1; semente < 80; semente += 1) {
      const p = { ...pedido, circuito: monza, semente, jogadores: [EU] };
      const sozinho = meu(new Classificacao(p).proximaSessao(new Map([[EU, NOVO]])));
      const c = new Classificacao(p);
      const alvo = existe(existe(c.previa(EU)).vacuo.carros[0]);
      const r = c.proximaSessao(new Map([[EU, { ...NOVO, vacuo: alvo }]]));
      const daFrente = existe(r.tempos.find((item) => item.carro === alvo));
      expect(daFrente.volta).not.toBeNull();
      expect(existe(meu(r).volta)).toBeCloseTo(existe(sozinho.volta) - ganho, 3);
      expect(meu(r).anulada).toBe(daFrente.anulada);
      if (daFrente.anulada) juntos += 1;
      else limpos += 1;
    }
    expect(juntos).toBeGreaterThan(0);
    expect(limpos).toBeGreaterThan(juntos * 4);
  });

  it('o plano do rival que aparece é o que ele faz', () => {
    const c = new Classificacao({ ...pedido, jogadores: [EU] });
    while (!c.terminou) {
      const rival = c.previa(EU)?.rival;
      const r = c.proximaSessao();
      if (!rival) continue;
      const dele = existe(r.tempos.find((item) => item.carro === rival.carro));
      expect(dele.decisao).toMatchObject({ sair: rival.sair, pneu: rival.pneu });
    }
  });

  it('em toda pista há uma reta para a bateria e uma freada dentro da volta', () => {
    for (const { id } of CIRCUITOS_DA_CORRIDA) {
      const { reta, freada } = pontosDaVolta(id);
      expect(reta[1] - reta[0], id).toBeGreaterThan(0.03);
      expect(freada, id).toBeGreaterThan(0.1);
      expect(freada, id).toBeLessThan(0.9);
      const boa = efeitoDaBateria(id, reta[0] + 0.005);
      expect(boa, id).toBe(EFEITOS_DA_CLASSIFICACAO.bateriaNaMelhorReta);
    }
  });

  it('os jogos guardados mudam o primeiro pneu da corrida, e sem eles nada muda', () => {
    const desgaste = (jogosGuardados?: number[]) => {
      const corrida = new CorridaAoVivo({
        ...pedido,
        ...(jogosGuardados ? { jogosGuardados } : {}),
      });
      corrida.largada();
      return existe(corrida.proximaVolta().carros[0]).desgaste;
    };
    const todos = (n: number) => carros.map(() => n);
    expect(desgaste(todos(1))).toBe(desgaste());
    expect(desgaste(todos(0))).toBeGreaterThan(desgaste());
    expect(desgaste(todos(2))).toBeLessThanOrEqual(desgaste());
    expect(desgaste(todos(3))).toBeLessThan(desgaste());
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
