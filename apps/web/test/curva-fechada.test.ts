import { describe, expect, it } from 'vitest';
import { curvaturaDa, G_MAXIMO } from '../src/features/corrida/primeira-pessoa/tracado-ideal';
import { pistaDoCircuito } from '../src/features/corrida/pista';
import {
  escaparTraseira,
  gDaCurva,
  HAIRPIN_CURVATURE_THRESHOLD,
  HAIRPIN_LATERAL_G,
  limitarGuinada,
  MAX_YAW_RATE,
  quantoFechada,
  SLIP_INTENSITY,
  vontadeDeEscapar,
} from '../src/features/corrida/simulacao/fisica/curva-fechada';
import {
  dentroDoLimite,
  escorregarPeloErro,
  type EstadoLateral,
  estercar,
} from '../src/features/corrida/simulacao/fisica/lateral';
import { mapaDaPista } from '../src/features/corrida/simulacao/fisica/mapa-da-pista';

const DT = 1 / 60;
function pistaDe(id: string) {
  const pista = pistaDoCircuito(id);
  const mapa = pista && mapaDaPista(pista);
  if (!pista?.tracado || !mapa) throw new Error(id);
  return { t: pista.tracado, mapa };
}

describe('o traçado nas curvas fechadas', () => {
  it.each(['red_bull_ring', 'monza', 'bahrain', 'shanghai'])(
    '%s: vai por fora, no ápice e por fora, num arco mais aberto que a pista',
    (id) => {
      const { t, mapa } = pistaDe(id);
      const linha = curvaturaDa(t.LX, t.LZ, 4).map(Math.abs);
      const antes = curvaturaDa(t.LINHA_DO_ALINHAMENTO.LX, t.LINHA_DO_ALINHAMENTO.LZ, 4).map(
        Math.abs,
      );
      // O ponto mais fechado abriu bastante, e nenhum vira mais que a pista.
      expect(Math.max(...linha)).toBeLessThan(Math.max(...antes) * 0.75);
      const pista = t.curvaLisa.map(Math.abs);
      const apice = pista.indexOf(Math.max(...pista));
      const dentro = Math.sign(t.curvaLisa[apice] ?? 0);
      expect((mapa.idealOffset[apice] ?? 0) * dentro).toBeGreaterThan(0.6);
    },
  );

  it('longe das curvas fechadas a linha é a mesma de antes', () => {
    const { t } = pistaDe('silverstone');
    const perto = (i: number) => {
      for (let k = -40; k <= 40; k += 1)
        if (quantoFechada(t.curvaLisa[(i + k + t.N) % t.N] ?? 0) > 0) return true;
      return false;
    };
    let iguais = 0;
    for (let i = 0; i < t.N; i += 1) {
      if (perto(i)) continue;
      iguais += 1;
      expect(t.LX[i]).toBe(t.LINHA_DO_ALINHAMENTO.LX[i]);
    }
    expect(iguais).toBeGreaterThan(t.N / 2);
  });
});

describe('a velocidade e a guinada', () => {
  it('só a curva fechada perde aderência de lado, e sem degrau no limiar', () => {
    expect(gDaCurva(HAIRPIN_CURVATURE_THRESHOLD, G_MAXIMO)).toBe(G_MAXIMO);
    expect(gDaCurva(-1 / 15, G_MAXIMO)).toBeCloseTo(HAIRPIN_LATERAL_G);
    expect(gDaCurva(1 / 40, G_MAXIMO)).toBeLessThan(G_MAXIMO);
  });

  it('na fechada o carro troca de lado mais devagar', () => {
    const anda = (fechada: number) => {
      const e: EstadoLateral = { desvio: 0, velocidade: 0, alvo: 0, ideal: 0, leva: 0 };
      let maior = 0;
      for (let k = 0; k < 90; k += 1) {
        estercar(e, 5, DT, fechada);
        maior = Math.max(maior, e.velocidade);
      }
      return maior;
    };
    expect(anda(1)).toBeLessThan(anda(0) * 0.7);
  });

  it('o desvio nunca passa do limite, e o bico não vira mais que o máximo', () => {
    for (const desvio of [-9, -1, 0.4, 3, 9])
      for (const ideal of [-5.8, 0, 5.8])
        expect(Math.abs(dentroDoLimite(ideal, desvio, 5.8))).toBeLessThan(5.9);
    expect(limitarGuinada(1, 2, DT)).toBeCloseTo(1 + MAX_YAW_RATE * DT);
    expect(limitarGuinada(1, 1.001, DT)).toBe(1.001);
  });
});

describe('a beira da pista', () => {
  it('o carro chega na zebra e assenta: não bate e volta', () => {
    // O desvio pedido cresce sem parar: o carro só se aproxima da beira, cada vez mais devagar.
    let antes = dentroDoLimite(1, 0, 5);
    let passo = Infinity;
    for (let desvio = 0.05; desvio < 12; desvio += 0.05) {
      const agora = dentroDoLimite(1, desvio, 5);
      expect(agora).toBeGreaterThanOrEqual(antes);
      expect(agora - antes).toBeLessThanOrEqual(passo + 1e-9);
      expect(agora).toBeLessThan(5);
      passo = agora - antes;
      antes = agora;
    }
  });

  it('um erro curto não joga o carro para fora e de volta como um elástico', () => {
    const e = { metros: 0, velocidade: 0 };
    const velocidades: number[] = [];
    const metros: number[] = [];
    // 1,6 s de erro com a borda a 10 m, e depois a volta para a linha.
    for (let k = 0; k < 10 * 60; k += 1) {
      escorregarPeloErro(e, k < 96 ? 10 : 0, DT, false);
      velocidades.push(e.velocidade);
      metros.push(e.metros);
    }
    expect(Math.max(...velocidades)).toBeLessThanOrEqual(6);
    expect(Math.min(...velocidades)).toBeGreaterThanOrEqual(-2.61);
    // Sem passar para o outro lado e sem trocar de sentido mais de uma vez.
    expect(Math.min(...metros)).toBeGreaterThan(-0.05);
    const trocas = velocidades.filter((v, i) => i > 0 && v * (velocidades[i - 1] ?? 0) < 0);
    expect(trocas).toHaveLength(1);
    expect(Math.abs(metros.at(-1) ?? 1)).toBeLessThan(0.05);
  });
});

describe('a traseira na saída da curva fechada', () => {
  const calma = {
    saida: 1,
    throttle: 1,
    desgaste: 0.1,
    ataque: false,
    molhado: false,
    foraDaLinha: 0,
    sorte: 0.5,
  };

  it('só escapa na saída, com o pé no fundo; mais com pneu gasto, no ataque e fora da linha', () => {
    expect(vontadeDeEscapar({ ...calma, saida: 0 })).toBe(0);
    expect(vontadeDeEscapar({ ...calma, throttle: 0.2 })).toBe(0);
    const base = vontadeDeEscapar(calma);
    for (const muda of [{ desgaste: 0.8 }, { ataque: true }, { foraDaLinha: 2 }, { molhado: true }])
      expect(vontadeDeEscapar({ ...calma, ...muda })).toBeGreaterThan(base);
    expect(vontadeDeEscapar({ ...calma, saida: -1 })).toBeCloseTo(-base);
  });

  it('volta suave para zero, sem passar para o outro lado', () => {
    const e = { slipAngle: 0, velocidade: 0, avisou: false };
    for (let k = 0; k < 60; k += 1) escaparTraseira(e, 1, DT);
    expect(e.slipAngle).toBeGreaterThan(SLIP_INTENSITY * 0.9);
    let antes = e.slipAngle;
    for (let k = 0; k < 120; k += 1) {
      escaparTraseira(e, 0, DT);
      expect(antes - e.slipAngle).toBeLessThan(0.01);
      antes = e.slipAngle;
    }
    expect(e.slipAngle).toBeGreaterThan(-0.002);
    expect(Math.abs(e.slipAngle)).toBeLessThan(0.005);
  });

  it('o mapa só solta a traseira depois do ápice, para o lado da curva', () => {
    const { t, mapa } = pistaDe('red_bull_ring');
    const soltos = [...mapa.saidaFechada.keys()].filter((i) => mapa.saidaFechada[i]);
    expect(soltos.length).toBeGreaterThan(30);
    expect(soltos.length).toBeLessThan(mapa.N * 0.15);
    const apice = [...t.curvaLisa.keys()].reduce((a, b) =>
      Math.abs(t.curvaLisa[b] ?? 0) > Math.abs(t.curvaLisa[a] ?? 0) ? b : a,
    );
    expect(mapa.saidaFechada[apice - 6] ?? 0).toBe(0);
    expect((mapa.saidaFechada[apice + 6] ?? 0) * (t.curvaLisa[apice] ?? 0)).toBeGreaterThan(0);
  });
});
