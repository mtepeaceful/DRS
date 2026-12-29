import { describe, expect, it } from 'vitest';
import {
  acertoIdeal,
  CIRCUITOS_DA_CORRIDA,
  carrosOficiais,
  chanceDeFuro,
  CorridaAoVivo,
  type DecisaoDaVolta,
  efeitoDoAcerto,
  gastoDaBateria,
  gridDeReserva,
  qualidadeDoDrs,
  recargaDaBateria,
  refazerCorridaAoVivo,
  VOLTA_DO_DRS,
} from '../src/index.js';

function existe<T>(valor: T | null | undefined): T {
  if (valor === null || valor === undefined) throw new Error('dados de teste');
  return valor;
}

const reserva = gridDeReserva();
const pista = (id: string) => existe(CIRCUITOS_DA_CORRIDA.find((c) => c.id === id));

function correr(
  semente: number,
  id = 'interlagos',
  extras: { voltas?: number; realista?: boolean; asaAtiva?: boolean } = {},
) {
  const circuito = pista(id);
  const carros = carrosOficiais(reserva, circuito, semente, 'seco', 0);
  const corrida = new CorridaAoVivo({
    semente,
    circuito,
    voltas: extras.voltas ?? 12,
    carros,
    clima: 'seco',
    ...(extras.realista === undefined ? {} : { realista: extras.realista }),
    ...(extras.asaAtiva === undefined ? {} : { asaAtiva: extras.asaAtiva }),
  });
  corrida.largada();
  return { corrida, carros, circuito, voltas: corrida.terminar() };
}

const parado = (motor: DecisaoDaVolta['motor'] = 'normal'): DecisaoDaVolta => ({
  box: null,
  motor,
  boost: false,
});

describe('regras da temporada', () => {
  it('a bateria recarrega nas frenagens e gasta nas retas: Monza esvazia, Mônaco sobra', () => {
    const monza = pista('monza');
    const monaco = pista('monaco');
    expect(recargaDaBateria(monza) - gastoDaBateria(monza, 'normal')).toBeLessThan(0);
    expect(recargaDaBateria(monaco) - gastoDaBateria(monaco, 'normal')).toBeGreaterThan(0);
    for (const circuito of CIRCUITOS_DA_CORRIDA) {
      // Econômico sobra mais que normal, que sobra mais que ataque.
      const saldo = (motor: DecisaoDaVolta['motor']) =>
        recargaDaBateria(circuito) - gastoDaBateria(circuito, motor);
      expect(saldo('economico')).toBeGreaterThan(saldo('normal'));
      expect(saldo('normal')).toBeGreaterThan(saldo('ataque'));
    }
  });

  it('(até a versão 11) em ataque o tempo todo em Monza a bateria acaba (clipping)', () => {
    const circuito = pista('monza');
    const carros = carrosOficiais(reserva, circuito, 5, 'seco', 0);
    const ataque = refazerCorridaAoVivo(
      {
        semente: 5,
        circuito,
        voltas: 12,
        carros,
        clima: 'seco',
        incidentes: false,
        realista: false,
      },
      0,
      Array.from({ length: 12 }, () => parado('ataque')),
    );
    const voltas = ataque.historico.slice(1);
    expect(voltas.some((volta) => volta.carros[0]?.clipping)).toBe(true);
    expect(voltas.flatMap((v) => v.eventos)).toContainEqual(
      expect.objectContaining({ tipo: 'bateria', carro: 0 }),
    );
    // Em Mônaco, o mesmo ataque não acaba com a bateria.
    const monaco = pista('monaco');
    const outra = refazerCorridaAoVivo(
      {
        semente: 5,
        circuito: monaco,
        voltas: 12,
        carros: carrosOficiais(reserva, monaco, 5, 'seco', 0),
        clima: 'seco',
        incidentes: false,
        realista: false,
      },
      0,
      Array.from({ length: 12 }, () => parado('ataque')),
    );
    expect(outra.historico.some((volta) => volta.carros[0]?.clipping)).toBe(false);
  });

  it('o pneu só pode furar depois de 100% e a chance sobe a cada volta', () => {
    expect(chanceDeFuro(99)).toBe(0);
    expect(chanceDeFuro(101)).toBeGreaterThan(0);
    expect(chanceDeFuro(120)).toBeGreaterThan(chanceDeFuro(105));
    expect(chanceDeFuro(200)).toBe(0.5);
  });

  it('quem não para fura (volta lenta até o box) e os oficiais param antes', () => {
    let furos = 0;
    let furosOficiais = 0;
    for (let semente = 1; semente <= 30; semente += 1) {
      const circuito = pista('bahrain');
      const carros = carrosOficiais(reserva, circuito, semente, 'seco', 0).map((carro, i) =>
        i === 0 ? { ...carro, pneu: 'macio' as const } : carro,
      );
      const corrida = refazerCorridaAoVivo(
        { semente, circuito, voltas: 12, carros, clima: 'seco', incidentes: false },
        0,
        Array.from({ length: 12 }, () => parado()),
      );
      const eventos = corrida.historico.flatMap((volta) => volta.eventos);
      furos += eventos.filter((e) => e.tipo === 'furo' && e.carro === 0).length;
      furosOficiais += eventos.filter((e) => e.tipo === 'furo' && e.carro !== 0).length;
      const furo = eventos.find((e) => e.tipo === 'furo' && e.carro === 0 && !e.forte);
      if (furo) {
        // Vai devagar até o fim da volta e troca o pneu (e a asa) numa parada normal, na seguinte.
        const lenta = existe(corrida.historico[furo.volta]?.carros[0]);
        expect(lenta.box).toBeNull();
        const depois = corrida.historico[furo.volta + 1]?.carros[0];
        if (!depois) continue;
        expect(depois.box).toBeGreaterThan(15);
        expect(depois.desgaste).toBeLessThan(30);
        expect(depois.dano).toBeFalsy();
      }
    }
    expect(furos).toBeGreaterThan(0);
    expect(furosOficiais).toBe(0);
  }, 30_000);

  it('o DRS só abre da 3ª volta em diante, a menos de 1 s do carro da frente (até a versão 13)', () => {
    const { corrida, voltas } = correr(9, 'interlagos', { asaAtiva: false });
    for (const volta of voltas) {
      for (const evento of volta.eventos.filter((e) => e.tipo === 'drs')) {
        expect(evento.volta).toBeGreaterThanOrEqual(VOLTA_DO_DRS);
        const antes = existe(corrida.historico[evento.volta - 1]);
        const carro = existe(evento.carro);
        expect(antes.carros[carro]?.drs).toBe(true);
      }
    }
    expect(voltas.flatMap((v) => v.eventos).some((e) => e.tipo === 'drs')).toBe(true);
    const habilitado = existe(
      voltas.find((v) => v.eventos.some((e) => e.tipo === 'drs-habilitado')),
    ).volta;
    expect(habilitado).toBeGreaterThanOrEqual(VOLTA_DO_DRS - 1);
    const primeiro = existe(voltas.find((v) => v.eventos.some((e) => e.tipo === 'drs'))).volta;
    expect(primeiro).toBeGreaterThan(habilitado);
  });

  it('não tem DRS na chuva nem com a pista neutralizada (até a versão 13)', () => {
    const circuito = pista('spa');
    const carros = carrosOficiais(reserva, circuito, 3, 'leve', 0);
    const corrida = new CorridaAoVivo({
      semente: 3,
      circuito,
      voltas: 12,
      carros,
      clima: 'leve',
      asaAtiva: false,
    });
    corrida.largada();
    const voltas = corrida.terminar();
    expect(voltas.flatMap((v) => v.eventos).some((e) => e.tipo === 'drs')).toBe(false);

    for (let semente = 1; semente <= 80; semente += 1) {
      const { voltas: seco } = correr(semente, 'interlagos', { asaAtiva: false });
      for (const volta of seco) {
        if (volta.bandeira === 'sc' || volta.bandeira === 'vsc') {
          expect(volta.eventos.some((e) => e.tipo === 'drs')).toBe(false);
        }
      }
    }
  });

  it('abrir a asa no começo da zona vale mais que no fim; antes da zona, nada', () => {
    expect(qualidadeDoDrs(-0.01)).toBe(0);
    expect(qualidadeDoDrs(0.01)).toBe(1);
    expect(qualidadeDoDrs(0.06)).toBeLessThan(1);
    expect(qualidadeDoDrs(0.06)).toBeGreaterThan(0.3);
    expect(qualidadeDoDrs(0.2)).toBe(0.3);
  });

  it('com o DRS bem aberto e a defesa do lado errado passa mais do que sem abrir (até a versão 13)', () => {
    let comDrs = 0;
    let semDrs = 0;
    for (let semente = 1; semente <= 60; semente += 1) {
      const { carros, circuito } = correr(semente, 'monza');
      const pedido = {
        semente,
        circuito,
        voltas: 12,
        carros,
        clima: 'seco' as const,
        asaAtiva: false,
      };
      const contar = (decisao: DecisaoDaVolta) => {
        const corrida = refazerCorridaAoVivo(
          pedido,
          10,
          Array.from({ length: 12 }, () => decisao),
        );
        return corrida.historico
          .flatMap((v) => v.eventos)
          .filter((e) => e.tipo === 'ultrapassagem' && e.carro === 10).length;
      };
      comDrs += contar({ ...parado(), drs: 1, ataque: 'fora' });
      semDrs += contar({ ...parado(), drs: null });
    }
    expect(comDrs).toBeGreaterThan(semDrs);
  }, 60_000);

  it('o acerto ideal ganha tempo; o errado perde, e a suspensão dura gasta mais pneu', () => {
    for (const circuito of CIRCUITOS_DA_CORRIDA) {
      const ideal = acertoIdeal(circuito);
      const certo = efeitoDoAcerto(
        {
          asa: Math.round(ideal.asa),
          altura: Math.round(ideal.altura),
          suspensao: Math.round(ideal.suspensao),
        },
        circuito,
      );
      const errado = efeitoDoAcerto(
        {
          asa: ideal.asa > 3 ? 1 : 5,
          altura: ideal.altura > 3 ? 1 : 5,
          suspensao: ideal.suspensao > 3 ? 1 : 5,
        },
        circuito,
      );
      expect(certo.ganho).toBeGreaterThan(0.3);
      expect(errado.ganho).toBeLessThan(0);
    }
    const monza = pista('monza');
    const monaco = pista('monaco');
    expect(acertoIdeal(monza).asa).toBeLessThan(acertoIdeal(monaco).asa);
    expect(efeitoDoAcerto({ asa: 1, altura: 3, suspensao: 3 }, monza).reta).toBeGreaterThan(0);
    expect(efeitoDoAcerto({ asa: 3, altura: 3, suspensao: 5 }, monza).desgaste).toBeGreaterThan(1);
  });

  it('a mesma semente e as mesmas decisões de DRS dão a mesma corrida', () => {
    const { carros, circuito } = correr(4);
    const pedido = { semente: 4, circuito, voltas: 12, carros };
    const decisoes = Array.from({ length: 12 }, (_, volta) => ({
      ...parado('ataque'),
      drs: volta % 2 ? 0.8 : null,
      ataque: 'dentro' as const,
      defesa: 'fora' as const,
    }));
    const a = refazerCorridaAoVivo(pedido, 0, decisoes);
    const b = refazerCorridaAoVivo(pedido, 0, decisoes);
    expect(a.historico).toEqual(b.historico);
  });

  it('(até a versão 11) o boost não existe nas regras da temporada', () => {
    const { corrida, voltas } = correr(2, 'interlagos', { realista: false });
    expect(corrida.podeUsarBoost(0)).toBe(false);
    expect(voltas.flatMap((v) => v.eventos).some((e) => e.tipo === 'boost')).toBe(false);
    expect(voltas[0]?.carros[0]?.boosts).toBe(0);
  });
});
