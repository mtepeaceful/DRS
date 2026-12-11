import { describe, expect, it } from 'vitest';
import {
  type CarroNaLargada,
  CIRCUITOS_DA_CORRIDA,
  calcularGridOficial,
  carrosOficiais,
  chanceDeErroNoBox,
  circuitoDaCorrida,
  construtoresDaCorrida,
  CorridaAoVivo,
  type DadosDaTemporada,
  gridDeReserva,
  NOTAS_NEUTRAS,
  REGRAS_DAS_EQUIPES,
  refazerCorridaAoVivo,
  tempoParado,
  travessiaDoBox,
} from '../src/index.js';

function existe<T>(valor: T | null | undefined): T {
  if (valor === null || valor === undefined) throw new Error('dados de teste');
  return valor;
}

const circuito = existe(circuitoDaCorrida('interlagos'));
const reserva = gridDeReserva();

/** Uma temporada inventada para o teste: a ordem das equipes e dos pilotos é fixa. */
function temporada(): DadosDaTemporada {
  const pilotos = reserva.pilotos;
  const forca = new Map(REGRAS_DAS_EQUIPES.map((regra, indice) => [regra.id, 11 - indice]));
  const ordem = [...pilotos].sort(
    (a, b) =>
      (forca.get(b.equipe) ?? 0) - (forca.get(a.equipe) ?? 0) ||
      // O 1º piloto de cada equipe na lista sempre na frente do colega.
      pilotos.indexOf(a) - pilotos.indexOf(b),
  );
  return {
    temporada: 2026,
    construtores: REGRAS_DAS_EQUIPES.map((regra) => ({
      equipe: regra.id,
      pontos: (forca.get(regra.id) ?? 0) * 50,
    })),
    etapas: CIRCUITOS_DA_CORRIDA.slice(0, 10).map((pista, indice) => ({
      rodada: indice + 1,
      circuito: pista.id,
      qualificacao: ordem.map((piloto, posicao) => ({ piloto: piloto.id, posicao: posicao + 1 })),
      resultado: ordem.map((piloto, posicao) => ({
        piloto: piloto.id,
        nome: piloto.nome,
        sigla: piloto.sigla,
        numero: piloto.numero,
        equipe: piloto.equipe,
        largada: posicao + 1,
        posicao: posicao + 1,
        // A Cadillac abandona metade das corridas.
        classificado: !(piloto.equipe === 'cadillac' && indice % 2 === 0),
      })),
      paradas: ordem.map((piloto) => ({
        piloto: piloto.id,
        duracao: piloto.equipe === 'mclaren' ? 20.5 : 21.5,
      })),
    })),
  };
}

describe('grid oficial', () => {
  it('a reserva tem 22 pilotos, 2 por equipe, todos na média', () => {
    expect(reserva.pilotos).toHaveLength(22);
    for (const regra of REGRAS_DAS_EQUIPES) {
      expect(reserva.pilotos.filter((piloto) => piloto.equipe === regra.id)).toHaveLength(2);
    }
    expect(reserva.pilotos.every((piloto) => piloto.notas.ritmo === 50)).toBe(true);
    expect(reserva.fonte).toBe('reserva');
  });

  it('as notas saem dos resultados: pontos, abandonos, box e o companheiro de equipe', () => {
    const grid = calcularGridOficial(temporada());
    const equipe = (id: string) => existe(grid.equipes.find((item) => item.id === id));
    const piloto = (id: string) => existe(grid.pilotos.find((item) => item.id === id));

    expect(grid.fonte).toBe('dados');
    expect(grid.pilotos).toHaveLength(22);
    expect(equipe('mclaren').nota).toBeGreaterThan(equipe('cadillac').nota);
    expect(equipe('cadillac').atributos.confiabilidade).toBeLessThan(
      equipe('mclaren').atributos.confiabilidade,
    );
    expect(equipe('mclaren').mecanicos).toBeGreaterThan(50);
    expect(equipe('ferrari').mecanicos).toBeLessThanOrEqual(50);
    // Norris sempre na frente do Piastri: ritmo acima de 50, o colega abaixo.
    expect(piloto('norris').notas.ritmo).toBeGreaterThan(50);
    expect(piloto('piastri').notas.ritmo).toBeLessThan(50);
  });

  it('sem corridas, vale a reserva', () => {
    expect(calcularGridOficial({ temporada: 2026, construtores: [], etapas: [] }).fonte).toBe(
      'reserva',
    );
  });
});

function largar(carros: CarroNaLargada[], semente = 9, clima: 'seco' | 'leve' | 'forte' = 'seco') {
  const corrida = new CorridaAoVivo({ semente, circuito, voltas: 12, carros, clima });
  corrida.largada();
  return corrida;
}

describe('corrida com os pilotos', () => {
  const oficiais = carrosOficiais(reserva, circuito, 9, 'seco', 0);

  it('larga com os 22 pilotos, cada um com a sigla e os mecânicos da equipe', () => {
    expect(oficiais).toHaveLength(22);
    expect(oficiais[0]).toMatchObject({
      id: 'oficial:norris',
      equipe: 'mclaren',
      piloto: { sigla: 'NOR' },
      mecanicos: 50,
    });
    const corrida = largar(oficiais);
    corrida.terminar();
    expect(corrida.chegada).toHaveLength(22);
  });

  it('a mesma semente e as mesmas decisões dão a mesma corrida, com chuva também', () => {
    const decisoes = Array.from({ length: 12 }, (_, volta) => ({
      box: volta === 4 ? ('intermediario' as const) : null,
      motor: 'normal' as const,
      boost: false,
    }));
    const pedido = { semente: 5, circuito, voltas: 12, carros: oficiais, clima: 'leve' as const };
    const a = refazerCorridaAoVivo(pedido, 0, decisoes);
    const b = refazerCorridaAoVivo(pedido, 0, decisoes);
    expect(a.historico).toEqual(b.historico);
    expect(a.historico.every((volta) => volta.clima === 'leve')).toBe(true);
  });

  it('o piloto melhor, no mesmo carro, chega na frente na maioria das corridas', () => {
    const carro = existe(oficiais[0]);
    const bom = {
      ...carro,
      id: 'oficial:bom',
      piloto: {
        ...existe(carro.piloto),
        id: 'bom',
        notas: { ...NOTAS_NEUTRAS, ritmo: 95, ataque: 90 },
      },
    };
    const ruim = {
      ...carro,
      id: 'oficial:ruim',
      piloto: {
        ...existe(carro.piloto),
        id: 'ruim',
        notas: { ...NOTAS_NEUTRAS, ritmo: 5, ataque: 10 },
      },
    };
    let vitorias = 0;
    for (let semente = 1; semente <= 60; semente += 1) {
      const corrida = largar([ruim, bom], semente);
      corrida.terminar();
      if (corrida.chegada[0] === 1) vitorias += 1;
    }
    expect(vitorias).toBeGreaterThan(40);
  });

  it('double stack: o 2º carro da equipe espera o 1º no box', () => {
    const corrida = largar(oficiais.slice(0, 2));
    const decisao = { box: 'duro' as const, motor: 'normal' as const, boost: false };
    const volta = corrida.proximaVolta(
      new Map([
        [0, decisao],
        [1, decisao],
      ]),
    );
    const paradas = volta.eventos.filter((evento) => evento.tipo === 'parada');
    expect(paradas).toHaveLength(2);
    expect(paradas.filter((parada) => (parada.espera ?? 0) > 0)).toHaveLength(1);
  });

  it('a equipe sozinha evita parar os dois carros na mesma volta (menos sob safety car)', () => {
    let filas = 0;
    for (let semente = 1; semente <= 30; semente += 1) {
      const corrida = largar(oficiais, semente);
      for (const volta of corrida.terminar()) {
        if (volta.bandeira === 'sc') continue;
        filas += volta.eventos.filter((evento) => evento.espera).length;
      }
    }
    expect(filas).toBe(0);
  });

  it('o box: pit lane da pista, mecânicos melhores param menos e erram menos', () => {
    expect(travessiaDoBox('marina_bay')).toBeGreaterThan(travessiaDoBox('villeneuve'));
    expect(travessiaDoBox('interlagos', 0.5)).toBeCloseTo(travessiaDoBox('interlagos') / 2);
    expect(tempoParado(90)).toBeLessThan(tempoParado(20));
    expect(chanceDeErroNoBox(90)).toBeLessThan(chanceDeErroNoBox(20));
  });

  it('na chuva forte o pneu de chuva anda muito mais que o slick', () => {
    const carro = existe(oficiais[0]);
    const corrida = largar(
      [
        { ...carro, id: 'oficial:a', pneu: 'medio' },
        { ...carro, id: 'oficial:b', pneu: 'chuva' },
      ],
      3,
      'forte',
    );
    const decisao = { box: null, motor: 'normal' as const, boost: false };
    const volta = corrida.proximaVolta(
      new Map([
        [0, decisao],
        [1, decisao],
      ]),
    );
    const [slick, chuva] = volta.carros;
    expect(existe(slick?.tempo) - existe(chuva?.tempo)).toBeGreaterThan(5);
  });

  it('no seco escolhido, não chove nunca', () => {
    const corrida = largar(oficiais, 11, 'seco');
    expect(corrida.terminar().some((volta) => volta.chuva)).toBe(false);
  });

  it('construtores: soma os pontos dos dois carros de cada equipe', () => {
    const carros = [
      { id: 'voce', equipe: 'mercedes' },
      { id: 'oficial:russell', equipe: 'mercedes' },
      { id: 'oficial:antonelli', equipe: 'mercedes' },
      { id: 'oficial:norris', equipe: 'mclaren' },
    ];
    const linhas = construtoresDaCorrida(carros, [1, 0, 2, 3]);
    expect(linhas[0]).toMatchObject({ chave: 'equipe:mercedes', pontos: 25 + 15, carros: [1, 2] });
    expect(linhas[1]).toMatchObject({ chave: 'carro:voce', pontos: 18 });
  });
});
