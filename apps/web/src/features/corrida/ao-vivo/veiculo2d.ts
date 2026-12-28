import { type VehicleSpec, VEICULO_PADRAO, VEICULOS } from '@drs/contracts';
import { modeloDoCarro } from '../../garagem/modelos';
import { type Paleta, paletaDoCarro } from '../../garagem/paleta';
import { veiculoDoModelo } from '../../garagem/veiculos-do-site';

/**
 * As medidas do 2D, tiradas da mesma ficha do 3D (VehicleSpec). O F1 dá a
 * escala: 44 no desenho, 18 unidades numa pista de 40. Os outros veículos ficam
 * do tamanho deles perto dele.
 */

/** O carro no desenho → no mundo da pista. */
export const ESCALA_DO_CARRO = 0.41;

const F1 = VEICULOS[VEICULO_PADRAO].dimensoes;
/** Unidades do desenho por metro. */
export const DESENHO_POR_METRO = 44 / F1.comprimento;
/** Centro a centro em fila: o carro maior (o seu) tem ~22,3 de comprimento no mundo. */
const FILA_DO_F1 = 23;
/** O carro maior visto de cima, com a folga dos pneus (no mundo). */
const LARGURA_DO_F1 = 8.4;

/** Caixa de uma roda na foto de cima, de 0 a 1: [x0, x1, y0, y1], com a frente em x = 1. */
export type CaixaDaRoda = readonly [x0: number, x1: number, y0: number, y1: number];

/** O espaço que o carro ocupa na pista (no mundo): a caixa de colisão do 2D. */
export interface Porte {
  comprimento: number;
  largura: number;
}

export interface Medidas2d {
  /** Comprimento e largura no desenho, antes da escala. */
  comprimento: number;
  largura: number;
  /** Metade do entre-eixos (m): o chassi aponta da roda de trás para a da frente. */
  meioEntreEixos: number;
  /** Dianteira direita e esquerda, traseira direita e esquerda (a ordem das fotos). */
  rodas: readonly CaixaDaRoda[];
  porte: Porte;
}

const PRONTAS = new WeakMap<VehicleSpec, Medidas2d>();

export function medidas2d(spec: VehicleSpec): Medidas2d {
  let medidas = PRONTAS.get(spec);
  if (!medidas) {
    const { comprimento, largura, entreEixos, frente } = spec.dimensoes;
    const tras = comprimento - frente;
    const { dianteira, traseira } = spec.rodas;
    medidas = {
      comprimento: comprimento * DESENHO_POR_METRO,
      largura: largura * DESENHO_POR_METRO,
      meioEntreEixos: entreEixos / 2,
      rodas: [dianteira, traseira].flatMap((roda) =>
        [1, -1].map((lado): CaixaDaRoda => [
          (roda.x - roda.raio + tras) / comprimento,
          (roda.x + roda.raio + tras) / comprimento,
          (lado * roda.z - roda.largura / 2) / largura + 0.5,
          (lado * roda.z + roda.largura / 2) / largura + 0.5,
        ]),
      ),
      porte: {
        comprimento: (FILA_DO_F1 * comprimento) / F1.comprimento,
        largura: (LARGURA_DO_F1 * largura) / F1.largura,
      },
    };
    PRONTAS.set(spec, medidas);
  }
  return medidas;
}

/** O porte que serve para todos os carros da prova: o do maior deles. */
export function porteDaProva(carros: readonly { veiculo?: VehicleSpec | undefined }[]): Porte {
  const portes = carros.map(({ veiculo }) => medidas2d(veiculo ?? VEICULOS[VEICULO_PADRAO]).porte);
  if (!portes.length) return medidas2d(VEICULOS[VEICULO_PADRAO]).porte;
  return {
    comprimento: Math.max(...portes.map((porte) => porte.comprimento)),
    largura: Math.max(...portes.map((porte) => porte.largura)),
  };
}

/** Quanto a câmera do 2D chega mais perto: um kart na distância da F1 seria um pontinho. */
export const aproximacaoDaProva = (carros: Parameters<typeof porteDaProva>[0]) =>
  Math.sqrt(FILA_DO_F1 / porteDaProva(carros).comprimento);

/** A ficha e as cores de um carro da corrida: as mesmas que ele tem na garagem. */
export function veiculoDaCorrida(carro: {
  equipe: string;
  pintura?: string | null | undefined;
  veiculo?: string | null | undefined;
}): {
  veiculo: VehicleSpec;
  paleta: Paleta;
} {
  return { veiculo: veiculoDoModelo(modeloDoCarro(carro)), paleta: paletaDoCarro(carro) };
}
