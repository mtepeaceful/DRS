import {
  chamas,
  estrela,
  faixa,
  type Folha,
  forma,
  fundo,
  lateral,
  listra,
  manchas,
  ondas,
  tracos,
  xadrez,
} from './desenho-do-capacete';

export interface Capacete {
  /** A cor que se vê de longe e de cima (mapa 2D). */
  cor: string;
  /** A segunda cor, da listra no mapa 2D. */
  cor2: string;
  /** Quem não tem desenho próprio sai liso com a listra. */
  desenhar: (folha: Folha) => void;
  viseira?: string;
  /** Metal: cromado ou dourado. */
  metal?: boolean;
}

/** Sobe para trás: a faixa que nasce na viseira e termina na nuca. */
const subindo = (frente: number, nuca: number) => (graus: number) =>
  frente + (nuca - frente) * Math.min(1, graus / 170) ** 1.2;

/** O capacete de cada piloto de 2026, nas cores desta temporada, e o dos da história. */
export const DOS_PILOTOS: Record<string, Capacete> = {
  norris: {
    cor: '#d2ff00',
    cor2: '#101112',
    desenhar: (f) => {
      fundo(f, '#d2ff00');
      ondas(f, '#101112', 11, 0.026);
      faixa(f, '#d2ff00', 0, 0.13);
      lateral(f, '1', '#101112', { altura: 0.6, tamanho: 0.3, contorno: '#d2ff00' });
    },
  },
  piastri: {
    cor: '#1f4fd0',
    cor2: '#ff5a1f',
    desenhar: (f) => {
      fundo(f, '#1747b8');
      faixa(f, '#2f9cf0', 0, subindo(0.3, 0.18));
      faixa(f, '#ff4a1c', subindo(0.68, 0.42), subindo(0.86, 0.56));
      faixa(f, '#ffd21f', subindo(0.86, 0.56), subindo(0.92, 0.63));
      for (const [graus, altura] of [
        [118, 0.72],
        [128, 0.8],
        [140, 0.73],
        [130, 0.66],
      ] as const)
        for (const lado of [1, -1]) estrela(f, '#ffffff', graus * lado, altura, 0.03);
      lateral(f, '81', '#ffffff', { graus: 95, altura: 0.33, tamanho: 0.16 });
    },
  },
  leclerc: {
    cor: '#e3101c',
    cor2: '#ffffff',
    desenhar: (f) => {
      fundo(f, '#e3101c');
      faixa(f, '#ffffff', subindo(0.78, 0.5), 1);
      faixa(f, '#ffffff', 0, 0.09);
      lateral(f, '16', '#ffffff', { graus: 112, altura: 0.46, tamanho: 0.2 });
    },
  },
  hamilton: {
    cor: '#ffd800',
    cor2: '#d40f16',
    desenhar: (f) => {
      fundo(f, '#ffd800');
      faixa(f, '#d40f16', subindo(0.76, 0.52), subindo(0.84, 0.62));
      faixa(f, '#d40f16', 0.95, 1);
      for (let i = 0; i < 7; i += 1) estrela(f, '#d40f16', 90 + i * 30, 0.17, 0.035);
      lateral(f, '44', '#d40f16', { graus: 110, altura: 0.42, tamanho: 0.19 });
    },
  },
  russell: {
    cor: '#35bff2',
    cor2: '#101418',
    desenhar: (f) => {
      fundo(f, '#35bff2');
      faixa(f, '#101418', subindo(0.32, 0.26), subindo(0.4, 0.42));
      forma(f, '#101418', [
        [60, 1],
        [100, 0.84],
        [180, 0.8],
        [180, 1],
      ]);
      lateral(f, '63', '#0b4e80', { graus: 118, altura: 0.62, tamanho: 0.24, contorno: '#101418' });
    },
  },
  antonelli: {
    cor: '#f4f6f8',
    cor2: '#17a04a',
    desenhar: (f) => {
      fundo(f, '#f4f6f8');
      faixa(f, '#101418', 0, subindo(0.2, 0.12));
      faixa(f, '#38c0f0', subindo(0.2, 0.12), subindo(0.27, 0.19));
      faixa(f, '#139a43', subindo(0.7, 0.46), subindo(0.78, 0.56));
      faixa(f, '#d8202c', subindo(0.87, 0.66), subindo(0.96, 0.78));
      lateral(f, '12', '#101418', { graus: 100, altura: 0.38, tamanho: 0.17 });
    },
  },
  max_verstappen: {
    cor: '#f5f6f8',
    cor2: '#d5162b',
    desenhar: (f) => {
      fundo(f, '#f5f6f8');
      faixa(f, '#d5162b', 0, subindo(0.2, 0.16));
      faixa(f, '#1b3fa6', subindo(0.84, 0.72), 1);
      listra(f, '#d5162b', 0.16);
      forma(f, '#1b3fa6', [
        [70, 0.32],
        [180, 0.24],
        [180, 0.36],
        [80, 0.42],
      ]);
      lateral(f, '3', '#d5162b', { graus: 118, altura: 0.58, tamanho: 0.24, contorno: '#ffc906' });
    },
  },
  hadjar: {
    cor: '#ffd92e',
    cor2: '#6b2fb5',
    desenhar: (f) => {
      fundo(f, '#17131f');
      faixa(f, '#ffd92e', 0, subindo(0.34, 0.24));
      faixa(f, '#6b2fb5', subindo(0.34, 0.24), subindo(0.52, 0.5));
      faixa(f, '#ffd92e', subindo(0.84, 0.66), subindo(0.93, 0.76));
      lateral(f, '6', '#ffd92e', { graus: 122, altura: 0.6, tamanho: 0.2 });
    },
  },
  albon: {
    cor: '#e4e8ee',
    cor2: '#1a50d8',
    desenhar: (f) => {
      fundo(f, '#e4e8ee');
      faixa(f, '#1a50d8', 0, subindo(0.26, 0.2));
      faixa(f, '#a9b3c1', subindo(0.62, 0.42), subindo(0.76, 0.6));
      faixa(f, '#1a50d8', subindo(0.93, 0.86), 1);
      lateral(f, '23', '#1a50d8', { graus: 116, altura: 0.4, tamanho: 0.18 });
    },
  },
  sainz: {
    cor: '#d9121f',
    cor2: '#ffc61a',
    desenhar: (f) => {
      fundo(f, '#d9121f');
      faixa(f, '#ffc61a', subindo(0.56, 0.46), subindo(0.82, 0.7));
      faixa(f, '#123a9c', subindo(0.9, 0.8), 1);
      faixa(f, '#123a9c', 0, 0.14);
      lateral(f, '55', '#d9121f', { graus: 118, altura: 0.62, tamanho: 0.19 });
    },
  },
  alonso: {
    cor: '#2a7de0',
    cor2: '#ffd21c',
    desenhar: (f) => {
      fundo(f, '#ffd21c');
      faixa(f, '#174fc0', 0, subindo(0.3, 0.2));
      faixa(f, '#4ec0f5', subindo(0.3, 0.2), subindo(0.4, 0.36));
      faixa(f, '#e8301f', subindo(0.68, 0.56), subindo(0.78, 0.68));
      faixa(f, '#174fc0', subindo(0.86, 0.78), 1);
      lateral(f, '14', '#174fc0', { graus: 116, altura: 0.47, tamanho: 0.14 });
    },
  },
  stroll: {
    cor: '#17191b',
    cor2: '#5b6166',
    desenhar: (f) => {
      fundo(f, '#17191b');
      for (let i = 0; i < 4; i += 1) {
        const y = 0.36 + i * 0.1;
        forma(f, '#5b6166', [
          [62, y + 0.05],
          [165 - i * 18, y - 0.06],
          [150 - i * 18, y],
          [64, y + 0.1],
        ]);
      }
      faixa(f, '#cedc00', 0.94, 0.97);
      lateral(f, '18', '#cedc00', { graus: 140, altura: 0.8, tamanho: 0.12 });
    },
  },
  lawson: {
    cor: '#fafafb',
    cor2: '#ff4fa0',
    desenhar: (f) => {
      fundo(f, '#fafafb');
      faixa(f, '#ff4fa0', 0, subindo(0.18, 0.12));
      // A folha de samambaia: um talo e as folhinhas.
      for (let i = 0; i < 9; i += 1) {
        const x = 70 + i * 9;
        const y = 0.74 - i * 0.045;
        forma(f, '#b9c0c9', [
          [x, y],
          [x + 4, y - 0.13 + i * 0.008],
          [x + 9, y - 0.03],
        ]);
        forma(f, '#b9c0c9', [
          [x, y],
          [x + 12, y + 0.1 - i * 0.006],
          [x + 10, y - 0.01],
        ]);
      }
      faixa(f, '#ff4fa0', subindo(0.88, 0.8), 1);
      lateral(f, '30', '#ff4fa0', { graus: 92, altura: 0.36, tamanho: 0.15 });
    },
  },
  lindblad: {
    cor: '#1c49c8',
    cor2: '#c8ff1e',
    desenhar: (f) => {
      fundo(f, '#1c49c8');
      faixa(f, '#c8ff1e', 0, subindo(0.2, 0.14));
      faixa(f, '#5cb8ff', subindo(0.4, 0.28), subindo(0.52, 0.42));
      faixa(f, '#e6213a', subindo(0.8, 0.62), subindo(0.88, 0.72));
      faixa(f, '#c8ff1e', subindo(0.88, 0.72), subindo(0.93, 0.78));
      lateral(f, '41', '#ffffff', { graus: 118, altura: 0.56, tamanho: 0.18 });
    },
  },
  gasly: {
    cor: '#2352d6',
    cor2: '#ffffff',
    desenhar: (f) => {
      fundo(f, '#2352d6');
      listra(f, '#ffffff', 0.27);
      listra(f, '#1b2a7a', 0.09, { meio: -0.18 });
      listra(f, '#e0202e', 0.09, { meio: 0.18 });
      lateral(f, '10', '#ffffff', { graus: 105, altura: 0.6, tamanho: 0.22 });
    },
  },
  colapinto: {
    cor: '#7cc8f2',
    cor2: '#ffffff',
    desenhar: (f) => {
      fundo(f, '#7cc8f2');
      faixa(f, '#ffffff', subindo(0.42, 0.36), subindo(0.72, 0.64));
      for (let i = 0; i < 12; i += 1)
        forma(f, ['#101418', '#e5404a', '#ffffff', '#ffc531'][i % 4] ?? '#ffffff', [
          [i * 15, 0],
          [i * 15 + 15, 0.24],
          [i * 15 - 10, 0.24],
        ]);
      forma(f, '#101418', [
        [70, 0.98],
        [180, 0.84],
        [180, 1],
        [70, 1],
      ]);
      lateral(f, '43', '#101418', { graus: 115, altura: 0.53, tamanho: 0.2 });
    },
  },
  ocon: {
    cor: '#e01a22',
    cor2: '#ffffff',
    desenhar: (f) => {
      fundo(f, '#e01a22');
      // A torre no alto, de frente para trás.
      listra(f, '#ffffff', 0.05, { frente: 0.3, tras: 0.3 });
      forma(f, '#ffffff', [
        [150, 0.36],
        [180, 0.12],
        [180, 0.36],
      ]);
      faixa(f, '#7c0c12', subindo(0.86, 0.7), 1);
      lateral(f, '31', '#ffffff', { graus: 112, altura: 0.53, tamanho: 0.22 });
    },
  },
  bearman: {
    cor: '#1f56e0',
    cor2: '#e4ff33',
    desenhar: (f) => {
      fundo(f, '#1f56e0');
      faixa(f, '#ffffff', subindo(0.3, 0.2), subindo(0.36, 0.3));
      faixa(f, '#ffffff', subindo(0.86, 0.66), subindo(0.94, 0.8));
      faixa(f, '#e4ff33', 0, 0.1);
      lateral(f, '87', '#e4ff33', { graus: 114, altura: 0.5, tamanho: 0.2 });
    },
  },
  hulkenberg: {
    cor: '#efece4',
    cor2: '#ff6a1a',
    desenhar: (f) => {
      fundo(f, '#efece4');
      listra(f, '#b4b9bf', 0.24);
      listra(f, '#ff6a1a', 0.025, { meio: 0.27 });
      listra(f, '#ff6a1a', 0.025, { meio: -0.27 });
      for (const [graus, altura] of [
        [70, 0.3],
        [150, 0.4],
        [135, 0.24],
      ] as const)
        for (const lado of [1, -1]) estrela(f, '#ff6a1a', graus * lado, altura, 0.028);
      lateral(f, 'HULK', '#22252a', { graus: 108, altura: 0.72, tamanho: 0.17 });
    },
  },
  bortoleto: {
    cor: '#0f9a49',
    cor2: '#ffd91f',
    desenhar: (f) => {
      fundo(f, '#0f9a49');
      faixa(f, '#ffffff', subindo(0.32, 0.26), subindo(0.42, 0.42));
      for (let i = 0; i < 3; i += 1) {
        const y = 0.52 + i * 0.1;
        forma(f, '#ffd91f', [
          [64, y + 0.08],
          [168 - i * 20, y - 0.04],
          [64, y + 0.02],
        ]);
      }
      faixa(f, '#ffd91f', 0, 0.17);
      faixa(f, '#123c9c', 0, 0.09);
      lateral(f, '5', '#ffffff', { graus: 150, altura: 0.72, tamanho: 0.18 });
    },
  },
  perez: {
    cor: '#9dff3c',
    cor2: '#101418',
    desenhar: (f) => {
      fundo(f, '#9dff3c');
      faixa(f, '#0a7a3f', subindo(0.22, 0.2), subindo(0.27, 0.26));
      faixa(f, '#ffffff', subindo(0.27, 0.26), subindo(0.32, 0.32));
      faixa(f, '#d8202c', subindo(0.32, 0.32), subindo(0.37, 0.38));
      faixa(f, '#101418', subindo(0.85, 0.72), 1);
      lateral(f, '11', '#101418', { graus: 116, altura: 0.56, tamanho: 0.21 });
    },
  },
  bottas: {
    cor: '#3a6fd0',
    cor2: '#c4cad2',
    desenhar: (f) => {
      fundo(f, '#15171b');
      manchas(f, ['#2f67d2', '#c4cad2', '#6c747e'], 16, 0.16, { semente: 21 });
      faixa(f, '#15171b', 0, 0.1);
      lateral(f, '77', '#ffffff', { altura: 0.56, tamanho: 0.21, contorno: '#15171b' });
    },
  },
  // Da história: saem na roleta.
  grosjean: {
    cor: '#1d3f9e',
    cor2: '#ffffff',
    desenhar: (f) => {
      fundo(f, '#1d3f9e');
      faixa(f, '#ffffff', subindo(0.62, 0.42), subindo(0.78, 0.6));
      faixa(f, '#d8202c', subindo(0.78, 0.6), 1);
      lateral(f, '8', '#ffffff', { graus: 112, altura: 0.34, tamanho: 0.2 });
    },
  },
  kobayashi: {
    cor: '#f4f5f7',
    cor2: '#d8202c',
    desenhar: (f) => {
      fundo(f, '#f4f5f7');
      ondas(f, '#d8202c', 6, 0.02);
      faixa(f, '#d8202c', 0, 0.14);
      faixa(f, '#101112', subindo(0.88, 0.76), 1);
    },
  },
  barrichello: {
    cor: '#f4f5f7',
    cor2: '#1b57c4',
    desenhar: (f) => {
      fundo(f, '#f4f5f7');
      faixa(f, '#1b57c4', 0, subindo(0.26, 0.2));
      forma(f, '#d8202c', [
        [58, 0.5],
        [180, 0.34],
        [180, 0.56],
        [70, 0.66],
      ]);
      faixa(f, '#1b57c4', subindo(0.88, 0.74), 1);
    },
  },
  button: {
    cor: '#f4f5f7',
    cor2: '#d5162b',
    desenhar: (f) => {
      fundo(f, '#f4f5f7');
      listra(f, '#d5162b', 0.12);
      faixa(f, '#1b3fa6', subindo(0.44, 0.38), subindo(0.54, 0.5));
      faixa(f, '#d5162b', subindo(0.84, 0.7), subindo(0.94, 0.82));
      lateral(f, '22', '#1b3fa6', { graus: 118, altura: 0.64, tamanho: 0.18 });
    },
  },
  ricciardo: {
    cor: '#23262c',
    cor2: '#ff7a1a',
    desenhar: (f) => {
      fundo(f, '#23262c');
      faixa(f, '#ff7a1a', subindo(0.26, 0.2), subindo(0.4, 0.4));
      faixa(f, '#38c0f0', subindo(0.8, 0.64), subindo(0.92, 0.8));
      lateral(f, '3', '#ffffff', { graus: 114, altura: 0.58, tamanho: 0.24, contorno: '#ff7a1a' });
    },
  },
  raikkonen: {
    cor: '#17181b',
    cor2: '#e0202e',
    desenhar: (f) => {
      fundo(f, '#17181b');
      faixa(f, '#c4cad2', subindo(0.3, 0.22), subindo(0.36, 0.3));
      forma(f, '#e0202e', [
        [60, 0.72],
        [180, 0.46],
        [180, 0.66],
        [66, 0.86],
      ]);
      lateral(f, '7', '#c4cad2', { graus: 120, altura: 0.44, tamanho: 0.18 });
    },
  },
  vettel: {
    cor: '#f2f3f5',
    cor2: '#1c2f86',
    desenhar: (f) => {
      fundo(f, '#f2f3f5');
      listra(f, '#101112', 0.2);
      listra(f, '#e0202e', 0.13);
      listra(f, '#ffce1f', 0.06);
      faixa(f, '#1c2f86', subindo(0.8, 0.64), 1);
      lateral(f, '5', '#1c2f86', { graus: 112, altura: 0.46, tamanho: 0.2 });
    },
  },
  mansell: {
    cor: '#f4f5f7',
    cor2: '#1b3fa6',
    desenhar: (f) => {
      fundo(f, '#f4f5f7');
      // As setas azuis e vermelhas que vêm da nuca.
      forma(f, '#1b3fa6', [
        [48, 0.62],
        [180, 0.2],
        [180, 0.5],
      ]);
      forma(f, '#d8202c', [
        [56, 0.7],
        [180, 0.56],
        [180, 0.78],
      ]);
      faixa(f, '#1b3fa6', 0, 0.12);
    },
  },
  prost: {
    cor: '#1c49c8',
    cor2: '#ffffff',
    desenhar: (f) => {
      fundo(f, '#f4f5f7');
      faixa(f, '#1c49c8', 0, subindo(0.34, 0.28));
      listra(f, '#f4f5f7', 0.1);
      faixa(f, '#1c49c8', subindo(0.62, 0.52), subindo(0.76, 0.68));
      faixa(f, '#d8202c', subindo(0.88, 0.8), 1);
    },
  },
  schumacher: {
    cor: '#d9121f',
    cor2: '#ffffff',
    desenhar: (f) => {
      fundo(f, '#d9121f');
      listra(f, '#101112', 0.18);
      listra(f, '#ffce1f', 0.05);
      for (let i = 0; i < 4; i += 1)
        for (const lado of [1, -1])
          estrela(f, '#ffffff', (74 + i * 26) * lado, 0.36 + (i % 2) * 0.1, 0.04);
      faixa(f, '#ffffff', subindo(0.86, 0.72), subindo(0.93, 0.8));
    },
  },
};

const simples = (cor: string, cor2: string, cor3: string, numero = ''): Capacete => ({
  cor,
  cor2,
  desenhar: (f) => {
    fundo(f, cor);
    faixa(f, cor2, subindo(0.3, 0.24), subindo(0.4, 0.4));
    faixa(f, cor3, subindo(0.82, 0.68), subindo(0.92, 0.8));
    if (numero) lateral(f, numero, cor3, { altura: 0.58, tamanho: 0.18 });
  },
});

/** Amarelo com as duas faixas: o capacete mais famoso de todos. */
const DO_SENNA: Capacete = {
  cor: '#ffdd17',
  cor2: '#0c8f43',
  desenhar: (f) => {
    fundo(f, '#ffdd17');
    faixa(f, '#0c8f43', subindo(0.29, 0.34), subindo(0.41, 0.46));
    faixa(f, '#123c9c', subindo(0.78, 0.66), subindo(0.9, 0.78));
  },
};

/** Quem corria com os carros de coleção. */
const DA_HISTORIA = {
  vettel: simples('#f2f3f5', '#1c2f86', '#e0202e'),
  alonso: DOS_PILOTOS.alonso ?? DO_SENNA,
  hamiltonAmarelo: simples('#ffd800', '#0c8f43', '#d5162b'),
  button: simples('#f4f5f7', '#d5162b', '#1b3fa6'),
  raikkonen: simples('#17181b', '#e0202e', '#c4cad2'),
  bottas: simples('#1c49c8', '#ffffff', '#4ec0f5'),
  diResta: simples('#1d3f9e', '#ffffff', '#4ec0f5'),
  hulkenberg: simples('#101418', '#c8ff1e', '#ffffff'),
  ricciardo: simples('#23262c', '#ff7a1a', '#38c0f0', '3'),
  pic: simples('#c8ff1e', '#101418', '#ffffff'),
  bianchi: simples('#f4f5f7', '#d5162b', '#1b3fa6'),
} as const;

export const DOS_VEICULOS: Record<string, Capacete> = {
  'senna-lotus-98t': DO_SENNA,
  'senna-fw16': DO_SENNA,
  'senna-mp4-5': DO_SENNA,
  'senna-mp4-4': DO_SENNA,
  'historico-a523': DOS_PILOTOS.gasly ?? DO_SENNA,
  'historico-amr23': DA_HISTORIA.alonso,
  'historico-rb19': DOS_PILOTOS.max_verstappen ?? DO_SENNA,
  'historico-mcl39': DOS_PILOTOS.norris ?? DO_SENNA,
  'historico-mcl35m': DA_HISTORIA.ricciardo,
  'historico-sf90': DOS_PILOTOS.leclerc ?? DO_SENNA,
  'historico-rb9': DA_HISTORIA.vettel,
  'historico-f138': DA_HISTORIA.alonso,
  'historico-w04': DA_HISTORIA.hamiltonAmarelo,
  'historico-mp4-28': DA_HISTORIA.button,
  'historico-e21': DA_HISTORIA.raikkonen,
  'historico-fw35': DA_HISTORIA.bottas,
  'historico-vjm06': DA_HISTORIA.diResta,
  'historico-c32': DA_HISTORIA.hulkenberg,
  'historico-str8': DA_HISTORIA.ricciardo,
  'historico-ct03': DA_HISTORIA.pic,
  'historico-mr02': DA_HISTORIA.bianchi,
};

/** Os capacetes que saem dos baús (o nome é o do cosmético `capacete:<nome>`). */
export const SKINS: Record<string, Capacete> = {
  bandeirada: {
    cor: '#f4f5f7',
    cor2: '#101112',
    desenhar: (f) => {
      fundo(f, '#f4f5f7');
      xadrez(f, '#101112', 0.5, 1, 6);
      faixa(f, '#e0202e', 0.46, 0.5);
      listra(f, '#101112', 0.14, { frente: 0.46, tras: 0.46 });
    },
  },
  neon: {
    cor: '#ff2d95',
    cor2: '#1df2ff',
    desenhar: (f) => {
      fundo(f, '#160b26');
      faixa(f, '#ff2d95', subindo(0.3, 0.18), subindo(0.44, 0.3));
      faixa(f, '#1df2ff', subindo(0.7, 0.5), subindo(0.8, 0.6));
      faixa(f, '#ff2d95', subindo(0.86, 0.68), subindo(0.9, 0.72));
      faixa(f, '#1df2ff', 0, 0.09);
    },
  },
  camuflado: {
    cor: '#5d6b3a',
    cor2: '#c2b280',
    desenhar: (f) => {
      fundo(f, '#5d6b3a');
      manchas(f, ['#2e3520', '#c2b280', '#3f4a28'], 30, 0.12, { semente: 5 });
    },
  },
  retro: {
    cor: '#f3ead6',
    cor2: '#e2622a',
    desenhar: (f) => {
      fundo(f, '#f3ead6');
      listra(f, '#e2622a', 0.34);
      listra(f, '#f0a63a', 0.23);
      listra(f, '#2f5d6b', 0.12);
    },
  },
  brasil: {
    cor: '#0f9a49',
    cor2: '#ffd91f',
    desenhar: (f) => {
      fundo(f, '#0f9a49');
      forma(f, '#ffd91f', [
        [66, 0.56],
        [115, 0.3],
        [164, 0.56],
        [115, 0.82],
      ]);
      forma(
        f,
        '#123c9c',
        Array.from({ length: 24 }, (_, i): [number, number] => [
          115 + Math.cos((i / 24) * Math.PI * 2) * 19,
          0.56 + Math.sin((i / 24) * Math.PI * 2) * 0.135,
        ]),
      );
      faixa(f, '#ffd91f', 0, 0.12);
    },
  },
  chamas: {
    cor: '#ff7a1a',
    cor2: '#15100f',
    desenhar: (f) => {
      fundo(f, '#15100f');
      chamas(f, '#e0261a', 0.74, 0.42);
      chamas(f, '#ff7a1a', 0.84, 0.38);
      chamas(f, '#ffd23a', 0.96, 0.32);
    },
  },
  tubarao: {
    cor: '#5f7d92',
    cor2: '#f4f5f7',
    desenhar: (f) => {
      fundo(f, '#5f7d92');
      faixa(f, '#f4f5f7', subindo(0.76, 0.6), 1);
      // A boca aberta embaixo da viseira, com os dentes para dentro.
      forma(f, '#7d1220', [
        [0, 0.7],
        [70, 0.62],
        [96, 0.7],
        [66, 0.9],
        [0, 0.95],
      ]);
      for (let i = 0; i < 9; i += 1) {
        forma(f, '#ffffff', [
          [i * 9, 0.69],
          [i * 9 + 9, 0.69],
          [i * 9 + 4.5, 0.78],
        ]);
        forma(f, '#ffffff', [
          [i * 9, 0.94],
          [i * 9 + 9, 0.92],
          [i * 9 + 4.5, 0.84],
        ]);
      }
      forma(f, '#ffffff', [
        [92, 0.36],
        [118, 0.34],
        [112, 0.44],
        [96, 0.45],
      ]);
      forma(f, '#101112', [
        [102, 0.36],
        [111, 0.36],
        [109, 0.43],
        [103, 0.43],
      ]);
      for (let i = 0; i < 3; i += 1)
        forma(f, '#33495a', [
          [128 + i * 11, 0.5],
          [133 + i * 11, 0.5],
          [128 + i * 11, 0.66],
          [123 + i * 11, 0.66],
        ]);
    },
  },
  circuito: {
    cor: '#0c2b2a',
    cor2: '#29f0b0',
    desenhar: (f) => {
      fundo(f, '#0b2322');
      tracos(f, '#29f0b0', 34, 0.012);
      faixa(f, '#29f0b0', 0.95, 0.98);
    },
  },
  caveira: {
    cor: '#141416',
    cor2: '#f1ede2',
    desenhar: (f) => {
      fundo(f, '#141416');
      faixa(f, '#f1ede2', subindo(0.2, 0.3), (g) => (g < 100 ? 1 : 0.3 + (180 - g) * 0.004));
      forma(f, '#141416', [
        [14, 0.72],
        [24, 0.72],
        [18, 0.62],
        [8, 0.62],
      ]);
      for (let i = 0; i < 7; i += 1)
        forma(f, '#141416', [
          [i * 9 + 3, 0.8],
          [i * 9 + 5, 0.8],
          [i * 9 + 5, 0.97],
          [i * 9 + 3, 0.97],
        ]);
      forma(f, '#141416', [
        [0, 0.875],
        [66, 0.875],
        [66, 0.895],
        [0, 0.895],
      ]);
    },
  },
  galaxia: {
    cor: '#4b2a9e',
    cor2: '#ff6ad5',
    desenhar: (f) => {
      fundo(f, '#0a0820');
      manchas(f, ['#5b2fd0', '#c0349e', '#1f6fe0', '#ff6ad5'], 26, 0.3, {
        semente: 9,
        borrada: true,
      });
      manchas(f, ['#ffffff'], 130, 0.006, { semente: 31 });
    },
  },
  dragao: {
    cor: '#7a0f1c',
    cor2: '#f2b632',
    desenhar: (f) => {
      fundo(f, '#7a0f1c');
      const { g, l, a } = f;
      // Escamas em fileiras, com a borda dourada.
      g.lineWidth = a * 0.008;
      g.strokeStyle = '#f2b632';
      for (let j = 0; j < 10; j += 1)
        for (let i = 0; i < 40; i += 1) {
          g.beginPath();
          g.fillStyle = (i + j) % 3 ? '#a3182a' : '#c9303a';
          g.arc(
            ((i + (j % 2) / 2) / 40) * l,
            (0.98 - j * 0.09) * a,
            (l / 40) * 0.56,
            0,
            Math.PI,
            true,
          );
          g.fill();
          g.stroke();
        }
      listra(f, '#f2b632', 0.06);
    },
  },
  cromado: {
    cor: '#dfe5ec',
    cor2: '#8b97a6',
    metal: true,
    viseira: '#1b3b7a',
    desenhar: (f) => {
      fundo(f, '#e8edf3');
      faixa(f, '#8b97a6', subindo(0.8, 0.62), subindo(0.84, 0.66));
      faixa(f, '#8b97a6', subindo(0.3, 0.24), subindo(0.33, 0.27));
    },
  },
  ouro: {
    cor: '#f0bd3a',
    cor2: '#1a1408',
    metal: true,
    viseira: '#3a2404',
    desenhar: (f) => {
      fundo(f, '#f5bf3c');
      faixa(f, '#1a1408', subindo(0.78, 0.6), subindo(0.88, 0.72));
      for (let i = 0; i < 8; i += 1) estrela(f, '#1a1408', 45 * i + 22, 0.24, 0.045);
    },
  },
  senna: DO_SENNA,
};
