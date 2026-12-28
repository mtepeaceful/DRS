import { IDS_DOS_CIRCUITOS } from '@drs/contracts';
import { describe, expect, it, vi } from 'vitest';
import { CENARIOS } from '../src/features/corrida/ao-vivo/cenario';
import { criarAmbiente, type QuadroVisual } from '../src/features/corrida/primeira-pessoa/ambiente';
import {
  type AjustesPorCircuito,
  type Condicao,
  perfilVisualDe,
} from '../src/features/corrida/primeira-pessoa/perfil';
import { EFEITOS_POR_CIRCUITO } from '../src/features/corrida/primeira-pessoa/perfil/efeitos';
import { SUPERFICIE_POR_CIRCUITO } from '../src/features/corrida/primeira-pessoa/perfil/superficie';
import { comAjustes } from '../src/features/corrida/primeira-pessoa/perfil/juntar';

const condicao = (id: string, resto: Partial<Condicao> = {}): Condicao => ({
  id,
  hora: CENARIOS[id]?.hora ?? 'dia',
  chuva: false,
  marca: CENARIOS[id]?.marca ?? 'campo',
  fotos: true,
  ...resto,
});

/** Todo número do perfil, com o caminho dele. */
function numeros(o: object, caminho = ''): [string, number][] {
  return Object.entries(o).flatMap(([k, v]): [string, number][] =>
    typeof v === 'number'
      ? [[`${caminho}${k}`, v]]
      : typeof v === 'object' && v !== null
        ? numeros(v as object, `${caminho}${k}.`)
        : [],
  );
}

describe('perfil visual por circuito', () => {
  it('todo circuito tem um perfil inteiro, no seco e na chuva', () => {
    for (const id of IDS_DOS_CIRCUITOS)
      for (const chuva of [false, true]) {
        const perfil = perfilVisualDe(condicao(id, { chuva }));
        for (const [nome, valor] of numeros(perfil))
          expect(Number.isFinite(valor), `${id} ${nome}`).toBe(true);
        const { comeca, cheia } = perfil.superficie.pocas;
        expect(comeca, id).toBeLessThan(cheia);
        // Asfalto de verdade devolve de 5% a 12% da luz: fora disso a pista fica preta ou cinza-claro.
        expect(perfil.superficie.refletancia, id).toBeGreaterThanOrEqual(0.05);
        expect(perfil.superficie.refletancia, id).toBeLessThanOrEqual(0.12);
        if (chuva) expect(perfil.atmosfera.ceu, id).toBe('tempestade');
      }
  });

  it('o acerto da superfície só cita circuito que existe', () => {
    for (const id of Object.keys(SUPERFICIE_POR_CIRCUITO)) expect(IDS_DOS_CIRCUITOS).toContain(id);
  });

  it('o acerto dos efeitos só cita circuito que existe', () => {
    for (const id of Object.keys(EFEITOS_POR_CIRCUITO)) expect(IDS_DOS_CIRCUITOS).toContain(id);
  });

  it('o brilho só liga à noite e só pega o que é mais claro que o branco', () => {
    for (const id of IDS_DOS_CIRCUITOS) {
      const { brilho } = perfilVisualDe(condicao(id)).efeitos;
      expect(brilho.ligado, id).toBe(CENARIOS[id]?.hora === 'noite');
      expect(brilho.limiar, id).toBeGreaterThan(1);
    }
  });

  it('o carro levanta poeira no deserto, e não na floresta', () => {
    const poeira = (id: string) => perfilVisualDe(condicao(id)).efeitos.poeiraNoRastro;
    expect(poeira('bahrain')).toBeGreaterThan(0.5);
    expect(poeira('spa')).toBe(0);
  });

  it('o céu forçado leva o acerto de cor junto, e os níveis leves ficam no neutro', () => {
    expect(perfilVisualDe(condicao('monza'), 'entardecer').efeitos.acerto).toBe('dourado');
    expect(perfilVisualDe(condicao('monza', { fotos: false })).efeitos.acerto).toBe('neutro');
  });

  it('o acerto do circuito muda só o que pede, e a chuva ganha do resto', () => {
    const fabrica = { a: 1, grupo: { b: 2, c: 3 } };
    const ajustes: AjustesPorCircuito<typeof fabrica> = {
      spa: { grupo: { b: 20 }, chuva: { a: 9 }, noite: { a: 5 } },
    };
    expect(comAjustes(fabrica, ajustes, condicao('spa', { hora: 'dia' }))).toEqual({
      a: 1,
      grupo: { b: 20, c: 3 },
    });
    const denoite = condicao('spa', { hora: 'noite' });
    expect(comAjustes(fabrica, ajustes, denoite).a).toBe(5);
    expect(comAjustes(fabrica, ajustes, { ...denoite, chuva: true }).a).toBe(9);
    expect(comAjustes(fabrica, ajustes, condicao('monza'))).toBe(fabrica);
    expect(fabrica).toEqual({ a: 1, grupo: { b: 2, c: 3 } });
  });
});

describe('ambiente da pista', () => {
  const quadro = {} as QuadroVisual;

  it('anima na ordem de registro, cada parte na fase dela', () => {
    const ambiente = criarAmbiente();
    const vistos: string[] = [];
    ambiente.registrar({ nome: 'ceu', animar: () => vistos.push('ceu') });
    ambiente.registrar({ nome: 'lente', fase: 'camera', animar: () => vistos.push('lente') });
    ambiente.registrar({ nome: 'pista', animar: () => vistos.push('pista') });
    ambiente.animar('mundo', quadro);
    expect(vistos).toEqual(['ceu', 'pista']);
    ambiente.animar('camera', quadro);
    expect(vistos).toEqual(['ceu', 'pista', 'lente']);
    expect(() => ambiente.registrar({ nome: 'ceu' })).toThrow('já existe');
  });

  it('na troca de pista solta cada recurso uma vez e para de animar', () => {
    const ambiente = criarAmbiente();
    const ordem: string[] = [];
    const animar = vi.fn();
    ambiente.registrar({ nome: 'a', animar, limpar: () => ordem.push('a') });
    ambiente.registrar({ nome: 'b', limpar: () => ordem.push('b') });
    const fica = ambiente.guardar({ dispose: vi.fn() });
    const trocado = ambiente.guardar({ dispose: vi.fn() });
    ambiente.soltar(trocado);
    ambiente.limpar();
    ambiente.limpar();
    expect(ordem).toEqual(['b', 'a']);
    expect(fica.dispose).toHaveBeenCalledTimes(1);
    expect(trocado.dispose).toHaveBeenCalledTimes(1);
    ambiente.animar('mundo', quadro);
    expect(animar).not.toHaveBeenCalled();
    // Um arquivo que ainda baixava chega depois: é solto na hora.
    const atrasado = ambiente.guardar({ dispose: vi.fn() });
    expect(atrasado.dispose).toHaveBeenCalledTimes(1);
  });
});
