import { describe, expect, it } from 'vitest';
import {
  ATRIBUTOS_DO_CARRO,
  type Atributo,
  CIRCUITOS_DA_CORRIDA,
  CorridaAoVivo,
  carroNaTela,
  carrosOficiais,
  chanceDeQuebrarAPeca,
  corridaAoVivoSchema,
  type DecisaoDaVolta,
  ESTRATEGIA_PADRAO,
  estadoDaPecaNaCorrida,
  fragilidadeDasPecas,
  gridDeReserva,
  montagemPadrao,
  PECAS_DO_CARRO,
  paraLargada,
  pecaDoDefeito,
  pecasNovas,
  perdaDasPecas,
  refazerCorridaAoVivo,
  tempoDoConserto,
  type VoltaDaCorrida,
  voltasDaCorrida,
} from '../src/index.js';

const reserva = gridDeReserva();
const pista = (id: string) => {
  const circuito = CIRCUITOS_DA_CORRIDA.find((c) => c.id === id);
  if (!circuito) throw new Error('sem pista');
  return circuito;
};

function voce(valor = 73) {
  return paraLargada(
    {
      id: 'voce',
      nome: 'Você',
      equipe: 'mclaren',
      atributos: Object.fromEntries(ATRIBUTOS_DO_CARRO.map((id) => [id, valor])) as Record<
        Atributo,
        number
      >,
      montagem: montagemPadrao(),
      estrategia: ESTRATEGIA_PADRAO,
    },
    'medio',
    'normal',
  );
}

function pedido(semente: number, desgasteDasPecas?: boolean, id = 'monza') {
  const circuito = pista(id);
  return {
    semente,
    circuito,
    voltas: voltasDaCorrida(circuito.id, 'normal'),
    carros: [voce(), ...carrosOficiais(reserva, circuito, semente, 'seco', 1)],
    clima: 'seco' as const,
    ...(desgasteDasPecas === undefined ? {} : { desgasteDasPecas }),
  };
}

function correr(semente: number, desgasteDasPecas?: boolean, id = 'monza') {
  const corrida = new CorridaAoVivo(pedido(semente, desgasteDasPecas, id));
  return [corrida.largada(), ...corrida.terminar()];
}

const eventos = (historico: VoltaDaCorrida[]) => historico.flatMap((v) => v.eventos);

describe('integridade das peças (motor v18/v19)', () => {
  it('as 7 peças largam a 100% e vão para a tela em cada volta', () => {
    const historico = correr(3);
    expect(historico[0]?.carros[0]?.pecas).toEqual(pecasNovas());
    expect(Object.keys(historico[0]?.carros[0]?.pecas ?? {})).toEqual([...PECAS_DO_CARRO]);
    const fim = historico.at(-1)?.carros[0]?.pecas;
    expect(fim).toBeDefined();
    // Uma corrida inteira gasta peça.
    expect(Math.min(...Object.values(fim ?? {}))).toBeLessThan(100);
  });

  it('é determinística: a mesma semente dá a mesma corrida, peça por peça', () => {
    expect(JSON.stringify(correr(11))).toEqual(JSON.stringify(correr(11)));
  });

  it('desligada (versões até 17), a corrida não tem peças e não muda', () => {
    const antiga = correr(5, false);
    expect(antiga.every((v) => v.carros.every((c) => c.pecas === undefined))).toBe(true);
    expect(eventos(antiga).some((e) => e.tipo === 'peca')).toBe(false);
  });

  it('o replay refaz a corrida com as decisões, inclusive o conserto', () => {
    const base = pedido(21);
    const corrida = new CorridaAoVivo(base);
    corrida.largada();
    const decisoes: (DecisaoDaVolta | null)[] = [];
    while (!corrida.terminou) {
      const decisao: DecisaoDaVolta = {
        ...corrida.decisaoAutomatica(0),
        ...(corrida.volta + 1 === 10 ? { box: 'duro' as const, conserto: true } : {}),
      };
      decisoes.push(decisao);
      corrida.proximaVolta(new Map([[0, decisao]]));
    }
    const refeita = refazerCorridaAoVivo(base, 0, decisoes);
    expect(JSON.stringify(refeita.historico)).toEqual(JSON.stringify(corrida.historico));
    const parada = corrida.historico[10]?.eventos.find((e) => e.tipo === 'parada' && e.carro === 0);
    expect(parada?.conserto).toBe(true);
    expect(corrida.historico[10]?.carros[0]?.pecas?.freios).toBe(100);
  });

  it('parar sem consertar deixa as peças como estavam', () => {
    const base = pedido(22);
    const corrida = new CorridaAoVivo(base);
    corrida.largada();
    for (let volta = 1; volta <= 12; volta += 1) corrida.proximaVolta();
    const antes = corrida.pecasDoCarro(0);
    corrida.proximaVolta(
      new Map([[0, { box: 'duro', motor: 'normal', boost: false, conserto: false }]]),
    );
    const depois = corrida.pecasDoCarro(0);
    expect(depois?.freios).toBeLessThan(antes?.freios ?? 0);
    expect(
      corrida.historico.at(-1)?.eventos.find((e) => e.carro === 0 && e.tipo === 'parada')?.conserto,
    ).toBeUndefined();
  });

  it('em muitas corridas há defeitos, avisos, consertos e quebras de motor e câmbio', () => {
    const todos = Array.from({ length: 30 }, (_, i) =>
      eventos(
        correr(100 + i, undefined, CIRCUITOS_DA_CORRIDA[i % CIRCUITOS_DA_CORRIDA.length]?.id),
      ),
    );
    const lista = todos.flat();
    expect(lista.some((e) => e.tipo === 'peca' && e.defeito)).toBe(true);
    expect(lista.some((e) => e.tipo === 'peca' && !e.defeito)).toBe(true);
    expect(lista.some((e) => e.tipo === 'parada' && e.conserto)).toBe(true);
    const quebras = lista.filter((e) => e.tipo === 'quebra');
    expect(quebras.every((e) => e.peca === 'motor' || e.peca === 'cambio')).toBe(true);
    // A quebra fica perto da de antes (uns 2% dos carros por corrida, não uma chuva de abandonos).
    expect(quebras.length / (30 * 23)).toBeLessThan(0.06);
    // 30 corridas no motor em tempo real (passos de 0,1 s) passam dos 5 s padrão.
  }, 30_000);

  it('a corrida com peças passa no contrato da tela', () => {
    const historico = correr(8);
    const dto = {
      circuito: 'monza',
      voltas: historico.length - 1,
      tempoDaVolta: 80,
      carros: pedido(8).carros.map((carro) => carroNaTela(carro, null)),
      voce: 0,
      rival: null,
      voltasDaCorrida: historico,
    };
    expect(corridaAoVivoSchema.safeParse(dto).success).toBe(true);
    expect(dto.carros[0]?.ficha?.reta).toBe(73);
  });
});

describe('contas das peças', () => {
  it('peça gasta tira ritmo; quebrada (consertável) arrasta o carro', () => {
    const pesos = { reta: 0.25, curva: 0.25, tracao: 0.25, frenagem: 0.25 };
    expect(perdaDasPecas(pecasNovas(), pesos)).toBe(0);
    expect(perdaDasPecas({ ...pecasNovas(), motor: 25 }, pesos)).toBeGreaterThan(0.3);
    expect(perdaDasPecas({ ...pecasNovas(), freios: 0 }, pesos)).toBeGreaterThan(4);
  });

  it('só quebra abaixo de 25%, e com certeza em 0%', () => {
    expect(chanceDeQuebrarAPeca(30, 1)).toBe(0);
    expect(chanceDeQuebrarAPeca(10, 1)).toBeGreaterThan(0);
    expect(chanceDeQuebrarAPeca(0, 1)).toBe(1);
  });

  it('carro frágil e peças "evolução" gastam mais', () => {
    expect(fragilidadeDasPecas(50, 0)).toBeGreaterThan(fragilidadeDasPecas(80, 0));
    expect(fragilidadeDasPecas(70, -13)).toBeGreaterThan(fragilidadeDasPecas(70, 0));
  });

  it('o sorteio do defeito cobre todas as peças, o conserto custa pelo que falta e as cores seguem o nível', () => {
    const sorteadas = new Set(Array.from({ length: 200 }, (_, i) => pecaDoDefeito(i / 200)));
    expect(sorteadas.size).toBe(PECAS_DO_CARRO.length);
    expect(tempoDoConserto(pecasNovas())).toBe(0);
    expect(tempoDoConserto({ ...pecasNovas(), asaDianteira: 0 })).toBeCloseTo(4);
    expect(estadoDaPecaNaCorrida(80)).toBe('ok');
    expect(estadoDaPecaNaCorrida(40)).toBe('gasta');
    expect(estadoDaPecaNaCorrida(10)).toBe('critica');
    expect(estadoDaPecaNaCorrida(0)).toBe('quebrada');
  });
});
