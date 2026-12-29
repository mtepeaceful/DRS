import { IDS_DOS_CIRCUITOS, type VoltaDaCorrida } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { faseDoSafetyCar } from '../src/features/corrida/ao-vivo/desenhar';
import { janelaDoDrs, temDueloDeDrs } from '../src/features/corrida/ao-vivo/duelo';
import {
  gridDaPista,
  quadroDaCorrida,
  quadroDaVoltaRapida,
} from '../src/features/corrida/ao-vivo/quadro';
import {
  fimDoRelogio,
  ordemNaTela,
  type PosicaoNaTela,
  ARRANQUE,
  posicaoNoRelogio,
  VAGAS_NO_GRID,
} from '../src/features/corrida/ao-vivo/relogio';
import { pistaDoCircuito } from '../src/features/corrida/pista';
import { corridaTerminada } from './corrida-de-teste';

/**
 * O desenho de antes, como estava dentro do laço da CorridaAoVivoTela: o
 * quadro tem de dar exatamente o mesmo para cada carro e para a pista.
 */
function desenhoAntigo(
  corrida: ReturnType<typeof corridaTerminada>,
  voltas: readonly VoltaDaCorrida[],
  t: number,
  voce: number | null,
  rivais: ReadonlySet<number>,
) {
  const pista = pistaDoCircuito(corrida.circuito);
  if (!pista) throw new Error('sem pista');
  const mapa = pista.distanciaNoTempo;
  const total = corrida.voltas;
  const posicoes = corrida.carros.map((_, indice) =>
    posicaoNoRelogio(voltas, indice, t, corrida.tempoDaVolta, mapa, gridDaPista(pista)),
  );
  const ordemAgora = ordemNaTela(posicoes);
  const voltaDoCarro = (indice: number) =>
    voltas[Math.max(1, Math.floor(posicoes[indice]?.progresso ?? 0) + 1)];
  const carros = corrida.carros.map((_, indice) => ({
    destaque: indice === voce ? 'voce' : rivais.has(indice) ? 'rival' : null,
    // Overtake de 11 s: o fogo só enquanto está ligado.
    boost: (() => {
      const daVolta = voltaDoCarro(indice)?.carros[indice];
      return daVolta?.overtake
        ? t >= daVolta.overtake[0] && t < daVolta.overtake[1]
        : Boolean(daVolta?.boost);
    })(),
    drs:
      Boolean(voltaDoCarro(indice)?.carros[indice]?.asaAberta) &&
      janelaDoDrs(pista.zonaDoDrs, posicoes[indice]?.progresso ?? 0).fase === 'zona',
    lider: ordemAgora[0] === indice && Boolean(posicoes[indice]?.ativo),
  }));
  const progressoDoLider = Math.max(...posicoes.map((posicao) => posicao.progresso));
  const lider = Math.floor(progressoDoLider) + 1;
  const voltaDoLider = voltas[Math.min(lider, voltas.length - 1)];
  return {
    posicoes,
    ordemAgora,
    carros,
    chuva: Boolean(voltaDoLider?.chuva),
    bandeira: lider > total ? undefined : voltaDoLider?.bandeira,
    trecho: voltaDoLider?.trecho,
    lider: progressoDoLider,
    safetyCar: faseDoSafetyCar(voltas, lider),
    drs: temDueloDeDrs(voltas)
      ? Boolean(
          voltas[lider - 1]?.carros.some((carro) => carro.drs) &&
          (voltaDoLider?.bandeira ?? 'verde') === 'verde',
        )
      : undefined,
  };
}

describe('quadro único da corrida', () => {
  for (const circuito of ['monza', 'monaco', 'interlagos']) {
    it(`dá o mesmo que o desenho atual em ${circuito}, do começo ao fim`, () => {
      const corrida = corridaTerminada({
        circuito,
        semente: 9,
        rival: {
          apelido: 'amigo',
          carro: {
            versao: 1,
            nome: 'Amigo',
            base: { ano: 2026, equipe: 'mclaren' },
            pecas: {},
            pintura: 'sua.22e0ff.111114.f2f2f2.x.m.li.ffffff',
            volante: null,
          },
        },
      });
      const pista = pistaDoCircuito(circuito);
      if (!pista) throw new Error('sem pista');
      const voltas = corrida.voltasDaCorrida;
      const rivais = new Set([1]);
      const fim = fimDoRelogio(voltas);
      let comparados = 0;

      for (let t = -2; t <= fim + 5; t += corrida.tempoDaVolta / 7) {
        const antigo = desenhoAntigo(corrida, voltas, t, 0, rivais);
        const quadro = quadroDaCorrida(corrida, voltas, t, pista, pista.distanciaNoTempo, {
          voce: 0,
          rivais,
        });
        expect(quadro.posicoes).toEqual(antigo.posicoes);
        expect(quadro.ordem).toEqual(antigo.ordemAgora);
        expect(quadro.chuva).toBe(antigo.chuva);
        // A bandeira é a mesma, mas só aparece na hora do incidente (ver acontecimentos.test).
        if (quadro.bandeira !== antigo.bandeira)
          expect([quadro.bandeira, antigo.bandeira]).toContain('verde');
        // Entre duas amarelas seguidas, o trecho é o do incidente que já aconteceu.
        else if (voltas[Math.floor(antigo.lider)]?.bandeira !== 'amarela')
          expect(quadro.trecho).toBe(antigo.trecho);
        expect(quadro.lider).toBe(antigo.lider);
        expect(quadro.safetyCar?.fase).toBe(antigo.safetyCar);
        expect(quadro.drsAtivo).toBe(antigo.drs);
        quadro.carros.forEach((carro, indice) => {
          const velho = antigo.carros[indice];
          expect(carro.destaque).toBe(velho?.destaque);
          expect(carro.boost).toBe(velho?.boost);
          expect(carro.drs === 'aberto').toBe(velho?.drs);
          expect(antigo.ordemAgora[0] === indice && carro.ativo).toBe(velho?.lider);
          expect(carro.posicao).toBe(antigo.ordemAgora.indexOf(indice) + 1);
          expect(carro.fracao).toBeGreaterThanOrEqual(0);
          expect(carro.fracao).toBeLessThan(1);
          expect(Number.isFinite(carro.direcao)).toBe(true);
        });
        comparados += 1;
      }
      expect(comparados).toBeGreaterThan(50);
    });
  }

  it('leva a pintura, o pneu e a diferença para o líder de cada carro', () => {
    const corrida = corridaTerminada({
      rival: {
        apelido: 'amigo',
        carro: {
          versao: 1,
          nome: 'Amigo',
          base: { ano: 2026, equipe: 'mclaren' },
          pecas: {},
          pintura: 'sua.22e0ff.111114.f2f2f2.x.m.li.ffffff',
          volante: null,
        },
      },
    });
    const pista = pistaDoCircuito(corrida.circuito);
    if (!pista) throw new Error('sem pista');
    const quadro = quadroDaCorrida(
      corrida,
      corrida.voltasDaCorrida,
      corrida.tempoDaVolta * 3.5,
      pista,
      pista.distanciaNoTempo,
      { voce: 0, rivais: new Set([1]) },
    );
    expect(quadro.carros[1]?.pintura).toBe('sua.22e0ff.111114.f2f2f2.x.m.li.ffffff');
    expect(quadro.carros[0]?.pintura).toBeUndefined();
    expect(quadro.carros[quadro.ordem[0] ?? 0]?.diferenca).toBe(0);
    expect(quadro.carros.every((carro) => carro.composto !== null)).toBe(true);
    expect(
      quadro.carros.filter((carro) => carro.ativo && !carro.noBox).every((c) => c.kmh > 0),
    ).toBe(true);
    expect(quadro.volta).toBeGreaterThanOrEqual(4);
  });

  it('a volta rápida da classificação: quem está na pista e quem já cruzou', () => {
    const { naPista, progresso, cruzaram } = quadroDaVoltaRapida([5, 2, 9, 4], 1200, 500, 1000);
    expect(cruzaram).toEqual([5]);
    expect(naPista).toEqual([2, 9]);
    expect(progresso.get(2)).toBeCloseTo(0.7);
    expect(progresso.get(9)).toBeCloseTo(0.2);
    expect(progresso.has(4)).toBe(false);
  });
});

describe('largada de F1 no grid', () => {
  for (const circuito of ['monza', 'monaco', 'interlagos']) {
    it(`em ${circuito}, os carros esperam nas vagas e saem sem se cruzar`, () => {
      const corrida = corridaTerminada({ circuito, semente: 4 });
      const pista = pistaDoCircuito(circuito);
      if (!pista) throw new Error('sem pista');
      const voltas = corrida.voltasDaCorrida;
      const grid = gridDaPista(pista);
      const ordem = voltas[0]?.ordem ?? [];
      const em = (indice: number, t: number) =>
        posicaoNoRelogio(voltas, indice, t, corrida.tempoDaVolta, pista.distanciaNoTempo, grid);

      // Parados antes do arranque: cada um na sua vaga, alternando os lados, atrás da linha.
      for (const t of [-50, -ARRANQUE]) {
        ordem.forEach((indice, posicao) => {
          const agora = em(indice, t);
          expect(agora.progresso).toBeCloseTo(-(posicao + 0.5) * grid.vaga, 9);
          expect(agora.noGrid).toBe(posicao % 2 === 0 ? 1 : -1);
        });
      }

      // Da arrancada até a linha: a fila não se inverte e, no mesmo lado, ninguém encosta.
      const passo = 0.02;
      // A volta em metros: no mesmo lado, ninguém chega a menos de um carro e pouco.
      const comprimento = grid.metros / grid.vaga;
      for (let t = -ARRANQUE; t < 12; t += passo) {
        const posicoes = ordem.map((indice) => em(indice, t));
        for (let i = 1; i < posicoes.length; i += 1) {
          const frente = posicoes[i - 1] as PosicaoNaTela;
          const tras = posicoes[i] as PosicaoNaTela;
          if (tras.progresso < 0 && frente.progresso < 0) {
            expect(frente.progresso).toBeGreaterThan(tras.progresso);
          }
          const mesmoLado = posicoes[i + 1];
          if (
            mesmoLado &&
            Math.abs(frente.noGrid ?? 0) > 0.5 &&
            Math.abs(mesmoLado.noGrid ?? 0) > 0.5
          ) {
            expect((frente.progresso - mesmoLado.progresso) * comprimento).toBeGreaterThan(
              1.2 * grid.metros,
            );
          }
        }
        // Sem pulo: ninguém anda mais que uma vaga num quadro.
        for (const indice of ordem) {
          const delta = em(indice, t + passo).progresso - em(indice, t).progresso;
          expect(delta).toBeGreaterThanOrEqual(0);
          expect(delta).toBeLessThan(grid.vaga);
        }
      }
    });
  }
});

describe('o grid cabe na reta antes da linha', () => {
  it('em todas as pistas, de 8 a 16 m por vaga e o último carro antes da curva', () => {
    for (const id of IDS_DOS_CIRCUITOS) {
      const pista = pistaDoCircuito(id);
      if (!pista?.tracado) throw new Error(`sem traçado: ${id}`);
      const { N, PASSO, curvaLisa } = pista.tracado;
      const grid = gridDaPista(pista);
      expect(grid.metros).toBeGreaterThanOrEqual(8);
      expect(grid.metros).toBeLessThanOrEqual(16);
      expect(grid.vaga * N * PASSO).toBeCloseTo(grid.metros, 6);
      // Do último carro (23ª vaga) até a linha: nada com raio abaixo de 150 m,
      // menos onde a reta é curta demais até para vagas de 8 m (México).
      const ultimo = (VAGAS_NO_GRID - 0.5) * grid.metros;
      if (grid.metros > 8) {
        for (let s = 0; s <= ultimo; s += PASSO) {
          const i = (N - Math.round(s / PASSO)) % N;
          expect(Math.abs(curvaLisa[i] ?? 0), `${id} a ${s.toFixed(0)} m`).toBeLessThanOrEqual(
            1 / 150,
          );
        }
      }
    }
  });
});
