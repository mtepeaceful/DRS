import type { Ponto3 } from '@drs/contracts';
import { veiculoDoModelo } from '../veiculos-do-site';

/**
 * O centro do capacete nos 11 carros de 2026, medido em cada modelo: encostado
 * no apoio de cabeça e com o alto do capacete abaixo da entrada de ar. Os
 * outros veículos dizem o seu na ficha (`piloto.cabeca`).
 */
const CABECAS: Record<string, Ponto3> = {
  mcl40: [0.23, 0.88, 0],
  sf26: [0.31, 0.87, 0],
  w17: [0.21, 0.86, 0],
  rb22: [0.29, 0.86, 0],
  fw48: [0.4, 0.88, 0],
  a526: [0.4, 0.88, 0],
  vcarb03: [0.4, 0.88, 0],
  vf26: [0.4, 0.88, 0],
  amr26: [0.22, 0.86, 0],
  r26: [0.21, 0.87, 0],
  mac26: [0.21, 0.86, 0],
};

export function lugarDaCabeca(modelo: string): Ponto3 {
  return CABECAS[modelo] ?? veiculoDoModelo(modelo).piloto?.cabeca ?? [0.3, 0.87, 0];
}

/** Cockpits mais estreitos que os ombros: o piloto entra encolhido, como no carro de verdade. */
const APERTADOS: Record<string, number> = { mp44: 0.87, mp45: 0.76 };

/** A largura dos ombros neste carro (1 é a normal). */
export const larguraDosOmbros = (modelo: string) => APERTADOS[modelo] ?? 1;
