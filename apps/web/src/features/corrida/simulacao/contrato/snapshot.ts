/**
 * A foto de todos os carros num instante, num bloco só de números (Float32Array).
 * O bloco é transferido entre as threads, sem cópia, e volta para ser usado de novo.
 *
 * O site não abre com isolamento de origem (COOP/COEP), então SharedArrayBuffer não
 * existe aqui: o bloco transferido dá o mesmo custo, e funciona em todo navegador.
 */
export const CABECALHO = { epoca: 0, segundo: 1, resto: 2, carros: 3 } as const;
export const TAMANHO_DO_CABECALHO = 4;

/** O lugar de cada número dentro do pedaço do carro. */
export const CAMPO = {
  /** Voltas completas (a distância fica em dois números para não perder precisão). */
  volta: 0,
  /** Metros na volta. */
  s: 1,
  /** Metros do meio da pista (+ = esquerda de quem dirige). */
  lateralOffset: 2,
  /** m/s. */
  velocidade: 3,
  velocidadeLateral: 4,
  /** m/s² (freando é negativo; de lado, + = para a esquerda). */
  aceleracao: 5,
  aceleracaoLateral: 6,
  /** Rotação a mais em volta do próprio eixo, no erro (rad, + = para a esquerda). */
  giro: 7,
  throttle: 8,
  brake: 9,
  gear: 10,
  rpm: 11,
  slipRatio: 12,
  /** De 0 a 1. */
  bateria: 13,
  /** De 0 a 1 (passa de 1 com o pneu no fim). */
  desgaste: 14,
  /** °C. */
  temperatura: 15,
  sinais: 16,
  /** km/h, como no velocímetro. */
  speed: 17,
  /** Da frente do carro para onde ele anda, na escorregada da saída (rad, + = bico à esquerda). */
  slipAngle: 18,
} as const;
export const CAMPOS_POR_CARRO = 19;

/** Os sinais ligados do carro (um bit cada). */
export const SINAL = {
  ativo: 1,
  noPit: 2,
  paradoNoBox: 4,
  limitador: 8,
  ersAtivo: 16,
  errando: 32,
  ladoALado: 64,
  foraDaCorrida: 128,
} as const;

export const tamanhoDoSnapshot = (carros: number) =>
  TAMANHO_DO_CABECALHO + carros * CAMPOS_POR_CARRO;

export const lugarDoCarro = (carro: number) => TAMANHO_DO_CABECALHO + carro * CAMPOS_POR_CARRO;

export function escreverCabecalho(bloco: Float32Array, epoca: number, t: number, carros: number) {
  const segundo = Math.floor(t);
  bloco[CABECALHO.epoca] = epoca;
  bloco[CABECALHO.segundo] = segundo;
  bloco[CABECALHO.resto] = t - segundo;
  bloco[CABECALHO.carros] = carros;
}

export const relogioDoSnapshot = (bloco: Float32Array) =>
  (bloco[CABECALHO.segundo] ?? 0) + (bloco[CABECALHO.resto] ?? 0);

/** O carro lido de um snapshot (ou misturado entre dois). */
export interface CarroNaSimulacao {
  /** Metros desde a largada (a linha de chegada é o zero; no grid, negativo). */
  distancia: number;
  /** Metros na volta. */
  s: number;
  lateralOffset: number;
  velocidade: number;
  /** km/h no velocímetro: o mesmo número no 2D, no 3D e na telemetria. */
  speed: number;
  velocidadeLateral: number;
  aceleracao: number;
  aceleracaoLateral: number;
  giro: number;
  throttle: number;
  brake: number;
  gear: number;
  rpm: number;
  slipRatio: number;
  slipAngle: number;
  bateria: number;
  desgaste: number;
  temperatura: number;
  ersAtivo: boolean;
  ativo: boolean;
  noPit: boolean;
  paradoNoBox: boolean;
  limitador: boolean;
  errando: boolean;
  ladoALado: boolean;
}
