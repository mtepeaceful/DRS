import { describe, expect, it } from 'vitest';
import {
  ATRIBUTOS_DO_CARRO,
  type Atributo,
  CIRCUITOS_DA_CORRIDA,
  CorridaAoVivo,
  carrosOficiais,
  type DecisaoDaVolta,
  ESTRATEGIA_PADRAO,
  gridDeReserva,
  montagemPadrao,
  OVERTAKE_NA_HORA,
  refazerCorridaAoVivo,
  juntarDecisao,
  type PedidoDaCorridaAoVivo,
  paraLargada,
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

const normal: DecisaoDaVolta = { box: null, motor: 'normal', boost: false };

function pedido(id: string, semente: number, extras: Partial<PedidoDaCorridaAoVivo> = {}) {
  const circuito = pista(id);
  return {
    semente,
    circuito,
    voltas: voltasDaCorrida(id, 'normal'),
    carros: [voce(), ...carrosOficiais(reserva, circuito, semente, 'seco', 1)],
    clima: 'seco' as const,
    ...extras,
  };
}

/** A primeira volta em que o seu carro começa a menos de 1 s do da frente, sem bandeira. */
function voltaColada(p: PedidoDaCorridaAoVivo) {
  const decisoes = Array.from({ length: p.voltas }, () => normal);
  const corrida = new CorridaAoVivo(p);
  corrida.largada();
  for (let volta = 1; volta < p.voltas - 2; volta += 1) {
    if (volta >= 3 && corrida.podeUsarOvertake(0)) return { volta, decisoes };
    corrida.proximaVolta(new Map([[0, normal]]));
  }
  return null;
}

function achar(extras: Partial<PedidoDaCorridaAoVivo> = {}) {
  for (const id of ['monza', 'bahrain', 'interlagos', 'silverstone']) {
    for (const semente of [3, 7, 11, 23, 37, 41]) {
      const p = pedido(id, semente, extras);
      const achada = voltaColada(p);
      if (achada) return { p, ...achada };
    }
  }
  throw new Error('nenhuma volta colada');
}

describe('Overtake de 11 s (versões 20 e 21)', () => {
  it('liga na hora do aperto, dura 11 s e não mexe no que já passou', () => {
    const { p, volta, decisoes } = achar();
    const sem = refazerCorridaAoVivo(p, 0, decisoes, volta + 1);
    const antes = sem.historico[volta - 1]?.carros[0]?.tempo as number;
    const parcial = sem.historico[volta]?.carros[0]?.parciais as number[];
    // Aperta logo depois do começo do 2º setor (o 1º já passou na tela).
    const overtakeEm = (parcial[0] as number) - antes + 0.5;
    const com = refazerCorridaAoVivo(
      p,
      0,
      decisoes.map((d, i) => (i === volta - 1 ? juntarDecisao(d, { boost: true, overtakeEm }) : d)),
      volta + 1,
    );
    const daVolta = com.historico[volta]?.carros[0];
    expect(daVolta?.boost).toBe(true);
    if (!daVolta) return;
    expect(daVolta.overtake?.[0]).toBeCloseTo(antes + overtakeEm, 2);
    expect((daVolta.overtake?.[1] ?? 0) - (daVolta.overtake?.[0] ?? 0)).toBeCloseTo(
      OVERTAKE_NA_HORA.duracao,
      2,
    );
    // O 1º setor é o mesmo; a volta fica mais rápida.
    expect(daVolta.parciais?.[0]).toBe(parcial[0]);
    const tempoSem = (sem.historico[volta]?.carros[0]?.tempo as number) - antes;
    const tempoCom = (daVolta.tempo as number) - antes;
    // Preso atrás de outro carro (2026) o Overtake pode não render; nunca piora a volta.
    expect(tempoCom).toBeLessThanOrEqual(tempoSem + 0.001);
    expect(com.historico[volta]?.eventos.some((e) => e.tipo === 'overtake' && e.carro === 0)).toBe(
      true,
    );
  });

  it('o Overtake rende mais de 0,3 s na maioria das voltas coladas', () => {
    let rendeu = 0;
    let casos = 0;
    for (const id of ['monza', 'bahrain']) {
      for (const semente of [3, 7, 11, 23, 37]) {
        const p = pedido(id, semente);
        const achada = voltaColada(p);
        if (!achada) continue;
        const { volta, decisoes } = achada;
        const sem = refazerCorridaAoVivo(p, 0, decisoes, volta + 1);
        const antes = sem.historico[volta - 1]?.carros[0]?.tempo as number;
        const parcial = sem.historico[volta]?.carros[0]?.parciais as number[];
        const overtakeEm = (parcial[0] as number) - antes + 0.5;
        const com = refazerCorridaAoVivo(
          p,
          0,
          decisoes.map((d, i) =>
            i === volta - 1 ? juntarDecisao(d, { boost: true, overtakeEm }) : d,
          ),
          volta + 1,
        );
        const tempoSem = sem.historico[volta]?.carros[0]?.tempo as number;
        const tempoCom = com.historico[volta]?.carros[0]?.tempo as number;
        casos += 1;
        if (tempoCom < tempoSem - 0.3) rendeu += 1;
      }
    }
    expect(casos).toBeGreaterThanOrEqual(6);
    expect(rendeu / casos).toBeGreaterThanOrEqual(0.5);
  }, 120_000);

  it('o que sobra no fim da volta continua na seguinte', () => {
    const { p, volta, decisoes } = achar();
    const sem = refazerCorridaAoVivo(p, 0, decisoes, volta);
    const antes = sem.historico[volta - 1]?.carros[0]?.tempo as number;
    const com = refazerCorridaAoVivo(
      p,
      0,
      decisoes.map((d, i) => (i === volta - 1 ? { ...d, boost: true, overtakeEm: 0.2 } : d)),
      volta + 1,
    );
    expect(com.historico[volta]?.carros[0]?.overtake?.[0]).toBeCloseTo(antes + 0.2, 2);
    // Aperta perto do fim da volta: passa para a próxima.
    const fimDaVolta = (com.historico[volta]?.carros[0]?.tempo as number) - antes;
    const tarde = refazerCorridaAoVivo(
      p,
      0,
      decisoes.map((d, i) =>
        i === volta - 1 ? { ...d, boost: true, overtakeEm: fimDaVolta - 3 } : d,
      ),
      volta + 1,
    );
    const ligado = tarde.historico[volta]?.carros[0];
    expect(ligado?.boost).toBe(true);
    const seguinte = tarde.historico[volta + 1]?.carros[0];
    expect(seguinte?.boost).toBe(true);
    expect(seguinte?.overtake).toEqual(ligado?.overtake);
    // Não dá para ligar de novo enquanto dura.
    expect(
      tarde.historico[volta + 1]?.eventos.filter((e) => e.tipo === 'overtake' && e.carro === 0),
    ).toHaveLength(0);
  });

  it('é determinístico e as corridas antigas (até a 19) seguem iguais', () => {
    const { p, volta, decisoes } = achar();
    const comBoost = decisoes.map((d, i) =>
      i === volta - 1 ? { ...d, boost: true, overtakeEm: 4 } : d,
    );
    const a = refazerCorridaAoVivo(p, 0, comBoost);
    const b = refazerCorridaAoVivo(p, 0, comBoost);
    expect(a.historico).toEqual(b.historico);
    expect(a.historico[0]?.overtakeNaHora).toBe(true);

    const velha = refazerCorridaAoVivo({ ...p, overtakeNaHora: false }, 0, comBoost);
    expect(velha.historico[0]?.overtakeNaHora).toBeUndefined();
    for (const v of velha.historico) {
      for (const carro of v.carros) expect(carro.overtake).toBeUndefined();
    }
    // A hora do aperto não muda nada no motor antigo.
    const semHora = refazerCorridaAoVivo(
      { ...p, overtakeNaHora: false },
      0,
      comBoost.map(({ overtakeEm: _, ...d }) => d),
    );
    expect(velha.historico).toEqual(semHora.historico);
  });

  it('a hora vale a do primeiro aperto', () => {
    const ligada = juntarDecisao(
      { ...normal, boost: true, overtakeEm: 10 },
      { boost: true, overtakeEm: 2 },
    );
    expect(ligada.overtakeEm).toBe(10);
    expect(juntarDecisao(normal, { boost: true, overtakeEm: 2 }).overtakeEm).toBe(2);
  });

  it('os bots usam o mesmo Overtake de 11 s', () => {
    const p = pedido('monza', 11);
    const corrida = refazerCorridaAoVivo(p, null, []);
    const ligados = corrida.historico.flatMap((v) =>
      v.carros.filter((c, i) => i > 0 && c.overtake),
    );
    expect(ligados.length).toBeGreaterThan(10);
    for (const c of ligados) {
      expect((c.overtake?.[1] ?? 0) - (c.overtake?.[0] ?? 0)).toBeCloseTo(
        OVERTAKE_NA_HORA.duracao,
        2,
      );
    }
  });
});
