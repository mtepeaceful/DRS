import type {
  AncoraDeDecalque,
  CameraDoVeiculo,
  DimensoesDoVeiculo,
  Ponto3,
  RodaDoVeiculo,
  SlotDeDecalque,
  VehicleSpec,
} from './veiculos.js';

/**
 * As fichas dos carros de F1 que só saem em baú: o MP4/4 do Senna, os carros de
 * 2019 a 2025 e o grid inteiro de 2013. As medidas saem do próprio modelo 3D
 * (o teste veiculos.test.ts confere), com o carro centrado como os de 2026.
 */
export const VEICULOS_DA_COLECAO_IDS = [
  'senna-mp4-4',
  'historico-a523',
  'historico-amr23',
  'historico-rb19',
  'historico-mcl39',
  'historico-mcl35m',
  'historico-sf90',
  'historico-rb9',
  'historico-f138',
  'historico-w04',
  'historico-mp4-28',
  'historico-e21',
  'historico-fw35',
  'historico-vjm06',
  'historico-c32',
  'historico-str8',
  'historico-ct03',
  'historico-mr02',
] as const;
export type VeiculoDaColecao = (typeof VEICULOS_DA_COLECAO_IDS)[number];

const VITRINE = { fov: 35, alvo: [0, 0.45, 0], distancia: 9, minima: 2.2, maxima: 13 } as const;
const LIVRE = { fov: 58, distancia: 7.5, minima: 3.2, alturaDoAlvo: 0.75 };

const CAMERA_COM_HALO: CameraDoVeiculo = {
  showroom: VITRINE,
  corrida: {
    cockpit: { pos: [0.32, 0.84, 0], olha: [10, 0.56, 0], fov: 60 },
    halo: { pos: [0.3, 1.04, 0], olha: [10, 0.74, 0], fov: 58 },
    tcam: { pos: [-0.45, 1.42, 0], olha: [12, 0.7, 0], fov: 50 },
    chase: { pos: [-5.6, 1.25, 0], olha: [6, 0.55, 0], fov: 40 },
    livre: LIVRE,
  },
};

const CAMERA_2013: CameraDoVeiculo = {
  showroom: { ...VITRINE, distancia: 8.4 },
  corrida: {
    cockpit: { pos: [0.36, 0.82, 0], olha: [10, 0.52, 0], fov: 60 },
    tcam: { pos: [-0.4, 1.32, 0], olha: [12, 0.6, 0], fov: 50 },
    chase: { pos: [-5.3, 1.2, 0], olha: [6, 0.5, 0], fov: 40 },
    livre: LIVRE,
  },
};

const CAMERA_ANOS_80: CameraDoVeiculo = {
  showroom: { ...VITRINE, alvo: [0.1, 0.38, 0], distancia: 7.6 },
  corrida: {
    cockpit: { pos: [0.46, 0.76, 0], olha: [10, 0.4, 0], fov: 62 },
    tcam: { pos: [-0.1, 1.15, 0], olha: [12, 0.45, 0], fov: 50 },
    chase: { pos: [-4.9, 1.15, 0], olha: [6, 0.45, 0], fov: 40 },
    livre: { ...LIVRE, distancia: 6.8, alturaDoAlvo: 0.6 },
  },
};

type LugarDeDecalque = Exclude<SlotDeDecalque, 'front_panel' | 'rear_bumper'>;

/** O maior adesivo de cada lugar e se ele existe dos dois lados: iguais em todos. */
const LUGARES: Record<LugarDeDecalque, Pick<AncoraDeDecalque, 'tamanhoMaximo' | 'espelhado'>> = {
  nose: { tamanhoMaximo: 0.35, espelhado: false },
  front_wing: { tamanhoMaximo: 0.35, espelhado: true },
  sidepod: { tamanhoMaximo: 0.7, espelhado: true },
  engine_cover: { tamanhoMaximo: 0.5, espelhado: true },
  rear_wing: { tamanhoMaximo: 0.3, espelhado: true },
};

interface Medidas {
  dimensoes: DimensoesDoVeiculo;
  dianteira: RodaDoVeiculo;
  traseira: RodaDoVeiculo;
  /** O centro do capacete: todos vêm com o banco vazio. */
  cabeca: Ponto3;
  camera: CameraDoVeiculo;
  /** O ponto e a direção da carroceria em cada lugar de adesivo. */
  ancoras: Record<LugarDeDecalque, readonly [ponto: Ponto3, normal: Ponto3]>;
}

function colecao(
  id: VeiculoDaColecao,
  nome: VehicleSpec['nome'],
  { dimensoes, dianteira, traseira, cabeca, camera, ancoras }: Medidas,
): VehicleSpec {
  return {
    id,
    categoria: 'F1',
    nome,
    pronto: true,
    dimensoes,
    rodas: { dianteira, traseira },
    piloto: { cabeca },
    camera,
    ancorasDeDecalque: (Object.keys(LUGARES) as LugarDeDecalque[]).map((slot) => {
      const [ponto, normal] = ancoras[slot];
      return { slot, ponto, normal, ...LUGARES[slot] };
    }),
  };
}

export const VEICULOS_DA_COLECAO: Record<VeiculoDaColecao, VehicleSpec> = {
  'senna-mp4-4': colecao(
    'senna-mp4-4',
    { pt: 'McLaren MP4/4 do Senna', en: 'Senna’s McLaren MP4/4' },
    {
      dimensoes: { comprimento: 4.4, largura: 2.17, altura: 0.99, entreEixos: 2.875, frente: 2.47 },
      dianteira: { x: 1.5375, z: 0.91, raio: 0.315, largura: 0.35 },
      traseira: { x: -1.3375, z: 0.82, raio: 0.316, largura: 0.46 },
      cabeca: [0.36, 0.79, 0],
      camera: CAMERA_ANOS_80,
      ancoras: {
        nose: [
          [1.59, 0.41, 0],
          [0.21, 0.98, 0],
        ],
        front_wing: [
          [2.32, 0.13, 0.55],
          [-0.05, 1, 0],
        ],
        sidepod: [
          [-0.4, 0.35, 0.66],
          [-0.05, 0.04, 1],
        ],
        engine_cover: [
          [-0.43, 0.6, 0.11],
          [-0.07, 0.61, 0.79],
        ],
        rear_wing: [
          [-1.78, 0.75, 0.5],
          [-0.03, 0.03, 1],
        ],
      },
    },
  ),
  'historico-a523': colecao(
    'historico-a523',
    { pt: 'Alpine A523', en: 'Alpine A523' },
    {
      dimensoes: { comprimento: 5.56, largura: 2.08, altura: 1.23, entreEixos: 3.5, frente: 3.2 },
      dianteira: { x: 1.85, z: 0.83, raio: 0.368, largura: 0.41 },
      traseira: { x: -1.65, z: 0.79, raio: 0.37, largura: 0.45 },
      cabeca: [0.34, 0.89, 0],
      camera: CAMERA_COM_HALO,
      ancoras: {
        nose: [
          [1.9, 0.66, 0],
          [0.23, 0.97, 0.02],
        ],
        front_wing: [
          [2.95, 0.23, 0.55],
          [0.02, 1, 0.01],
        ],
        sidepod: [
          [-0.2, 0.35, 0.69],
          [0.04, -0.05, 1],
        ],
        engine_cover: [
          [-0.96, 0.76, 0.1],
          [-0.06, 0.07, 1],
        ],
        rear_wing: [
          [-2.22, 0.85, 0.62],
          [0.12, 0.02, 0.99],
        ],
      },
    },
  ),
  'historico-amr23': colecao(
    'historico-amr23',
    { pt: 'Aston Martin AMR23', en: 'Aston Martin AMR23' },
    {
      dimensoes: { comprimento: 5.48, largura: 2.07, altura: 1.23, entreEixos: 3.5, frente: 3.12 },
      dianteira: { x: 1.85, z: 0.82, raio: 0.371, largura: 0.4 },
      traseira: { x: -1.65, z: 0.79, raio: 0.378, largura: 0.45 },
      cabeca: [0.34, 0.89, 0],
      camera: CAMERA_COM_HALO,
      ancoras: {
        nose: [
          [1.91, 0.66, 0],
          [0.18, 0.98, 0.01],
        ],
        front_wing: [
          [2.87, 0.29, 0.45],
          [0.02, 1, 0.02],
        ],
        sidepod: [
          [-0.2, 0.35, 0.7],
          [-0.06, 0.02, 1],
        ],
        engine_cover: [
          [-1.15, 0.76, 0.09],
          [-0.07, 0.05, 1],
        ],
        rear_wing: [
          [-2.22, 0.85, 0.62],
          [-0.1, -0.13, 0.99],
        ],
      },
    },
  ),
  'historico-rb19': colecao(
    'historico-rb19',
    { pt: 'Red Bull RB19', en: 'Red Bull RB19' },
    {
      dimensoes: { comprimento: 5.47, largura: 2.03, altura: 1.18, entreEixos: 3.5, frente: 3.12 },
      dianteira: { x: 1.85, z: 0.8, raio: 0.364, largura: 0.38 },
      traseira: { x: -1.65, z: 0.78, raio: 0.372, largura: 0.44 },
      cabeca: [0.34, 0.84, 0],
      camera: CAMERA_COM_HALO,
      ancoras: {
        nose: [
          [1.9, 0.58, 0],
          [0.23, 0.97, 0.03],
        ],
        front_wing: [
          [2.87, 0.25, 0.55],
          [0.03, 1, 0.03],
        ],
        sidepod: [
          [0, 0.45, 0.7],
          [0.05, -0.02, 1],
        ],
        engine_cover: [
          [-0.96, 0.76, 0.1],
          [-0.06, 0.07, 1],
        ],
        rear_wing: [
          [-2.2, 0.85, 0.61],
          [-0.02, 0.13, 0.99],
        ],
      },
    },
  ),
  'historico-mcl39': colecao(
    'historico-mcl39',
    { pt: 'McLaren MCL39', en: 'McLaren MCL39' },
    {
      dimensoes: { comprimento: 5.43, largura: 2.09, altura: 1.12, entreEixos: 3.57, frente: 3.04 },
      dianteira: { x: 1.885, z: 0.79, raio: 0.358, largura: 0.33 },
      traseira: { x: -1.685, z: 0.8, raio: 0.353, largura: 0.4 },
      cabeca: [0.34, 0.84, 0],
      camera: CAMERA_COM_HALO,
      ancoras: {
        nose: [
          [2.08, 0.53, 0],
          [0.21, 0.98, -0.07],
        ],
        front_wing: [
          [2.89, 0.15, 0.55],
          [0, 1, 0.03],
        ],
        sidepod: [
          [-0.2, 0.35, 0.74],
          [0.01, -0.2, 0.98],
        ],
        engine_cover: [
          [-0.79, 0.6, 0.35],
          [-0.31, -0.17, 0.94],
        ],
        rear_wing: [
          [-2.23, 0.75, 0.54],
          [-0.03, -0.51, 0.86],
        ],
      },
    },
  ),
  'historico-mcl35m': colecao(
    'historico-mcl35m',
    { pt: 'McLaren MCL35M', en: 'McLaren MCL35M' },
    {
      dimensoes: { comprimento: 5.53, largura: 1.99, altura: 1.16, entreEixos: 3.6, frente: 3.09 },
      dianteira: { x: 1.9, z: 0.8, raio: 0.318, largura: 0.37 },
      traseira: { x: -1.7, z: 0.77, raio: 0.325, largura: 0.45 },
      cabeca: [0.36, 0.86, 0],
      camera: CAMERA_COM_HALO,
      ancoras: {
        nose: [
          [1.95, 0.52, 0],
          [0.3, 0.95, 0.08],
        ],
        front_wing: [
          [2.84, 0.14, 0.55],
          [-0.03, 1, -0.07],
        ],
        sidepod: [
          [-0.2, 0.35, 0.55],
          [0.05, 0.01, 1],
        ],
        engine_cover: [
          [-1.2, 0.6, 0.35],
          [-0.1, 0.31, 0.95],
        ],
        rear_wing: [
          [-2.28, 0.75, 0.5],
          [0.04, 0, 1],
        ],
      },
    },
  ),
  'historico-sf90': colecao(
    'historico-sf90',
    { pt: 'Ferrari SF90', en: 'Ferrari SF90' },
    {
      dimensoes: { comprimento: 5.6, largura: 2.01, altura: 1.12, entreEixos: 3.65, frente: 3.13 },
      dianteira: { x: 1.925, z: 0.81, raio: 0.304, largura: 0.38 },
      traseira: { x: -1.725, z: 0.79, raio: 0.302, largura: 0.39 },
      cabeca: [0.42, 0.87, 0],
      camera: CAMERA_COM_HALO,
      ancoras: {
        nose: [
          [1.98, 0.59, 0],
          [0.28, 0.96, -0.01],
        ],
        front_wing: [
          [2.98, 0.13, 0.55],
          [-0.08, 1, 0.02],
        ],
        sidepod: [
          [0, 0.35, 0.6],
          [-0.04, -0.02, 1],
        ],
        engine_cover: [
          [-1.23, 0.76, 0.02],
          [0, 0, 1],
        ],
        rear_wing: [
          [-2.33, 0.75, 0.52],
          [0, 0, 1],
        ],
      },
    },
  ),
  'historico-rb9': colecao(
    'historico-rb9',
    { pt: 'Red Bull RB9', en: 'Red Bull RB9' },
    {
      dimensoes: { comprimento: 5.11, largura: 1.81, altura: 1.09, entreEixos: 3.3, frente: 2.84 },
      dianteira: { x: 1.75, z: 0.69, raio: 0.348, largura: 0.26 },
      traseira: { x: -1.55, z: 0.69, raio: 0.367, largura: 0.34 },
      cabeca: [0.33, 0.8, 0],
      camera: CAMERA_2013,
      ancoras: {
        nose: [
          [1.8, 0.64, 0],
          [0.01, 1, 0],
        ],
        front_wing: [
          [2.69, 0.11, 0.55],
          [-0.09, 1, -0.02],
        ],
        sidepod: [
          [0, 0.45, 0.67],
          [-0.03, 0.02, 1],
        ],
        engine_cover: [
          [-1.05, 0.6, 0.09],
          [-0.17, 0.12, 0.98],
        ],
        rear_wing: [
          [-2.12, 0.75, 0.37],
          [0.01, -0.04, 1],
        ],
      },
    },
  ),
  'historico-f138': colecao(
    'historico-f138',
    { pt: 'Ferrari F138', en: 'Ferrari F138' },
    {
      dimensoes: { comprimento: 5.11, largura: 1.84, altura: 1.12, entreEixos: 3.3, frente: 2.7 },
      dianteira: { x: 1.75, z: 0.69, raio: 0.347, largura: 0.26 },
      traseira: { x: -1.55, z: 0.69, raio: 0.364, largura: 0.34 },
      cabeca: [0.16, 0.82, 0],
      camera: CAMERA_2013,
      ancoras: {
        nose: [
          [1.8, 0.63, 0],
          [0.03, 1, -0.01],
        ],
        front_wing: [
          [2.55, 0.08, 0.55],
          [-0.09, 1, 0.03],
        ],
        sidepod: [
          [0, 0.45, 0.7],
          [-0.1, -0.23, 0.97],
        ],
        engine_cover: [
          [-1.05, 0.68, 0.08],
          [-0.1, 0.19, 0.98],
        ],
        rear_wing: [
          [-2.26, 0.75, 0.39],
          [0, -0.01, 1],
        ],
      },
    },
  ),
  'historico-w04': colecao(
    'historico-w04',
    { pt: 'Mercedes W04', en: 'Mercedes W04' },
    {
      dimensoes: { comprimento: 4.94, largura: 1.8, altura: 1.04, entreEixos: 3.3, frente: 2.77 },
      dianteira: { x: 1.75, z: 0.69, raio: 0.347, largura: 0.26 },
      traseira: { x: -1.55, z: 0.69, raio: 0.367, largura: 0.34 },
      cabeca: [0.3, 0.77, 0],
      camera: CAMERA_2013,
      ancoras: {
        nose: [
          [1.95, 0.59, 0],
          [0.11, 0.99, -0.06],
        ],
        front_wing: [
          [2.62, 0.1, 0.55],
          [-0.01, 1, 0],
        ],
        sidepod: [
          [0, 0.35, 0.69],
          [-0.09, 0.04, 1],
        ],
        engine_cover: [
          [-0.85, 0.76, 0.04],
          [-0.02, 0.09, 1],
        ],
        rear_wing: [
          [-2.01, 0.75, 0.38],
          [0.01, -0.01, 1],
        ],
      },
    },
  ),
  'historico-mp4-28': colecao(
    'historico-mp4-28',
    { pt: 'McLaren MP4-28', en: 'McLaren MP4-28' },
    {
      dimensoes: { comprimento: 5.17, largura: 1.83, altura: 1.09, entreEixos: 3.3, frente: 2.76 },
      dianteira: { x: 1.75, z: 0.69, raio: 0.347, largura: 0.26 },
      traseira: { x: -1.55, z: 0.69, raio: 0.365, largura: 0.34 },
      cabeca: [0.25, 0.81, 0],
      camera: CAMERA_2013,
      ancoras: {
        nose: [
          [1.8, 0.62, 0],
          [0.07, 1, 0],
        ],
        front_wing: [
          [2.61, 0.12, 0.55],
          [0.04, 1, 0.02],
        ],
        sidepod: [
          [-0.2, 0.45, 0.71],
          [0.01, 0.02, 1],
        ],
        engine_cover: [
          [-0.65, 0.76, 0.1],
          [-0.06, 0.16, 0.99],
        ],
        rear_wing: [
          [-2.26, 0.75, 0.38],
          [-0.01, -0.01, 1],
        ],
      },
    },
  ),
  'historico-e21': colecao(
    'historico-e21',
    { pt: 'Lotus E21', en: 'Lotus E21' },
    {
      dimensoes: { comprimento: 5.2, largura: 1.81, altura: 1.07, entreEixos: 3.3, frente: 2.9 },
      dianteira: { x: 1.75, z: 0.69, raio: 0.346, largura: 0.26 },
      traseira: { x: -1.55, z: 0.69, raio: 0.367, largura: 0.34 },
      cabeca: [0.34, 0.79, 0],
      camera: CAMERA_2013,
      ancoras: {
        nose: [
          [1.8, 0.59, 0],
          [0.08, 1, 0],
        ],
        front_wing: [
          [2.75, 0.06, 0.55],
          [-0.03, 1, -0.03],
        ],
        sidepod: [
          [0, 0.35, 0.66],
          [-0.07, -0.15, 0.99],
        ],
        engine_cover: [
          [-1.05, 0.68, 0.05],
          [-0.1, 0.3, 0.95],
        ],
        rear_wing: [
          [-2.15, 0.75, 0.37],
          [-0.02, 0.01, 1],
        ],
      },
    },
  ),
  'historico-fw35': colecao(
    'historico-fw35',
    { pt: 'Williams FW35', en: 'Williams FW35' },
    {
      dimensoes: { comprimento: 4.91, largura: 1.8, altura: 1.04, entreEixos: 3.3, frente: 2.77 },
      dianteira: { x: 1.75, z: 0.69, raio: 0.347, largura: 0.26 },
      traseira: { x: -1.55, z: 0.69, raio: 0.365, largura: 0.34 },
      cabeca: [0.34, 0.79, 0],
      camera: CAMERA_2013,
      ancoras: {
        nose: [
          [1.8, 0.61, 0],
          [0, 1, 0],
        ],
        front_wing: [
          [2.62, 0.1, 0.55],
          [0.02, 1, 0.02],
        ],
        sidepod: [
          [0, 0.45, 0.68],
          [-0.15, 0.17, 0.97],
        ],
        engine_cover: [
          [-1.05, 0.68, 0.01],
          [0.01, -0.02, 1],
        ],
        rear_wing: [
          [-1.99, 0.75, 0.37],
          [0.06, -0.05, 1],
        ],
      },
    },
  ),
  'historico-vjm06': colecao(
    'historico-vjm06',
    { pt: 'Force India VJM06', en: 'Force India VJM06' },
    {
      dimensoes: { comprimento: 4.97, largura: 1.81, altura: 1.05, entreEixos: 3.3, frente: 2.81 },
      dianteira: { x: 1.75, z: 0.69, raio: 0.347, largura: 0.26 },
      traseira: { x: -1.55, z: 0.69, raio: 0.364, largura: 0.34 },
      cabeca: [0.36, 0.79, 0],
      camera: CAMERA_2013,
      ancoras: {
        nose: [
          [1.8, 0.61, 0],
          [0.01, 1, 0],
        ],
        front_wing: [
          [2.56, 0.08, 0.55],
          [-0.08, 1, -0.04],
        ],
        sidepod: [
          [0, 0.35, 0.68],
          [-0.11, -0.11, 0.99],
        ],
        engine_cover: [
          [-0.65, 0.68, 0.12],
          [-0.04, 0.22, 0.97],
        ],
        rear_wing: [
          [-2.08, 0.75, 0.37],
          [-0.07, 0.01, 1],
        ],
      },
    },
  ),
  'historico-c32': colecao(
    'historico-c32',
    { pt: 'Sauber C32', en: 'Sauber C32' },
    {
      dimensoes: { comprimento: 5.01, largura: 1.8, altura: 1, entreEixos: 3.3, frente: 2.94 },
      dianteira: { x: 1.75, z: 0.69, raio: 0.347, largura: 0.26 },
      traseira: { x: -1.55, z: 0.69, raio: 0.367, largura: 0.34 },
      cabeca: [0.44, 0.76, 0],
      camera: CAMERA_2013,
      ancoras: {
        nose: [
          [1.8, 0.57, 0],
          [0.07, 1, 0],
        ],
        front_wing: [
          [2.69, 0.09, 0.45],
          [-0.03, 1, -0.04],
        ],
        sidepod: [
          [-0.2, 0.35, 0.55],
          [0.02, 0.12, 0.99],
        ],
        engine_cover: [
          [-0.85, 0.6, 0.1],
          [-0.12, 0.26, 0.96],
        ],
        rear_wing: [
          [-1.93, 0.75, 0.35],
          [0, 0, 1],
        ],
      },
    },
  ),
  'historico-str8': colecao(
    'historico-str8',
    { pt: 'Toro Rosso STR8', en: 'Toro Rosso STR8' },
    {
      dimensoes: { comprimento: 5.04, largura: 1.8, altura: 1.03, entreEixos: 3.3, frente: 2.88 },
      dianteira: { x: 1.75, z: 0.69, raio: 0.346, largura: 0.26 },
      traseira: { x: -1.55, z: 0.69, raio: 0.365, largura: 0.34 },
      cabeca: [0.33, 0.78, 0],
      camera: CAMERA_2013,
      ancoras: {
        nose: [
          [1.8, 0.6, 0],
          [0.02, 1, 0],
        ],
        front_wing: [
          [2.63, 0.09, 0.55],
          [-0.03, 1, -0.03],
        ],
        sidepod: [
          [0, 0.35, 0.68],
          [-0.09, -0.06, 0.99],
        ],
        engine_cover: [
          [-1.05, 0.68, 0.05],
          [-0.12, 0.32, 0.94],
        ],
        rear_wing: [
          [-2.01, 0.75, 0.36],
          [-0.02, 0.05, 1],
        ],
      },
    },
  ),
  'historico-ct03': colecao(
    'historico-ct03',
    { pt: 'Caterham CT03', en: 'Caterham CT03' },
    {
      dimensoes: { comprimento: 5.06, largura: 1.8, altura: 1.04, entreEixos: 3.3, frente: 2.88 },
      dianteira: { x: 1.75, z: 0.69, raio: 0.346, largura: 0.26 },
      traseira: { x: -1.55, z: 0.69, raio: 0.365, largura: 0.34 },
      cabeca: [0.38, 0.8, 0],
      camera: CAMERA_2013,
      ancoras: {
        nose: [
          [1.8, 0.57, 0],
          [0.1, 0.99, 0.12],
        ],
        front_wing: [
          [2.63, 0.09, 0.55],
          [-0.03, 1, 0],
        ],
        sidepod: [
          [0, 0.45, 0.65],
          [-0.08, -0.13, 0.99],
        ],
        engine_cover: [
          [-1.05, 0.68, 0.09],
          [0.06, -0.08, 0.99],
        ],
        rear_wing: [
          [-2.03, 0.75, 0.37],
          [0, 0, 1],
        ],
      },
    },
  ),
  'historico-mr02': colecao(
    'historico-mr02',
    { pt: 'Marussia MR02', en: 'Marussia MR02' },
    {
      dimensoes: { comprimento: 5.16, largura: 1.8, altura: 1.04, entreEixos: 3.3, frente: 2.95 },
      dianteira: { x: 1.75, z: 0.69, raio: 0.347, largura: 0.26 },
      traseira: { x: -1.55, z: 0.69, raio: 0.367, largura: 0.34 },
      cabeca: [0.42, 0.79, 0],
      camera: CAMERA_2013,
      ancoras: {
        nose: [
          [1.8, 0.57, 0],
          [0.09, 1, 0.02],
        ],
        front_wing: [
          [2.7, 0.11, 0.55],
          [-0.01, 1, 0.01],
        ],
        sidepod: [
          [0, 0.35, 0.66],
          [-0.16, -0.12, 0.98],
        ],
        engine_cover: [
          [-0.65, 0.68, 0.09],
          [-0.05, 0.14, 0.99],
        ],
        rear_wing: [
          [-2.06, 0.75, 0.37],
          [-0.03, 0, 1],
        ],
      },
    },
  ),
};
