import { diarioVazio, inventarioSchema, oficinaVazia } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { lerInventario } from '../../src/application/garagem/reparar-inventario.js';

function inventarioCheio() {
  return {
    pecas: { 'motor:a': 3, 'freios:b': 2 },
    bases: ['audi', 'ferrari'],
    oficina: {
      ...oficinaVazia('2026-12-28'),
      raridades: { 'motor:a': 'epica' },
      cartas: { 'motor:a': 4 },
      fragmentos: 80,
      garantia: { epica: 3, lendaria: 9, mitica: 20, projeto: 2 },
    },
    diario: { ...diarioVazio(), checkIn: { dia: 3, ultimo: '2026-12-28', sequencia: 10 } },
    colecao: { 'carro:x': 1, 'projeto:y': 4 },
  };
}

/** Estraga um pedaço do inventário cheio (`undefined` tira o campo). */
function estragado(caminho: string, valor: unknown) {
  const inventario: unknown = JSON.parse(JSON.stringify(inventarioCheio()));
  const chaves = caminho.split('.');
  let no = inventario as Record<string, unknown>;
  for (const chave of chaves.slice(0, -1)) no = no[chave] as Record<string, unknown>;
  no[chaves.at(-1) ?? ''] = valor;
  return JSON.parse(JSON.stringify(inventario)) as unknown;
}

describe('lerInventario', () => {
  it('não mexe no inventário bom', () => {
    const cheio = inventarioCheio();

    expect(lerInventario(cheio)).toEqual({ inventario: cheio, defeitos: [] });
  });

  it('conserta só o nível estragado e a peça continua com a pessoa', () => {
    const cheio = inventarioCheio();
    const com = (nivel: number) => ({ ...cheio, pecas: { ...cheio.pecas, 'motor:a': nivel } });

    expect(lerInventario(estragado('pecas.motor:a', 99)).inventario).toEqual(com(5));
    expect(lerInventario(estragado('pecas.motor:a', 0)).inventario).toEqual(com(1));
    expect(lerInventario(estragado('pecas.motor:a', 2.7)).inventario).toEqual(com(2));
    expect(lerInventario(estragado('pecas.motor:a', null)).inventario).toEqual(com(1));
  });

  it('um baú estragado sai sozinho, e a vaga estragada fica livre', () => {
    const baus = [
      { tipo: 'dia', dia: '1' },
      { tipo: 'sumiu', dia: '2' },
      { tipo: 'gp' },
      { tipo: 'gp', dia: '4' },
    ];
    const { inventario, defeitos } = lerInventario(estragado('oficina.baus', baus));

    expect(inventario.oficina?.baus).toEqual([baus[0], baus[3]]);
    expect(inventario.oficina?.fragmentos).toBe(80);
    expect(defeitos).toContain('oficina.baus.1.tipo');

    const vaga = { id: 'a', tipo: 'ouro', ganhoEm: 1, abreEm: null };
    const vagas = [vaga, { ...vaga, tipo: '?' }, null, null];
    expect(lerInventario(estragado('diario.vagas', vagas)).inventario.diario?.vagas).toEqual([
      vaga,
      null,
      null,
      null,
    ]);
  });

  it.each([
    ['pecas', 5],
    ['pecas', undefined],
    ['bases', 'audi'],
    ['bases.0', 7],
    ['oficina', 'x'],
    ['oficina.garantia', undefined],
    ['oficina.garantia.epica', -4],
    ['oficina.raridades.motor:a', 'divina'],
    ['oficina.baus', Array.from({ length: 90 }, () => ({ tipo: 'dia', dia: '' }))],
    ['oficina.album', { 0: 'a' }],
    ['diario', []],
    ['diario.vagas', []],
    ['diario.loja', { dia: '1', ofertas: [{ id: 'a' }] }],
    ['diario.checkIn.dia', 40],
    ['colecao', 'x'],
    ['colecao.carro:x', 'um'],
    [`colecao.${'z'.repeat(80)}`, 1],
  ])('com %s estragado, o resto fica igual', (caminho, valor) => {
    const { inventario, defeitos } = lerInventario(estragado(caminho, valor));
    const parte = caminho.split('.')[0] ?? '';
    const sem = (dados: object) => ({ ...dados, [parte]: null });

    expect(defeitos.length).toBeGreaterThan(0);
    expect(inventarioSchema.safeParse(inventario).success).toBe(true);
    expect(sem(inventario)).toEqual(sem(inventarioCheio()));
  });

  it('sem nada para salvar, começa vazio e diz que havia defeito', () => {
    for (const nada of [null, 'x', 3, []]) {
      expect(lerInventario(nada)).toEqual({
        inventario: { pecas: {}, bases: [] },
        defeitos: ['inventario'],
      });
    }
  });

  it('um token estragado volta ao nível 1 e o resto do piloto fica', () => {
    const { inventario, defeitos } = lerInventario({
      pecas: {},
      bases: [],
      piloto: {
        trofeus: 3,
        tokens: { senna: 'x', norris: 2 },
        garantia: { lendaria: 4, mitica: 9 },
      },
    });

    expect(inventario.piloto).toEqual({
      trofeus: 3,
      tokens: { senna: 1, norris: 2 },
      garantia: { lendaria: 4, mitica: 9 },
    });
    expect(defeitos).toEqual(['piloto.tokens.senna']);
  });
});
