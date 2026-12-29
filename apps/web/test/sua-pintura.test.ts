import { suaPinturaParaTexto } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { carroDaEquipe } from '../src/features/garagem/modelos';
import {
  suaPinturaInicial,
  tintaDaSuaPintura,
  tintaDoCarro,
} from '../src/features/garagem/sua-pintura';
import {
  deParametros,
  EQUIPES,
  montagemPadrao,
  paraParametros,
} from '../src/features/montagem/catalogo';

const CODIGO = suaPinturaParaTexto({
  principal: '#ff8000',
  secundaria: '#111114',
  detalhes: '#f2f2f2',
  logos: '#ffffff',
  acabamento: 'metalico',
  desenho: 'listras',
  corDoDesenho: '#ffffff',
});

describe('Sua pintura no carro', () => {
  it('pinta os 11 carros, cada um com as cores certas da textura dele', () => {
    for (const equipe of EQUIPES) {
      const modelo = carroDaEquipe(equipe.id);
      const tinta = tintaDaSuaPintura(CODIGO, modelo);

      expect(tinta, equipe.id).toBeDefined();
      expect(tinta?.id).toBe(`${CODIGO}@${modelo}`);
      expect(tinta?.cores.length).toBeLessThanOrEqual(6);
      expect((tinta?.cores.length ?? 0) + (tinta?.cinzas ? 1 : 0)).toBeGreaterThan(0);
      expect(tinta?.acabamento).toBe('metalico');
      expect(tinta?.logos).toBe('#ffffff');
      expect(tinta?.desenho?.length).toBeGreaterThan(0);
    }
  });

  it('código quebrado não pinta nada, e a especial serve em outro carro', () => {
    expect(tintaDoCarro('sua.quebrada', 'r26')).toBeUndefined();
    expect(tintaDoCarro('audi-sao-paulo-2026', 'mcl40')?.lisa).toBe('#173a2c');
    expect(tintaDoCarro('audi-sao-paulo-2026', 'r26')?.id).toBe('audi-sao-paulo-2026');
  });

  it('vai e volta pelo link da garagem em qualquer equipe', () => {
    const equipe = EQUIPES[3];
    if (!equipe) throw new Error('sem equipe');
    const lido = deParametros(paraParametros(equipe, montagemPadrao(), CODIGO));
    expect(lido?.tinta).toBe(CODIGO);
    const comCapacete = paraParametros(
      equipe,
      montagemPadrao(),
      null,
      null,
      {},
      null,
      null,
      'galaxia',
    );
    expect(deParametros(comCapacete)?.capacete).toBe('galaxia');
    comCapacete.set('capacete', 'nao-existe');
    expect(deParametros(comCapacete)?.capacete).toBeNull();
    expect(
      deParametros(new URLSearchParams({ equipe: equipe.id, pintura: 'sua.quebrada' }))?.tinta,
    ).toBeNull();
  });

  it('o editor começa nas cores da equipe', () => {
    expect(suaPinturaInicial('#ff8000', '#111114')).toMatchObject({
      principal: '#ff8000',
      secundaria: '#111114',
      desenho: null,
    });
  });
});
