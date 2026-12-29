import { describe, expect, it } from 'vitest';
import {
  CARRO_DO_SENNA,
  abrirBau,
  aproveitaCartas,
  atributosComEvolucoes,
  bonusDoToken,
  CARTAS_DO_BAU,
  CHANCES_DA_ROLETA,
  conjuntosDaMontagem,
  contarNoEvento,
  diarioVazio,
  equipeDaPeca,
  EVENTOS,
  eventoDaSemana,
  eventoDeAgora,
  fichaDoCarro,
  girarRoleta,
  type InventarioDTO,
  inventarioSchema,
  inventarioVazio,
  oficinaVazia,
  painelDiario,
  pecasParaTrocar,
  pegarPremioDoEvento,
  pilotoDe,
  pilotoNovo,
  podeUsarVisual,
  prontosParaPegar,
  TOKENS,
  trocarCartas,
  visualDoPerfil,
} from '../src/index.js';

const SEGUNDA = Date.parse('2026-12-28T15:00:00.000Z');

function comCartas(cartas: Record<string, number>, pecas: Record<string, number>): InventarioDTO {
  return { ...inventarioVazio(), pecas, oficina: { ...oficinaVazia(), cartas } };
}

describe('bônus de equipe', () => {
  it('toda peça paga tem uma equipe', () => {
    for (const { categoria, peca } of CARTAS_DO_BAU) {
      expect(equipeDaPeca(categoria, peca.id), `${categoria}:${peca.id}`).not.toBeNull();
    }
  });

  it('soma +2 com 3 peças e +4 com 5, e conta o que falta', () => {
    const tres = { 'asa-dianteira': 'carga', 'asa-traseira': 'carga', assoalho: 'canais' };
    const [conjunto] = conjuntosDaMontagem(tres);
    expect(conjunto).toMatchObject({ equipe: 'mclaren', pecas: 3, bonus: 2 });
    expect(conjunto?.proximo).toEqual({ pecas: 5, bonus: 4 });

    const cinco = { ...tres, cambio: 'carbono', rodas: 'rigidas' };
    expect(conjuntosDaMontagem(cinco)[0]).toMatchObject({ pecas: 5, bonus: 4, proximo: null });
    expect(conjuntosDaMontagem({})).toEqual([]);
  });

  it('entra nos números do carro de quem tem conta', () => {
    const ficha = fichaDoCarro({
      nome: 'Teste',
      base: { ano: 2026, equipe: 'mclaren' },
      pecas: { 'asa-dianteira': 'carga', 'asa-traseira': 'carga', assoalho: 'canais' },
    } as never);
    if (!ficha) throw new Error('ficha');
    const com = atributosComEvolucoes(ficha.atributos, ficha.montagem, inventarioVazio());
    expect(com.curva).toBeGreaterThan(ficha.atributos.curva);
    expect(com.reta).toBe(ficha.atributos.reta);
  });
});

describe('baú diamante', () => {
  it('traz 15 cartas, a primeira lendária, e vale 5 na garantia', () => {
    const { inventario, abertura } = abrirBau(inventarioVazio(), 'diamante', () => 0.99);
    expect(abertura.cartas).toHaveLength(15);
    expect(abertura.cartas[0]?.raridade).toBe('lendaria');
    expect(inventario.oficina?.garantia).toMatchObject({ epica: 0, lendaria: 0, mitica: 5 });
  });

  it.each([
    ['diamante', 30, 60],
    ['comum', 150, 300],
  ] as const)('baú %s: a mítica sai no %iº e o MP4/5 do Senna no %iº', (bau, mitica, premio) => {
    let inventario = inventarioVazio();
    const miticas: number[] = [];
    let ganhou = 0;
    for (let vez = 1; vez <= premio; vez += 1) {
      const aberto = abrirBau(inventario, bau, () => 0.99, CARRO_DO_SENNA);
      inventario = aberto.inventario;
      if (aberto.abertura.cartas.some(({ raridade }) => raridade === 'mitica')) miticas.push(vez);
      if (!ganhou && inventario.colecao?.[CARRO_DO_SENNA]) ganhou = vez;
    }
    expect(miticas).toEqual([mitica, premio]);
    expect(ganhou).toBe(premio);
  });
});

describe('tokens de piloto', () => {
  it('as chances somam 1 e toda raridade tem token', () => {
    const chances = Object.entries(CHANCES_DA_ROLETA);
    expect(chances.reduce((soma, [, chance]) => soma + chance, 0)).toBeCloseTo(1);
    for (const [raridade] of chances) {
      expect(TOKENS.some((token) => token.raridade === raridade)).toBe(true);
    }
  });

  it('gira com um troféu, sobe o nível do repetido e depois vira fragmentos', () => {
    let piloto = { ...pilotoNovo(), trofeus: 4 };
    const resultados: string[] = [];
    for (let vez = 0; vez < 4; vez += 1) {
      const girou = girarRoleta(piloto, () => 0.999);
      if (!girou) throw new Error('sem troféu');
      piloto = girou.piloto as typeof piloto;
      resultados.push(girou.giro.resultado);
      expect(girou.giro.fragmentos > 0).toBe(girou.giro.resultado === 'repetido');
    }
    expect(resultados).toEqual(['novo', 'subiu', 'subiu', 'repetido']);
    expect(piloto.trofeus).toBe(0);
    expect(girarRoleta(piloto, () => 0)).toBeNull();
  });

  it('o Senna sai em 0,001% dos giros, sem garantia, e os outros acima dele', () => {
    const giro = (valor: number) => {
      const girou = girarRoleta({ ...pilotoNovo(), trofeus: 500 }, () => valor);
      return TOKENS.find(({ id }) => id === girou?.giro.token)?.raridade;
    };
    expect(CHANCES_DA_ROLETA.mitica).toBe(0.00001);
    expect(giro(0.0000099)).toBe('mitica');
    expect(giro(0.0000101)).toBe('lendaria');
    expect(giro(0.0051)).toBe('epica');
    expect(giro(0.06)).toBe('rara');
    expect(giro(0.3)).toBe('comum');
    // Nem 1.000 giros seguidos sem sorte trazem um especial.
    let piloto = { ...pilotoNovo(), trofeus: 1000 };
    while (piloto.trofeus > 0) piloto = girarRoleta(piloto, () => 0.9)?.piloto as typeof piloto;
    expect(piloto.tokens.senna).toBeUndefined();
  });

  it('todo mundo tem o Novato, que não sai na roleta', () => {
    expect(pilotoDe({ piloto: { trofeus: 0, tokens: {} } }).tokens).toEqual({ novato: 1 });
    expect(bonusDoToken(pilotoNovo(), false)).toEqual({ reta: 1 });
    const sorteados = Array.from(
      { length: 200 },
      (_, k) => girarRoleta({ ...pilotoNovo(), trofeus: 1 }, () => 0.25 + k * 0.00374)?.giro.token,
    );
    expect(sorteados).not.toContain('novato');
  });

  it('o Senna vale sempre, e mais na chuva', () => {
    const piloto = { ...pilotoNovo(), tokens: { senna: 2, norris: 1 }, emUso: 'senna' };
    expect(bonusDoToken(piloto, false)).toEqual({ curva: 7 });
    expect(bonusDoToken(piloto, true)).toEqual({ curva: 11 });
    expect(bonusDoToken({ ...piloto, emUso: 'norris' }, false)).toEqual({ reta: 3 });
    expect(bonusDoToken({ ...piloto, emUso: 'hamilton' }, true)).toEqual({});
    expect(bonusDoToken(undefined, true)).toEqual({});
  });
});

describe('evento da semana', () => {
  it('cada semana seguida tem outro tema', () => {
    const semanas = ['2026-12-14', '2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11'];
    expect(new Set(semanas.map((semana) => eventoDaSemana(semana).id)).size).toBe(EVENTOS.length);
  });

  it('soma as corridas, paga um prêmio por meta e zera na outra semana', () => {
    const { conta, metas } = eventoDaSemana('2026-12-28');
    let diario = contarNoEvento(diarioVazio(), { [conta]: metas[0] - 1, nada: 9 }, SEGUNDA);
    expect(pegarPremioDoEvento(diario, SEGUNDA)).toBeNull();

    diario = contarNoEvento(diario, { [conta]: 1 }, SEGUNDA);
    const pego = pegarPremioDoEvento(diario, SEGUNDA);
    expect(pego?.premio).toEqual({ tipo: 'fragmentos', quantos: 60 });
    expect(pego && pegarPremioDoEvento(pego.diario, SEGUNDA)).toBeNull();

    const outra = SEGUNDA + 7 * 24 * 60 * 60 * 1000;
    expect(eventoDeAgora(pego?.diario, outra)).toMatchObject({ feito: 0, pegos: 0 });
  });

  it('o prêmio pronto entra na conta do menu', () => {
    const momento = { usuario: 'u', agora: SEGUNDA };
    const { conta, metas } = eventoDaSemana('2026-12-28');
    const antes = painelDiario(inventarioVazio(), {}, momento);
    const diario = contarNoEvento(diarioVazio(), { [conta]: metas[0] }, SEGUNDA);
    const depois = painelDiario({ ...inventarioVazio(), diario }, {}, momento);
    expect(depois.evento.pronto).toBe(true);
    expect(prontosParaPegar(depois)).toBe(prontosParaPegar(antes) + 1);
    expect(depois.evento.terminaEm).toBeGreaterThan(SEGUNDA);
  });
});

describe('títulos e bordas', () => {
  it('sem escolha, mostra o melhor do nível', () => {
    expect(visualDoPerfil(inventarioVazio(), 1)).toEqual({ titulo: 'novato', borda: 'simples' });
    expect(visualDoPerfil(inventarioVazio(), 17)).toEqual({ titulo: 'estrela', borda: 'ouro' });
  });

  it('só libera o que o nível ou o feito já deu', () => {
    const vazio = inventarioVazio();
    expect(podeUsarVisual({ titulo: 'lenda', borda: 'simples' }, 29, vazio)).toBe(false);
    expect(podeUsarVisual({ titulo: 'lenda', borda: 'diamante' }, 30, vazio)).toBe(true);
    expect(podeUsarVisual({ titulo: 'novato', borda: 'senna' }, 99, vazio)).toBe(false);
    const comSenna = { ...vazio, colecao: { 'pintura:tributo-senna': 1 } };
    expect(podeUsarVisual({ titulo: 'novato', borda: 'senna' }, 1, comSenna)).toBe(true);
    const comToken = { ...vazio, piloto: { ...pilotoNovo(), tokens: { senna: 1 } } };
    expect(podeUsarVisual({ titulo: 'rei-da-chuva', borda: 'simples' }, 1, comToken)).toBe(true);
  });
});

describe('troca entre amigos', () => {
  const da = 'motor:evolucao';
  const recebe = 'freios:pincas';

  it('troca 5 por 5 e a peça que faltava entra com a primeira carta', () => {
    const antes = comCartas({ [da]: 7 }, { [da]: 2 });
    const depois = trocarCartas(antes, { da, recebe });
    expect(depois?.oficina?.cartas).toEqual({ [da]: 2, [recebe]: 4 });
    expect(depois?.pecas[recebe]).toBe(1);
    expect(depois?.oficina?.ganhas).toContain(recebe);
    expect(inventarioSchema.safeParse(depois).success).toBe(true);
  });

  it('recusa sem cartas, com a mesma peça ou com peça no nível máximo', () => {
    expect(trocarCartas(comCartas({ [da]: 4 }, { [da]: 1 }), { da, recebe })).toBeNull();
    expect(trocarCartas(comCartas({ [da]: 9 }, { [da]: 1 }), { da, recebe: da })).toBeNull();
    const cheia = comCartas({ [da]: 9 }, { [da]: 1, [recebe]: 5 });
    expect(aproveitaCartas(cheia, recebe)).toBe(false);
    expect(trocarCartas(cheia, { da, recebe })).toBeNull();
    expect(trocarCartas(comCartas({ [da]: 9 }, {}), { da, recebe: 'x:y' })).toBeNull();
  });

  it('só oferece peças com cartas bastantes', () => {
    expect(pecasParaTrocar(comCartas({ [da]: 5, [recebe]: 4, 'x:y': 9 }, {}))).toEqual([da]);
  });
});
