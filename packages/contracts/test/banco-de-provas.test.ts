import { describe, expect, it } from 'vitest';
import {
  bancoDeProvas,
  medirCompetitividade,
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
 * Peças que o banco de provas já acusa no motor realista (v12) com a base
 * nova (prova completa: 24 pistas × 8 sementes, a mesma tabela de
 * docs/banco-de-provas.md). Com a base 73 a confiabilidade quase não
 * quebra, então as perdas de confiabilidade não pesam. A lista só pode
 * encolher: a tarefa 9 (peças com mecânica concreta) tem de zerá-la.
 */
const PROBLEMAS_CONHECIDOS = [
  'asa-dianteira/carga: dominante',
  'asa-dianteira/evolucao: dominante',
  'asa-traseira/evolucao: dominante',
  'assoalho/canais: dominante',
  'laterais/rebaixo: dominante',
  'suspensao-dianteira/macia: inutil',
  'suspensao-dianteira/pull-rod: dominante',
  'suspensao-dianteira/anti-mergulho: dominante',
  'suspensao-traseira/dura: dominante',
  'suspensao-traseira/pull-rod: dominante',
  'freios/ventilados: inutil',
  'freios/pincas: dominante',
  'freios/brake-by-wire: dominante',
  'cambio/carbono: dominante',
  'motor/evolucao: dominante',
  'bateria/recarga: dominante',
  'ecu/agressivo: dominante',
  'altura/baixa: dominante',
  'balanco-de-freio/frente: inutil',
  'balanco-de-freio/tras: inutil',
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
    // No motor v12 a reta depende também da energia: a asa de carga quase não
    // perde na reta. Ela ainda ganha bem menos lá do que na pista travada.
    expect(carga?.reta).toBeGreaterThan(carga?.travada ?? 0);
    expect(peca('motor/evolucao')?.efeito.segundos.reta).toBeLessThan(-0.1);

    // Peças de aparência (pneus) ficam de fora.
    expect(linhas.some((l) => l.categoria === 'pneus')).toBe(false);

    const problemas = linhas
      .filter((l) => l.veredicto !== 'ok')
      .map((l) => `${l.categoria}/${l.peca}: ${l.veredicto}`);
    expect(problemas).toEqual(PROBLEMAS_CONHECIDOS);
  }, 180_000);

  it('o carro do usuário sem peças: McLaren ~8º–12º, Williams no meio, Cadillac ~18º–20º', () => {
    const [mclaren, williams, cadillac] = medirCompetitividade(
      ['mclaren', 'williams', 'cadillac'],
      PROVA_COMPLETA,
    );
    expect(mclaren?.posicao).toBeGreaterThanOrEqual(8);
    expect(mclaren?.posicao).toBeLessThanOrEqual(12);
    expect(williams?.posicao).toBeGreaterThan(mclaren?.posicao ?? 0);
    expect(williams?.posicao).toBeLessThan(cadillac?.posicao ?? 0);
    expect(cadillac?.posicao).toBeGreaterThanOrEqual(17.5);
    expect(cadillac?.posicao).toBeLessThanOrEqual(20);
  }, 120_000);
});
