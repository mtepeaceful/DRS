import { describe, expect, it } from 'vitest';
import {
  avisoDoCarro,
  CARRO_DO_SENNA,
  CARROS,
  carroPorId,
  CATEGORIAS,
  COSMETICO_DO_SENNA,
  cosmeticoPorId,
  ganharProjetos,
  GARANTIA_DO_PROJETO,
  lendarioDaVez,
  podeExpor,
  pontosComACarreira,
  pontosDepoisDaCorrida,
  rankDosPontos,
  situacaoDoCarro,
  sortearBonus,
  sorteador,
} from '../src/index.js';

const carro = (id: string) => {
  const achado = carroPorId(id);
  if (!achado) throw new Error(id);
  return achado;
};
const senna = carro(CARRO_DO_SENNA);
const kart = carro('carro:kart-padrao');
const ferrari = carro('carro:f1-2026-ferrari');
const comSenna = { bases: ['ferrari'], colecao: { [CARRO_DO_SENNA]: 1 } };
const todosProntos = () => true;

describe('catálogo de carros', () => {
  it('nenhum carro corre abaixo da própria categoria, e todos podem ser expostos', () => {
    for (const item of CARROS) {
      expect(CATEGORIAS.indexOf(item.rankMinimoParaCorrer)).toBeGreaterThanOrEqual(
        CATEGORIAS.indexOf(item.categoria),
      );
      expect(item.podeExporNoPerfil).toBe(true);
    }
    expect(new Set(CARROS.map(({ id }) => id)).size).toBe(CARROS.length);
  });

  it('toda liga tem carro, e o lendário não passa da melhor base', () => {
    for (const categoria of CATEGORIAS) {
      expect(CARROS.some((item) => item.categoria === categoria)).toBe(true);
    }
    const melhor = Math.max(
      ...CARROS.filter(({ origem }) => origem === 'base').map(({ tecnologia }) => tecnologia),
    );
    for (const item of CARROS.filter(({ ehLendarioHistorico }) => ehLendarioHistorico)) {
      expect(item.tecnologia).toBeLessThanOrEqual(melhor);
    }
  });
});

describe('quem pode correr', () => {
  it('no Kart, o carro do Senna vai para o perfil na hora, mas não corre em modo nenhum', () => {
    const pessoa = { posse: comSenna, rank: 'KART' } as const;
    expect(podeExpor(comSenna, 'KART', senna)).toBe(true);

    for (const modo of ['valendo', 'treino', 'amigo', 'carreira', 'semana'] as const) {
      const situacao = situacaoDoCarro(senna, pessoa, modo);
      expect(situacao).toMatchObject({ podeCorrer: false, motivo: 'rank-baixo', precisa: 'F1' });
      expect(avisoDoCarro(situacao)).toBe(
        'Exponha no perfil agora — alcance o Rank F1 para pilotar!',
      );
    }
  });

  it('valendo só aceita a categoria da liga, para cima e para baixo', () => {
    for (const rank of CATEGORIAS) {
      const posse = { bases: ['ferrari'], colecao: { [CARRO_DO_SENNA]: 1 } };
      for (const item of [senna, kart, ferrari]) {
        expect(situacaoDoCarro(item, { posse, rank }, 'valendo').podeCorrer).toBe(
          item.categoria === rank,
        );
      }
    }
  });

  it('na F1, o kart ainda corre no treino e na carreira do Kart', () => {
    const pessoa = { posse: comSenna, rank: 'F1' } as const;
    expect(situacaoDoCarro(kart, pessoa, 'treino')).toEqual({ podeCorrer: true, liga: 'KART' });
    expect(situacaoDoCarro(kart, pessoa, 'carreira', 'kart').podeCorrer).toBe(true);
    expect(situacaoDoCarro(senna, pessoa, 'carreira', 'kart')).toMatchObject({
      motivo: 'outra-liga',
      liga: 'KART',
    });
  });

  it('quem não tem o carro não expõe nem corre', () => {
    const posse = { bases: [] };
    expect(podeExpor(posse, 'F1', senna)).toBe(false);
    expect(situacaoDoCarro(senna, { posse, rank: 'F1' }, 'valendo')).toMatchObject({
      motivo: 'nao-tem',
    });
  });
});

describe('um rank só', () => {
  it('a derrota nunca derruba de liga', () => {
    expect(pontosDepoisDaCorrida(310, false)).toBe(300);
    expect(pontosDepoisDaCorrida(300, false)).toBe(300);
    expect(pontosDepoisDaCorrida(0, false)).toBe(0);
    expect(pontosDepoisDaCorrida(290, true)).toBe(320);
    expect(pontosDepoisDaCorrida(290, true, true)).toBe(305);
  });

  it('subir pela carreira sobe o rank, e nunca tira pontos', () => {
    expect(rankDosPontos(pontosComACarreira(40, 'f3'))).toBe('F3');
    expect(pontosComACarreira(900, 'f4')).toBe(900);
  });
});

describe('bônus dos baús', () => {
  it('hoje nenhum lendário tem modelo, então a barra do Senna fica desligada', () => {
    expect(lendarioDaVez({})).toBeNull();
    expect(sortearBonus({ colecao: {}, semProjeto: 9 }, 'F1', () => 0).bonus).toBeNull();
  });

  it('sem modelo pronto, nunca promete carro nem projeto', () => {
    const sortear = sorteador(3);
    let estado: { colecao: Record<string, number>; semProjeto: number } = {
      colecao: {},
      semProjeto: 0,
    };
    for (let i = 0; i < 500; i += 1) {
      const saiu = sortearBonus(estado, 'F1', sortear, () => false);
      expect(saiu.bonus === null || saiu.bonus.tipo === 'cosmetico').toBe(true);
      estado = { colecao: { ...saiu.colecao }, semProjeto: saiu.semProjeto };
    }
  });

  it('o projeto sai pelo menos a cada 10 baús', () => {
    // 0,5 nunca é projeto nem cosmético: só a garantia dá.
    let estado = { colecao: {}, semProjeto: 0 };
    const saiu = Array.from({ length: GARANTIA_DO_PROJETO * 2 }, () => {
      const passo = sortearBonus(estado, 'KART', () => 0.5, todosProntos);
      estado = passo;
      return passo.bonus?.tipo ?? null;
    });
    expect(saiu.filter((tipo) => tipo === 'projeto')).toHaveLength(2);
    expect(saiu[9]).toBe('projeto');
  });

  it('completar os projetos entrega o carro, guarda a sobra e passa para o próximo', () => {
    const primeiro = lendarioDaVez({}, todosProntos);
    if (!primeiro?.projetos) throw new Error('sem lendário');
    const quase = ganharProjetos({}, primeiro, primeiro.projetos - 1);
    expect(quase.montou).toBe(false);
    const fim = ganharProjetos(quase.colecao, primeiro, 3);
    expect(fim.montou).toBe(true);
    expect(fim.colecao[primeiro.id]).toBe(1);
    expect(Object.values(fim.colecao)).toContain(2);
    expect(lendarioDaVez(fim.colecao, todosProntos)?.id).not.toBe(primeiro.id);
  });

  it('o MP4/4 é o último, e a pintura do Senna continua só na garantia mítica', () => {
    const semMp44 = Object.fromEntries(
      CARROS.filter(({ id }) => id !== CARRO_DO_SENNA).map(({ id }) => [id, 1]),
    );
    expect(lendarioDaVez(semMp44, todosProntos)?.id).toBe(CARRO_DO_SENNA);
    expect(cosmeticoPorId(COSMETICO_DO_SENNA)?.raridade).toBe('mitica');

    const sortear = sorteador(9);
    for (let i = 0; i < 2000; i += 1) {
      const { bonus } = sortearBonus({ colecao: {}, semProjeto: 0 }, 'F1', sortear, todosProntos);
      if (bonus?.tipo === 'cosmetico') expect(bonus.raridade).not.toBe('mitica');
    }
  });

  it('as chances sorteadas batem com a tabela', () => {
    const sortear = sorteador(21);
    const conta = { projeto: 0, cosmetico: 0, carro: 0 };
    for (let i = 0; i < 40_000; i += 1) {
      const { bonus } = sortearBonus({ colecao: {}, semProjeto: 0 }, 'F3', sortear, todosProntos);
      if (bonus) conta[bonus.tipo] += 1;
    }
    expect(conta.projeto / 40_000).toBeCloseTo(0.14, 1);
    expect(conta.cosmetico / 40_000).toBeCloseTo(0.3, 1);
    expect(conta.carro / 40_000).toBeCloseTo(0.005, 2);
  });
});
