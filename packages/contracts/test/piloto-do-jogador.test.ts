import { describe, expect, it } from 'vitest';
import {
  type CarroNaLargada,
  circuitoDaCorrida,
  CIRCUITOS_DA_CORRIDA,
  CorridaAoVivo,
  criarStats,
  custoDoPonto,
  type DecisaoDaVolta,
  equiparToken,
  type EstadoDoPilotoDTO,
  gridDeReserva,
  HABILIDADES,
  IA_DO_TREINO,
  type IdDaHabilidade,
  modificadoresSchema,
  parteDaDificuldade,
  PERFIS_DOS_PILOTOS,
  pilotoDoJogador,
  pilotoNovo,
  pilotosDaLiga,
  pontosDoNivel,
  pontosLivres,
  refazerCorridaAoVivo,
  resolverPiloto,
  resolverRival,
  ritmoDoMomento,
  saldoRealista,
  slotsDoPiloto,
  STATS_NEUTROS,
  statsDoJogador,
  subirAtributo,
  tirarToken,
  TOKENS,
  trofeusDaCorrida,
  voltasLimpas,
  xpDoResultado,
} from '../src/index.js';

describe('atributos do piloto', () => {
  it('cada nível dá 3 pontos, e o ponto fica mais caro lá em cima', () => {
    expect(pontosDoNivel(1)).toBe(0);
    expect(pontosDoNivel(5)).toBe(12);
    expect([50, 59, 60, 79, 99].map(custoDoPonto)).toEqual([1, 1, 2, 3, 5]);
    expect(subirAtributo(1, {}, 'pace')).toBeNull();
    let pontos = {};
    for (let k = 0; k < 3; k += 1) pontos = subirAtributo(2, pontos, 'pace') ?? {};
    expect(pontos).toEqual({ pace: 3 });
    expect(pontosLivres(2, pontos)).toBe(0);
    expect(subirAtributo(2, pontos, 'control')).toBeNull();
    // De uma vez, até onde os pontos derem.
    expect(subirAtributo(2, {}, 'pace', 100)).toEqual({ pace: 3 });
    expect(statsDoJogador(pontos).pace).toBe(53);
  });

  it('nenhum atributo passa de 100, nem com token', () => {
    const { stats } = resolverPiloto(
      criarStats(() => 100),
      HABILIDADES.slice(0, 3).map((id) => ({ id, nivel: 3 })),
    );
    expect(Math.max(...Object.values(stats))).toBe(100);
    expect(subirAtributo(500, { pace: 50 }, 'pace')).toBeNull();
  });
});

describe('slots de token', () => {
  const dono: EstadoDoPilotoDTO = {
    trofeus: 0,
    tokens: { novato: 1, senna: 1, alonso: 2 },
    emUso: 'novato',
  };

  it('abrem nos níveis 1, 5 e 12, e o mesmo token não ocupa dois', () => {
    expect(equiparToken(dono, 1, 'senna', 1)).toBeNull();
    expect(equiparToken(dono, 1, 'hamilton')).toBeNull();
    const dois = equiparToken(dono, 5, 'senna') as EstadoDoPilotoDTO;
    expect(slotsDoPiloto(dois)).toEqual(['novato', 'senna', null]);
    // Pôr o Senna no 1º troca os dois de lugar.
    expect(slotsDoPiloto(equiparToken(dois, 5, 'senna', 0) ?? undefined)).toEqual([
      'senna',
      'novato',
      null,
    ]);
    expect(slotsDoPiloto(tirarToken(dois, 1))).toEqual(['novato', null, null]);
  });

  it('o piloto pronto leva atributos e habilidades num objeto só', () => {
    const piloto = {
      ...(equiparToken(dono, 5, 'senna') as EstadoDoPilotoDTO),
      pontos: { pace: 4 },
    };
    const pronto = pilotoDoJogador(piloto);
    expect(modificadoresSchema.parse(pronto)).toEqual(pronto);
    expect(pronto.habilidades).toEqual(['rain-master']);
    expect(pronto.stats).toMatchObject({ pace: 54, wetWeather: 70, control: 60 });
    expect(pronto.vezes.perdaNaChuva).toBeLessThan(0.7);
  });

  it('quem chega é neutro: nada soma, nada multiplica', () => {
    const { stats, soma, vezes } = pilotoDoJogador(pilotoNovo());
    expect(stats).toEqual(STATS_NEUTROS);
    expect(new Set(Object.values(soma))).toEqual(new Set([0]));
    expect(new Set(Object.values(vezes))).toEqual(new Set([1]));
  });

  it('as habilidades de momento só valem na hora certa', () => {
    const pontos = (id: IdDaHabilidade, momento: Partial<Parameters<typeof ritmoDoMomento>[1]>) =>
      ritmoDoMomento(resolverPiloto(STATS_NEUTROS, [{ id, nivel: 1 }]).soma, {
        volta: 8,
        voltas: 15,
        posicao: 6,
        ataque: false,
        ...momento,
      });
    const certas = [
      ['rocket-start', { volta: 1 }],
      ['strong-finish', { volta: 14 }],
      ['front-runner', { posicao: 2 }],
      ['comeback', { posicao: 15 }],
      ['full-send', { ataque: true }],
      ['relentless', { ataque: true }],
      ['rain-master', { volta: 2 }],
    ] as const;
    for (const [id, momento] of certas) {
      expect(pontos(id, momento), id).toBeGreaterThan(1);
      expect(pontos(id, {}), id).toBe(0);
      // Na classificação (volta 0) não contam.
      expect(pontos(id, { ...momento, volta: 0 }), id).toBe(0);
    }
  });

  it('o Senna soma cinco efeitos: chuva, volta rápida, largada, ataque e controle', () => {
    const { soma, vezes } = resolverPiloto(STATS_NEUTROS, [{ id: 'rain-master', nivel: 1 }]);
    for (const qual of ['chuva', 'pico', 'comeco', 'ataque'] as const)
      expect(soma[qual], qual).toBeGreaterThan(0);
    expect(vezes.erros).toBeLessThan(1);
  });

  it('o Professor gasta menos bateria', () => {
    const circuito = CIRCUITOS_DA_CORRIDA[0];
    if (!circuito) throw new Error('sem pista');
    const { bateria } = resolverPiloto(STATS_NEUTROS, [{ id: 'professor', nivel: 1 }]).vezes;
    expect(saldoRealista(circuito, 'normal', 73, bateria)).toBeGreaterThan(
      saldoRealista(circuito, 'normal', 73),
    );
  });

  it('cada habilidade está em um token e muda o que promete', () => {
    const muda = (id: IdDaHabilidade) => resolverPiloto(STATS_NEUTROS, [{ id, nivel: 1 }]);
    for (const id of HABILIDADES)
      expect(TOKENS.some(({ habilidade }) => habilidade === id)).toBe(true);
    expect(muda('rain-master').vezes.errosNaChuva).toBeLessThan(0.7);
    expect(muda('late-braker').vezes.freada).toBeGreaterThan(1);
    expect(muda('late-braker').vezes.foraNaDisputa).toBeLessThan(1);
    expect(muda('tyre-whisperer').vezes.penhasco).toBeLessThan(0.7);
    expect(muda('quali-ace').soma.pico).toBeGreaterThan(0);
    expect(muda('iron-defense').soma.defesa).toBeGreaterThan(0.3);
    expect(
      resolverPiloto(STATS_NEUTROS, [{ id: 'iron-defense', nivel: 3 }]).soma.defesa,
    ).toBeGreaterThan(muda('iron-defense').soma.defesa);
  });
});

describe('dificuldade', () => {
  const media = (valores: Record<string, number>) =>
    Object.values(valores).reduce((soma, valor) => soma + valor, 0) / 6;
  const rival = {
    id: 'qualquer',
    notas: { ritmo: 50, ataque: 50, consistencia: 50, largada: 50, pneus: 50 },
  };

  it('do kart à F1 os rivais ficam melhores e erram menos', () => {
    const todos = (['kart', 'f4', 'f3', 'f2', 'f1'] as const).map((d) => resolverRival(rival, d));
    for (let k = 1; k < todos.length; k += 1) {
      const [antes, depois] = [todos[k - 1], todos[k]];
      if (!antes || !depois) continue;
      expect(media(depois.stats)).toBeGreaterThan(media(antes.stats));
      expect(depois.vezes.erros).toBeLessThan(antes.vezes.erros);
      expect(depois.vezes.desvio).toBeLessThan(antes.vezes.desvio);
      expect(depois.vezes.gestao).toBeGreaterThan(antes.vezes.gestao);
    }
  });

  it('a escolha do treino vale mais que a categoria, e o fácil paga metade', () => {
    expect(media(resolverRival(rival, 'kart', 'lenda').stats)).toBeGreaterThan(87);
    expect(media(resolverRival(rival, 'f1', 'iniciante').stats)).toBeLessThan(41);
    expect(Object.keys(IA_DO_TREINO)).toHaveLength(5);
    expect(parteDaDificuldade(undefined, 'f1')).toBe(1);
    expect(parteDaDificuldade('iniciante', 'f1')).toBe(0.5);
    expect(parteDaDificuldade('iniciante', 'kart')).toBe(1);
    expect(parteDaDificuldade('lenda', 'f1')).toBe(1);
  });

  it('os destaques existem no grid e levam a habilidade deles para a pista', () => {
    const circuito = circuitoDaCorrida('interlagos');
    if (!circuito) throw new Error('sem pista');
    const ids = new Set(gridDeReserva().pilotos.map(({ id }) => id));
    for (const id of Object.keys(PERFIS_DOS_PILOTOS).filter((id) => !/^f\d_/.test(id))) {
      expect(ids, id).toContain(id);
    }
    for (const divisao of ['f4', 'f3', 'f2'] as const) {
      const vistos = new Set<string>();
      for (let mes = 1; mes <= 12; mes += 1) {
        for (const { carro } of pilotosDaLiga(
          { divisao, grid: gridDeReserva(), sementeDoGrid: 202600 + mes },
          { circuito, semente: 1, clima: 'seco', jaNaPista: 1 },
        )) {
          vistos.add(carro.piloto?.id ?? '');
        }
      }
      for (const id of Object.keys(PERFIS_DOS_PILOTOS).filter((id) => id.startsWith(`${divisao}_`)))
        expect(vistos, id).toContain(id);
    }
  });
});

describe('na corrida', () => {
  const circuito = circuitoDaCorrida('interlagos');
  if (!circuito) throw new Error('sem pista');
  const pista = circuito;
  const atributos = {
    reta: 73,
    tracao: 73,
    curva: 73,
    frenagem: 73,
    energia: 73,
    confiabilidade: 73,
  };
  const joga = (volta: number): DecisaoDaVolta => ({
    box: volta === 7 ? 'duro' : null,
    motor: 'normal',
    boost: volta % 2 === 0,
  });

  function media(stats: number, dificuldade?: 'iniciante' | 'lenda') {
    let soma = 0;
    for (let semente = 1; semente <= 6; semente += 1) {
      const meu: CarroNaLargada = {
        id: 'voce',
        nome: 'Você',
        equipe: 'mclaren',
        atributos,
        pneu: 'medio',
        motor: 'normal',
        modificadores: resolverPiloto(criarStats(() => stats)),
      };
      const rivais = pilotosDaLiga(
        { divisao: 'f1', grid: gridDeReserva(), sementeDoGrid: 202612, dificuldade },
        { circuito: pista, semente, clima: 'seco', jaNaPista: 1 },
      ).map(({ carro }) => carro);
      const corrida = new CorridaAoVivo({
        semente,
        circuito: pista,
        voltas: 15,
        carros: [meu, ...rivais],
        clima: 'seco',
        jogadores: [0],
      });
      for (let volta = 0; !corrida.terminou; volta += 1)
        corrida.proximaVolta(new Map([[0, joga(volta)]]));
      soma += corrida.chegada.indexOf(0) + 1;
    }
    return soma / 6;
  }

  it('piloto melhor termina mais à frente, e a dificuldade pesa', () => {
    expect(media(85)).toBeLessThan(media(50) - 1);
    expect(media(50, 'iniciante')).toBeLessThan(media(50, 'lenda') - 6);
  }, 60_000);

  it('nas 24 pistas o Overtake só muda dali para a frente, também no box e na última volta', () => {
    const ligou = new Set<string>();
    for (const [k, naPista] of CIRCUITOS_DA_CORRIDA.entries()) {
      const semente = 40 + k;
      const carros = pilotosDaLiga(
        { divisao: 'f1', grid: gridDeReserva(), sementeDoGrid: 202612 },
        { circuito: naPista, semente, clima: 'seco', jaNaPista: 0 },
      ).map(({ carro }) => carro);
      const corrida = { semente, circuito: naPista, voltas: 6, carros, clima: 'seco' as const };
      const normal: DecisaoDaVolta = { box: null, motor: 'normal', boost: false };
      for (const [volta, box] of [
        [4, null],
        [5, 'duro'],
        [6, null],
      ] as const) {
        // Só liga quem está perto de alguém: vale o primeiro destes que conseguir.
        for (const carro of [4, 9, 14, 18, 2, 7]) {
          const rodar = (muda: Partial<DecisaoDaVolta>) =>
            refazerCorridaAoVivo(
              corrida,
              carro,
              [...Array.from({ length: volta - 1 }, () => normal), { ...normal, box, ...muda }],
              volta,
            ).historico[volta]?.carros[carro];
          const com = rodar({ boost: true, overtakeEm: 30 });
          const desde = com?.overtake?.[0];
          if (desde === undefined) continue;
          ligou.add(`${naPista.id} ${volta}`);
          const sem = rodar({});
          expect(com?.overtake?.[1] ?? 0, naPista.id).toBeGreaterThan(desde);
          for (const [marco, t] of (com?.marcos ?? []).entries()) {
            if (t < desde - 0.2) expect(t, naPista.id).toBeCloseTo(sem?.marcos?.[marco] ?? 0, 2);
          }
          break;
        }
      }
    }
    const pistas = new Set([...ligou].map((item) => item.split(' ')[0]));
    // Em Madri quase nunca há alguém a menos de 1 s nestas voltas, com ou sem piloto.
    expect(pistas.size).toBeGreaterThanOrEqual(22);
  }, 60_000);

  it('o XP e os troféus vêm do resultado, e a volta com erro não é limpa', () => {
    expect(xpDoResultado(1, 22, false)).toBeGreaterThan(xpDoResultado(10, 22, false));
    expect(xpDoResultado(22, 22, true)).toBeLessThan(xpDoResultado(22, 22, false));
    expect([1, 3, 8].map((posicao) => trofeusDaCorrida(posicao, false))).toEqual([3, 2, 1]);
    expect(trofeusDaCorrida(1, true)).toBe(0);
    expect(voltasLimpas([], 0)).toBe(0);
  });
});
