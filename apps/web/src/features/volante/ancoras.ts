import type { ModeloDaEquipe } from '../garagem/modelos';

/**
 * Onde cada botão fica no volante de cada equipe, visto de frente (os pontos
 * das costas, vistos de trás, mas com a esquerda e a direita do piloto):
 * [-1 esquerda … 1 direita, -1 embaixo … 1 em cima] dentro da caixa do volante.
 * A cena acha a superfície do volante nesse ponto, então o número fica em cima
 * do botão de verdade. Medido nas vistas de frente e de costas de cada volante.
 */
export type Ancora = readonly [number, number];

/** Um botão que aparece mais de uma vez no volante (+1 e +10, as rodinhas dos dois lados) tem uma lista. */
type Ancoras = Partial<Record<string, Ancora | readonly Ancora[]>>;

const MCLAREN: Ancoras = {
  tela: [0, 0.3],
  luzes: [0, 0.86],
  cambio: [0.55, 0.55],
  embreagem: [-0.5, 0.25],
  freio: [-0.27, -0.27],
  diferencial: [0.27, -0.27],
  energia: [0, -0.15],
  ultrapassagem: [-0.51, 0.08],
  radio: [-0.51, 0.72],
  limitador: [0.45, 0.35],
  bebida: [0.51, 0.08],
  neutro: [-0.51, -0.17],
  engate: [0, -0.2],
  'mais-menos': [
    [-0.69, 0.76],
    [0.69, 0.76],
  ],
  curva: [
    [-0.83, 0.6],
    [0.83, 0.6],
    [-0.57, 0.37],
    [0.57, 0.37],
    [-0.65, 0.05],
    [0.63, 0.05],
  ],
  cancelar: [-0.45, 0.35],
  confirmar: [0.51, -0.17],
  marcar: [0.51, 0.72],
  configuraveis: [
    [0.45, -0.42],
    [-0.45, -0.42],
  ],
};

const FERRARI: Ancoras = {
  tela: [0, 0.45],
  luzes: [0, 0.88],
  cambio: [0.6, 0.2],
  embreagem: [-0.5, -0.4],
  freio: [-0.53, -0.2],
  diferencial: [0.53, -0.2],
  energia: [-0.43, 0.23],
  ultrapassagem: [0.48, 0.7],
  radio: [-0.49, 0.57],
  limitador: [0.77, 0.7],
  bebida: [-0.43, 0.4],
  neutro: [-0.72, 0.7],
  engate: [0, -0.15],
  'mais-menos': [
    [0.6, 0.65],
    [0.49, 0.52],
  ],
  parada: [-0.6, 0.65],
  oleo: [0.43, 0.23],
  multifuncao: [0, -0.4],
  estrategia: [0.27, -0.43],
  curva: [
    [-0.88, 0.38],
    [0.84, 0.37],
    [-0.54, 0.26],
    [0.54, 0.27],
  ],
};

const MERCEDES: Ancoras = {
  tela: [0, 0.15],
  luzes: [0, 0.64],
  cambio: [0.6, 0.25],
  embreagem: [-0.6, -0.45],
  freio: [
    [-0.48, -0.53],
    [0.48, -0.53],
  ],
  diferencial: [-0.8, 0.42],
  energia: [0.26, -0.52],
  ultrapassagem: [-0.45, -0.05],
  radio: [-0.53, 0.66],
  limitador: [0.5, 0.46],
  bebida: [0.46, -0.3],
  neutro: [-0.5, 0.46],
  engate: [0, -0.1],
  'mais-menos': [
    [-0.6, 0.6],
    [0.6, 0.6],
  ],
  curva: [
    [0.8, 0.4],
    [-0.47, 0.2],
    [0.47, 0.2],
    [0.55, -0.22],
    [-0.55, -0.22],
  ],
  marcar: [0.45, -0.05],
  parada: [0.73, 0.65],
  estrategia: [-0.26, -0.52],
  multifuncao: [0, -0.5],
  cancelar: [-0.46, -0.3],
  configuraveis: [-0.73, 0.65],
};

const RED_BULL: Ancoras = {
  tela: [0, 0.45],
  luzes: [0, 0.88],
  cambio: [0.62, 0.15],
  embreagem: [-0.55, -0.4],
  freio: [
    [-0.43, -0.07],
    [0.43, -0.07],
  ],
  diferencial: [-0.87, 0.68],
  energia: [-0.3, -0.65],
  ultrapassagem: [0.29, -0.66],
  radio: [0.47, 0.32],
  limitador: [0.69, 0.7],
  bebida: [-0.43, -0.27],
  neutro: [-0.7, 0.7],
  engate: [0, 0.1],
  'mais-menos': [
    [-0.55, 0.58],
    [0.55, 0.58],
  ],
  falha: [-0.47, 0.32],
  pneus: [-0.2, -0.22],
  estrategia: [0.19, -0.22],
  pagina: [0, -0.58],
  re: [0.43, -0.27],
  curva: [
    [0.87, 0.68],
    [-0.58, 0.0],
    [0.58, -0.05],
  ],
  parada: [0.86, 0.48],
};

/** O volante do FW48 (Williams, Alpine e Racing Bulls) e o da Haas, iguais por fora. */
const FW48: Ancoras = {
  tela: [0, 0.45],
  luzes: [0, 0.85],
  cambio: [0.6, 0.3],
  embreagem: [-0.55, -0.3],
  freio: [-0.27, -0.33],
  diferencial: [0.26, -0.33],
  energia: [0, -0.25],
  ultrapassagem: [-0.46, 0.35],
  radio: [-0.53, 0.7],
  limitador: [0.46, 0.35],
  bebida: [0.49, 0.07],
  neutro: [-0.5, -0.2],
  engate: [0, -0.05],
  'mais-menos': [
    [-0.69, 0.8],
    [0.69, 0.8],
  ],
  curva: [
    [-0.84, 0.6],
    [0.84, 0.6],
    [-0.57, 0.37],
    [0.57, 0.37],
    [-0.67, 0.0],
    [0.67, -0.05],
  ],
  cancelar: [-0.47, 0.07],
  confirmar: [0.5, -0.21],
  marcar: [0.53, 0.7],
  configuraveis: [
    [0.45, -0.48],
    [-0.45, -0.48],
  ],
};

const ASTON_MARTIN: Ancoras = {
  tela: [0, 0.35],
  luzes: [0, 0.85],
  cambio: [0.6, 0.25],
  embreagem: [-0.6, -0.45],
  freio: [
    [-0.49, 0.02],
    [0.49, 0.02],
  ],
  diferencial: [0, -0.24],
  energia: [0.5, 0.48],
  ultrapassagem: [-0.5, 0.49],
  radio: [-0.6, 0.67],
  limitador: [0.73, 0.73],
  bebida: [-0.48, 0.25],
  neutro: [-0.73, 0.73],
  engate: [0, -0.15],
  curva: [
    [-0.83, 0.52],
    [0.83, 0.52],
    [-0.61, 0.0],
    [0.61, 0.0],
  ],
  confirmar: [0.6, 0.67],
  'mais-menos': [
    [-0.4, -0.43],
    [0.4, -0.43],
    [-0.49, -0.23],
    [0.49, -0.23],
  ],
  pneus: [-0.12, -0.68],
  estrategia: [-0.27, -0.3],
  multifuncao: [0.26, -0.33],
  configuraveis: [0.49, 0.25],
};

const AUDI: Ancoras = {
  tela: [0, 0.25],
  luzes: [0, 0.82],
  cambio: [0.6, 0.1],
  embreagem: [-0.6, -0.45],
  freio: [0.3, -0.5],
  diferencial: [-0.3, -0.5],
  energia: [-0.46, -0.07],
  ultrapassagem: [0, -0.5],
  radio: [-0.5, 0.42],
  limitador: [0.67, 0.76],
  bebida: [0.46, -0.07],
  neutro: [-0.67, 0.76],
  engate: [0, -0.15],
  'mais-menos': [
    [-0.54, 0.65],
    [0.54, 0.65],
  ],
  confirmar: [-0.46, 0.18],
  parada: [0.46, 0.18],
  configuraveis: [0.5, 0.42],
};

const CADILLAC: Ancoras = {
  tela: [0, 0.3],
  luzes: [0, 0.78],
  cambio: [0.65, 0.2],
  embreagem: [-0.6, -0.45],
  freio: [
    [-0.48, 0.57],
    [0.48, 0.57],
  ],
  diferencial: [
    [-0.82, 0.35],
    [0.82, 0.35],
  ],
  energia: [0.25, -0.45],
  ultrapassagem: [0.42, -0.12],
  radio: [0.45, 0.36],
  limitador: [0.72, 0.69],
  bebida: [-0.46, 0.36],
  neutro: [-0.72, 0.69],
  engate: [0, -0.05],
  'mais-menos': [
    [-0.6, 0.7],
    [0.6, 0.7],
  ],
  parada: [0.45, 0.13],
  confirmar: [-0.42, -0.12],
  multifuncao: [-0.25, -0.45],
  estrategia: [0, -0.45],
  curva: [
    [-0.67, -0.12],
    [0.65, -0.12],
    [-0.58, 0.25],
    [0.58, 0.25],
  ],
  configuraveis: [
    [-0.45, 0.13],
    [-0.45, -0.35],
    [0.45, -0.35],
  ],
};

export const ANCORAS: Record<ModeloDaEquipe, Ancoras> = {
  mcl40: MCLAREN,
  sf26: FERRARI,
  w17: MERCEDES,
  rb22: RED_BULL,
  fw48: FW48,
  a526: FW48,
  vcarb03: FW48,
  vf26: FW48,
  amr26: ASTON_MARTIN,
  r26: AUDI,
  mac26: CADILLAC,
};

/** Todas as posições de um botão no volante de um modelo (nenhuma se ele não tiver). */
export function ancorasDe(modelo: ModeloDaEquipe, id: string): readonly Ancora[] {
  const ancora = ANCORAS[modelo][id];
  if (!ancora) {
    return [];
  }
  return typeof ancora[0] === 'number' ? [ancora as Ancora] : (ancora as readonly Ancora[]);
}

/** A chave de cada pino: o id na primeira posição, id~1, id~2… nas outras. */
export function chaveDoPino(id: string, indice: number) {
  return indice === 0 ? id : `${id}~${indice}`;
}
