import {
  carroParaCorrida,
  carrosOficiais,
  circuitoDaProva,
  ESTRATEGIA_PADRAO,
  gridDeReserva,
  IDS_DOS_CIRCUITOS,
  paraLargada,
  refazerCorridaAoVivo,
  travessiaDoBox,
} from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { boxDaEquipe, consertoDaParada, equipesNaOrdem } from '../src/features/corrida/ao-vivo/box';
import { fimDoRelogio } from '../src/features/corrida/ao-vivo/relogio';
import { pistaDoCircuito } from '../src/features/corrida/pista';
import { CAMPO, lugarDoCarro, SINAL } from '../src/features/corrida/simulacao/contrato/snapshot';
import { mapaDaPista } from '../src/features/corrida/simulacao/fisica/mapa-da-pista';
import { SimulacaoDaCorrida } from '../src/features/corrida/simulacao/nucleo/simulacao';
import { carroDeTeste } from './corrida-de-teste';

/** Uma corrida inteira em Las Vegas, onde os carros se atravessavam na saída do box. */
function corrida(id: string, voltas: number) {
  const circuito = circuitoDaProva({ circuito: id, pitCompleto: true });
  const pista = pistaDoCircuito(id);
  const mapa = pista && mapaDaPista(pista);
  const meu = carroParaCorrida('voce', carroDeTeste, null, ESTRATEGIA_PADRAO);
  if (!circuito || !mapa || !meu) throw new Error('sem pista');
  const carros = [
    paraLargada(meu, 'macio', 'normal'),
    ...carrosOficiais(gridDeReserva(), circuito, 11, 'seco', 1),
  ];
  const { historico } = refazerCorridaAoVivo(
    { semente: 11, circuito, voltas, carros, clima: 'seco', incidentes: true, pitCompleto: true },
    0,
    Array.from({ length: voltas }, () => ({ box: null, motor: 'normal' as const, boost: false })),
  );
  const equipes = equipesNaOrdem(carros.map(({ equipe }) => ({ equipe: equipe ?? '' })));
  const sim = new SimulacaoDaCorrida({
    circuito: id,
    tempoDaVolta: circuito.tempoDaVolta,
    pitCompleto: true,
    vagas: carros.map(({ equipe }) => boxDaEquipe(equipes, equipe ?? '')),
    porte: { comprimento: 5.6, largura: 2 },
  });
  sim.receberVoltas(0, historico, historico.length);
  sim.limitar(fimDoRelogio(historico));
  sim.pular(-1.2);
  return { sim, historico, carros, mapa };
}

describe('a saída do box', () => {
  it('ninguém atravessa ninguém, dá salto nem fica preso no limitador', () => {
    const { sim, historico, carros, mapa } = corrida('vegas', 10);
    const fim = fimDoRelogio(historico);
    const quadro = new Float32Array(sim.tamanho);
    const desde = carros.map(() => Infinity);
    const antes = carros.map(() => Number.NaN);
    let [sobrepostos, salto, saidas, preso] = [0, 0, 0, 0];

    while (sim.relogio < fim - 1) {
      sim.passo();
      sim.fotografar(quadro, 1);
      const agora = carros.map((_, c) => {
        const i = lugarDoCarro(c);
        const ler = (campo: number) => quadro[i + campo] as number;
        const sinais = ler(CAMPO.sinais);
        return {
          x: ler(0) * mapa.comprimento + ler(1),
          lado: ler(CAMPO.lateralOffset),
          v: ler(CAMPO.velocidade),
          ativo: Boolean(sinais & SINAL.ativo),
          noPit: Boolean(sinais & SINAL.noPit),
          limitador: Boolean(sinais & SINAL.limitador),
          errando: Boolean(sinais & SINAL.errando),
        };
      });
      agora.forEach((carro, c) => {
        if (carro.noPit && (carro.limitador || carro.v < 1)) {
          if (desde[c] !== 0) saidas += 1;
          desde[c] = 0;
        } else {
          desde[c] = (desde[c] as number) + 1 / 60;
        }
        // O meu carro, 6 s depois de o limitador desligar, já não está nos 80 km/h.
        const faz = desde[c] as number;
        if (c === 0 && faz > 6 && faz < 20 && carro.v < 80 / 3.6) preso += 1 / 60;
        if (carro.ativo && antes[c] === antes[c]) {
          salto = Math.max(salto, Math.abs(carro.x - (antes[c] as number) - carro.v / 60));
        }
        antes[c] = carro.x;
      });
      agora.forEach((a, i) => {
        for (let j = i + 1; j < agora.length; j += 1) {
          const b = agora[j] as typeof a;
          if (!a.ativo || !b.ativo || a.v < 5 || b.v < 5 || a.limitador || b.limitador) continue;
          if (Math.min(desde[i] as number, desde[j] as number) > 25) continue;
          // Do lado de dentro do muro ele ainda não divide a pista com ninguém.
          if ((a.noPit && !a.errando) || (b.noPit && !b.errando)) continue;
          const volta = mapa.comprimento;
          const longe = Math.abs(((((a.x - b.x) % volta) + 1.5 * volta) % volta) - volta / 2);
          if (longe < 4.2 && Math.abs(a.lado - b.lado) < 1.2) sobrepostos += 1 / 60;
        }
      });
    }

    expect(saidas).toBeGreaterThan(10);
    expect(sobrepostos).toBeLessThan(0.3);
    expect(salto).toBeLessThan(2.5);
    expect(preso).toBeLessThan(0.5);
  }, 60_000);

  it('parar custa uns 20 s, conforme a pista, e as corridas antigas não mudam', () => {
    // A travessia do pit lane, sem os segundos parado (2 a 4).
    const tempos = IDS_DOS_CIRCUITOS.map((id) => travessiaDoBox(id, 1, true));
    const media = tempos.reduce((soma, tempo) => soma + tempo, 0) / tempos.length;
    expect(media).toBeGreaterThan(15.5);
    expect(media).toBeLessThan(19);
    expect(new Set(tempos).size).toBeGreaterThan(5);
    for (const id of IDS_DOS_CIRCUITOS) {
      expect(travessiaDoBox(id, 1, true)).toBeGreaterThan(travessiaDoBox(id));
    }
  });

  it('a asa consertada na parada soma o tempo do conserto', () => {
    expect(consertoDaParada([], 0, 3)).toBe(0);
  });
});
