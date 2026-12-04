import { describe, expect, it } from 'vitest';
import { carroDaEquipe } from '../src/features/garagem/modelos';
import { TINTAS, tintaPorId, tintasDaEquipe } from '../src/features/garagem/tintas';
import { EQUIPES } from '../src/features/montagem/catalogo';

const HEX = /^#[0-9a-f]{6}([0-9a-f]{2})?$/;

describe('pinturas especiais de 2026', () => {
  it('tem as 24 pinturas, cada uma com id único', () => {
    expect(TINTAS).toHaveLength(24);
    expect(new Set(TINTAS.map((tinta) => tinta.id)).size).toBe(TINTAS.length);
  });

  it('cada pintura é de uma equipe da garagem e usa o carro dela', () => {
    const ids = EQUIPES.map((equipe) => equipe.id);
    for (const tinta of TINTAS) {
      expect(ids, tinta.id).toContain(tinta.equipe);
      expect(tinta.modelo, tinta.id).toBe(carroDaEquipe(tinta.equipe));
    }
  });

  it('as datas são de corridas de 2026 e as cores são válidas', () => {
    for (const tinta of TINTAS) {
      expect(tinta.data, tinta.id).toMatch(/^2026-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(tinta.data)), tinta.id).toBe(false);
      expect(tinta.cores.length, tinta.id).toBeLessThanOrEqual(6);
      const cores = [
        ...tinta.cores.flat(),
        ...(tinta.cinzas ?? []),
        ...tinta.amostra,
        tinta.acento,
        tinta.logos,
        tinta.numero,
        tinta.asas,
        tinta.rodas,
      ].filter((cor) => cor !== undefined);
      for (const cor of cores) {
        expect(cor, tinta.id).toMatch(HEX);
      }
    }
  });

  it('toda pintura muda alguma coisa no carro', () => {
    for (const tinta of TINTAS) {
      const muda =
        tinta.cores.some(([de, para]) => de !== para) ||
        tinta.cinzas !== undefined ||
        (tinta.desenho?.length ?? 0) > 0 ||
        tinta.acabamento !== undefined;
      expect(muda, tinta.id).toBe(true);
    }
  });

  it('lista as pinturas de uma equipe da mais nova para a mais antiga', () => {
    expect(tintasDaEquipe('cadillac').map((tinta) => tinta.id)).toEqual([
      'cadillac-las-vegas-2026',
      'cadillac-austin-2026',
      'cadillac-silverstone-2026',
      'cadillac-miami-2026',
    ]);
    expect(tintasDaEquipe('red-bull-racing')).toEqual([]);
    expect(tintaPorId('audi-sao-paulo-2026')?.piloto?.numero).toBe('5');
  });
});
