import type { Categoria } from './categorias.js';
import { VEICULOS_DA_COLECAO, VEICULOS_DA_COLECAO_IDS } from './veiculos-da-colecao.js';

/**
 * A ficha do corpo de cada veículo: medidas, rodas, câmera e lugares de adesivo.
 * O 2D e o 3D leem a mesma ficha, então um veículo novo é uma entrada nova em
 * VEICULOS, sem código por categoria. O que a pessoa possui e onde pode correr
 * fica fora daqui.
 *
 * Tudo em metros, com o veículo parado: +x é a frente, +y é para cima, +z é o
 * lado direito, e y = 0 é o chão.
 */

export type Ponto3 = readonly [x: number, y: number, z: number];

export const VEICULOS_IDS = [
  'kart-padrao',
  'f1-2026',
  'senna-lotus-98t',
  'senna-fw16',
  'senna-mp4-5',
  ...VEICULOS_DA_COLECAO_IDS,
] as const;
export type VeiculoId = (typeof VEICULOS_IDS)[number];

export interface DimensoesDoVeiculo {
  comprimento: number;
  largura: number;
  altura: number;
  /** Do eixo da frente ao de trás. É ele que dá a escala de um modelo 3D importado. */
  entreEixos: number;
  /** Do zero até a ponta da frente (o resto do comprimento fica para trás). */
  frente: number;
}

export interface RodaDoVeiculo {
  /** Onde fica o eixo, no comprimento. */
  x: number;
  /** Do meio do veículo até o meio do pneu. */
  z: number;
  raio: number;
  largura: number;
}

export interface PoseDeCamera {
  pos: Ponto3;
  olha: Ponto3;
  /** Campo de visão vertical, em graus. */
  fov: number;
}

/** As câmeras presas ao carro. A categoria sem halo não tem a câmera do halo. */
export type CameraDeCorrida = 'cockpit' | 'halo' | 'tcam' | 'chase';

export interface CameraDoVeiculo {
  /** Garagem e vitrine: a câmera gira em volta de `alvo`. */
  showroom: { fov: number; alvo: Ponto3; distancia: number; minima: number; maxima: number };
  corrida: Partial<Record<CameraDeCorrida, PoseDeCamera>> & {
    cockpit: PoseDeCamera;
    chase: PoseDeCamera;
    /** A câmera livre, que orbita o carro. */
    livre: { fov: number; distancia: number; minima: number; alturaDoAlvo: number };
  };
}

export const SLOTS_DE_DECALQUE = [
  'nose',
  'front_wing',
  'sidepod',
  'engine_cover',
  'rear_wing',
  'front_panel',
  'rear_bumper',
] as const;
export type SlotDeDecalque = (typeof SLOTS_DE_DECALQUE)[number];

/** Um lugar pronto para colar adesivo: o ponto de partida, que a pessoa pode arrastar. */
export interface AncoraDeDecalque {
  slot: SlotDeDecalque;
  ponto: Ponto3;
  /** Para onde a carroceria aponta ali. */
  normal: Ponto3;
  /** O maior lado que cabe sem dobrar na curva da carroceria. */
  tamanhoMaximo: number;
  /** Existe igual do outro lado (z negativo). */
  espelhado: boolean;
}

export interface VehicleSpec {
  id: VeiculoId;
  categoria: Categoria;
  nome: { pt: string; en: string };
  /** Já existe modelo 3D no site. Sem ele, o veículo não aparece para o jogador. */
  pronto: boolean;
  dimensoes: DimensoesDoVeiculo;
  rodas: { dianteira: RodaDoVeiculo; traseira: RodaDoVeiculo };
  /** O centro do capacete, nos veículos cujo modelo 3D vem com o banco vazio. */
  piloto?: { cabeca: Ponto3 };
  camera: CameraDoVeiculo;
  ancorasDeDecalque: readonly AncoraDeDecalque[];
}

export const VEICULOS: Record<VeiculoId, VehicleSpec> = {
  /**
   * Medidas do regulamento da FIA Karting: entre-eixos de 1,01 a 1,07 m, 1,40 m
   * de largura no máximo e pneus de até 28 cm na frente e 30 cm atrás.
   */
  'kart-padrao': {
    id: 'kart-padrao',
    categoria: 'KART',
    nome: { pt: 'Kart', en: 'Kart' },
    pronto: true,
    dimensoes: { comprimento: 1.96, largura: 1.4, altura: 0.65, entreEixos: 1.05, frente: 1.03 },
    rodas: {
      dianteira: { x: 0.55, z: 0.555, raio: 0.135, largura: 0.13 },
      traseira: { x: -0.5, z: 0.595, raio: 0.142, largura: 0.21 },
    },
    piloto: { cabeca: [-0.36, 0.82, 0] },
    camera: {
      showroom: { fov: 35, alvo: [0, 0.24, 0], distancia: 4, minima: 1, maxima: 6 },
      corrida: {
        cockpit: { pos: [-0.24, 0.84, 0], olha: [6, 0.3, 0], fov: 70 },
        chase: { pos: [-2.3, 0.95, 0], olha: [4, 0.35, 0], fov: 50 },
        livre: { fov: 58, distancia: 3.2, minima: 1.4, alturaDoAlvo: 0.35 },
      },
    },
    ancorasDeDecalque: [
      {
        slot: 'nose',
        ponto: [0.88, 0.24, 0],
        normal: [0.5, 0.87, 0],
        tamanhoMaximo: 0.3,
        espelhado: false,
      },
      {
        slot: 'front_panel',
        ponto: [0.42, 0.45, 0],
        normal: [0.77, 0.64, 0],
        tamanhoMaximo: 0.24,
        espelhado: false,
      },
      {
        slot: 'sidepod',
        ponto: [0.02, 0.17, 0.66],
        normal: [0, 0, 1],
        tamanhoMaximo: 0.5,
        espelhado: true,
      },
      {
        slot: 'rear_bumper',
        ponto: [-0.92, 0.17, 0],
        normal: [-1, 0, 0],
        tamanhoMaximo: 0.4,
        espelhado: false,
      },
    ],
  },

  /** Os 11 carros de 2026: foram preparados com as rodas no mesmo lugar. */
  'f1-2026': {
    id: 'f1-2026',
    categoria: 'F1',
    nome: { pt: 'Fórmula 1', en: 'Formula 1' },
    pronto: true,
    dimensoes: { comprimento: 5.6, largura: 2, altura: 1.21, entreEixos: 3.5, frente: 3.13 },
    rodas: {
      dianteira: { x: 1.85, z: 0.81, raio: 0.366, largura: 0.33 },
      traseira: { x: -1.65, z: 0.77, raio: 0.367, largura: 0.415 },
    },
    camera: {
      showroom: { fov: 35, alvo: [0, 0.45, 0], distancia: 9, minima: 2.2, maxima: 13 },
      corrida: {
        // Lentes medidas em vídeos de transmissão: mais fechadas que o comum em jogo.
        cockpit: { pos: [0.32, 0.86, 0], olha: [10, 0.56, 0], fov: 60 },
        halo: { pos: [0.3, 1.06, 0], olha: [10, 0.76, 0], fov: 58 },
        tcam: { pos: [-0.45, 1.42, 0], olha: [12, 0.7, 0], fov: 50 },
        // ~3,5 m atrás da asa e 1,3 m de altura: o carro ocupa ~40% da largura da tela.
        chase: { pos: [-5.6, 1.25, 0], olha: [6, 0.55, 0], fov: 40 },
        livre: { fov: 58, distancia: 7.5, minima: 3.2, alturaDoAlvo: 0.75 },
      },
    },
    ancorasDeDecalque: [
      {
        slot: 'nose',
        ponto: [1.9, 0.65, 0],
        normal: [0.16, 0.98, 0],
        tamanhoMaximo: 0.4,
        espelhado: false,
      },
      {
        slot: 'front_wing',
        ponto: [2.7, 0.24, 0.6],
        normal: [0.2, 0.98, 0],
        tamanhoMaximo: 0.45,
        espelhado: true,
      },
      {
        slot: 'sidepod',
        ponto: [-0.3, 0.45, 0.68],
        normal: [0, 0, 1],
        tamanhoMaximo: 0.9,
        espelhado: true,
      },
      {
        slot: 'engine_cover',
        ponto: [-1, 0.72, 0.16],
        normal: [0, 0.3, 0.95],
        tamanhoMaximo: 0.6,
        espelhado: true,
      },
      {
        slot: 'rear_wing',
        ponto: [-2.15, 0.8, 0.585],
        normal: [0, 0, 1],
        tamanhoMaximo: 0.35,
        espelhado: true,
      },
    ],
  },

  ...VEICULOS_DA_COLECAO,
  /** 1986, o Lotus preto e dourado do Senna: entre-eixos de 2,72 m e nada de halo. */
  'senna-lotus-98t': {
    id: 'senna-lotus-98t',
    categoria: 'F1',
    nome: { pt: 'Lotus 98T', en: 'Lotus 98T' },
    pronto: true,
    dimensoes: { comprimento: 4.22, largura: 2.13, altura: 1, entreEixos: 2.72, frente: 2.3 },
    rodas: {
      dianteira: { x: 1.4, z: 0.905, raio: 0.325, largura: 0.32 },
      traseira: { x: -1.32, z: 0.808, raio: 0.328, largura: 0.431 },
    },
    piloto: { cabeca: [0.22, 0.83, 0] },
    camera: {
      showroom: { fov: 35, alvo: [0.15, 0.4, 0], distancia: 7.8, minima: 2, maxima: 12 },
      corrida: {
        cockpit: { pos: [0.38, 0.84, 0], olha: [10, 0.5, 0], fov: 60 },
        tcam: { pos: [-0.35, 1.25, 0], olha: [12, 0.6, 0], fov: 50 },
        chase: { pos: [-5, 1.15, 0], olha: [6, 0.5, 0], fov: 40 },
        livre: { fov: 58, distancia: 6.6, minima: 2.9, alturaDoAlvo: 0.65 },
      },
    },
    ancorasDeDecalque: [
      {
        slot: 'nose',
        ponto: [1.9, 0.35, 0],
        normal: [0.4, 0.92, 0],
        tamanhoMaximo: 0.3,
        espelhado: false,
      },
      {
        slot: 'front_wing',
        ponto: [1.8, 0.2, 0.6],
        normal: [0.3, 0.95, 0],
        tamanhoMaximo: 0.35,
        espelhado: true,
      },
      {
        slot: 'sidepod',
        ponto: [-0.4, 0.3, 0.73],
        normal: [0, 0, 1],
        tamanhoMaximo: 0.4,
        espelhado: true,
      },
      {
        slot: 'engine_cover',
        ponto: [-0.4, 0.79, 0],
        normal: [-0.1, 1, 0],
        tamanhoMaximo: 0.45,
        espelhado: false,
      },
      {
        slot: 'rear_wing',
        ponto: [-1.6, 0.8, 0.48],
        normal: [0, 0, 1],
        tamanhoMaximo: 0.3,
        espelhado: true,
      },
    ],
  },

  /** 1989, o McLaren Honda do Senna: entre-eixos de 2,896 m. */
  'senna-mp4-5': {
    id: 'senna-mp4-5',
    categoria: 'F1',
    nome: { pt: 'McLaren MP4/5', en: 'McLaren MP4/5' },
    pronto: true,
    dimensoes: { comprimento: 4.42, largura: 2.15, altura: 0.97, entreEixos: 2.896, frente: 2.37 },
    rodas: {
      dianteira: { x: 1.4, z: 0.872, raio: 0.321, largura: 0.344 },
      traseira: { x: -1.496, z: 0.837, raio: 0.341, largura: 0.476 },
    },
    piloto: { cabeca: [0.08, 0.82, 0] },
    camera: {
      showroom: { fov: 35, alvo: [0.15, 0.4, 0], distancia: 7.8, minima: 2, maxima: 12 },
      corrida: {
        cockpit: { pos: [0.12, 0.86, 0], olha: [10, 0.5, 0], fov: 60 },
        tcam: { pos: [-0.5, 1.25, 0], olha: [12, 0.6, 0], fov: 50 },
        chase: { pos: [-5, 1.15, 0], olha: [6, 0.5, 0], fov: 40 },
        livre: { fov: 58, distancia: 6.6, minima: 2.9, alturaDoAlvo: 0.65 },
      },
    },
    ancorasDeDecalque: [
      {
        slot: 'nose',
        ponto: [1.8, 0.34, 0],
        normal: [0.4, 0.92, 0],
        tamanhoMaximo: 0.3,
        espelhado: false,
      },
      {
        slot: 'front_wing',
        ponto: [2, 0.14, 0.6],
        normal: [0.2, 0.98, 0],
        tamanhoMaximo: 0.35,
        espelhado: true,
      },
      {
        slot: 'sidepod',
        ponto: [-0.75, 0.32, 0.58],
        normal: [-0.4, 0, 0.92],
        tamanhoMaximo: 0.35,
        espelhado: true,
      },
      {
        slot: 'engine_cover',
        ponto: [-0.6, 0.65, 0.2],
        normal: [0, 0.5, 0.87],
        tamanhoMaximo: 0.4,
        espelhado: true,
      },
      {
        slot: 'rear_wing',
        ponto: [-1.8, 0.8, 0.5],
        normal: [0, 0, 1],
        tamanhoMaximo: 0.3,
        espelhado: true,
      },
    ],
  },

  /** 1994, o Williams Renault do Senna: entre-eixos de 2,92 m. */
  'senna-fw16': {
    id: 'senna-fw16',
    categoria: 'F1',
    nome: { pt: 'Williams FW16', en: 'Williams FW16' },
    pronto: true,
    dimensoes: { comprimento: 4.26, largura: 2, altura: 0.97, entreEixos: 2.92, frente: 2.31 },
    rodas: {
      dianteira: { x: 1.451, z: 0.809, raio: 0.327, largura: 0.307 },
      traseira: { x: -1.469, z: 0.827, raio: 0.327, largura: 0.337 },
    },
    piloto: { cabeca: [0.33, 0.8, 0] },
    camera: {
      showroom: { fov: 35, alvo: [0.15, 0.4, 0], distancia: 7.8, minima: 2, maxima: 12 },
      corrida: {
        cockpit: { pos: [0.3, 0.84, 0], olha: [10, 0.5, 0], fov: 60 },
        tcam: { pos: [-0.3, 1.25, 0], olha: [12, 0.6, 0], fov: 50 },
        chase: { pos: [-5, 1.15, 0], olha: [6, 0.5, 0], fov: 40 },
        livre: { fov: 58, distancia: 6.6, minima: 2.9, alturaDoAlvo: 0.65 },
      },
    },
    ancorasDeDecalque: [
      {
        slot: 'nose',
        ponto: [1.8, 0.44, 0],
        normal: [0.4, 0.92, 0],
        tamanhoMaximo: 0.3,
        espelhado: false,
      },
      {
        slot: 'front_wing',
        ponto: [2, 0.14, 0.6],
        normal: [0.2, 0.98, 0],
        tamanhoMaximo: 0.35,
        espelhado: true,
      },
      {
        slot: 'sidepod',
        ponto: [-0.3, 0.3, 0.67],
        normal: [0, 0, 1],
        tamanhoMaximo: 0.5,
        espelhado: true,
      },
      {
        slot: 'engine_cover',
        ponto: [-0.5, 0.62, 0.15],
        normal: [0, 0.4, 0.92],
        tamanhoMaximo: 0.4,
        espelhado: true,
      },
      {
        slot: 'rear_wing',
        ponto: [-1.7, 0.8, 0.53],
        normal: [0, 0, 1],
        tamanhoMaximo: 0.3,
        espelhado: true,
      },
    ],
  },
};

/** O veículo de quem não diz qual é: tudo o que existia antes das categorias. */
export const VEICULO_PADRAO: VeiculoId = 'f1-2026';

export function ehVeiculo(id: string): id is VeiculoId {
  return (VEICULOS_IDS as readonly string[]).includes(id);
}

/** Tem ficha e modelo 3D: pode aparecer na garagem e sair nos baús. */
export function veiculoPronto(id: string): boolean {
  return ehVeiculo(id) && VEICULOS[id].pronto;
}

/** O lugar de adesivo de um veículo, ou null se aquele chassi não tem. */
export function ancoraDe(spec: VehicleSpec, slot: SlotDeDecalque): AncoraDeDecalque | null {
  return spec.ancorasDeDecalque.find((ancora) => ancora.slot === slot) ?? null;
}

/**
 * Os adesivos presos a um slot, no lugar certo deste chassi. O slot que ele não
 * tem é ignorado, e o tamanho é cortado no que cabe ali: o mesmo conjunto serve
 * do kart à F1.
 */
export function encaixarDecalques<T extends { slot: SlotDeDecalque; tamanho: number }>(
  spec: VehicleSpec,
  decalques: readonly T[],
): (T & { ponto: Ponto3; normal: Ponto3; espelhado: boolean })[] {
  return decalques.flatMap((decalque) => {
    const ancora = ancoraDe(spec, decalque.slot);
    if (!ancora) return [];
    const { ponto, normal, espelhado, tamanhoMaximo } = ancora;
    return [
      { ...decalque, ponto, normal, espelhado, tamanho: Math.min(decalque.tamanho, tamanhoMaximo) },
    ];
  });
}
