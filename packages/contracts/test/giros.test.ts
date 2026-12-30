import { describe, expect, it } from 'vitest';
import {
  CARRO_DO_SENNA,
  COSMETICO_DO_SENNA,
  faltaNoGiro,
  faltaParaOTrofeu,
  girarCaixa,
  inventarioVazio,
  NIVEIS_DE_GIRO,
  oficinaVazia,
  QUANTIDADES_DE_GIRO,
  REGRAS_DOS_GIROS,
  type Raridade,
  valorDaRepetida,
  CARTAS_DO_BAU,
  DADOS_DA_RARIDADE,
} from '../src/index.js';

function sorteador(semente: number) {
  let estado = semente;
  return () => {
    estado = (estado * 1664525 + 1013904223) % 4294967296;
    return estado / 4294967296;
  };
}

const RARAS: Raridade[] = ['epica', 'lendaria', 'mitica'];

describe('giros', () => {
  it('cada giro é um item, e a leva de 50 sai mais barata', () => {
    for (const nivel of NIVEIS_DE_GIRO) {
      const { preco, levas, chances } = REGRAS_DOS_GIROS[nivel];
      expect(Object.values(chances).reduce((soma, chance) => soma + chance, 0)).toBeCloseTo(1);
      expect(levas[1]).toBe(preco);
      expect(levas[50]).toBeLessThan(50 * preco);
      for (const quantos of QUANTIDADES_DE_GIRO) {
        const { abertura } = girarCaixa(inventarioVazio(), { nivel, quantos }, sorteador(3));
        expect(abertura.cartas).toHaveLength(quantos);
        expect(abertura.bau).toBe(`giro-${nivel}`);
      }
    }
  });

  it('quanto mais caro o nível, mais itens raros', () => {
    const raros = NIVEIS_DE_GIRO.map((nivel) => {
      let inventario = inventarioVazio();
      const sortear = sorteador(11);
      let conta = 0;
      for (let leva = 0; leva < 20; leva += 1) {
        const girou = girarCaixa(inventario, { nivel, quantos: 50 }, sortear);
        inventario = girou.inventario;
        conta += girou.abertura.cartas.filter(({ raridade }) => RARAS.includes(raridade)).length;
      }
      return conta;
    });
    expect(raros[1]).toBeGreaterThan((raros[0] ?? 0) * 2);
    expect(raros[2]).toBeGreaterThan((raros[1] ?? 0) * 1.5);
  });

  it('a garantia do nível chega na hora marcada, e a conta recomeça', () => {
    for (const nivel of NIVEIS_DE_GIRO) {
      const { garantia } = REGRAS_DOS_GIROS[nivel];
      let inventario = inventarioVazio();
      for (let vez = 1; vez <= garantia.giros; vez += 1) {
        expect(faltaNoGiro(inventario.oficina, nivel)).toBe(garantia.giros - vez + 1);
        // Azar puro: sempre comum, sem carro.
        const girou = girarCaixa(inventario, { nivel, quantos: 1 }, () => 0.999);
        inventario = girou.inventario;
        const esperada = vez === garantia.giros ? garantia.raridade : 'comum';
        expect(girou.abertura.cartas[0]?.raridade).toBe(esperada);
        expect(girou.abertura.garantida).toBe(vez === garantia.giros ? garantia.raridade : null);
      }
      expect(faltaNoGiro(inventario.oficina, nivel)).toBe(garantia.giros);
    }
  });

  it('500 créditos em giros valem 1 na garantia do Senna, e o segundo é o MP4/5', () => {
    const quase = { epica: 0, lendaria: 0, mitica: 149 };
    let inventario = { ...inventarioVazio(), oficina: { ...oficinaVazia(), garantia: quase } };
    const mitica = () => {
      const girou = girarCaixa(inventario, { nivel: 'diamante', quantos: 10 }, () => 0.999, {
        pronto: () => true,
      });
      inventario = {
        ...girou.inventario,
        oficina: { ...oficinaVazia(), garantia: quase },
      };
      return girou.abertura.cartas.find(({ raridade }) => raridade === 'mitica');
    };
    expect(mitica()).toMatchObject({ id: COSMETICO_DO_SENNA });
    expect(mitica()).toMatchObject({ id: CARRO_DO_SENNA });
  });

  it('10 giros de diamante dão um troféu', () => {
    const um = girarCaixa(inventarioVazio(), { nivel: 'diamante', quantos: 1 }, sorteador(5));
    expect(um.trofeus).toBe(0);
    expect(faltaParaOTrofeu(um.inventario.oficina)).toBe(9);
    const leva = girarCaixa(um.inventario, { nivel: 'diamante', quantos: 50 }, sorteador(5));
    expect(leva.trofeus).toBe(5);
  });

  it('girar para vender não dá lucro', () => {
    const media =
      CARTAS_DO_BAU.reduce(
        (soma, { categoria, peca }) => soma + valorDaRepetida(`${categoria}:${peca.id}`),
        0,
      ) / CARTAS_DO_BAU.length;
    for (const nivel of NIVEIS_DE_GIRO) {
      const { chances, levas } = REGRAS_DOS_GIROS[nivel];
      const copias = Object.entries(chances).reduce(
        (soma, [raridade, chance]) =>
          soma + chance * DADOS_DA_RARIDADE[raridade as Raridade].copias,
        0,
      );
      expect(copias * media).toBeLessThan((levas[50] / 50) * 0.9);
    }
  });
});
