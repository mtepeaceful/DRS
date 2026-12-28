import { describe, expect, it } from 'vitest';
import { melhorMontagem } from '../src/economia-projetada.js';
import { efeitoProvado } from '../src/ficha-da-peca.js';
import { testarNaPista } from '../src/teste-na-pista.js';
import { montagemPadrao, REGRAS_DAS_CATEGORIAS } from '../src/garagem.js';

describe('ficha da peça (T11)', () => {
  it('toda peça que não é a padrão tem o efeito provado (menos os pneus, só estética)', () => {
    const padrao = montagemPadrao();
    const faltando = REGRAS_DAS_CATEGORIAS.filter(({ id }) => id !== 'pneus').flatMap(
      ({ id, pecas }) =>
        pecas
          .filter((peca) => peca.id !== padrao[id] && !efeitoProvado(id, peca.id))
          .map((peca) => `${id}:${peca.id}`),
    );

    expect(faltando).toEqual([]);
    expect(efeitoProvado('pneus', 'macio')).toBeNull();
  });

  it('testar na pista: a melhor montagem anda mais que o carro padrão', () => {
    const resultado = testarNaPista(
      { equipe: 'mclaren', montagem: montagemPadrao() },
      { equipe: 'mclaren', montagem: melhorMontagem('mclaren') },
      'monza',
    );

    expect(resultado.corridas).toBe(8);
    expect(resultado.diferenca).toBeLessThan(0);
    expect(resultado.novo.posicao).toBeLessThan(resultado.atual.posicao);
  });

  it('o mesmo carro dos dois lados dá a mesma conta', () => {
    const carro = { equipe: 'williams', montagem: montagemPadrao() };
    const resultado = testarNaPista(carro, carro, 'monaco');

    expect(resultado.diferenca).toBe(0);
    expect(resultado.novo).toEqual(resultado.atual);
  });
});
