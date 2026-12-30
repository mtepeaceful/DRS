import { describe, expect, it } from 'vitest';
import {
  ESTILOS_DE_ACERTO,
  montagemDoEstilo,
  AJUSTES_MAXIMOS,
  ajustesDe,
  carroDentroDaRegra,
  completarVagas,
  garagemDoUsuarioSchema,
  garagemVazia,
  ATRIBUTOS_DO_CARRO,
  atributosDoCarro,
  bloqueioDaPeca,
  carroMontadoSchema,
  fichaDoCarro,
  IDS_DAS_CATEGORIAS,
  LIMITE_DE_CARROS,
  montagemAleatoria,
  montagemLivre,
  montagemMaxima,
  montagemPadrao,
  montagemValida,
  notaGeral,
  orcamento,
  PESOS_DA_NOTA,
  pecasDeLinksAntigos,
  REGRAS_DAS_CATEGORIAS,
  regraDaEquipe,
  TETO_DE_GASTOS,
} from '../src/index.js';

function equipe(id: string) {
  const regra = regraDaEquipe(id);

  if (!regra) {
    throw new Error(id);
  }

  return regra;
}

const carroValido = {
  versao: 1,
  nome: 'Rossa veloz',
  base: { ano: 2026, equipe: 'ferrari' },
  pecas: { pneus: 'macio', freios: 'pincas' },
  pintura: null,
  volante: 'mclaren',
};

describe('Regras da garagem', () => {
  it('cada categoria tem regras, ids únicos e começa por uma peça grátis de nível 1', () => {
    expect(REGRAS_DAS_CATEGORIAS.map((item) => item.id)).toEqual([...IDS_DAS_CATEGORIAS]);

    for (const { pecas } of REGRAS_DAS_CATEGORIAS) {
      expect(new Set(pecas.map((peca) => peca.id)).size).toBe(pecas.length);
      expect(pecas[0]).toMatchObject({ nivel: 1, custo: 0, efeito: {} });
    }
  });

  it('toda peça que ganha em algo custa dinheiro ou perde em outro atributo', () => {
    for (const { pecas } of REGRAS_DAS_CATEGORIAS) {
      for (const peca of pecas.slice(1)) {
        const valores = Object.values(peca.efeito);
        // Peça sem efeito (a faixa do pneu, só visual) não conta.
        const soGanha = valores.length > 0 && valores.every((valor) => valor > 0);

        expect(soGanha && peca.custo === 0, peca.id).toBe(false);
      }
    }
  });

  it('os pesos da nota somam 1 e cobrem os seis atributos', () => {
    const soma = ATRIBUTOS_DO_CARRO.reduce((total, id) => total + PESOS_DA_NOTA[id], 0);

    expect(ATRIBUTOS_DO_CARRO).toHaveLength(6);
    expect(soma).toBeCloseTo(1);
  });

  it('a montagem padrão é grátis, e a nota sobe com o nível da equipe', () => {
    expect(orcamento(montagemPadrao())).toEqual({
      teto: TETO_DE_GASTOS,
      gasto: 0,
      sobra: TETO_DE_GASTOS,
    });

    const cadillac = notaGeral(atributosDoCarro(equipe('cadillac'), montagemPadrao()));
    const williams = notaGeral(atributosDoCarro(equipe('williams'), montagemPadrao()));
    const mclaren = notaGeral(atributosDoCarro(equipe('mclaren'), montagemPadrao()));

    expect(cadillac).toBeLessThan(williams);
    expect(williams).toBeLessThan(mclaren);
  });

  it('explica por que a peça não entra, sem texto', () => {
    const motorDeFabrica = REGRAS_DAS_CATEGORIAS.find((item) => item.id === 'motor')?.pecas.find(
      (peca) => peca.id === 'evolucao',
    );
    if (!motorDeFabrica) throw new Error('motor');

    expect(bloqueioDaPeca(equipe('mclaren'), montagemPadrao(), 'motor', motorDeFabrica)).toEqual({
      tipo: 'motor-proprio',
    });
    const asaDeTopo = REGRAS_DAS_CATEGORIAS[0]?.pecas.find((peca) => peca.id === 'evolucao');
    if (!asaDeTopo) throw new Error('asa');
    expect(
      bloqueioDaPeca(equipe('cadillac'), montagemPadrao(), 'asa-dianteira', asaDeTopo),
    ).toEqual({ tipo: 'tecnologia', nivel: 3 });
    expect(bloqueioDaPeca(equipe('audi'), montagemPadrao(), 'motor', motorDeFabrica)).toBeNull();
  });

  it('peças desconhecidas, bloqueadas ou acima do teto voltam para a padrão', () => {
    const montagem = montagemValida(equipe('cadillac'), {
      'asa-dianteira': 'evolucao',
      freios: 'inventado',
      pneus: 'macio',
      categoria: 'qualquer',
    });

    expect(montagem['asa-dianteira']).toBe('padrao');
    expect(montagem.freios).toBe('padrao');
    expect(montagem.pneus).toBe('macio');
    expect(Object.keys(montagem)).toEqual([...IDS_DAS_CATEGORIAS]);
  });

  it('converte peças de links antigos', () => {
    expect(pecasDeLinksAntigos({ suspensao: 'macia', motor: 'mapa' })).toMatchObject({
      'suspensao-dianteira': 'macia',
      ecu: 'agressivo',
    });
    expect(pecasDeLinksAntigos({ suspensao: 'pull-rod' })).toMatchObject({
      'suspensao-traseira': 'pull-rod',
    });
  });
});

describe('Carro montado', () => {
  it('aceita um carro no formato da versão 1', () => {
    expect(carroMontadoSchema.parse(carroValido)).toEqual(carroValido);
    expect(LIMITE_DE_CARROS).toBe(36);
  });

  it('recusa versão, ano ou nome fora do formato', () => {
    expect(carroMontadoSchema.safeParse({ ...carroValido, versao: 2 }).success).toBe(false);
    expect(
      carroMontadoSchema.safeParse({ ...carroValido, base: { ano: 1988, equipe: 'mclaren' } })
        .success,
    ).toBe(false);
    expect(carroMontadoSchema.safeParse({ ...carroValido, nome: '  ' }).success).toBe(false);
    expect(carroMontadoSchema.safeParse({ ...carroValido, nome: 'x'.repeat(31) }).success).toBe(
      false,
    );
  });

  it('a ficha confere o carro com as regras e calcula a nota', () => {
    const ficha = fichaDoCarro(carroMontadoSchema.parse(carroValido));

    expect(ficha?.montagem.pneus).toBe('macio');
    expect(ficha?.montagem.freios).toBe('pincas');
    expect(ficha?.nota).toBe(
      notaGeral(ficha?.atributos ?? atributosDoCarro(equipe('ferrari'), montagemPadrao())),
    );

    expect(
      fichaDoCarro({ ...carroValido, base: { ano: 2026, equipe: 'inventada' } } as never),
    ).toBeNull();
  });

  it('um carro que tenta passar do teto perde as peças que não cabem', () => {
    const ficha = fichaDoCarro({
      ...carroValido,
      pecas: {
        'asa-dianteira': 'evolucao',
        'asa-traseira': 'evolucao',
        assoalho: 'borda',
        freios: 'pincas',
      },
    } as never);

    expect(ficha && orcamento(ficha.montagem).sobra).toBeGreaterThanOrEqual(0);
    expect(ficha?.montagem.freios).toBe('padrao');
  });
});

describe('carroDentroDaRegra e garagemDoUsuarioSchema', () => {
  const carro = {
    versao: 1 as const,
    nome: 'Meu carro',
    base: { ano: 2026 as const, equipe: 'ferrari' },
    pecas: { 'asa-dianteira': 'carga' },
    pintura: null,
    volante: null,
  };

  it('aceita um carro dentro da regra e recusa peça bloqueada ou inventada', () => {
    expect(carroDentroDaRegra(carro)).toBe(true);
    expect(carroDentroDaRegra({ ...carro, pecas: { 'asa-dianteira': 'foguete' } })).toBe(false);
    expect(carroDentroDaRegra({ ...carro, pecas: { inventada: 'x' } })).toBe(false);
    expect(carroDentroDaRegra({ ...carro, base: { ano: 2026, equipe: 'nenhuma' } })).toBe(false);
  });

  it('exige uma vaga ocupada para o carro exposto', () => {
    expect(garagemDoUsuarioSchema.safeParse({ vagas: [carro, null], exposto: 0 }).success).toBe(
      true,
    );
    expect(garagemDoUsuarioSchema.safeParse({ vagas: [carro, null], exposto: 1 }).success).toBe(
      false,
    );
    expect(garagemDoUsuarioSchema.safeParse({ vagas: [carro], exposto: 1 }).success).toBe(false);
    expect(
      garagemDoUsuarioSchema.safeParse({
        vagas: Array(LIMITE_DE_CARROS + 1).fill(null),
        exposto: null,
      }).success,
    ).toBe(false);
    expect(garagemVazia()).toEqual({
      vagas: Array(LIMITE_DE_CARROS).fill(null),
      exposto: null,
    });
  });

  it('a garagem guardada quando o limite era 12 abre com 36 vagas, sem perder carro', () => {
    const doze = Array.from({ length: 12 }, (_, vaga) => ({ ...carro, nome: `Carro ${vaga + 1}` }));
    const antiga = garagemDoUsuarioSchema.parse({ vagas: doze, exposto: 11 });

    expect(completarVagas(antiga)).toEqual({
      vagas: [...doze, ...Array(24).fill(null)],
      exposto: 11,
    });
  });

  it('completa com vagas livres a garagem guardada quando o limite era 2', () => {
    const antiga = garagemDoUsuarioSchema.parse({ vagas: [carro, null], exposto: 0 });

    expect(completarVagas(antiga)).toEqual({
      vagas: [carro, ...Array(LIMITE_DE_CARROS - 1).fill(null)],
      exposto: 0,
    });
  });
});

describe('acerto pronto', () => {
  it('fica dentro das regras e do teto, e o "melhor nota" acha o máximo da busca completa', () => {
    for (const id of ['mercedes', 'audi', 'cadillac']) {
      for (const estilo of ESTILOS_DE_ACERTO) {
        const montagem = montagemDoEstilo(equipe(id), estilo);
        expect(montagemValida(equipe(id), montagem)).toEqual(montagem);
      }
    }
    // Máximos da busca completa dentro do teto: Mercedes 80, Audi 77 (base 73 e 70).
    expect(
      notaGeral(atributosDoCarro(equipe('mercedes'), montagemDoEstilo(equipe('mercedes'), 'nota'))),
    ).toBe(80);
    expect(
      notaGeral(atributosDoCarro(equipe('audi'), montagemDoEstilo(equipe('audi'), 'nota'))),
    ).toBe(77);
    const rapida = atributosDoCarro(
      equipe('mercedes'),
      montagemDoEstilo(equipe('mercedes'), 'reta'),
    );
    const travada = atributosDoCarro(
      equipe('mercedes'),
      montagemDoEstilo(equipe('mercedes'), 'curvas'),
    );
    expect(rapida.reta).toBeGreaterThan(travada.reta);
    expect(travada.curva).toBeGreaterThan(rapida.curva);
  });
});

describe('carros guardados antes das rodas', () => {
  it('sem a categoria nova, o carro vale com as rodas padrão', () => {
    const { rodas, ...pecas } = montagemPadrao();
    const carro = {
      versao: 1 as const,
      nome: 'Antigo',
      base: { ano: 2026 as const, equipe: 'mercedes' },
      pecas,
      pintura: null,
      volante: null,
    };

    expect(rodas).toBe('padrao');
    expect(carroDentroDaRegra(carro)).toBe(true);
    expect(fichaDoCarro(carro)?.montagem.rodas).toBe('padrao');
  });
});

describe('god mode', () => {
  const haas = equipe('haas');

  it('a montagem máxima passa do teto e da tecnologia e tem nota maior que a padrão', () => {
    const maxima = montagemMaxima();

    expect(orcamento(maxima).sobra).toBeLessThan(0);
    expect(montagemValida(haas, maxima)).not.toEqual(maxima);
    expect(notaGeral(atributosDoCarro(haas, maxima))).toBeGreaterThan(
      notaGeral(atributosDoCarro(haas, montagemPadrao())),
    );
  });

  it('o carro máximo do god mode passa o melhor carro dentro da regra, em qualquer equipe', () => {
    const pecas = (lista: string) =>
      Object.fromEntries(IDS_DAS_CATEGORIAS.map((id, i) => [id, lista.split(',')[i] ?? '']));
    const carro = (equipe: string, montagem: Record<string, string>, godMode?: true) => ({
      versao: 1 as const,
      nome: 'Teste',
      base: { ano: 2026 as const, equipe },
      pecas: montagem,
      pintura: null,
      volante: null,
      ...(godMode ? { godMode } : {}),
    });
    // A melhor Mercedes dentro do teto (busca completa): nota 80.
    const melhorMercedes = carro(
      'mercedes',
      pecas(
        'padrao,padrao,canais,padrao,anti-mergulho,pull-rod,ventilados,longas,medio,durabilidade,padrao,economico,baixa,equilibrado,travado,padrao',
      ),
    );

    expect(carroDentroDaRegra(melhorMercedes)).toBe(true);
    expect(fichaDoCarro(melhorMercedes)?.nota).toBe(80);

    for (const equipe of ['audi', 'cadillac', 'mercedes']) {
      // Sem o pneu valendo atributo, o máximo das peças no god mode fica em 85.
      expect(fichaDoCarro(carro(equipe, { ...montagemMaxima() }, true))?.nota).toBe(85);
    }
  });

  it('no god mode cada número vai de 0 a 100 à mão, e o carro máximo dá nota 100', () => {
    const carro = {
      versao: 1 as const,
      nome: 'Tudo no máximo',
      base: { ano: 2026 as const, equipe: 'cadillac' },
      pecas: {
        ...montagemMaxima(),
        ...Object.fromEntries(
          Object.entries(AJUSTES_MAXIMOS).map(([id, valor]) => [`ajuste-${id}`, String(valor)]),
        ),
      },
      pintura: null,
      volante: null,
      godMode: true as const,
    };

    expect(carroMontadoSchema.parse(carro)).toEqual(carro);
    expect(fichaDoCarro(carro)?.nota).toBe(100);
    expect(ajustesDe({ 'ajuste-reta': '250', 'ajuste-curva': '-4', 'ajuste-tracao': 'x' })).toEqual(
      { reta: 100, curva: 0 },
    );
    // Fora do god mode o ajuste não vale e o carro sai da regra.
    expect(carroDentroDaRegra({ ...carro, godMode: undefined })).toBe(false);
    expect(fichaDoCarro({ ...carro, godMode: undefined })?.nota).toBeLessThan(100);
  });

  it('a montagem livre aceita qualquer peça que existe e ignora as desconhecidas', () => {
    const maxima = montagemMaxima();

    expect(montagemLivre({ ...maxima, freios: 'inventado' })).toEqual({
      ...maxima,
      freios: montagemPadrao().freios,
    });
  });

  it('a aleatória só usa peças que existem', () => {
    const sorteada = montagemAleatoria(() => 0.999);

    expect(montagemLivre(sorteada)).toEqual(sorteada);
  });

  it('o carro do god mode conta todas as peças na ficha, mas fica fora da regra', () => {
    const carro = {
      versao: 1 as const,
      nome: 'Sem limite',
      base: { ano: 2026 as const, equipe: 'haas' },
      pecas: { ...montagemMaxima() },
      pintura: null,
      volante: null,
      godMode: true as const,
    };

    expect(carroMontadoSchema.parse(carro)).toEqual(carro);
    expect(fichaDoCarro(carro)?.montagem).toEqual(montagemMaxima());
    expect(fichaDoCarro({ ...carro, godMode: undefined })?.montagem).not.toEqual(montagemMaxima());
    expect(carroDentroDaRegra(carro)).toBe(false);
    expect(carroDentroDaRegra({ ...carro, pecas: {}, godMode: true })).toBe(false);
  });
});
