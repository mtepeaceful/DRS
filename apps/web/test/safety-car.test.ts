import type { VoltaDaCorrida } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { faseDoSafetyCar, posicaoDoSafetyCar } from '../src/features/corrida/ao-vivo/desenhar';
import { setorDoIncidente, TEXTOS_DA_CORRIDA as TEXTOS } from '../src/features/corrida/textos';

const volta = (
  numero: number,
  bandeira: VoltaDaCorrida['bandeira'],
  eventos: VoltaDaCorrida['eventos'] = [],
): VoltaDaCorrida => ({ volta: numero, chuva: false, bandeira, carros: [], ordem: [], eventos });

describe('safety car na pista', () => {
  const voltas = [
    volta(0, 'verde'),
    volta(1, 'amarela', [{ volta: 1, tipo: 'safety-car', carro: 3, situacao: 'pista', onde: 0.5 }]),
    volta(2, 'sc'),
    volta(3, 'sc'),
    volta(4, 'sc', [{ volta: 4, tipo: 'safety-car-sai' }]),
    volta(5, 'verde', [{ volta: 5, tipo: 'relargada' }]),
  ];

  it('entra na primeira volta, puxa o pelotão e sai na última', () => {
    expect(faseDoSafetyCar(voltas, 1)).toBeUndefined();
    expect(faseDoSafetyCar(voltas, 2)).toBe('entra');
    expect(faseDoSafetyCar(voltas, 3)).toBe('na-pista');
    expect(faseDoSafetyCar(voltas, 4)).toBe('sai');
    expect(faseDoSafetyCar(voltas, 5)).toBeUndefined();
  });

  it('o líder alcança o safety car na entrada, e ele entra no pit lane antes da linha', () => {
    expect(posicaoDoSafetyCar(1.02, 'entra').progresso - 1.02).toBeGreaterThan(0.1);
    expect(posicaoDoSafetyCar(1.5, 'entra').progresso - 1.5).toBeCloseTo(0.014);
    expect(posicaoDoSafetyCar(3.3, 'sai').luzes).toBe(true);
    expect(posicaoDoSafetyCar(3.7, 'sai').luzes).toBe(false);
    expect(posicaoDoSafetyCar(3.99, 'sai').alfa).toBe(0);
    expect(posicaoDoSafetyCar(3.99, 'sai').box).toBe(1);
  });

  it('o rádio da FIA diz quem, o quê e onde', () => {
    const nome = (indice?: number) => (indice === 3 ? 'Sainz' : '?');
    expect(setorDoIncidente(0.5)).toBe(2);
    expect(
      TEXTOS.pt.evento(
        { volta: 1, tipo: 'safety-car', carro: 3, situacao: 'pista', onde: 0.5 },
        nome,
      ),
    ).toContain('carro de Sainz parado na pista no setor 2');
    expect(
      TEXTOS.en.evento({ volta: 1, tipo: 'vsc', carro: 3, situacao: 'escape', onde: 0.9 }, nome),
    ).toContain("Sainz's car stopped in the run-off area in sector 3");
    // Corridas antigas: sem a causa, o texto de sempre.
    expect(TEXTOS.pt.evento({ volta: 1, tipo: 'safety-car' }, nome)).toMatch(
      /^Safety car na pista!/,
    );
  });
});
