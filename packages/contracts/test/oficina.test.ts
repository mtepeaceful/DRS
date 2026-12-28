import { COSMETICO_DO_SENNA, COSMETICOS } from '../src/cosmeticos.js';
import { describe, expect, it } from 'vitest';
import {
  atributosComEvolucoes,
  inventarioVazio,
  orcamentoComEvolucoes,
  type InventarioDTO,
} from '../src/economia.js';
import { atributosCrus, montagemPadrao, regraDaEquipe, type Montagem } from '../src/garagem.js';
import {
  abrirBau,
  abrirBauGuardado,
  CARTAS_DO_ALBUM,
  CARTAS_DO_BAU,
  faltaParaAGarantia,
  ganharBaus,
  ganharMaestria,
  oficinaDe,
  sortearCartas,
  tentarSubirMaestria,
  usarRaridade,
  venderNaOficina,
} from '../src/oficina.js';
import {
  BAUS_DE_BOAS_VINDAS,
  barraDaMaestria,
  bonusDaRaridade,
  DADOS_DA_RARIDADE,
  nivelDaMaestria,
  type OficinaDTO,
  oficinaVazia,
  RARIDADES,
  REGRAS_DOS_BAUS,
} from '../src/raridade.js';

/** O valor, ou falha o teste se ele não existir. */
function existe<T>(valor: T | null | undefined): T {
  if (valor === null || valor === undefined) throw new Error('Esperava um valor.');
  return valor;
}

/** Um sorteador com semente (para medir as chances de verdade). */
function sorteador(semente: number) {
  let estado = semente >>> 0;
  return () => {
    estado = (Math.imul(estado ^ (estado >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0;
    estado ^= estado >>> 13;
    return (estado >>> 0) / 4294967296;
  };
}

function comBaus(quantos: number): InventarioDTO {
  const oficina: OficinaDTO = {
    ...oficinaVazia('2026-12-17'),
    baus: Array.from({ length: quantos }, () => ({ tipo: 'teste', dia: '2026-12-17' })),
  };
  return { ...inventarioVazio(), oficina };
}

describe('raridade', () => {
  it('as chances de cada baú somam 1 e cada raridade é mais forte e mais cara no teto', () => {
    for (const { chances, primeira } of Object.values(REGRAS_DOS_BAUS)) {
      for (const tabela of primeira ? [chances, primeira] : [chances]) {
        expect(RARIDADES.reduce((total, r) => total + tabela[r], 0)).toBeCloseTo(1, 6);
      }
    }
    for (let i = 1; i < RARIDADES.length; i += 1) {
      const antes = DADOS_DA_RARIDADE[existe(RARIDADES[i - 1])];
      const agora = DADOS_DA_RARIDADE[existe(RARIDADES[i])];
      expect(agora.efeito).toBeGreaterThan(antes.efeito);
      expect(agora.teto).toBeGreaterThan(antes.teto);
    }
  });

  it('aumenta só o lado bom da peça', () => {
    expect(bonusDaRaridade({ curva: 6, reta: -7 }, 'epica')).toEqual({ curva: 1.8 });
    expect(bonusDaRaridade({ curva: 6, reta: -7 }, 'comum')).toEqual({});
  });

  it('a raridade em uso entra nos atributos e no teto do carro', () => {
    const montagem: Montagem = { ...montagemPadrao(), 'asa-dianteira': 'carga' };
    const base = atributosCrus(existe(regraDaEquipe('mclaren')), montagem);
    const comum: InventarioDTO = { pecas: { 'asa-dianteira:carga': 1 }, bases: [] };
    const mitica: InventarioDTO = {
      ...comum,
      oficina: { ...oficinaVazia(), raridades: { 'asa-dianteira:carga': 'mitica' } },
    };
    const guardada: InventarioDTO = {
      ...mitica,
      oficina: { ...existe(mitica.oficina), emUso: { 'asa-dianteira:carga': 'rara' } },
    };

    const a = atributosComEvolucoes(base, montagem, comum);
    const b = atributosComEvolucoes(base, montagem, mitica);
    expect(b.curva).toBeGreaterThan(a.curva);
    expect(b.reta).toBe(a.reta);
    expect(orcamentoComEvolucoes(montagem, mitica).extra).toBe(2);
    expect(orcamentoComEvolucoes(montagem, guardada).extra).toBe(0.5);
  });
});

describe('baús', () => {
  it('quem chega ganha os baús de boas-vindas', () => {
    expect(oficinaDe(inventarioVazio()).baus).toHaveLength(BAUS_DE_BOAS_VINDAS);
  });

  it('o álbum tem todas as peças pagas em 5 raridades', () => {
    expect(CARTAS_DO_BAU.length).toBe(29);
    expect(CARTAS_DO_ALBUM).toBe(CARTAS_DO_BAU.length * 5);
  });

  it('a garantia dispara: épica a cada 10, lendária a cada 40, mítica a cada 150', () => {
    // Sempre a pior sorte (valor 0,999 = comum).
    let garantia = { epica: 0, lendaria: 0, mitica: 0 };
    const saidas: string[] = [];
    for (let vez = 0; vez < 150; vez += 1) {
      const sorteio = sortearCartas(garantia, 'diario', () => 0.999);
      garantia = sorteio.garantia;
      expect(sorteio.raridades).toHaveLength(3);
      saidas.push(existe(sorteio.raridades.at(-1)));
    }
    expect(saidas[9]).toBe('epica');
    expect(saidas[39]).toBe('lendaria');
    expect(saidas[149]).toBe('mitica');
    expect(garantia.mitica).toBe(0);
  });

  it('o baú que já traz a raridade não gasta a garantia numa carta a mais', () => {
    const sorteio = sortearCartas({ epica: 9, lendaria: 3, mitica: 70 }, 'ouro', () => 0.05);
    expect(sorteio.garantida).toBeNull();
    expect(sorteio.garantia).toEqual({ epica: 0, lendaria: 4, mitica: 71 });
  });

  it('as chances medidas batem com as da tela (30 mil baús de cada)', () => {
    const sortear = sorteador(42);
    const medir = (bau: 'diario' | 'ouro') => {
      const vezes: Record<string, number> = {};
      const total = 30_000 * REGRAS_DOS_BAUS[bau].cartas;
      for (let vez = 0; vez < 30_000; vez += 1) {
        const { raridades } = sortearCartas({ epica: 0, lendaria: 0, mitica: 0 }, bau, sortear);
        for (const raridade of raridades) vezes[raridade] = (vezes[raridade] ?? 0) + 1;
      }
      return (raridade: string) => (vezes[raridade] ?? 0) / total;
    };
    const diario = medir('diario');
    expect(diario('comum')).toBeCloseTo(0.8, 1);
    expect(diario('rara')).toBeCloseTo(0.18, 1);
    expect(diario('epica')).toBeCloseTo(0.02, 2);
    expect(diario('lendaria')).toBe(0);
    const ouro = medir('ouro');
    expect(ouro('comum')).toBeCloseTo(0.5, 1);
    expect(ouro('rara')).toBeCloseTo(0.4, 1);
    expect(ouro('epica')).toBeCloseTo(0.09, 2);
    expect(ouro('lendaria')).toBeCloseTo(0.01, 2);
  });

  it('o baú lendário sempre traz uma épica ou lendária', () => {
    const sortear = sorteador(7);
    for (let vez = 0; vez < 5000; vez += 1) {
      const { raridades } = sortearCartas(
        { epica: 0, lendaria: 0, mitica: 0 },
        'lendario',
        sortear,
      );
      expect(raridades).toHaveLength(12);
      expect(['epica', 'lendaria']).toContain(raridades[0]);
    }
  });

  it('carta nova entra no inventário, maior sobe a raridade e repetida vira cartas', () => {
    // 1º valor: raridade; 2º: a carta (de 0,2 em diante é peça, e 0,2 é a primeira).
    const valores = (raridade: number) => {
      const fila = [raridade, 0.2];
      return () => fila.shift() ?? 0;
    };
    const carta = existe(CARTAS_DO_BAU[0]);
    const chave = `${carta.categoria}:${carta.peca.id}`;
    const abrir = (inventario: InventarioDTO, raridade: number) => {
      const aberto = existe(abrirBauGuardado(inventario, valores(raridade)));
      return { ...aberto, carta: existe(aberto.abertura.cartas[0]) };
    };

    const nova = abrir(comBaus(3), 0.99);
    expect(nova.carta).toMatchObject({ resultado: 'nova', raridade: 'comum', antes: null });
    expect(nova.inventario.pecas[chave]).toBe(1);
    expect(existe(nova.inventario.oficina).baus).toHaveLength(2);

    const subiu = abrir(nova.inventario, 0.3);
    expect(subiu.carta).toMatchObject({ resultado: 'subiu', raridade: 'rara', antes: 'comum' });
    expect(existe(subiu.inventario.oficina).raridades[chave]).toBe('rara');

    const repetida = abrir(subiu.inventario, 0.99);
    expect(repetida.carta).toMatchObject({ resultado: 'repetida', cartas: 1, fragmentos: 0 });
    expect(existe(repetida.inventario.oficina).cartas).toEqual({ [chave]: 1 });
    expect(existe(repetida.inventario.oficina).album).toHaveLength(2);
    expect(abrirBauGuardado(repetida.inventario, valores(0.5))).toBeNull();
    expect(faltaParaAGarantia(existe(repetida.inventario.oficina)).epica).toBe(7);

    // No nível máximo não há mais o que juntar: vira fragmentos.
    const cheia = { ...repetida.inventario, pecas: { [chave]: 5 } };
    const { abertura } = abrirBau(cheia, 'guardado', valores(0.99));
    expect(abertura.cartas[0]).toMatchObject({ cartas: 0, fragmentos: 10 });
  });

  it('uma parte das cartas é cosmético: entra na coleção, e o repetido vira fragmentos', () => {
    const fila = (...valores: number[]) => {
      return () => valores.shift() ?? 0.99;
    };
    const { inventario, abertura } = abrirBau(comBaus(0), 'guardado', fila(0.3, 0));
    const carta = existe(abertura.cartas[0]);

    expect(carta).toMatchObject({ tipo: 'cosmetico', raridade: 'rara', repetida: false });
    expect(Object.values(inventario.colecao ?? {})).toEqual([1]);

    // Com todos os raros na mão, o próximo é repetido.
    const raros = COSMETICOS.filter((item) => !item.gratis && item.raridade === 'rara');
    const colecao = Object.fromEntries(raros.map(({ id }) => [id, 1]));
    const cheia = abrirBau({ ...inventario, colecao }, 'guardado', fila(0.3, 0));
    expect(cheia.abertura.cartas[0]).toMatchObject({ repetida: true, fragmentos: 25 });
    expect(existe(cheia.inventario.oficina).fragmentos).toBe(25);
  });

  it('a primeira mítica é o tributo ao Senna; a segunda é uma peça', () => {
    const quase: InventarioDTO = {
      ...comBaus(0),
      oficina: { ...oficinaVazia(), garantia: { epica: 0, lendaria: 0, mitica: 149 } },
    };
    const senna = abrirBau(quase, 'guardado', () => 0.9);
    expect(senna.abertura.cartas[0]).toMatchObject({
      tipo: 'cosmetico',
      id: COSMETICO_DO_SENNA,
      raridade: 'mitica',
    });

    const outra = abrirBau({ ...quase, colecao: senna.inventario.colecao }, 'guardado', () => 0.1);
    expect(outra.abertura.cartas[0]).toMatchObject({ tipo: 'peca', raridade: 'mitica' });
  });

  it('a carta prometida pelo lendário é sempre uma peça', () => {
    const { abertura } = abrirBau(comBaus(0), 'lendario', () => 0.1);
    expect(abertura.cartas[0]).toMatchObject({ tipo: 'peca', raridade: 'lendaria' });
  });

  it('guarda no máximo 60 baús', () => {
    const cheio = ganharBaus(comBaus(58), ['dia', 'missao', 'gp'], '2026-12-17');
    expect(existe(cheio.oficina).baus).toHaveLength(60);
  });
});

describe('subir a maestria, raridade em uso e venda', () => {
  const chave = 'asa-dianteira:carga';
  const comAPeca = (maestria: number, fragmentos: number, cartas = 0): InventarioDTO => ({
    pecas: { [chave]: 1 },
    bases: [],
    oficina: {
      ...oficinaVazia(),
      maestria: { [chave]: maestria },
      cartas: { [chave]: cartas },
      fragmentos,
    },
  });

  it('gasta 5 cartas e 250 créditos do nível 1 ao 2, e guarda a sobra', () => {
    const subiu = tentarSubirMaestria(comAPeca(0, 0, 7), 300, chave);
    if ('erro' in subiu) throw new Error(subiu.erro);
    expect(subiu).toMatchObject({ nivel: 2, creditos: 50 });
    expect(subiu.inventario.pecas[chave]).toBe(2);
    expect(existe(subiu.inventario.oficina).cartas).toEqual({ [chave]: 2 });
  });

  it('completa as cartas que faltam com fragmentos, só quando a pessoa pede', () => {
    const inventario = comAPeca(0, 35, 2);
    expect(tentarSubirMaestria(inventario, 999, chave)).toEqual({ erro: 'FALTAM_CARTAS' });
    const subiu = tentarSubirMaestria(inventario, 999, chave, { comFragmentos: true });
    if ('erro' in subiu) throw new Error(subiu.erro);
    expect(existe(subiu.inventario.oficina).fragmentos).toBe(5);
    expect(tentarSubirMaestria(comAPeca(0, 29, 2), 999, chave, { comFragmentos: true })).toEqual({
      erro: 'FALTAM_CARTAS',
    });
  });

  it('não sobe sem a peça, sem créditos ou no nível máximo', () => {
    expect(tentarSubirMaestria(inventarioVazio(), 999, chave)).toEqual({ erro: 'NAO_TEM_A_PECA' });
    expect(tentarSubirMaestria(comAPeca(0, 0, 5), 249, chave)).toEqual({
      erro: 'CREDITOS_INSUFICIENTES',
    });
    const maxima = { ...comAPeca(0, 0, 99), pecas: { [chave]: 5 } };
    expect(tentarSubirMaestria(maxima, 9999, chave)).toEqual({ erro: 'NIVEL_MAXIMO' });
  });

  it('no god mode, sobe sem gastar nada', () => {
    const subiu = tentarSubirMaestria(comAPeca(0, 0), 0, chave, { gratis: true });
    expect(subiu).toMatchObject({ nivel: 2, creditos: 0 });
  });

  it('escolhe correr com uma raridade menor (para caber no teto)', () => {
    const inventario: InventarioDTO = {
      ...comAPeca(0, 0),
      oficina: { ...oficinaVazia(), raridades: { [chave]: 'epica' } },
    };
    const menor = usarRaridade(inventario, 'asa-dianteira', 'carga', 'rara');
    expect(menor).toMatchObject({ inventario: { oficina: { emUso: { [chave]: 'rara' } } } });
    expect(usarRaridade(inventario, 'asa-dianteira', 'carga', 'mitica')).toEqual({
      erro: 'RARIDADE_QUE_NAO_TEM',
    });
  });

  it('na venda, a raridade e as cartas voltam em fragmentos e a rodagem fica', () => {
    const inventario: InventarioDTO = {
      ...comAPeca(300, 5),
      oficina: { ...existe(comAPeca(300, 5, 2).oficina), raridades: { [chave]: 'lendaria' } },
    };
    const venda = venderNaOficina(inventario, chave);
    expect(venda.fragmentos).toBe(170);
    expect(venda.oficina.fragmentos).toBe(175);
    expect(venda.oficina.maestria[chave]).toBe(300);
    expect(venda.oficina.raridades[chave]).toBeUndefined();
  });
});

describe('rodagem', () => {
  it('sobe com as voltas: 150, 450, 1.000 e 2.000', () => {
    expect(nivelDaMaestria(0)).toBe(1);
    expect(nivelDaMaestria(150)).toBe(2);
    expect(nivelDaMaestria(449)).toBe(2);
    expect(nivelDaMaestria(2000)).toBe(5);
    expect(barraDaMaestria(300)).toEqual({ nivel: 2, noNivel: 150, doNivel: 300, faltam: 150 });
    expect(barraDaMaestria(5000).faltam).toBeNull();
  });

  it('as peças do carro ganham as voltas, em dobro na pista que combina', () => {
    const montagem: Montagem = {
      ...montagemPadrao(),
      'asa-traseira': 'arrasto',
      'asa-dianteira': 'carga',
      freios: 'ventilados',
    };
    const inventario: InventarioDTO = {
      pecas: { 'asa-traseira:arrasto': 1, 'asa-dianteira:carga': 1 },
      bases: [],
    };
    const monza = { reta: 0.5, curva: 0.2, tracao: 0.15, frenagem: 0.15 };
    const { inventario: depois, ganhos } = ganharMaestria(inventario, montagem, 40, monza);

    expect(ganhos).toEqual([
      expect.objectContaining({ peca: 'carga', voltas: 40, combinou: false }),
      expect.objectContaining({ peca: 'arrasto', voltas: 80, combinou: true }),
    ]);
    // Os freios ventilados não são da pessoa: não ganham nada.
    expect(existe(depois.oficina).maestria['freios:ventilados']).toBeUndefined();
  });
});
