import {
  CorridaAoVivo,
  carroParaCorrida,
  circuitoDaCorrida,
  ESTRATEGIA_PADRAO,
  paraLargada,
  type VoltaDaCorrida,
} from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { estadoNaTela, posicaoNoRelogio, tempoEm } from '../src/features/corrida/ao-vivo/relogio';
import { carroDeTeste } from './corrida-de-teste';

function corridaComBoxNaVolta2() {
  const circuito = circuitoDaCorrida('monza');
  const meu = carroParaCorrida('voce', carroDeTeste, null, ESTRATEGIA_PADRAO);
  if (!circuito || !meu) throw new Error('dados de teste');
  const motor = new CorridaAoVivo({
    semente: 5,
    circuito,
    voltas: 12,
    carros: [paraLargada(meu, 'macio', 'normal')],
  });
  const voltas: VoltaDaCorrida[] = [motor.largada()];
  voltas.push(motor.proximaVolta(new Map([[0, { box: null, motor: 'normal', boost: false }]])));
  voltas.push(motor.proximaVolta(new Map([[0, { box: 'duro', motor: 'normal', boost: false }]])));
  return { voltas, tempoDaVolta: circuito.tempoDaVolta };
}

describe('estado do carro na tela', () => {
  it('só troca o pneu depois que o carro sai do box', () => {
    const { voltas, tempoDaVolta } = corridaComBoxNaVolta2();
    const fimDaVolta1 = tempoEm(voltas, 0, 1) ?? 0;
    const box = voltas[2]?.carros[0]?.box ?? 0;
    expect(box).toBeGreaterThan(0);
    const estadoEm = (t: number) =>
      estadoNaTela(voltas, 0, posicaoNoRelogio(voltas, 0, t, tempoDaVolta));

    // Ainda na volta 1, com a volta 2 (do box) já conhecida: segue com o macio.
    const naVolta1 = estadoEm(fimDaVolta1 - 5);
    expect(naVolta1?.composto).toBe('macio');
    expect(naVolta1?.desgaste).toBeLessThanOrEqual(voltas[1]?.carros[0]?.desgaste ?? 0);

    // Parado no box: ainda o pneu velho.
    expect(estadoEm(fimDaVolta1 + box / 2)?.composto).toBe('macio');

    // Saiu do box: pneu duro, novo, gastando aos poucos.
    const saindo = estadoEm(fimDaVolta1 + box + 1);
    expect(saindo?.composto).toBe('duro');
    expect(saindo?.desgaste).toBeLessThan(5);
  });
});
