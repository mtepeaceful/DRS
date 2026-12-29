import {
  animacaoDaSessao,
  circuitoDaCorrida,
  IDS_DOS_CIRCUITOS,
  type TempoNaSessao,
} from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { centroQueSegue, novaCameraQueSegue } from '../src/features/corrida/ao-vivo/cameraCalma';
import { pontoNaLinhaIdeal } from '../src/features/corrida/ao-vivo/linhaIdeal';
import {
  CHEGADA_LANCADA,
  cruzaramAte,
  DEPOIS_DA_LINHA,
  focoDaSessao,
  montarSessao,
  ondeNaSessao,
  ritmoNaSala,
  SOME_DEPOIS_DA_LINHA,
} from '../src/features/corrida/ao-vivo/sessao-na-pista';
import { pistaDoCircuito, pistaEmEscalaReal } from '../src/features/corrida/pista';

const tempo = (carro: number, saida: 'cedo' | 'tarde', segundos: number): TempoNaSessao => ({
  carro,
  tempo: segundos,
  anulada: false,
  pegouAVermelha: false,
  decisao: { saida, volta: 'segura', pneu: 'novo' },
  escolhida: false,
});
const tempos = [
  tempo(3, 'cedo', 80.1),
  tempo(0, 'cedo', 80.5),
  tempo(2, 'tarde', 80.7),
  tempo(1, 'cedo', 81.2),
];

describe('a sessão de classificação na pista', () => {
  it('quem sai cedo abre a volta antes, e você é o primeiro do seu grupo', () => {
    expect(montarSessao(tempos, 0).ordem[0]).toBe(0);
    expect(montarSessao(tempos, 0).ordem.at(-1)).toBe(2);
    expect(montarSessao(tempos, 2).ordem.at(-1)).toBe(2);
  });

  it('em todas as pistas, cruza a quadriculada no tempo do motor e some logo depois', () => {
    const sessao = montarSessao(tempos, 0);
    const volta = sessao.voltas.get(0);
    if (!volta) throw new Error('sem volta');
    const fim = volta.abre + volta.tempo;
    for (const id of IDS_DOS_CIRCUITOS) {
      const pista = pistaDoCircuito(id);
      const circuito = circuitoDaCorrida(id);
      if (!pista || !circuito) continue;
      const em = (t: number) => ondeNaSessao(pista, circuito, sessao, 0, t);
      expect(em(volta.abre)?.progresso, id).toBeCloseTo(0, 5);
      const [lx, ly] = pista.pontoEm(0);
      const [cx, cy] = pontoNaLinhaIdeal(pista, em(fim)?.progresso ?? 0.5);
      expect(Math.hypot(cx - lx, cy - ly), id).toBeLessThan(20);
      expect(em(fim + SOME_DEPOIS_DA_LINHA)?.alfa, id).toBeCloseTo(0);
      expect(em(fim + SOME_DEPOIS_DA_LINHA)?.progresso ?? 9, id).toBeLessThan(1.04);
      expect(em(volta.abre - CHEGADA_LANCADA - 0.1)).toBeNull();
      expect(em(fim + DEPOIS_DA_LINHA)).toBeNull();
    }
    expect(cruzaramAte(sessao, fim - 0.01)).not.toContain(0);
    expect(cruzaramAte(sessao, fim)).toContain(0);
  });

  it('a velocidade mostrada é a que o carro anda, sem pulo do começo ao fim', () => {
    const sessao = montarSessao(tempos, 0);
    for (const id of ['monza', 'monaco', 'catalunya', 'interlagos']) {
      const pista = pistaDoCircuito(id);
      const circuito = circuitoDaCorrida(id);
      if (!pista || !circuito) throw new Error(id);
      const metros = (circuito.comprimento ?? 5) * 1000;
      const passo = 0.1;
      let somaMostrada = 0;
      let somaAndada = 0;
      for (let t = 0.2; ; t += passo) {
        const a = ondeNaSessao(pista, circuito, sessao, 0, t);
        const b = ondeNaSessao(pista, circuito, sessao, 0, t + passo);
        if (!a || !b) break;
        const andou = ((b.progresso - a.progresso) * metros) / passo;
        // Nunca para, nunca volta e nunca passa de 400 km/h.
        expect(andou, `${id} ${t}`).toBeGreaterThan(5);
        expect(andou, `${id} ${t}`).toBeLessThan(400 / 3.6);
        somaAndada += andou;
        somaMostrada += (a.kmh + b.kmh) / 2 / 3.6;
      }
      expect(somaMostrada / somaAndada, id).toBeGreaterThan(0.95);
      expect(somaMostrada / somaAndada, id).toBeLessThan(1.05);
    }
  });

  it('na sala, a sessão inteira cabe no tempo que o servidor espera', () => {
    const sessao = montarSessao(tempos, 0);
    expect(sessao.duracao / ritmoNaSala(sessao)).toBeCloseTo(animacaoDaSessao(4) / 1000);
  });

  it('a câmera do 3D fica em você na sua volta e depois no mais rápido, sem trocar toda hora', () => {
    const sessao = montarSessao(tempos, 0);
    let foco: number | null = null;
    const vistos: number[] = [];
    for (let t = 0; t < sessao.duracao; t += 0.1) {
      foco = focoDaSessao(sessao, 0, t, foco);
      if (vistos.at(-1) !== foco) vistos.push(foco);
    }
    expect(vistos[0]).toBe(0);
    expect(vistos.length).toBeLessThanOrEqual(2);
  });
});

describe('câmera que segue', () => {
  it('no 3D leve, a câmera só segue quem tem modelo; sem nenhum, fica em você', () => {
    const ordem = montarSessao(tempos, 0).ordem;
    const voce = ordem.at(-1) ?? 0;
    const sessao = montarSessao(tempos, voce);
    const primeiro = sessao.ordem[0] ?? 0;
    // O primeiro já abriu a volta e você ainda está no box.
    const t = (sessao.voltas.get(primeiro)?.abre ?? 0) - 1;
    expect(primeiro).not.toBe(voce);
    expect(focoDaSessao(sessao, voce, t, primeiro)).toBe(primeiro);
    expect(focoDaSessao(sessao, voce, t, primeiro, (carro) => carro !== primeiro)).not.toBe(
      primeiro,
    );
    expect(focoDaSessao(sessao, voce, t, primeiro, () => false)).toBe(voce);
  });

  it('em 8× com a tela engasgando, o carro não sai do centro', () => {
    const crua = pistaDoCircuito('catalunya');
    const circuito = circuitoDaCorrida('catalunya');
    if (!crua || !circuito) throw new Error('sem pista');
    const pista = pistaEmEscalaReal(crua);
    const sessao = montarSessao(tempos, 0);
    const estado = novaCameraQueSegue();
    let pior = 0;
    for (let quadro = 0; quadro < 500; quadro += 1) {
      const onde = ondeNaSessao(pista, circuito, sessao, 0, 0.5 + (quadro * 8) / 20);
      if (!onde) break;
      const carro = pontoNaLinhaIdeal(pista, onde.progresso);
      const frente = pontoNaLinhaIdeal(pista, onde.progresso + 0.01);
      const [x, y] = centroQueSegue(estado, { carro, frente, kmh: onde.kmh }, [0, 0], 1 / 20, 20);
      if (quadro > 20) pior = Math.max(pior, Math.hypot(x - carro[0], y - carro[1]));
    }
    // Só o olhar à frente (30 no máximo): nada de ficar para trás.
    expect(pior).toBeLessThan(45);
  });
});
