/**
 * O que cada circuito tem de seu no 3D: a largura do asfalto por trecho, de
 * que lado fica o pit lane, a cor do asfalto e das zebras, onde a área de
 * escape é asfalto (e não brita) e os marcos que qualquer fã reconhece.
 *
 * Os números são aproximados, tirados de mapas e fotos dos circuitos (a pista
 * do site é desenhada a partir do traçado 2D). As frações são da volta, a
 * partir da linha de chegada.
 */

/** Lado em relação ao sentido da volta. */
export type LadoDoMarco = 'esquerda' | 'direita' | 'fora' | 'dentro';

export type Marco =
  /** Placa grande com o nome da curva, atrás do muro. */
  | { tipo: 'placa'; fracao: number; lado: LadoDoMarco; texto: string; distancia?: number }
  /** Passarela por cima da pista com uma faixa escrita. */
  | { tipo: 'passarela'; fracao: number; texto: string; cor: string }
  /** Piscina (Mônaco): água azul com borda branca. */
  | { tipo: 'piscina'; fracao: number; lado: LadoDoMarco; distancia: number }
  /** Iates parados no porto. */
  | { tipo: 'iates'; de: number; ate: number; lado: LadoDoMarco; distancia: number }
  /** O pódio de Monza, pendurado por cima da reta. */
  | { tipo: 'podio-sobre-a-pista'; fracao: number }
  /** A curva inclinada do antigo oval (a "Sopraelevata" de Monza). */
  | { tipo: 'oval-antigo'; de: number; ate: number; lado: LadoDoMarco; distancia: number };

/** O visual novo (muros, arquibancadas, boxes e entorno mais perto dos circuitos de verdade). */
export interface VisualNovo {
  /** A grama perto da pista: viva, seca e o mato. */
  grama: readonly [string, string, string];
  /** Os campos em volta do circuito, longe da pista. */
  campos: readonly [string, string, string, string];
  /** A cor dos muros com propaganda. */
  muro: string;
  /** As cores das cadeiras das arquibancadas. */
  assentos: readonly string[];
  /** A faixa da testeira do prédio dos boxes. */
  testeira: string;
  /** Galpões no entorno (zona industrial em volta do circuito). */
  galpoes: number;
  /** Circuitos no meio da cidade: os prédios ficam, no estilo do lugar. */
  cidade?: {
    /** Casario claro com venezianas e sacadas, ou torres de vidro. */
    estilo: 'mediterraneo' | 'torres';
    /** Altura mínima e máxima dos prédios (m). */
    alturas: readonly [number, number];
    paredes: readonly string[];
    telhado: string;
  };
}

export interface Circuito3D {
  /** Largura do asfalto (m) em pontos da volta: [fração, metros], interpolada. */
  largura: readonly (readonly [number, number])[];
  /** De que lado do carro fica o pit lane na reta dos boxes. */
  pit: 'esquerda' | 'direita';
  /** Cor base do asfalto (o grão e a borracha vão por cima). */
  asfalto: readonly [number, number, number];
  /** As duas cores da zebra. */
  zebra: readonly [string, string];
  /** Trechos com escape de asfalto pintado no lugar da brita. */
  escapeDeAsfalto?: readonly (readonly [number, number])[];
  marcos: readonly Marco[];
  /** Só nas pistas que já têm o visual novo. */
  visual?: VisualNovo;
}

export const CIRCUITOS_3D: Record<string, Circuito3D> = {
  // Mônaco: 3,3 km entre prédios e o porto; a pista tem de 8 a 10 m.
  monaco: {
    largura: [
      [0, 11],
      [0.06, 10],
      [0.12, 8.5],
      [0.3, 9],
      [0.36, 7.5],
      [0.45, 8],
      [0.5, 9.5],
      [0.62, 9.5],
      [0.66, 8],
      [0.75, 9],
      [0.85, 8],
      [0.95, 10],
      [1, 11],
    ],
    pit: 'direita',
    asfalto: [44, 44, 48],
    zebra: ['#d21f26', '#f2f0ea'],
    marcos: [
      { tipo: 'placa', fracao: 0.34, lado: 'fora', texto: 'CASINO', distancia: 10 },
      { tipo: 'placa', fracao: 0.068, lado: 'fora', texto: 'SAINTE DÉVOTE', distancia: 6 },
      { tipo: 'piscina', fracao: 0.83, lado: 'dentro', distancia: 34 },
      { tipo: 'iates', de: 0.66, ate: 0.8, lado: 'fora', distancia: 40 },
      { tipo: 'passarela', fracao: 0.2, texto: 'MONACO', cor: '#d21f26' },
    ],
    visual: {
      grama: ['#4f6a33', '#7a7a48', '#35501f'],
      campos: ['#8a8468', '#9b9274', '#5f6b3c', '#8c7d66'],
      muro: '#16356b',
      assentos: ['#b3262c', '#e8e4da', '#e8e4da', '#6f7278'],
      testeira: '#c8102e',
      galpoes: 0,
      cidade: {
        estilo: 'mediterraneo',
        alturas: [10, 35],
        paredes: ['#fff1d6', '#ffdcae', '#f7bfa3', '#fffaf0', '#f5e2a6', '#e9d3c0'],
        telhado: '#b4603c',
      },
    },
  },
  // Spa: 7 km na floresta das Ardenas, pista larga (13 a 15 m), mais estreita na Eau Rouge.
  spa: {
    largura: [
      [0, 15],
      [0.03, 13],
      [0.08, 12],
      [0.15, 12],
      [0.2, 14],
      [0.31, 13],
      [0.5, 13],
      [0.86, 13],
      [0.95, 12],
      [1, 15],
    ],
    pit: 'direita',
    asfalto: [52, 52, 55],
    zebra: ['#d21f26', '#f2f0ea'],
    escapeDeAsfalto: [
      [0.01, 0.05],
      [0.13, 0.2],
      [0.3, 0.34],
      [0.93, 0.98],
    ],
    marcos: [
      { tipo: 'placa', fracao: 0.15, lado: 'esquerda', texto: 'EAU ROUGE', distancia: 8 },
      { tipo: 'placa', fracao: 0.175, lado: 'direita', texto: 'RAIDILLON', distancia: 8 },
      { tipo: 'passarela', fracao: 0.24, texto: 'KEMMEL', cor: '#1d4f91' },
      { tipo: 'placa', fracao: 0.863, lado: 'fora', texto: 'BLANCHIMONT' },
    ],
    visual: {
      grama: ['#3c5524', '#5f6b32', '#25401a'],
      // Em volta é a floresta das Ardenas, e não lavoura.
      campos: ['#2c421e', '#354b22', '#213618', '#3f5228'],
      muro: '#14241c',
      assentos: ['#a3262a', '#d9b23a', '#2a2a2e', '#6f7278'],
      testeira: '#d9b23a',
      galpoes: 0,
    },
  },
  // Monza: o "templo da velocidade", 5,8 km de retas largas no parque.
  monza: {
    largura: [
      [0, 14],
      [0.1, 14],
      [0.12, 12],
      [0.18, 13],
      [0.32, 11],
      [0.4, 12],
      [0.62, 12],
      [0.84, 13],
      [0.92, 14],
      [1, 14],
    ],
    pit: 'direita',
    asfalto: [50, 51, 54],
    zebra: ['#d21f26', '#f2f0ea'],
    escapeDeAsfalto: [
      [0.1, 0.14],
      [0.82, 0.88],
    ],
    marcos: [
      { tipo: 'podio-sobre-a-pista', fracao: 0.012 },
      { tipo: 'oval-antigo', de: 0.17, ate: 0.24, lado: 'fora', distancia: 70 },
      { tipo: 'placa', fracao: 0.84, lado: 'fora', texto: 'PARABOLICA' },
      { tipo: 'placa', fracao: 0.119, lado: 'fora', texto: 'RETTIFILO' },
    ],
  },
  // Silverstone: aeródromo da Segunda Guerra, pista de 15 m e escapes de asfalto.
  silverstone: {
    largura: [
      [0, 15],
      [0.2, 15],
      [0.36, 13],
      [0.42, 15],
      [0.58, 14],
      [0.7, 14],
      [0.78, 16],
      [0.86, 15],
      [1, 15],
    ],
    pit: 'direita',
    asfalto: [56, 56, 58],
    zebra: ['#d21f26', '#f2f0ea'],
    escapeDeAsfalto: [
      [0.0, 0.08],
      [0.12, 0.2],
      [0.34, 0.42],
      [0.84, 0.97],
    ],
    marcos: [
      { tipo: 'placa', fracao: 0.58, lado: 'fora', texto: 'MAGGOTTS' },
      { tipo: 'placa', fracao: 0.66, lado: 'fora', texto: 'BECKETTS' },
      { tipo: 'placa', fracao: 0.49, lado: 'fora', texto: 'COPSE' },
      { tipo: 'passarela', fracao: 0.1, texto: 'SILVERSTONE', cor: '#1f3d7a' },
    ],
  },
  // Interlagos: 4,3 km no sentido anti-horário, boxes do lado de dentro.
  interlagos: {
    largura: [
      [0, 15],
      [0.05, 13],
      [0.12, 12],
      [0.32, 12],
      [0.46, 11],
      [0.6, 11],
      [0.7, 12],
      [0.76, 13],
      [0.9, 15],
      [1, 15],
    ],
    pit: 'esquerda',
    asfalto: [48, 49, 52],
    zebra: ['#1b8a3c', '#f5d20a'],
    escapeDeAsfalto: [[0.04, 0.1]],
    marcos: [
      { tipo: 'placa', fracao: 0.071, lado: 'fora', texto: 'S DO SENNA', distancia: 6 },
      { tipo: 'placa', fracao: 0.69, lado: 'fora', texto: 'MERGULHO' },
      { tipo: 'placa', fracao: 0.75, lado: 'fora', texto: 'JUNÇÃO' },
      { tipo: 'passarela', fracao: 0.93, texto: 'INTERLAGOS', cor: '#1b8a3c' },
    ],
  },
  // Albert Park: ruas em volta do lago, alargadas em 2022; rápida e com brita logo ali.
  albert_park: {
    largura: [
      [0, 15],
      [0.06, 14],
      [0.2, 13],
      [0.35, 14],
      [0.5, 14],
      [0.65, 13],
      [0.9, 13],
      [1, 15],
    ],
    pit: 'direita',
    asfalto: [47, 48, 51],
    zebra: ['#d21f26', '#f2f0ea'],
    marcos: [
      { tipo: 'placa', fracao: 0.06, lado: 'fora', texto: 'JONES' },
      { tipo: 'placa', fracao: 0.35, lado: 'fora', texto: 'LAUDA' },
      { tipo: 'passarela', fracao: 0.94, texto: 'MELBOURNE', cor: '#00843d' },
    ],
  },
  // Xangai: larga e moderna, com o caracol da curva 1 e a reta de mais de 1 km.
  shanghai: {
    largura: [
      [0, 15],
      [0.05, 14],
      [0.1, 13],
      [0.3, 13],
      [0.45, 13],
      [0.62, 14],
      [0.8, 16],
      [0.9, 13],
      [1, 15],
    ],
    pit: 'direita',
    asfalto: [50, 50, 53],
    zebra: ['#d21f26', '#f2f0ea'],
    escapeDeAsfalto: [
      [0.02, 0.12],
      [0.78, 0.84],
    ],
    marcos: [
      { tipo: 'placa', fracao: 0.81, lado: 'fora', texto: 'T14' },
      { tipo: 'passarela', fracao: 0.7, texto: 'SHANGHAI', cor: '#c8102e' },
    ],
  },
  // Suzuka: estreita e antiga (10 a 12 m), grama e brita coladas no asfalto.
  suzuka: {
    largura: [
      [0, 14],
      [0.07, 12],
      [0.1, 11],
      [0.25, 10.5],
      [0.38, 11],
      [0.5, 11],
      [0.64, 11],
      [0.86, 12],
      [0.93, 11],
      [1, 14],
    ],
    pit: 'direita',
    asfalto: [51, 51, 54],
    zebra: ['#d21f26', '#f2f0ea'],
    marcos: [
      { tipo: 'placa', fracao: 0.16, lado: 'fora', texto: 'S CURVES' },
      { tipo: 'placa', fracao: 0.263, lado: 'fora', texto: 'DEGNER' },
      { tipo: 'placa', fracao: 0.64, lado: 'fora', texto: 'SPOON' },
      { tipo: 'placa', fracao: 0.881, lado: 'fora', texto: '130R' },
      { tipo: 'passarela', fracao: 0.96, texto: 'SUZUKA', cor: '#1d4f91' },
    ],
  },
  // Bahrein: larga, no meio do deserto, com escapes de asfalto quase na volta toda.
  bahrain: {
    largura: [
      [0, 15],
      [0.1, 16],
      [0.16, 14],
      [0.25, 15],
      [0.4, 13],
      [0.6, 13],
      [0.75, 14],
      [0.9, 14],
      [1, 15],
    ],
    pit: 'direita',
    asfalto: [54, 53, 53],
    zebra: ['#d21f26', '#f2f0ea'],
    escapeDeAsfalto: [
      [0.06, 0.3],
      [0.55, 0.64],
      [0.86, 0.95],
    ],
    marcos: [
      { tipo: 'placa', fracao: 0.1, lado: 'fora', texto: 'T1' },
      { tipo: 'placa', fracao: 0.608, lado: 'fora', texto: 'T10' },
      { tipo: 'passarela', fracao: 0.95, texto: 'BAHRAIN', cor: '#c8102e' },
    ],
  },
  // Jidá: rua à beira-mar, muito rápida, com o muro a menos de 3 m.
  jeddah: {
    largura: [
      [0, 14],
      [0.06, 12],
      [0.12, 11.5],
      [0.4, 11],
      [0.6, 14],
      [0.66, 12],
      [0.85, 11.5],
      [0.92, 14],
      [1, 14],
    ],
    pit: 'esquerda',
    asfalto: [45, 46, 49],
    zebra: ['#0b7a3b', '#f2f0ea'],
    marcos: [
      { tipo: 'placa', fracao: 0.083, lado: 'fora', texto: 'T1', distancia: 6 },
      { tipo: 'placa', fracao: 0.6, lado: 'fora', texto: 'T13', distancia: 6 },
      { tipo: 'passarela', fracao: 0.95, texto: 'JEDDAH', cor: '#0b7a3b' },
    ],
  },
  // Miami: em volta do estádio, com escapes pintados de azul e o trecho apertado da 11 à 16.
  miami: {
    largura: [
      [0, 14],
      [0.05, 13],
      [0.2, 13],
      [0.45, 14],
      [0.55, 12],
      [0.62, 10.5],
      [0.68, 12],
      [0.85, 14],
      [1, 14],
    ],
    pit: 'direita',
    asfalto: [48, 48, 52],
    zebra: ['#00a6a6', '#f2f0ea'],
    escapeDeAsfalto: [
      [0.02, 0.3],
      [0.5, 0.6],
      [0.86, 0.92],
    ],
    marcos: [
      { tipo: 'placa', fracao: 0.043, lado: 'fora', texto: 'T1' },
      { tipo: 'placa', fracao: 0.55, lado: 'fora', texto: 'T11' },
      { tipo: 'passarela', fracao: 0.75, texto: 'MIAMI', cor: '#00a6a6' },
    ],
  },
  // Montreal: pista de parque numa ilha, 10 a 12 m entre muros, com o muro dos campeões.
  villeneuve: {
    largura: [
      [0, 14],
      [0.1, 12],
      [0.2, 11],
      [0.4, 11],
      [0.6, 11],
      [0.66, 13],
      [0.8, 12],
      [0.95, 11],
      [1, 14],
    ],
    pit: 'direita',
    asfalto: [46, 47, 50],
    zebra: ['#d21f26', '#f2f0ea'],
    escapeDeAsfalto: [[0.92, 0.97]],
    marcos: [
      { tipo: 'placa', fracao: 0.1, lado: 'fora', texto: 'SENNA' },
      { tipo: 'placa', fracao: 0.66, lado: 'fora', texto: 'HAIRPIN' },
      { tipo: 'placa', fracao: 0.953, lado: 'fora', texto: 'BIENVENUE AU QUÉBEC' },
      { tipo: 'passarela', fracao: 0.3, texto: 'MONTRÉAL', cor: '#1d4f91' },
    ],
  },
  // Barcelona: reta longa e curvas de raio grande, brita por fora.
  catalunya: {
    largura: [
      [0, 14],
      [0.14, 13],
      [0.2, 12],
      [0.45, 12],
      [0.7, 13],
      [0.85, 12],
      [1, 14],
    ],
    pit: 'direita',
    asfalto: [53, 52, 54],
    zebra: ['#b3261f', '#dcdad3'],
    escapeDeAsfalto: [
      [0.13, 0.18],
      [0.69, 0.73],
    ],
    visual: {
      grama: ['#525c2b', '#77703f', '#37451f'],
      campos: ['#77744a', '#8f8260', '#59622f', '#786650'],
      muro: '#1b2338',
      assentos: ['#a3262a', '#a3262a', '#b4b4b0', '#6f7278'],
      testeira: '#c8102e',
      galpoes: 34,
    },
    marcos: [
      { tipo: 'placa', fracao: 0.151, lado: 'fora', texto: 'ELF' },
      { tipo: 'placa', fracao: 0.34, lado: 'fora', texto: 'REPSOL' },
      { tipo: 'placa', fracao: 0.519, lado: 'fora', texto: 'CAMPSA' },
      { tipo: 'passarela', fracao: 0.95, texto: 'BARCELONA', cor: '#c8102e' },
    ],
  },
  // Red Bull Ring: 4,3 km nas montanhas, subida até a curva 3 e brita na saída das duas últimas.
  red_bull_ring: {
    largura: [
      [0, 14],
      [0.07, 13],
      [0.2, 12],
      [0.29, 14],
      [0.36, 12],
      [0.48, 12],
      [0.7, 12],
      [0.85, 12],
      [1, 14],
    ],
    pit: 'direita',
    asfalto: [49, 49, 52],
    zebra: ['#d21f26', '#f2f0ea'],
    escapeDeAsfalto: [
      [0.05, 0.1],
      [0.26, 0.33],
    ],
    marcos: [
      { tipo: 'placa', fracao: 0.074, lado: 'fora', texto: 'NIKI LAUDA' },
      { tipo: 'placa', fracao: 0.29, lado: 'fora', texto: 'REMUS' },
      { tipo: 'placa', fracao: 0.481, lado: 'fora', texto: 'SCHLOSSGOLD' },
      { tipo: 'placa', fracao: 0.846, lado: 'fora', texto: 'RINDT' },
      { tipo: 'passarela', fracao: 0.6, texto: 'SPIELBERG', cor: '#1f3d7a' },
    ],
  },
  // Hungaroring: apertada e travada, 11 a 12 m depois da reta.
  hungaroring: {
    largura: [
      [0, 14],
      [0.08, 13],
      [0.2, 11.5],
      [0.4, 11],
      [0.6, 11],
      [0.8, 11.5],
      [0.92, 12],
      [1, 14],
    ],
    pit: 'direita',
    asfalto: [52, 52, 54],
    zebra: ['#d21f26', '#f2f0ea'],
    escapeDeAsfalto: [[0.06, 0.1]],
    marcos: [
      { tipo: 'placa', fracao: 0.35, lado: 'fora', texto: 'T4' },
      { tipo: 'placa', fracao: 0.528, lado: 'fora', texto: 'CHICANE' },
      { tipo: 'passarela', fracao: 0.94, texto: 'BUDAPEST', cor: '#0b7a3b' },
    ],
  },
  // Zandvoort: dunas, 10 a 11 m e curvas inclinadas; a brita encosta no asfalto.
  zandvoort: {
    largura: [
      [0, 13],
      [0.1, 12],
      [0.18, 10.5],
      [0.22, 12],
      [0.4, 10.5],
      [0.6, 10.5],
      [0.8, 11],
      [0.9, 13],
      [1, 13],
    ],
    pit: 'direita',
    asfalto: [50, 50, 52],
    zebra: ['#ee7203', '#f2f0ea'],
    marcos: [
      { tipo: 'placa', fracao: 0.096, lado: 'fora', texto: 'TARZAN' },
      { tipo: 'placa', fracao: 0.219, lado: 'fora', texto: 'HUGENHOLTZ' },
      { tipo: 'placa', fracao: 0.492, lado: 'fora', texto: 'SCHEIVLAK' },
      { tipo: 'passarela', fracao: 0.95, texto: 'ZANDVOORT', cor: '#ee7203' },
    ],
  },
  // Madring: a pista nova de Madri, meio rua, meio autódromo, com a curva inclinada La Monumental.
  madring: {
    largura: [
      [0, 14],
      [0.06, 13],
      [0.25, 12],
      [0.4, 13],
      [0.45, 14],
      [0.55, 12],
      [0.8, 12],
      [1, 14],
    ],
    pit: 'direita',
    asfalto: [47, 47, 50],
    zebra: ['#d21f26', '#f5d20a'],
    marcos: [
      { tipo: 'placa', fracao: 0.45, lado: 'fora', texto: 'LA MONUMENTAL', distancia: 6 },
      { tipo: 'passarela', fracao: 0.95, texto: 'MADRID', cor: '#c8102e' },
    ],
  },
  // Baku: reta de 2 km larga e o castelo, onde só passa um carro (7,6 m).
  baku: {
    largura: [
      [0, 14],
      [0.03, 13],
      [0.2, 13],
      [0.36, 11],
      [0.4, 8.5],
      [0.42, 7.6],
      [0.45, 10],
      [0.6, 12],
      [0.7, 14],
      [1, 14],
    ],
    pit: 'esquerda',
    asfalto: [48, 48, 50],
    zebra: ['#d21f26', '#f2f0ea'],
    marcos: [
      { tipo: 'placa', fracao: 0.028, lado: 'fora', texto: 'T1', distancia: 6 },
      { tipo: 'placa', fracao: 0.419, lado: 'fora', texto: 'CASTELO', distancia: 6 },
      { tipo: 'passarela', fracao: 0.8, texto: 'BAKU', cor: '#0092bc' },
    ],
  },
  // Singapura: ruas da baía à noite, 11 a 13 m e muro em volta.
  marina_bay: {
    largura: [
      [0, 14],
      [0.07, 13],
      [0.3, 12],
      [0.5, 12],
      [0.572, 10.5],
      [0.62, 12],
      [0.8, 11.5],
      [0.95, 13],
      [1, 14],
    ],
    pit: 'direita',
    asfalto: [45, 45, 49],
    zebra: ['#d21f26', '#f2f0ea'],
    marcos: [
      { tipo: 'placa', fracao: 0.069, lado: 'fora', texto: 'SHEARES', distancia: 6 },
      { tipo: 'placa', fracao: 0.572, lado: 'fora', texto: 'ANDERSON', distancia: 6 },
      { tipo: 'passarela', fracao: 0.45, texto: 'SINGAPORE', cor: '#d21f26' },
    ],
    visual: {
      grama: ['#3f5a2a', '#6a6b38', '#284018'],
      campos: ['#4a5a30', '#5c6038', '#2f4420', '#565040'],
      muro: '#141a2c',
      assentos: ['#b3262c', '#b3262c', '#d9d9d6', '#3b3f4a'],
      testeira: '#c8102e',
      galpoes: 0,
      cidade: {
        estilo: 'torres',
        alturas: [28, 120],
        paredes: ['#e8edf2', '#cfd8e2', '#f1ece2', '#b9c6d4'],
        telhado: '#5a5e66',
      },
    },
  },
  // Austin: a subida até a curva 1, larguíssima, e escapes de asfalto pintado.
  americas: {
    largura: [
      [0, 15],
      [0.05, 17],
      [0.08, 15],
      [0.2, 13],
      [0.42, 15],
      [0.6, 13],
      [0.72, 14],
      [0.9, 14],
      [1, 15],
    ],
    pit: 'esquerda',
    asfalto: [49, 49, 52],
    zebra: ['#d21f26', '#f2f0ea'],
    escapeDeAsfalto: [
      [0.04, 0.35],
      [0.41, 0.45],
      [0.6, 0.7],
      [0.88, 0.97],
    ],
    marcos: [
      { tipo: 'placa', fracao: 0.06, lado: 'fora', texto: 'T1' },
      { tipo: 'placa', fracao: 0.431, lado: 'fora', texto: 'T11' },
      { tipo: 'passarela', fracao: 0.5, texto: 'AUSTIN', cor: '#1f3d7a' },
    ],
  },
  // Cidade do México: a reta mais longa e o estádio do Foro Sol no meio da pista.
  rodriguez: {
    largura: [
      [0, 15],
      [0.2, 15],
      [0.265, 13],
      [0.4, 12],
      [0.6, 12],
      [0.8, 12],
      [0.92, 13],
      [1, 15],
    ],
    pit: 'direita',
    asfalto: [52, 51, 53],
    zebra: ['#0b7a3b', '#f2f0ea'],
    escapeDeAsfalto: [
      [0.24, 0.32],
      [0.45, 0.6],
    ],
    marcos: [
      { tipo: 'placa', fracao: 0.265, lado: 'fora', texto: 'T1' },
      { tipo: 'placa', fracao: 0.835, lado: 'fora', texto: 'FORO SOL' },
      { tipo: 'placa', fracao: 0.919, lado: 'fora', texto: 'PERALTADA' },
      { tipo: 'passarela', fracao: 0.12, texto: 'MÉXICO', cor: '#0b7a3b' },
    ],
  },
  // Las Vegas: avenidas largas à noite, a esfera e a Strip de quase 2 km.
  vegas: {
    largura: [
      [0, 14],
      [0.02, 15],
      [0.1, 13],
      [0.225, 12],
      [0.35, 13],
      [0.45, 14],
      [0.65, 14],
      [0.8, 13],
      [1, 14],
    ],
    pit: 'esquerda',
    asfalto: [43, 43, 47],
    zebra: ['#d21f26', '#f2f0ea'],
    marcos: [
      { tipo: 'placa', fracao: 0.803, lado: 'fora', texto: 'T14', distancia: 6 },
      { tipo: 'passarela', fracao: 0.6, texto: 'LAS VEGAS', cor: '#c8102e' },
    ],
  },
  // Lusail: 12 m, rápida e de raio grande, com zebras altas e escape de asfalto e brita.
  losail: {
    largura: [
      [0, 14],
      [0.09, 13],
      [0.2, 12],
      [0.5, 12],
      [0.8, 12],
      [0.95, 13],
      [1, 14],
    ],
    pit: 'direita',
    asfalto: [48, 48, 51],
    zebra: ['#7a1f3d', '#f2f0ea'],
    escapeDeAsfalto: [
      [0.06, 0.12],
      [0.86, 0.92],
    ],
    marcos: [
      { tipo: 'placa', fracao: 0.09, lado: 'fora', texto: 'T1' },
      { tipo: 'placa', fracao: 0.881, lado: 'fora', texto: 'T16' },
      { tipo: 'passarela', fracao: 0.96, texto: 'LUSAIL', cor: '#7a1f3d' },
    ],
  },
  // Yas Marina: moderna, escapes de asfalto pintado de azul e o hotel por cima da pista.
  yas_marina: {
    largura: [
      [0, 15],
      [0.05, 14],
      [0.2, 14],
      [0.244, 16],
      [0.4, 14],
      [0.55, 13],
      [0.7, 13],
      [0.9, 13],
      [1, 15],
    ],
    pit: 'direita',
    asfalto: [49, 49, 52],
    zebra: ['#1f5fa8', '#f2f0ea'],
    escapeDeAsfalto: [
      [0.03, 0.12],
      [0.22, 0.28],
      [0.42, 0.75],
    ],
    marcos: [
      { tipo: 'placa', fracao: 0.244, lado: 'fora', texto: 'T5' },
      { tipo: 'placa', fracao: 0.669, lado: 'fora', texto: 'MARINA' },
      { tipo: 'passarela', fracao: 0.35, texto: 'ABU DHABI', cor: '#1f5fa8' },
    ],
  },
};

/** A largura do asfalto (m) em cada amostra da volta. Sem dados: 13 m em toda a volta. */
export function larguraPorAmostra(dados: Circuito3D | null, n: number) {
  const meia = new Float64Array(n).fill(6.5);
  if (!dados || dados.largura.length < 2) return meia;
  const pontos = dados.largura;
  for (let i = 0; i < n; i += 1) {
    const f = i / n;
    let k = 0;
    while (k < pontos.length - 2 && (pontos[k + 1]?.[0] ?? 1) < f) k += 1;
    const [fa, la] = pontos[k] ?? [0, 13];
    const [fb, lb] = pontos[k + 1] ?? [1, 13];
    const t = fb > fa ? Math.min(1, Math.max(0, (f - fa) / (fb - fa))) : 0;
    // Suave nas pontas (sem quina na borda do asfalto).
    const s = t * t * (3 - 2 * t);
    meia[i] = (la + (lb - la) * s) / 2;
  }
  return meia;
}

/** Se a amostra cai num trecho de escape de asfalto. */
export function escapeDeAsfaltoEm(dados: Circuito3D | null, fracao: number) {
  return (dados?.escapeDeAsfalto ?? []).some(([de, ate]) =>
    de <= ate ? fracao >= de && fracao <= ate : fracao >= de || fracao <= ate,
  );
}
