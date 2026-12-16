import { describe, expect, it } from 'vitest';
import {
  ATRIBUTOS_DO_CARRO,
  type Atributo,
  CIRCUITOS_DA_CORRIDA,
  CorridaAoVivo,
  capacidadeRealista,
  carrosOficiais,
  type DecisaoDaVolta,
  ESTRATEGIA_PADRAO,
  gridDeReserva,
  montagemPadrao,
  OVERTAKE_MODE,
  retaComAsaAtiva,
  paraLargada,
  perdaDoClipping,
  saldoRealista,
  velocidadeMedia,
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

function nova(
  id: string,
  semente: number,
  extras: { incidentes?: boolean; asaAtiva?: boolean; overtakeNaHora?: boolean } = {},
) {
  const circuito = pista(id);
  return new CorridaAoVivo({
    semente,
    circuito,
    voltas: voltasDaCorrida(id, 'normal'),
    carros: [voce(), ...carrosOficiais(reserva, circuito, semente, 'seco', 1)],
    clima: 'seco',
    ...extras,
  });
}

/** Anda a corrida com o seu motor fixo (o resto da decisão é a do automático). */
function andarCom(corrida: CorridaAoVivo, motor: DecisaoDaVolta['motor']) {
  corrida.largada();
  while (!corrida.terminou) {
    corrida.proximaVolta(new Map([[0, { ...corrida.decisaoAutomatica(0), motor }]]));
  }
  return corrida.historico;
}

describe('motor realista (versão 12)', () => {
  it('cada pista tem o comprimento real e a velocidade média fecha com o tempo da volta', () => {
    expect(CIRCUITOS_DA_CORRIDA.every((c) => (c.comprimento ?? 0) > 3)).toBe(true);
    expect(pista('spa').comprimento).toBeGreaterThan(pista('monaco').comprimento ?? 0);
    const monza = pista('monza');
    expect(velocidadeMedia(monza, monza.tempoDaVolta)).toBeGreaterThan(240);
    const monaco = pista('monaco');
    expect(velocidadeMedia(monaco, monaco.tempoDaVolta)).toBeLessThan(180);
  });

  it('cada volta traz a velocidade média e o tempo ao fim dos setores 1 e 2', () => {
    const corrida = nova('interlagos', 3);
    const historico = [corrida.largada(), ...corrida.terminar()];
    let conferidos = 0;
    for (let volta = 2; volta < historico.length; volta += 1) {
      for (const [indice, carro] of (historico[volta]?.carros ?? []).entries()) {
        const antes = historico[volta - 1]?.carros[indice]?.tempo;
        if (carro.tempo === null || antes === null || antes === undefined || !carro.parciais) {
          continue;
        }
        const [s1, s2] = carro.parciais as [number, number];
        expect(s1).toBeGreaterThan(antes);
        expect(s2).toBeGreaterThan(s1);
        expect(carro.tempo).toBeGreaterThan(s2);
        expect(carro.kmh).toBeGreaterThan(100);
        conferidos += 1;
      }
    }
    expect(conferidos).toBeGreaterThan(300);
  });

  it('bateria 2026: ataque esvazia em ~7 voltas na pista média, normal depende da pista', () => {
    const cap = capacidadeRealista(73);
    const voltasNoAtaque = cap / -saldoRealista(pista('interlagos'), 'ataque', 73);
    expect(voltasNoAtaque).toBeGreaterThan(5);
    expect(voltasNoAtaque).toBeLessThan(10);
    expect(saldoRealista(pista('monza'), 'normal', 73)).toBeLessThan(-4);
    expect(saldoRealista(pista('monaco'), 'normal', 73)).toBeGreaterThan(2);
    expect(saldoRealista(pista('interlagos'), 'economico', 73)).toBeGreaterThan(6);
    // Mais energia: recarrega mais.
    expect(saldoRealista(pista('monza'), 'normal', 90)).toBeGreaterThan(
      saldoRealista(pista('monza'), 'normal', 50),
    );
    expect(perdaDoClipping(0)).toBe(1);
    expect(perdaDoClipping(100)).toBe(2);
  });

  it('em ataque o tempo todo o carro entra em clipping; no econômico, nunca', () => {
    const ataque = andarCom(nova('interlagos', 5, { incidentes: false }), 'ataque').slice(1);
    const primeira = ataque.findIndex((volta) => volta.carros[0]?.clipping);
    expect(primeira).toBeGreaterThan(3);
    expect(primeira).toBeLessThan(12);
    expect(ataque.flatMap((v) => v.eventos)).toContainEqual(
      expect.objectContaining({ tipo: 'bateria', carro: 0 }),
    );
    const economico = andarCom(nova('interlagos', 5, { incidentes: false }), 'economico');
    expect(economico.some((volta) => volta.carros[0]?.clipping)).toBe(false);
  });

  it('Overtake Mode: só a menos de 1 s do da frente, gasta bateria e avisa', () => {
    const corrida = nova('monza', 8, { incidentes: false });
    corrida.largada();
    let usado = false;
    while (!corrida.terminou && !usado) {
      const pode = corrida.podeUsarOvertake(0);
      const distancia = corrida.distanciaAteAFrente(0);
      if (pode) expect(distancia).toBeLessThanOrEqual(OVERTAKE_MODE.janela);
      const volta = corrida.proximaVolta(
        new Map([[0, { ...corrida.decisaoAutomatica(0), boost: true }]]),
      );
      if (pode) {
        expect(volta.carros[0]?.boost).toBe(true);
        expect(volta.eventos).toContainEqual(
          expect.objectContaining({ tipo: 'overtake', carro: 0 }),
        );
        usado = true;
      } else {
        expect(volta.carros[0]?.boost).toBe(false);
      }
    }
    expect(usado).toBe(true);
  });

  it('as ultrapassagens têm setor, e há tentativas que não dão', () => {
    const eventos = [3, 4, 5].flatMap((semente) => {
      const corrida = nova('bahrain', semente);
      corrida.largada();
      return corrida.terminar().flatMap((volta) => volta.eventos);
    });
    const passes = eventos.filter((e) => e.tipo === 'ultrapassagem');
    expect(passes.length).toBeGreaterThan(30);
    expect(new Set(passes.map((e) => e.setor))).toEqual(new Set([1, 2, 3]));
    expect(eventos.some((e) => e.tipo === 'tentativa' && e.setor !== undefined)).toBe(true);
  });

  it('metas da simulação: bots em clipping em ~5–10% das voltas e ataque o tempo todo não compensa', () => {
    let voltasDosBots = 0;
    let clipping = 0;
    let posicaoAuto = 0;
    let posicaoAtaque = 0;
    let corridas = 0;
    for (const circuito of CIRCUITOS_DA_CORRIDA) {
      for (const semente of [11, 23]) {
        const auto = nova(circuito.id, semente);
        auto.largada();
        for (const volta of auto.terminar()) {
          for (const [indice, carro] of volta.carros.entries()) {
            if (indice === 0 || carro.tempo === null) continue;
            voltasDosBots += 1;
            if (carro.clipping) clipping += 1;
          }
        }
        posicaoAuto += auto.chegada.indexOf(0) + 1;
        const ataque = nova(circuito.id, semente);
        andarCom(ataque, 'ataque');
        posicaoAtaque += ataque.chegada.indexOf(0) + 1;
        corridas += 1;
      }
    }
    const parte = clipping / voltasDosBots;
    expect(parte).toBeGreaterThan(0.04);
    expect(parte).toBeLessThan(0.11);
    expect(posicaoAtaque / corridas - posicaoAuto / corridas).toBeGreaterThan(1.5);
  }, 120_000);

  it('asa ativa (versão 14): sem DRS, a largada avisa e as ultrapassagens continuam', () => {
    let passesComAsa = 0;
    let passesComDrs = 0;
    for (const circuito of ['monza', 'interlagos', 'bahrain', 'hungaroring']) {
      for (const semente of [11, 23, 37]) {
        const comAsa = nova(circuito, semente, { overtakeNaHora: false });
        const largada = comAsa.largada();
        expect(largada.asaAtiva).toBe(true);
        const voltas = comAsa.terminar();
        for (const volta of voltas) {
          for (const carro of volta.carros) expect(carro.drs).toBeUndefined();
          expect(volta.eventos.some((e) => e.tipo === 'drs' || e.tipo === 'drs-habilitado')).toBe(
            false,
          );
          passesComAsa += volta.eventos.filter((e) => e.tipo === 'ultrapassagem').length;
        }
        const comDrs = nova(circuito, semente, { asaAtiva: false, overtakeNaHora: false });
        expect(comDrs.largada().asaAtiva).toBeUndefined();
        for (const volta of comDrs.terminar()) {
          passesComDrs += volta.eventos.filter((e) => e.tipo === 'ultrapassagem').length;
        }
      }
    }
    // Sem DRS passa menos, mas não some: o Overtake Mode segura a briga.
    expect(passesComAsa).toBeGreaterThan(passesComDrs * 0.65);
    expect(passesComAsa).toBeLessThan(passesComDrs);
  });

  it('asa ativa: a reta de quem tem asa de muita carga perde menos', () => {
    expect(retaComAsaAtiva(60, false)).toBe(60);
    expect(retaComAsaAtiva(60, true)).toBeCloseTo(63.2);
    expect(retaComAsaAtiva(60, true) - 60).toBeGreaterThan(retaComAsaAtiva(80, true) - 80);
  });
});
