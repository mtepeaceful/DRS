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
  CARTAS_DO_ALBUM,
  CARTAS_DO_BAU,
  faltaParaAGarantia,
  forjar,
  ganharBaus,
  ganharMaestria,
  oficinaDe,
  sortearRaridade,
  usarRaridade,
  venderNaOficina,
} from '../src/oficina.js';
import {
  BAUS_DE_BOAS_VINDAS,
  barraDaMaestria,
  bonusDaRaridade,
  DADOS_DA_RARIDADE,
  GARANTIA_DOS_BAUS,
  maestriaParaEvoluir,
  nivelDaMaestria,
  type OficinaDTO,
  oficinaVazia,
  RARIDADES,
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
  it('as chances somam 1 e cada raridade é mais forte e mais cara no teto', () => {
    const soma = RARIDADES.reduce((total, r) => total + DADOS_DA_RARIDADE[r].chance, 0);
    expect(soma).toBeCloseTo(1, 6);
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
    expect(CARTAS_DO_BAU.length).toBe(26);
    expect(CARTAS_DO_ALBUM).toBe(CARTAS_DO_BAU.length * 5);
  });

  it('a garantia dispara: épica a cada 10, lendária a cada 40, mítica a cada 150', () => {
    // Sempre a pior sorte (valor 0,999 = comum).
    let garantia = { epica: 0, lendaria: 0, mitica: 0 };
    const saidas: string[] = [];
    for (let vez = 0; vez < 150; vez += 1) {
      const sorteio = sortearRaridade(garantia, 0.999);
      garantia = sorteio.garantia;
      saidas.push(sorteio.raridade);
    }
    expect(saidas[9]).toBe('epica');
    expect(saidas[39]).toBe('lendaria');
    expect(saidas[149]).toBe('mitica');
    expect(saidas.filter((r) => r === 'epica').length).toBeGreaterThanOrEqual(10);
    expect(garantia.mitica).toBe(0);
  });

  it('a mítica de sorte não atrasa a garantida', () => {
    const sorteio = sortearRaridade({ epica: 3, lendaria: 3, mitica: 70 }, 0.0001);
    expect(sorteio.raridade).toBe('mitica');
    expect(sorteio.garantida).toBeNull();
    expect(sorteio.garantia).toEqual({ epica: 0, lendaria: 0, mitica: 71 });
  });

  it('na média: épica a cada ~6 baús e mítica a cada ~110 (simulado)', () => {
    const sortear = sorteador(42);
    let inventario = comBaus(0);
    const primeira: Record<string, number[]> = { epica: [], mitica: [] };
    let desde = { epica: 0, mitica: 0 };
    for (let vez = 0; vez < 30_000; vez += 1) {
      inventario = ganharBaus(inventario, ['teste'], '2026-12-17');
      const aberto = existe(abrirBau(inventario, sortear));
      inventario = { ...aberto.inventario, pecas: {} };
      desde = { epica: desde.epica + 1, mitica: desde.mitica + 1 };
      const r = aberto.abertura.raridade;
      if (r === 'epica' || r === 'lendaria' || r === 'mitica') {
        existe(primeira.epica).push(desde.epica);
        desde.epica = 0;
      }
      if (r === 'mitica') {
        existe(primeira.mitica).push(desde.mitica);
        desde.mitica = 0;
      }
    }
    const media = (lista: number[]) => lista.reduce((a, b) => a + b, 0) / lista.length;
    expect(media(existe(primeira.epica))).toBeGreaterThan(4);
    expect(media(existe(primeira.epica))).toBeLessThan(8);
    expect(Math.max(...existe(primeira.epica))).toBeLessThanOrEqual(GARANTIA_DOS_BAUS.epica);
    expect(media(existe(primeira.mitica))).toBeGreaterThan(70);
    expect(media(existe(primeira.mitica))).toBeLessThan(130);
  });

  it('carta nova entra no inventário, maior sobe a raridade e repetida vira fragmentos', () => {
    // 1º valor: raridade; 2º: a carta (0 = a primeira do baú).
    const valores = (raridade: number) => {
      const fila = [raridade, 0];
      return () => fila.shift() ?? 0;
    };
    const carta = existe(CARTAS_DO_BAU[0]);
    const chave = `${carta.categoria}:${carta.peca.id}`;

    const nova = existe(abrirBau(comBaus(3), valores(0.99)));
    expect(nova.abertura).toMatchObject({ resultado: 'nova', raridade: 'comum', antes: null });
    expect(nova.inventario.pecas[chave]).toBe(1);
    expect(existe(nova.inventario.oficina).baus).toHaveLength(2);

    const subiu = existe(abrirBau(nova.inventario, valores(0.3)));
    expect(subiu.abertura).toMatchObject({ resultado: 'subiu', raridade: 'rara', antes: 'comum' });
    expect(existe(subiu.inventario.oficina).raridades[chave]).toBe('rara');

    const repetida = existe(abrirBau(subiu.inventario, valores(0.99)));
    expect(repetida.abertura).toMatchObject({ resultado: 'repetida', fragmentos: 10 });
    expect(existe(repetida.inventario.oficina).fragmentos).toBe(10);
    expect(existe(repetida.inventario.oficina).album).toHaveLength(2);
    expect(abrirBau(repetida.inventario, valores(0.5))).toBeNull();
    expect(faltaParaAGarantia(existe(repetida.inventario.oficina)).epica).toBe(7);
  });

  it('guarda no máximo 60 baús', () => {
    const cheio = ganharBaus(comBaus(58), ['dia', 'missao', 'gp'], '2026-12-17');
    expect(existe(cheio.oficina).baus).toHaveLength(60);
  });
});

describe('forja, raridade em uso e venda', () => {
  const chave = 'asa-dianteira:carga';
  const comAPeca = (maestria: number, fragmentos: number): InventarioDTO => ({
    pecas: { [chave]: 1 },
    bases: [],
    oficina: { ...oficinaVazia(), maestria: { [chave]: maestria }, fragmentos },
  });

  it('forja até a próxima raridade com fragmentos e maestria', () => {
    const forjada = forjar(comAPeca(0, 100), 'asa-dianteira', 'carga');
    expect(forjada).toMatchObject({ raridade: 'rara' });
    if ('erro' in forjada) throw new Error(forjada.erro);
    expect(existe(forjada.inventario.oficina).fragmentos).toBe(40);

    expect(forjar(forjada.inventario, 'asa-dianteira', 'carga')).toEqual({
      erro: 'FALTA_MAESTRIA',
    });
    expect(forjar(comAPeca(500, 10), 'asa-dianteira', 'carga')).toEqual({
      erro: 'FALTAM_FRAGMENTOS',
    });
    expect(forjar(inventarioVazio(), 'asa-dianteira', 'carga')).toEqual({
      erro: 'NAO_TEM_A_PECA',
    });
    // No god mode, sem custo.
    expect(forjar(comAPeca(0, 0), 'asa-dianteira', 'carga', true)).toMatchObject({
      raridade: 'rara',
    });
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

  it('na venda, a carta rara volta em fragmentos e a maestria fica', () => {
    const inventario: InventarioDTO = {
      ...comAPeca(300, 5),
      oficina: { ...existe(comAPeca(300, 5).oficina), raridades: { [chave]: 'lendaria' } },
    };
    const venda = venderNaOficina(inventario, chave);
    expect(venda.fragmentos).toBe(150);
    expect(venda.oficina.fragmentos).toBe(155);
    expect(venda.oficina.maestria[chave]).toBe(300);
    expect(venda.oficina.raridades[chave]).toBeUndefined();
  });
});

describe('maestria', () => {
  it('sobe com as voltas: 150, 450, 1.000 e 2.000', () => {
    expect(nivelDaMaestria(0)).toBe(1);
    expect(nivelDaMaestria(150)).toBe(2);
    expect(nivelDaMaestria(449)).toBe(2);
    expect(nivelDaMaestria(2000)).toBe(5);
    expect(barraDaMaestria(300)).toEqual({ nivel: 2, noNivel: 150, doNivel: 300, faltam: 150 });
    expect(barraDaMaestria(5000).faltam).toBeNull();
    expect(maestriaParaEvoluir(2)).toBe(1);
    expect(maestriaParaEvoluir(5)).toBe(4);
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
