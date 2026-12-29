import { describe, expect, it } from 'vitest';
import type { InventarioDTO } from '../src/economia.js';
import {
  autovender,
  ESPACO_DO_INVENTARIO,
  espacoDoInventario,
  pecasNosCarros,
  valorDaPeca,
  valorDaRepetida,
  venderItem,
} from '../src/inventario.js';
import { type AberturaDTO, abrirBau, type CartaDePecaDTO } from '../src/oficina.js';
import { oficinaVazia } from '../src/raridade.js';

const ASA = 'asa-dianteira:carga';
const FREIO = 'freios:ventilados';
const NENHUM = new Set<string>();

function com(cartas: Record<string, number>, resto: Partial<InventarioDTO> = {}): InventarioDTO {
  return {
    pecas: { [ASA]: 1, [FREIO]: 1 },
    bases: [],
    oficina: { ...oficinaVazia(), cartas, ganhas: [FREIO] },
    ...resto,
  };
}

function carta(mudanca: Partial<CartaDePecaDTO> = {}): CartaDePecaDTO {
  return {
    tipo: 'peca',
    categoria: 'asa-dianteira',
    peca: 'carga',
    raridade: 'comum',
    resultado: 'repetida',
    antes: 'comum',
    cartas: 1,
    fragmentos: 0,
    albumNovo: false,
    guardada: null,
    ...mudanca,
  };
}

function abertura(...cartas: AberturaDTO['cartas']): AberturaDTO {
  return { bau: 'comum', garantida: null, cartas };
}

describe('espaço do inventário', () => {
  it('conta as peças e cada repetida, menos a peça que está num carro', () => {
    const inventario = com({ [ASA]: 7, [FREIO]: 3 });
    expect(espacoDoInventario(inventario, NENHUM).usado).toBe(12);
    expect(espacoDoInventario(inventario, new Set([ASA])).usado).toBe(11);
  });

  it('fica cheio com 50', () => {
    expect(ESPACO_DO_INVENTARIO).toBe(50);
    expect(espacoDoInventario(com({ [ASA]: 47 }), NENHUM).cheio).toBe(false);
    expect(espacoDoInventario(com({ [ASA]: 48 }), NENHUM).cheio).toBe(true);
  });

  it('o carro do god mode não tira peça da conta', () => {
    const carro = {
      versao: 1 as const,
      nome: 'Teste',
      base: { ano: 2026 as const, equipe: 'mclaren' },
      pecas: { 'asa-dianteira': 'carga' },
      pintura: null,
      volante: null,
    };
    expect(pecasNosCarros([carro, null]).has(ASA)).toBe(true);
    expect(pecasNosCarros([{ ...carro, godMode: true }]).has(ASA)).toBe(false);
  });
});

describe('venda', () => {
  it('vende só as repetidas pedidas e deixa a peça', () => {
    const venda = venderItem(com({ [ASA]: 7 }), { chave: ASA, repetidas: 4, inteira: false });
    expect(venda?.creditos).toBe(4 * valorDaRepetida(ASA));
    expect(venda?.inventario.oficina?.cartas?.[ASA]).toBe(3);
    expect(venda?.inventario.pecas[ASA]).toBe(1);
  });

  it('a peça inteira leva as repetidas e paga por tudo', () => {
    const inventario = com({ [ASA]: 7 });
    const venda = venderItem(inventario, { chave: ASA, repetidas: 0, inteira: true });
    expect(venda?.creditos).toBe(valorDaPeca(inventario, ASA) + 7 * valorDaRepetida(ASA));
    expect(venda?.inventario.pecas).toEqual({ [FREIO]: 1 });
    expect(venda?.inventario.oficina?.cartas).toEqual({});
  });

  it('a peça de baú vale pouco, mas nunca zero', () => {
    expect(valorDaPeca(com({}), FREIO)).toBe(valorDaRepetida(FREIO));
    expect(valorDaRepetida(FREIO)).toBeGreaterThan(0);
  });

  it('não vende o que a pessoa não tem', () => {
    const inventario = com({ [ASA]: 2 });
    expect(venderItem(inventario, { chave: ASA, repetidas: 3, inteira: false })).toBeNull();
    expect(venderItem(inventario, { chave: ASA, repetidas: 0, inteira: false })).toBeNull();
    expect(venderItem(inventario, { chave: 'motor:x', repetidas: 0, inteira: true })).toBeNull();
  });
});

describe('venda automática', () => {
  const ligada = { raridades: ['comum' as const], guardarDosCarros: true };

  it('desligada, não vende nada', () => {
    const inventario = com({ [ASA]: 1 });
    expect(autovender(inventario, abertura(carta()), NENHUM)).toMatchObject({
      creditos: 0,
      inventario,
    });
  });

  it('vende só as raridades escolhidas e marca a carta', () => {
    const inventario = com({ [ASA]: 3 }, { autovenda: ligada });
    const aberta = abertura(carta(), carta({ raridade: 'rara', cartas: 2 }));
    const venda = autovender(inventario, aberta, NENHUM);
    expect(venda.creditos).toBe(valorDaRepetida(ASA));
    expect(venda.inventario.oficina?.cartas?.[ASA]).toBe(2);
    expect(venda.abertura.cartas[0]).toMatchObject({ vendida: valorDaRepetida(ASA) });
    expect(venda.abertura.cartas[1]).not.toHaveProperty('vendida');
  });

  it('guarda as repetidas das peças dos carros, se a pessoa quiser', () => {
    const nosCarros = new Set([ASA]);
    const guarda = com({ [ASA]: 1 }, { autovenda: ligada });
    const vende = com({ [ASA]: 1 }, { autovenda: { ...ligada, guardarDosCarros: false } });
    expect(autovender(guarda, abertura(carta()), nosCarros).creditos).toBe(0);
    expect(autovender(vende, abertura(carta()), nosCarros).creditos).toBe(valorDaRepetida(ASA));
  });

  it('a peça inédita e a que ficou mais forte ficam; a que já passou pela mão sai', () => {
    const inventario = com({}, { autovenda: ligada });
    const nova = carta({ peca: 'ventilados', categoria: 'freios', resultado: 'nova', cartas: 0 });
    const subiu = carta({ resultado: 'subiu', cartas: 0 });
    const ficam = abertura({ ...nova, albumNovo: true }, subiu);
    expect(autovender(inventario, ficam, NENHUM).inventario).toEqual(inventario);
    expect(autovender(inventario, abertura(nova), NENHUM).inventario.pecas).toEqual({ [ASA]: 1 });
  });

  it('com tudo ligado, abrir baús sem parar não enche o inventário nem gera peça negativa', () => {
    let semente = 7;
    const sortear = () => (semente = (semente * 48271) % 2147483647) / 2147483647;
    let inventario: InventarioDTO = {
      pecas: {},
      bases: [],
      autovenda: { raridades: ['comum', 'rara', 'epica'], guardarDosCarros: false },
    };
    for (let vez = 0; vez < 60; vez += 1) {
      const aberto = abrirBau(inventario, 'comum', sortear);
      inventario = autovender(aberto.inventario, aberto.abertura, NENHUM).inventario;
      for (const quantas of Object.values(inventario.oficina?.cartas ?? {})) {
        expect(quantas).toBeGreaterThanOrEqual(0);
      }
    }
    expect(espacoDoInventario(inventario, NENHUM).cheio).toBe(false);
  });
});
