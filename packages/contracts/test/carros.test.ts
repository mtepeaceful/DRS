import { describe, expect, it } from 'vitest';
import {
  abrirBauDaLiga,
  avisoDoCarro,
  BONUS_DO_BAU,
  CARRO_DO_SENNA,
  CARROS,
  carroEscalado,
  type CarroDoJogo,
  carroPorId,
  CHANCE_DO_HISTORICO,
  CATEGORIAS,
  colecaoValida,
  comCarrosDaLiga,
  completarVagas,
  COSMETICO_DO_SENNA,
  cosmeticoPorId,
  escaladosSchema,
  fichaDoCarro,
  GARANTIA_DOS_BAUS,
  ganharProjetos,
  GARANTIA_DO_PROJETO,
  lendarioDaVez,
  inventarioVazio,
  montarDaColecao,
  oficinaVazia,
  podeExpor,
  pontosComACarreira,
  pontosDepoisDaCorrida,
  problemaNoInventario,
  projetosDoEvento,
  quemCorre,
  garagemVazia,
  rankDosPontos,
  situacaoDoCarro,
  sortearBonus,
  sorteador,
  veiculoPronto,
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
const travada = { pronto: todosProntos };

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
      const situacao = situacaoDoCarro(senna, pessoa, modo, travada);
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
        expect(situacaoDoCarro(item, { posse, rank }, 'valendo', travada).podeCorrer).toBe(
          item.categoria === rank,
        );
      }
    }
  });

  it('na F1, o kart ainda corre no treino e na carreira do Kart', () => {
    const pessoa = { posse: comSenna, rank: 'F1' } as const;
    expect(situacaoDoCarro(kart, pessoa, 'treino', travada)).toEqual({
      podeCorrer: true,
      liga: 'KART',
    });
    expect(
      situacaoDoCarro(kart, pessoa, 'carreira', { ...travada, divisao: 'kart' }).podeCorrer,
    ).toBe(true);
    expect(
      situacaoDoCarro(senna, pessoa, 'carreira', { ...travada, divisao: 'kart' }),
    ).toMatchObject({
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
  it('a barra do Senna só mostra carro com modelo pronto', () => {
    const vez = lendarioDaVez({});
    expect(vez === null || veiculoPronto(vez.veiculo)).toBe(true);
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

  it('o MP4/5 é o último, e a pintura do Senna continua só na garantia mítica', () => {
    const semMp45 = Object.fromEntries(
      CARROS.filter(({ id }) => id !== CARRO_DO_SENNA).map(({ id }) => [id, 1]),
    );
    expect(lendarioDaVez(semMp45, todosProntos)?.id).toBe(CARRO_DO_SENNA);
    expect(cosmeticoPorId(COSMETICO_DO_SENNA)?.raridade).toBe('mitica');

    const sortear = sorteador(9);
    for (let i = 0; i < 2000; i += 1) {
      const { bonus } = sortearBonus({ colecao: {}, semProjeto: 0 }, 'F1', sortear, todosProntos);
      if (bonus?.tipo === 'cosmetico') expect(bonus.raridade).not.toBe('mitica');
    }
  });

  it('as chances sorteadas batem com a tabela', () => {
    const sortear = sorteador(21);
    const conta = { projeto: 0, cosmetico: 0, carro: 0, historico: 0 };
    for (let i = 0; i < 40_000; i += 1) {
      const { bonus } = sortearBonus({ colecao: {}, semProjeto: 0 }, 'F3', sortear, todosProntos);
      if (bonus) conta[bonus.id.startsWith('carro:historico-') ? 'historico' : bonus.tipo] += 1;
    }
    expect(conta.projeto / 40_000).toBeCloseTo(0.14, 1);
    expect(conta.cosmetico / 40_000).toBeCloseTo(0.3, 1);
    expect(conta.carro / 40_000).toBeCloseTo(0.005, 2);
    expect(conta.historico / 40_000).toBeCloseTo(CHANCE_DO_HISTORICO, 2);
  });
});

describe('trava por categoria', () => {
  const pronto = (veiculo: string) => veiculo === 'kart-padrao';

  it('sem o modelo da liga, ela corre de F1 2026; o lendário continua pedindo o rank F1', () => {
    const pessoa = { posse: comSenna, rank: 'F4' } as const;
    expect(situacaoDoCarro(ferrari, pessoa, 'valendo', { pronto }).podeCorrer).toBe(true);
    expect(situacaoDoCarro(senna, pessoa, 'valendo', { pronto })).toMatchObject({
      motivo: 'rank-baixo',
    });
  });

  it('com o modelo do kart, o Kart só aceita kart', () => {
    const pessoa = { posse: comSenna, rank: 'KART' } as const;
    expect(situacaoDoCarro(ferrari, pessoa, 'valendo', { pronto })).toMatchObject({
      motivo: 'rank-baixo',
      precisa: 'F1',
    });
    expect(situacaoDoCarro(kart, pessoa, 'valendo', { pronto }).podeCorrer).toBe(true);
  });
});

describe('carro da coleção na garagem', () => {
  const daFerrari = {
    ...montarDaColecao(senna),
    nome: 'Ferrari',
    carro: undefined,
    base: { ano: 2026 as const, equipe: 'ferrari' },
  };
  const garagem = completarVagas({ vagas: [montarDaColecao(senna), daFerrari], exposto: 0 });

  it('entra na vaga de quem tem, com a força da melhor base', () => {
    const carroDoSenna = montarDaColecao(senna);
    const inventario = { ...inventarioVazio(), colecao: { [CARRO_DO_SENNA]: 1 } };
    expect(problemaNoInventario(carroDoSenna, inventario)).toBeNull();
    expect(problemaNoInventario(carroDoSenna, inventarioVazio())).toMatchObject({ tipo: 'base' });
    expect(fichaDoCarro(carroDoSenna)?.equipe.tecnologia).toBe(senna.tecnologia);
    expect(CARROS.every((item) => colecaoValida(montarDaColecao(item)))).toBe(true);
    expect(colecaoValida({ ...carroDoSenna, base: { ano: 2026, equipe: 'cadillac' } })).toBe(false);
  });

  it('expor o Senna no Kart não muda o carro que corre', () => {
    const nenhum = () => false;
    expect(carroEscalado(garagem, 'KART', { pronto: nenhum })?.nome).toBe('Ferrari');
    expect(carroEscalado(garagem, 'F1', { pronto: nenhum })?.carro).toBe(CARRO_DO_SENNA);
    const escalada = { ...garagem, escalados: { F1: 1 } };
    expect(carroEscalado(escalada, 'F1', { pronto: nenhum })?.nome).toBe('Ferrari');
  });

  it('com a liga travada e sem carro dela, corre com o que vem de graça', () => {
    expect(carroEscalado(garagem, 'KART', travada)?.carro).toBe('carro:kart-padrao');
    const inventario = comCarrosDaLiga(inventarioVazio(), 'F4', todosProntos);
    expect(Object.keys(inventario.colecao ?? {})).toEqual(['carro:kart-padrao', 'carro:f4-padrao']);
    expect(comCarrosDaLiga(inventario, 'F4', todosProntos)).toBe(inventario);
  });

  it('a escalação usa as mesmas ligas e esquece a vaga que ficou livre', () => {
    expect(escaladosSchema.keyType.options).toEqual([...CATEGORIAS]);
    const limpa = completarVagas({ ...garagem, escalados: { KART: 1, F4: 5 } });
    expect(limpa.escalados).toEqual({ KART: 1 });
  });
});

describe('abrir baú com bônus', () => {
  const vazio = { ...inventarioVazio(), oficina: { ...oficinaVazia(), baus: [] } };

  it('a carta bônus vem a mais, sem mexer nas cartas do baú', () => {
    const { abertura, inventario } = abrirBauDaLiga(vazio, 'comum', () => 0.05, {
      liga: 'F1',
      ...travada,
    });
    const semBonus = abrirBauDaLiga(vazio, 'comum', () => 0.5, { liga: 'F1', ...travada });
    expect(abertura.cartas).toHaveLength(semBonus.abertura.cartas.length + 1);
    expect(abertura.cartas.at(-1)).toMatchObject({ tipo: 'projeto', tem: 1, quantos: 1 });
    expect(inventario.oficina?.garantia.projeto).toBe(0);
    expect(semBonus.inventario.oficina?.garantia.projeto).toBe(1);
  });

  it('a primeira mítica é a pintura do Senna e a segunda, o MP4/5 inteiro', () => {
    const quase = (colecao: Record<string, number>) => ({
      ...vazio,
      colecao,
      oficina: {
        ...vazio.oficina,
        garantia: { epica: 0, lendaria: 0, mitica: GARANTIA_DOS_BAUS.mitica - 1 },
      },
    });
    const abrir = (colecao: Record<string, number>, pronto = todosProntos) =>
      abrirBauDaLiga(quase(colecao), 'comum', () => 0.5, { liga: 'KART', pronto });
    const primeira = abrir({});
    expect(primeira.inventario.colecao).toHaveProperty([COSMETICO_DO_SENNA]);
    const colecao = { [COSMETICO_DO_SENNA]: 1 };
    expect(abrir(colecao).abertura.cartas).toContainEqual({
      tipo: 'carro',
      id: CARRO_DO_SENNA,
      raridade: 'mitica',
    });
    expect(abrir(colecao, () => false).inventario.colecao).toEqual(colecao);
  });

  it('os dias do Senna dão projetos a mais', () => {
    expect(projetosDoEvento('2027-03-21')).toBe(3);
    expect(projetosDoEvento('2028-05-01')).toBe(3);
    expect(projetosDoEvento('2027-11-07')).toBe(3);
    expect(projetosDoEvento('2027-11-08')).toBe(0);
    const { abertura } = abrirBauDaLiga(vazio, 'diario', () => 0.5, {
      liga: 'KART',
      deEvento: 3,
      ...travada,
    });
    expect(abertura.cartas.at(-1)).toMatchObject({ tipo: 'projeto', quantos: 3, tem: 3 });
  });
});

describe('carros de outras temporadas', () => {
  const rb19 = (veiculo: string) => veiculo === 'historico-rb19';
  const estado = { colecao: {}, semProjeto: 0 };
  // Logo abaixo da faixa dos cosméticos do Kart (25%).
  const valor = 1 - BONUS_DO_BAU.KART.cosmetico - CHANCE_DO_HISTORICO / 2;

  it('saem inteiros do baú, uma vez cada, e só com o modelo pronto', () => {
    const { bonus, colecao } = sortearBonus(estado, 'KART', () => valor, rb19);
    expect(bonus).toEqual({ tipo: 'carro', id: 'carro:historico-rb19' });
    expect(sortearBonus({ colecao, semProjeto: 0 }, 'KART', () => valor, rb19).bonus).toBeNull();
    expect(
      sortearBonus(
        estado,
        'KART',
        () => valor,
        () => false,
      ).bonus,
    ).toBeNull();
  });
});

describe('quemCorre', () => {
  const pronto = () => true;
  const kart = montarDaColecao(carroPorId('carro:kart-padrao') as CarroDoJogo);
  const lotus = montarDaColecao(carroPorId('carro:senna-lotus-98t') as CarroDoJogo);
  const garagem = { vagas: [lotus, kart], exposto: 0 };

  it('carro de baú de rank mais alto não corre; no rank F1, corre', () => {
    expect(quemCorre(garagem, 0, 'KART', 'treino', { pronto })).toMatchObject({
      carro: null,
      motivo: 'rank-baixo',
    });
    expect(quemCorre(garagem, 0, 'F1', 'valendo', { pronto }).carro).toBe(lotus);
  });

  it('carro de outra liga dá lugar ao da liga, mesmo que ele não esteja numa vaga', () => {
    expect(quemCorre(garagem, 1, 'F4', 'valendo', { pronto }).carro).toMatchObject({
      carro: 'carro:f4-padrao',
    });
    expect(quemCorre(garagem, 1, 'F4', 'treino', { pronto }).carro).toBe(kart);
  });

  it('sem carro na vaga, corre o Kart da escola', () => {
    const vazia = garagemVazia();
    expect(quemCorre(vazia, 0, 'KART', 'treino').carro).toMatchObject({
      carro: 'carro:kart-padrao',
    });
  });

  it('subir de liga só com o kart não tranca: corre um F1 grátis, que o inventário aceita', () => {
    const soKart = { vagas: [{ ...kart, pintura: 'cor-azul', capacete: 'neon' }], exposto: 0 };
    for (const rank of ['F4', 'F3', 'F2', 'F1'] as const) {
      for (const garagem of [garagemVazia(), soKart]) {
        for (const bases of [[], ['ferrari'], ['ferrari', 'williams']]) {
          const inventario = { ...inventarioVazio(), bases };
          const { carro } = quemCorre(garagem, 0, rank, 'valendo', { inventario });
          expect(carro).toMatchObject({
            nome: 'F1 da escola',
            base: { equipe: bases[0] ?? 'cadillac' },
          });
          expect(
            carro && problemaNoInventario({ ...carro, capacete: null }, inventario),
          ).toBeNull();
        }
      }
    }
  });

  it('o carro da liga que entra no lugar do seu mantém o nome dele', () => {
    const f1 = { ...montarDaColecao(carroPorId('carro:f1-2026-mclaren') as CarroDoJogo) };
    const minha = { vagas: [{ ...f1, nome: 'Minha McLaren', capacete: 'neon' }], exposto: 0 };
    const { carro } = quemCorre(minha, 0, 'KART', 'valendo');
    expect(carro?.capacete).toBe('neon');
    expect(carro?.carro).toBe('carro:kart-padrao');
    expect(carro?.nome).not.toBe('Minha McLaren');
  });
});
