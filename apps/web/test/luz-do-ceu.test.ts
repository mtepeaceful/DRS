import { DataUtils } from 'three';
import { IDS_DOS_CIRCUITOS } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { CENARIOS } from '../src/features/corrida/ao-vivo/cenario';
import { atmosferaDe } from '../src/features/corrida/primeira-pessoa/perfil/atmosfera';
import { prepararLuzDoCeu } from '../src/features/corrida/primeira-pessoa/luz-do-ceu';

const { fromHalfFloat, toHalfFloat } = DataUtils;

/** Um céu liso (RGBA em meio ponto flutuante) com um ponto de sol no alto. */
function ceuLiso(brilho: number, sol: number) {
  const dados = new Uint16Array(16 * 8 * 4).fill(toHalfFloat(brilho));
  dados.fill(toHalfFloat(sol), 16 * 4, 16 * 4 + 3);
  return dados;
}

describe('luz do céu de foto', () => {
  it('corta o disco do sol, sem mexer no resto do céu', () => {
    const dados = ceuLiso(0.5, 9000);
    prepararLuzDoCeu(dados, 16, 8, { escala: 2, teto: 1.5, solNoChao: [0, 0, 0] });
    expect(fromHalfFloat(dados[16 * 4] ?? 0)).toBeCloseTo(0.75, 3);
    expect(fromHalfFloat(dados[0] ?? 0)).toBeCloseTo(0.5, 3);
  });

  it('a metade de baixo devolve parte da luz do céu e do sol', () => {
    const semSol = ceuLiso(0.5, 0.5);
    const comSol = ceuLiso(0.5, 0.5);
    prepararLuzDoCeu(semSol, 16, 8, { escala: 1, teto: 1.5, solNoChao: [0, 0, 0] });
    prepararLuzDoCeu(comSol, 16, 8, { escala: 1, teto: 1.5, solNoChao: [1, 1, 1] });
    const chao = (d: Uint16Array) => fromHalfFloat(d[d.length - 4] ?? 0);
    expect(chao(semSol)).toBeCloseTo(0.075, 3);
    expect(chao(comSol)).toBeCloseTo(0.225, 3);
  });
});

describe('atmosfera por circuito', () => {
  const de = (id: string, chuva = false) =>
    atmosferaDe({
      id,
      chuva,
      hora: CENARIOS[id]?.hora ?? 'dia',
      marca: CENARIOS[id]?.marca ?? 'campo',
      fotos: true,
    });

  it('o céu combina com a hora da corrida', () => {
    for (const id of IDS_DOS_CIRCUITOS) {
      const hora = CENARIOS[id]?.hora ?? 'dia';
      const { ceu } = de(id);
      if (hora === 'dia') expect(['sol', 'nublado'], id).toContain(ceu);
      else expect(ceu, id).toBe(hora);
    }
  });

  it('na chuva o ar fecha mais que no seco, e à noite o céu de chuva apaga', () => {
    for (const id of IDS_DOS_CIRCUITOS) {
      const { nevoa, tempestade } = de(id, true);
      expect(nevoa.densidadeNaChuva, id).toBeGreaterThan(nevoa.densidade);
      if (CENARIOS[id]?.hora === 'noite') expect(tempestade.brilho, id).toBeLessThan(0.5);
    }
  });
});
