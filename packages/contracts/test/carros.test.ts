import { describe, expect, it } from 'vitest';
import {
  abrirBauDaLiga,
  avisoDoCarro,
  bausComSorteExtra,
  CARRO_DO_SENNA,
  CARROS,
  carroEscalado,
  type CarroDoJogo,
  carroPorId,
  carrosQueFaltam,
  CHANCES_DOS_CARROS,
  diaDoSenna,
  CATEGORIAS,
  colecaoValida,
  comCarrosDaLiga,
  completarVagas,
  COSMETICO_DO_SENNA,
  cosmeticoPorId,
  escaladosSchema,
  fichaDoCarro,
  GARANTIA_DOS_BAUS,
  inventarioVazio,
  montarDaColecao,
  oficinaVazia,
  podeExpor,
  pontosComACarreira,
  pontosDepoisDaCorrida,
  problemaNoInventario,
  quemCorre,
  garagemVazia,
  rankDosPontos,
  situacaoDoCarro,
  sortearBonus,
  sorteador,
  SORTE_EXTRA,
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
  const todosMenos = (...faltam: string[]) =>
    Object.fromEntries(CARROS.filter(({ id }) => !faltam.includes(id)).map(({ id }) => [id, 1]));

  it('sem modelo pronto, nunca promete carro', () => {
    const sortear = sorteador(3);
    for (let i = 0; i < 2000; i += 1) {
      const { bonus } = sortearBonus({}, 'F1', sortear, { pronto: () => false });
      expect(bonus === null || bonus.tipo === 'cosmetico').toBe(true);
    }
  });

  it('um acerto dá o carro inteiro, e o que a pessoa já tem não sai de novo', () => {
    const colecao = todosMenos('carro:senna-fw16');
    const { bonus, colecao: depois } = sortearBonus(colecao, 'KART', () => 0.004, travada);
    expect(bonus).toEqual({ tipo: 'carro', id: 'carro:senna-fw16' });
    expect(depois['carro:senna-fw16']).toBe(1);
    expect(sortearBonus(depois, 'KART', () => 0, travada).bonus).toBeNull();
  });

  it('o MP4/5 sai com 0,001% em toda tentativa, e a sorte extra não muda isso', () => {
    expect(CHANCES_DOS_CARROS.mitica).toBe(0.00001);
    for (const sorteDoDia of [false, true]) {
      const com = (valor: number) =>
        sortearBonus({}, 'F1', () => valor, { ...travada, sorteDoDia }).bonus;
      expect(com(0.0000099)).toEqual({ tipo: 'carro', id: CARRO_DO_SENNA });
      expect(com(0.0000101)).not.toEqual({ tipo: 'carro', id: CARRO_DO_SENNA });
    }
  });

  it('as chances sorteadas batem com a tabela em toda liga, e o diamante vale 5', () => {
    for (const [liga, tentativas] of [
      ['KART', 1],
      ['F1', 1],
      ['F1', 5],
    ] as const) {
      const sortear = sorteador(21);
      const conta = { epica: 0, lendaria: 0, mitica: 0 };
      const vezes = 100_000;
      for (let i = 0; i < vezes; i += 1) {
        const { bonus } = sortearBonus({}, liga, sortear, { ...travada, tentativas });
        if (bonus?.tipo === 'carro') conta[carro(bonus.id).raridade as 'epica'] += 1;
      }
      expect(conta.epica / vezes / tentativas).toBeCloseTo(CHANCES_DOS_CARROS.epica, 2);
      expect(Math.abs(conta.lendaria / vezes / tentativas - 0.005)).toBeLessThan(0.001);
    }
  });

  it('cada projeto antigo vira um baú com sorte extra, e nada se perde no caminho', () => {
    const colecao = { 'projeto:senna-lotus-98t': 2, 'projeto:senna-fw16': 1, 'cor:x': 1 };
    expect(bausComSorteExtra(colecao, todosProntos)).toBe(3);
    // 0,04 só é lendário com a sorte extra (0,5% × 10).
    expect(0.04).toBeLessThan(CHANCES_DOS_CARROS.lendaria * SORTE_EXTRA);
    const saiu = sortearBonus(colecao, 'KART', () => 0.04, travada);
    expect(saiu.bonus?.tipo === 'carro' && carro(saiu.bonus.id).raridade).toBe('lendaria');
    expect(bausComSorteExtra(saiu.colecao, todosProntos)).toBe(2);

    let resto: Record<string, number> = colecao;
    for (let i = 0; i < 3; i += 1) {
      resto = sortearBonus(resto, 'KART', () => 0.5, travada).colecao;
    }
    expect(resto).toEqual({ 'cor:x': 1 });
    expect(sortearBonus(resto, 'KART', () => 0.04, travada).bonus).toBeNull();
  });

  it('o projeto não se gasta no dia do Senna nem quando não falta lendário', () => {
    const projeto = { 'projeto:senna-lotus-98t': 1 };
    const noDia = sortearBonus(projeto, 'KART', () => 0.5, { ...travada, sorteDoDia: true });
    expect(noDia.colecao).toEqual(projeto);
    const completa = { ...todosMenos(), ...projeto };
    expect(sortearBonus(completa, 'KART', () => 0.5, travada).colecao).toEqual(completa);
    expect(carrosQueFaltam(completa, 'lendaria', todosProntos)).toEqual([]);
  });

  it('a pintura do Senna continua só na garantia mítica', () => {
    expect(cosmeticoPorId(COSMETICO_DO_SENNA)?.raridade).toBe('mitica');
    const sortear = sorteador(9);
    for (let i = 0; i < 2000; i += 1) {
      const { bonus } = sortearBonus({}, 'F1', sortear, travada);
      if (bonus?.tipo === 'cosmetico') expect(bonus.raridade).not.toBe('mitica');
    }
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
    const { abertura } = abrirBauDaLiga(vazio, 'comum', () => 0.02, { liga: 'F1', ...travada });
    const semBonus = abrirBauDaLiga(vazio, 'comum', () => 0.5, { liga: 'F1', ...travada });
    expect(abertura.cartas).toHaveLength(semBonus.abertura.cartas.length + 1);
    expect(abertura.cartas.at(-1)).toMatchObject({ tipo: 'carro', raridade: 'epica' });
  });

  it('o baú gasta o projeto mesmo quando não acerta', () => {
    const com = { ...vazio, colecao: { 'projeto:senna-lotus-98t': 1 } };
    const { inventario } = abrirBauDaLiga(com, 'comum', () => 0.5, { liga: 'KART', ...travada });
    expect(inventario.colecao).toEqual({});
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

  it('os dias do Senna dão sorte extra', () => {
    expect(diaDoSenna('2027-03-21')).toBe(true);
    expect(diaDoSenna('2028-05-01')).toBe(true);
    expect(diaDoSenna('2027-11-07')).toBe(true);
    expect(diaDoSenna('2027-11-08')).toBe(false);
    const { abertura } = abrirBauDaLiga(vazio, 'diario', () => 0.04, {
      liga: 'KART',
      sorteDoDia: true,
      ...travada,
    });
    expect(abertura.cartas.at(-1)).toMatchObject({ tipo: 'carro', raridade: 'lendaria' });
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
          expect(carro && problemaNoInventario(carro, inventario)).toBeNull();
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
