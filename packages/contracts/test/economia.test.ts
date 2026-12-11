import { describe, expect, it } from 'vitest';
import {
  atributosComEvolucoes,
  fichaComInventario,
  inventarioDosCarros,
  orcamentoComEvolucoes,
  precoDaPeca,
  problemaNoInventario,
  regraDaPecaPorId,
  valorDeVenda,
} from '../src/economia.js';
import {
  atributosDoCarro,
  type CarroMontadoDTO,
  montagemPadrao,
  regraDaEquipe,
} from '../src/garagem.js';

const carro: CarroMontadoDTO = {
  versao: 1,
  nome: 'Vermelhinho',
  base: { ano: 2026, equipe: 'ferrari' },
  pecas: { 'asa-dianteira': 'carga' },
  pintura: null,
  volante: null,
};

function peca(categoria: string, id: string) {
  const achada = regraDaPecaPorId(categoria, id);
  if (!achada) throw new Error('peça de teste não existe');
  return achada.peca;
}

describe('economia da garagem', () => {
  it('preço = 150 × custo + 100 × nível, e peça sem custo é grátis', () => {
    expect(precoDaPeca(peca('asa-dianteira', 'carga'))).toBe(400);
    expect(precoDaPeca(peca('asa-dianteira', 'arrasto'))).toBe(650);
    expect(precoDaPeca(peca('asa-dianteira', 'evolucao'))).toBe(1050);
    expect(precoDaPeca(peca('laterais', 'refrigeracao'))).toBe(250);
    expect(precoDaPeca(peca('pneus', 'macio'))).toBe(0);
  });

  it('venda devolve metade da compra e das evoluções', () => {
    expect(valorDeVenda(peca('asa-dianteira', 'carga'), 1)).toBe(200);
    expect(valorDeVenda(peca('asa-dianteira', 'carga'), 3)).toBe(500);
  });

  it('a evolução soma no atributo principal e no teto', () => {
    const montagem = { ...montagemPadrao(), 'asa-dianteira': 'carga' };
    const equipe = regraDaEquipe('ferrari');
    if (!equipe) throw new Error('sem ferrari');
    const inventario = { pecas: { 'asa-dianteira:carga': 3 }, bases: [] };
    const base = atributosDoCarro(equipe, montagem);

    expect(atributosComEvolucoes(base, montagem, inventario).curva).toBe(base.curva + 4);
    expect(orcamentoComEvolucoes(montagem, inventario)).toMatchObject({ gasto: 3, extra: 1 });
    expect(fichaComInventario(carro, inventario)?.atributos.curva).toBe(base.curva + 4);
  });

  it('confere peças, bases e teto', () => {
    expect(problemaNoInventario(carro, { pecas: {}, bases: [] })).toEqual({
      tipo: 'peca',
      chave: 'asa-dianteira:carga',
    });
    expect(
      problemaNoInventario(carro, { pecas: { 'asa-dianteira:carga': 1 }, bases: ['haas', 'audi'] }),
    ).toEqual({ tipo: 'base', equipe: 'ferrari' });
    expect(
      problemaNoInventario(carro, { pecas: { 'asa-dianteira:carga': 1 }, bases: [] }),
    ).toBeNull();
  });

  it('quem já tinha carros ganha as peças e as bases deles', () => {
    expect(inventarioDosCarros([carro, null])).toEqual({
      pecas: { 'asa-dianteira:carga': 1 },
      bases: ['ferrari'],
    });
  });
});
