import { COSMETICOS, type DecalqueDTO, decalquesSchema, MAXIMO_DE_DECALQUES } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { temArte } from '../src/features/garagem/arte-dos-decalques';
import { doOutroLado, naCaixa, projetar, type Vetor } from '../src/features/garagem/projecao';
import { tintaDoCarro } from '../src/features/garagem/sua-pintura';
import { TINTA_TRIBUTO, TINTAS } from '../src/features/garagem/tintas';
import { comecarEdicao, editarVisual } from '../src/features/personalizar/edicao';

const LADO: Pick<DecalqueDTO, 'ponto' | 'normal' | 'tamanho' | 'giro'> = {
  ponto: [-0.5, 0.45, 0.7],
  normal: [0, 0, 1],
  tamanho: 1,
  giro: 0,
};

function perto(recebido: Vetor, esperado: Vetor) {
  recebido.forEach((valor, i) => expect(valor).toBeCloseTo(esperado[i] ?? NaN, 5));
}

describe('o adesivo na carroceria', () => {
  it('fica centrado no ponto, com o tamanho pedido e a proporção do desenho', () => {
    const caixa = projetar(LADO, 2);
    perto(naCaixa(caixa, [-0.5, 0.45, 0.7]), [0, 0, 0]);
    // Visto da direita do carro, o bico (+x) está à direita.
    perto(naCaixa(caixa, [0, 0.45, 0.7]), [0.5, 0, 0]);
    perto(naCaixa(caixa, [-0.5, 0.7, 0.7]), [0, 0.5, 0]);
  });

  it('do outro lado o texto não sai espelhado', () => {
    const caixa = projetar(doOutroLado(LADO), 2);
    // Visto da esquerda, a direita de quem olha é a traseira (−x).
    perto(naCaixa(caixa, [-1, 0.45, -0.7]), [0.5, 0, 0]);
  });

  it('gira sem mudar de lugar', () => {
    const caixa = projetar({ ...LADO, giro: 90 }, 1);
    perto(naCaixa(caixa, [-0.5, 0.45, 0.7]), [0, 0, 0]);
    perto(naCaixa(caixa, [-0.5, 0.95, 0.7]), [0.5, 0, 0]);
  });

  it('de cima, o adesivo se lê da frente do carro', () => {
    const caixa = projetar({ ...LADO, ponto: [1.5, 0.5, 0], normal: [0, 1, 0] }, 1);
    perto(naCaixa(caixa, [1, 0.5, 0]), [0, 0.5, 0]);
  });
});

describe('o catálogo e os desenhos', () => {
  it('todo adesivo do catálogo tem desenho', () => {
    for (const { id, classe } of COSMETICOS) {
      if (classe === 'decalque') expect(temArte(id.replace('decalque:', '')), id).toBe(true);
    }
    expect(temArte('numero-12')).toBe(true);
    expect(temArte('inventado')).toBe(false);
  });

  it('as pinturas do catálogo são as da garagem, com a do Senna', () => {
    const doCatalogo = COSMETICOS.filter(({ classe }) => classe === 'pintura').map(({ id }) =>
      id.replace('pintura:', ''),
    );
    expect(doCatalogo.sort()).toEqual([...TINTAS, TINTA_TRIBUTO].map(({ id }) => id).sort());
  });
});

describe('a pintura ganha no baú serve em qualquer carro', () => {
  it('no carro dela fica igual; nos outros, vira carro liso com o mesmo desenho', () => {
    for (const tinta of [...TINTAS, TINTA_TRIBUTO]) {
      expect(tintaDoCarro(tinta.id, tinta.modelo)).toBe(tinta);
      const outra = tintaDoCarro(tinta.id, tinta.modelo === 'rb22' ? 'fw48' : 'rb22');
      expect(outra?.lisa, tinta.id).toMatch(/^#[0-9a-f]{6}$/);
      expect(outra?.id).not.toBe(tinta.id);
      expect(outra?.desenho).toEqual(tinta.desenho);
      expect(outra?.cores).toEqual([]);
    }
  });
});

describe('a edição dos adesivos', () => {
  const onde = { ponto: [0, 0.5, 0.6], normal: [0, 0, 1] } as Pick<DecalqueDTO, 'ponto' | 'normal'>;
  const colar = (arte: string) => ({ tipo: 'colar', arte, onde }) as const;

  it('cola pronto para guardar e escolhe o que colou', () => {
    const edicao = editarVisual(comecarEdicao(), colar('oracle'));
    expect(edicao.escolhida).toBe(0);
    expect(decalquesSchema.safeParse(edicao.agora.decalques).success).toBe(true);
    expect(edicao.agora.decalques.camadas[0]?.espelhado).toBe(true);
  });

  it('no meio do carro o adesivo não se repete', () => {
    const edicao = editarVisual(comecarEdicao(), {
      tipo: 'colar',
      arte: 'drs',
      onde: { ponto: [1.5, 0.5, 0.02], normal: [0, 1, 0] },
    });
    expect(edicao.agora.decalques.camadas[0]?.espelhado).toBe(false);
  });

  it('um arrasto inteiro se desfaz de uma vez', () => {
    let edicao = editarVisual(comecarEdicao(), colar('oracle'));
    for (const tamanho of [0.7, 0.8, 0.9]) {
      edicao = editarVisual(edicao, { tipo: 'mexer', mudanca: { tamanho }, gesto: 'a' });
    }
    expect(edicao.agora.decalques.camadas[0]?.tamanho).toBe(0.9);
    edicao = editarVisual(edicao, { tipo: 'desfazer' });
    expect(edicao.agora.decalques.camadas[0]?.tamanho).toBe(0.6);
    edicao = editarVisual(edicao, { tipo: 'refazer' });
    expect(edicao.agora.decalques.camadas[0]?.tamanho).toBe(0.9);
  });

  it('muda a ordem, apaga e respeita o limite', () => {
    let edicao = comecarEdicao();
    for (const arte of ['drs', 'oracle', 'visa']) edicao = editarVisual(edicao, colar(arte));
    edicao = editarVisual(edicao, { tipo: 'mover', de: 2, para: 0 });
    expect(edicao.agora.decalques.camadas.map(({ arte }) => arte)).toEqual([
      'visa',
      'drs',
      'oracle',
    ]);
    edicao = editarVisual(edicao, { tipo: 'apagar' });
    expect(edicao.agora.decalques.camadas.map(({ arte }) => arte)).toEqual(['drs', 'oracle']);
    for (let i = 0; i < 20; i += 1) edicao = editarVisual(edicao, colar('raio'));
    expect(edicao.agora.decalques.camadas).toHaveLength(MAXIMO_DE_DECALQUES);
  });

  it('desfaz a pintura e os adesivos na mesma fila', () => {
    let edicao = editarVisual(comecarEdicao(), { tipo: 'pintar', pintura: 'ferrari-monza-2026' });
    edicao = editarVisual(edicao, colar('oracle'));
    edicao = editarVisual(edicao, { tipo: 'desfazer' });
    expect(edicao.agora.decalques.camadas).toHaveLength(0);
    expect(edicao.agora.pintura).toBe('ferrari-monza-2026');
    expect(editarVisual(edicao, { tipo: 'desfazer' }).agora.pintura).toBeNull();
  });
});
