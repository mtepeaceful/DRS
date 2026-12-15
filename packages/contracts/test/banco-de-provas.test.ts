import { describe, expect, it } from 'vitest';
import {
  bancoDeProvas,
  CIRCUITOS_DA_CORRIDA,
  type EfeitoMedido,
  montagemPadrao,
  PROVA_COMPLETA,
  PROVA_RAPIDA,
  provarCarro,
  tipoDaPista,
  veredicto,
} from '../src/index.js';

/**
 * Peças que o banco de provas já acusa no motor de hoje (prova completa: 24
 * pistas × 8 sementes, a mesma tabela de docs/banco-de-provas.md). A
 * lista só pode encolher: a tarefa 9 (peças com mecânica concreta) tem de
 * zerá-la. Peça nova dominante ou inútil derruba o teste.
 */
const PROBLEMAS_CONHECIDOS = [
  'suspensao-traseira/dura: dominante',
  'freios/pincas: dominante',
  'freios/brake-by-wire: dominante',
  'bateria/recarga: inutil',
  'diferencial/aberto: inutil',
  'diferencial/travado: inutil',
];

const neutro: EfeitoMedido = {
  segundos: { reta: 0, mista: 0, travada: 0 },
  posicoes: 0,
  quebra: 0,
  desgaste: 0,
  bateria: 0,
  clipping: 0,
};

describe('banco de provas', () => {
  it('separa as pistas em reta, mista e travada', () => {
    const tipo = (id: string) =>
      tipoDaPista(
        CIRCUITOS_DA_CORRIDA.find((c) => c.id === id) as (typeof CIRCUITOS_DA_CORRIDA)[number],
      );
    expect(tipo('monza')).toBe('reta');
    expect(tipo('monaco')).toBe('travada');
    expect(tipo('interlagos')).toBe('mista');
    expect(new Set(PROVA_RAPIDA.circuitos.map(tipoDaPista)).size).toBe(3);
  });

  it('a mesma prova dá sempre o mesmo resultado', () => {
    const carro = { equipe: 'mercedes', montagem: montagemPadrao() };
    const opcoes = { ...PROVA_RAPIDA, sementes: [11, 23] };
    expect(provarCarro(carro, opcoes)).toEqual(provarCarro(carro, opcoes));
  });

  it('o veredicto: inútil, dominante e com troca', () => {
    expect(veredicto(neutro)).toBe('inutil');
    expect(veredicto({ ...neutro, segundos: { reta: -0.1, mista: -0.1, travada: -0.1 } })).toBe(
      'dominante',
    );
    expect(
      veredicto({ ...neutro, segundos: { reta: -0.1, mista: -0.1, travada: -0.1 }, quebra: 3 }),
    ).toBe('ok');
    expect(veredicto({ ...neutro, segundos: { reta: -0.2, mista: 0, travada: 0.2 } })).toBe('ok');
    expect(veredicto({ ...neutro, quebra: -4 })).toBe('ok');
  });

  it('cada peça é medida na pista e nenhuma peça nova é dominante ou inútil', () => {
    const linhas = bancoDeProvas(PROVA_COMPLETA);
    const peca = (id: string) => linhas.find((l) => `${l.categoria}/${l.peca}` === id);

    // Trocas claras que o motor de hoje já mostra.
    const arrasto = peca('asa-traseira/arrasto')?.efeito.segundos;
    expect(arrasto?.reta).toBeLessThan(0);
    expect(arrasto?.travada).toBeGreaterThan(0);
    const carga = peca('asa-traseira/carga')?.efeito.segundos;
    expect(carga?.travada).toBeLessThan(0);
    expect(carga?.reta).toBeGreaterThan(0);
    expect(peca('motor/evolucao')?.efeito.segundos.reta).toBeLessThan(-0.1);

    // Peças de aparência (pneus) ficam de fora.
    expect(linhas.some((l) => l.categoria === 'pneus')).toBe(false);

    const problemas = linhas
      .filter((l) => l.veredicto !== 'ok')
      .map((l) => `${l.categoria}/${l.peca}: ${l.veredicto}`);
    expect(problemas).toEqual(PROBLEMAS_CONHECIDOS);
  }, 180_000);
});
