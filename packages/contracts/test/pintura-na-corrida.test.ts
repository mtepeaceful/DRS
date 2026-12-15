import { describe, expect, it } from 'vitest';
import {
  carroDaCorridaSchema,
  carroNaLargadaSchema,
  carroNaTela,
  carroNaTelaSchema,
  carroOficial,
  carroParaCorrida,
  type CarroMontadoDTO,
  circuitoDaCorrida,
  CorridaAoVivo,
  ESTRATEGIA_PADRAO,
  paraLargada,
  REGRAS_DAS_EQUIPES,
} from '../src/index.js';

function existe<T>(valor: T | null | undefined): T {
  if (valor === null || valor === undefined) throw new Error('dados de teste');
  return valor;
}

const SUA = 'sua.ff8000.111114.f2f2f2.x.m.li.ffffff';

const montado: CarroMontadoDTO = {
  versao: 1,
  nome: 'Laranja',
  base: { ano: 2026, equipe: 'mclaren' },
  pecas: {},
  pintura: SUA,
  volante: null,
};

describe('pintura da garagem na corrida', () => {
  it('vai do carro guardado até a tela', () => {
    const corrida = carroParaCorrida('voce', montado, null, ESTRATEGIA_PADRAO);
    expect(corrida?.pintura).toBe(SUA);
    const largada = paraLargada(existe(corrida), 'medio', 'normal');
    expect(largada.pintura).toBe(SUA);
    const tela = carroNaTela(largada, 'mello');
    expect(tela.pintura).toBe(SUA);
    expect(carroNaTelaSchema.parse(tela).pintura).toBe(SUA);
    expect(carroNaLargadaSchema.safeParse(largada).success).toBe(true);
  });

  it('sem pintura (e nos oficiais) o campo nem aparece: vale a cor da equipe', () => {
    const sem = carroParaCorrida('voce', { ...montado, pintura: null }, null, ESTRATEGIA_PADRAO);
    expect(sem && 'pintura' in sem).toBe(false);
    const oficial = paraLargada(
      existe(carroOficial('mclaren', ESTRATEGIA_PADRAO)),
      'medio',
      'normal',
    );
    expect('pintura' in carroNaTela(oficial, null)).toBe(false);
  });

  it('recusa pintura inválida nos contratos', () => {
    const largada = paraLargada(
      existe(carroParaCorrida('voce', montado, null, ESTRATEGIA_PADRAO)),
      'medio',
      'normal',
    );
    expect(carroNaLargadaSchema.safeParse({ ...largada, pintura: '<b>oi</b>' }).success).toBe(
      false,
    );
    expect(
      carroDaCorridaSchema.safeParse({
        id: 'x',
        nome: 'x',
        equipe: 'mclaren',
        atributos: largada.atributos,
        estrategia: ESTRATEGIA_PADRAO,
        pintura: 'sua.quebrada',
      }).success,
    ).toBe(false);
  });

  it('não muda a corrida: mesma semente, mesmo resultado com ou sem pintura', () => {
    const circuito = existe(circuitoDaCorrida('interlagos'));
    const outros = REGRAS_DAS_EQUIPES.slice(1).map((e) =>
      paraLargada(existe(carroOficial(e.id, ESTRATEGIA_PADRAO)), 'medio', 'normal'),
    );
    const meu = paraLargada(
      existe(carroParaCorrida('voce', montado, null, ESTRATEGIA_PADRAO)),
      'medio',
      'normal',
    );
    const semPintura = { ...meu };
    delete semPintura.pintura;
    const correr = (carro: typeof meu) => {
      const corrida = new CorridaAoVivo({
        semente: 5,
        circuito,
        voltas: 10,
        carros: [carro, ...outros],
      });
      corrida.largada();
      corrida.terminar();
      return corrida.historico;
    };
    expect(correr(meu)).toEqual(correr(semPintura));
  });
});
