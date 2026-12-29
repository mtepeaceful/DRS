import { describe, expect, it } from 'vitest';
import { corDaPintura, coresDosCarros } from '../src/features/corrida/cores';
import { tintaPorId } from '../src/features/garagem/tintas';

const SUA = 'sua.2255ee.111114.f2f2f2.x.m.li.ffffff';

describe('cor dos carros na corrida 2D', () => {
  it('a "sua pintura" pinta a bolinha com a cor principal dela', () => {
    expect(corDaPintura(SUA)).toBe('#2255ee');
    const [voce, oficial] = coresDosCarros([
      { equipe: 'mclaren', pintura: SUA },
      { equipe: 'mclaren' },
    ]);
    expect(voce).toBe('#2255ee');
    expect(oficial).toBe('#ff8000');
  });

  it('a pintura especial usa a 1ª cor da amostra, em qualquer equipe', () => {
    const especial = tintaPorId('mclaren-silverstone-2026');
    expect(corDaPintura('mclaren-silverstone-2026')).toBe(especial?.amostra[0]);
    const [naFerrari] = coresDosCarros([
      { equipe: 'ferrari', pintura: 'mclaren-silverstone-2026' },
    ]);
    const [naMcLaren] = coresDosCarros([
      { equipe: 'mclaren', pintura: 'mclaren-silverstone-2026' },
    ]);
    expect(naFerrari).toBe(naMcLaren);
  });

  it('sem pintura (ou pintura desconhecida), a cor da equipe de sempre', () => {
    const semPintura = coresDosCarros([{ equipe: 'ferrari' }, { equipe: 'mclaren' }]);
    expect(
      coresDosCarros([{ equipe: 'ferrari', pintura: 'nao-existe' }, { equipe: 'mclaren' }]),
    ).toEqual(semPintura);
  });

  it('os bots têm a cor da equipe, os dois carros iguais', () => {
    expect(
      coresDosCarros([
        { equipe: 'ferrari' },
        { equipe: 'ferrari' },
        { equipe: 'mclaren' },
        { equipe: 'mclaren' },
      ]),
    ).toEqual(['#dc0000', '#dc0000', '#ff8000', '#ff8000']);
  });

  it('pintura escura demais é clareada para aparecer na pista', () => {
    const escura = coresDosCarros([
      { equipe: 'mclaren', pintura: 'sua.101010.111114.f2f2f2.x.m.li.ffffff' },
    ]);
    expect(escura[0]).not.toBe('#101010');
  });
});
