// Pit stop em 3D: a roupa dos mecânicos. As cores de cada equipe e a folha com o desenho do
// macacão, do capacete, das luvas e das botas (cor, aspereza e dobras do tecido).
import * as THREE from 'three';
import type { NivelDaCorrida } from '../nivel-da-corrida';

export interface Uniforme {
  /** A cor da equipe na pista e a segunda cor: vestem quem não tem uniforme próprio. */
  cor: string;
  cor2: string;
  /** O id da equipe. Sem ele (pintura do jogador, divisões de base) valem `cor` e `cor2`. */
  equipe?: string | undefined;
  nivel: NivelDaCorrida;
}

export interface CoresDoUniforme {
  tronco: string;
  /** Do ombro ao cotovelo e a faixa que desce do lado do corpo. */
  ombro: string;
  calca: string;
  /** Vivos, joelheira e faixa do capacete. */
  detalhe: string;
  capacete: string;
  luva: string;
  /** O nome nas costas e no peito. */
  nome: string;
  letra: string;
  /** O lado esquerdo do peito e as costas em outra cor (Cadillac). */
  metade?: string;
}

const UNIFORMES: Record<string, CoresDoUniforme> = {
  mclaren: {
    tronco: '#f57a00',
    ombro: '#f57a00',
    calca: '#22242a',
    detalhe: '#ff8a10',
    capacete: '#f57a00',
    luva: '#1a1b20',
    nome: 'McLAREN',
    letra: '#15161a',
  },
  mercedes: {
    tronco: '#1d1f23',
    ombro: '#1d1f23',
    calca: '#1d1f23',
    detalhe: '#00c5b7',
    capacete: '#23262b',
    luva: '#121316',
    nome: 'MERCEDES',
    letra: '#e8ecee',
  },
  ferrari: {
    tronco: '#cf0a12',
    ombro: '#cf0a12',
    calca: '#c10a11',
    detalhe: '#f4f1ea',
    capacete: '#cf0a12',
    luva: '#17171a',
    nome: 'FERRARI',
    letra: '#ffffff',
  },
  'red-bull-racing': {
    tronco: '#18264f',
    ombro: '#18264f',
    calca: '#152246',
    detalhe: '#e0183a',
    capacete: '#18264f',
    luva: '#12141c',
    nome: 'RED BULL',
    letra: '#ffc906',
  },
  williams: {
    tronco: '#0a2f85',
    ombro: '#0a2560',
    calca: '#0a2560',
    detalhe: '#1fb4f0',
    capacete: '#0a2f85',
    luva: '#11151f',
    nome: 'WILLIAMS',
    letra: '#ffffff',
  },
  'aston-martin': {
    tronco: '#045a4e',
    ombro: '#045a4e',
    calca: '#044a41',
    detalhe: '#cedc00',
    capacete: '#045a4e',
    luva: '#101614',
    nome: 'ASTON MARTIN',
    letra: '#f2f5f0',
  },
  'racing-bulls': {
    tronco: '#e9ebf0',
    ombro: '#e9ebf0',
    calca: '#22356f',
    detalhe: '#3a63e6',
    capacete: '#e9ebf0',
    luva: '#1a1d28',
    nome: 'RACING BULLS',
    letra: '#1d3aa8',
  },
  alpine: {
    tronco: '#0b57b8',
    ombro: '#101c3c',
    calca: '#101c3c',
    detalhe: '#ff7ab6',
    capacete: '#0b57b8',
    luva: '#121521',
    nome: 'ALPINE',
    letra: '#ffffff',
  },
  haas: {
    tronco: '#e8e8ea',
    ombro: '#1c1c20',
    calca: '#1c1c20',
    detalhe: '#e0102e',
    capacete: '#e8e8ea',
    luva: '#17171a',
    nome: 'HAAS',
    letra: '#e0102e',
  },
  audi: {
    tronco: '#a9adb3',
    ombro: '#26282c',
    calca: '#26282c',
    detalhe: '#f50537',
    capacete: '#26282c',
    luva: '#17181b',
    nome: 'AUDI',
    letra: '#15161a',
  },
  cadillac: {
    tronco: '#e4e5e8',
    ombro: '#1b1c20',
    calca: '#1b1c20',
    detalhe: '#b9bcc2',
    capacete: '#1b1c20',
    luva: '#141518',
    nome: 'CADILLAC',
    letra: '#ffffff',
    metade: '#1b1c20',
  },
};

const claridade = (cor: string) => {
  const c = new THREE.Color(cor);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
};

/** O uniforme da equipe, ou um feito com as duas cores de quem não tem o seu. */
export function coresDoUniforme({ cor, cor2, equipe }: Uniforme): CoresDoUniforme {
  const pronto = equipe === undefined ? undefined : UNIFORMES[equipe];
  if (pronto) return pronto;
  const claro = claridade(cor) > 0.35;
  return {
    tronco: cor,
    ombro: cor,
    calca: cor2,
    detalhe: claro ? '#17171b' : '#f1f1f3',
    capacete: cor,
    luva: '#17171b',
    nome: '',
    letra: claro ? '#17171b' : '#ffffff',
  };
}

/**
 * Onde cada parte fica na folha (0 a 1: x, y, largura, altura, y para baixo). Nas partes em
 * tubo, x dá a volta no corpo: 0 = direita, 1/4 = frente, 1/2 = esquerda, 3/4 = costas.
 */
export const FOLHA = {
  tronco: [0, 0, 1, 7 / 16],
  bracoE: [0, 7 / 16, 1 / 4, 3 / 8],
  bracoD: [1 / 4, 7 / 16, 1 / 4, 3 / 8],
  perna: [1 / 2, 7 / 16, 1 / 2, 3 / 8],
  capacete: [0, 13 / 16, 1 / 2, 3 / 16],
  viseira: [8 / 16, 13 / 16, 1 / 8, 3 / 32],
  luva: [10 / 16, 13 / 16, 1 / 8, 3 / 32],
  bota: [12 / 16, 13 / 16, 1 / 8, 3 / 32],
  sola: [14 / 16, 13 / 16, 1 / 8, 3 / 32],
  joelheira: [8 / 16, 29 / 32, 1 / 8, 3 / 32],
  gola: [10 / 16, 29 / 32, 1 / 8, 3 / 32],
  detalhe: [12 / 16, 29 / 32, 1 / 8, 3 / 32],
  radio: [14 / 16, 29 / 32, 1 / 8, 3 / 32],
} as const satisfies Record<string, readonly [number, number, number, number]>;
export type Parte = keyof typeof FOLHA;

const DOIS_PI = Math.PI * 2;
const morro = (x: number, meio: number, largura: number) =>
  Math.exp(-(((x - meio) / largura) ** 2));
/** Uma prega: lombo largo e vinco estreito, sem quina. */
const prega = (x: number) => 1 - 2 * Math.exp(-((Math.sin(x) / 0.42) ** 2));

/**
 * A altura do tecido em (x, y) da parte (-1 a 1): pregas onde a roupa dobra de verdade. Em x
 * tudo se repete a cada volta, para não haver emenda.
 */
function dobras(parte: Parte, x: number, y: number) {
  const v = x * DOIS_PI;
  const onda =
    Math.sin(v * 2 + y * 9) * 0.5 +
    Math.sin(v * 3 - y * 17 + 1.3) * 0.3 +
    Math.sin(v * 5 + y * 23 + 4) * 0.2;
  // Cada prega começa e acaba: sem isso viram anéis em volta do corpo.
  const pedaco = (giro: number, passo: number) =>
    0.5 + 0.5 * Math.sin(v * giro + y * passo + 2.1 * onda);
  if (parte === 'tronco') {
    const cintura = morro(y, 0.68, 0.09) * prega(y * 36 + onda * 2.2) * pedaco(3, 31);
    const axila = morro(y, 0.36, 0.15) * Math.cos(v) ** 2;
    return cintura * 0.7 + axila * prega(y * 17 + Math.sin(v * 2) * 2.6) * 0.45 + onda * 0.2;
  }
  if (parte === 'bracoE' || parte === 'bracoD') {
    const cotovelo = morro(y, 0.57, 0.12) * prega(y * 34 + onda * 2.4) * pedaco(1, 26);
    const punho = morro(y, 0.92, 0.08) * prega(y * 46 + onda * 1.6) * pedaco(2, 37);
    const ombro = morro(y, 0.24, 0.12) * prega(y * 19 + Math.sin(v + 0.6) * 2.4) * pedaco(1, 15);
    return cotovelo * 0.85 + punho * 0.6 + ombro * 0.5 + onda * 0.2;
  }
  if (parte === 'perna') {
    const joelho = morro(y, 0.56, 0.1) * prega(y * 38 + onda * 2.4) * pedaco(1, 29);
    const canela = morro(y, 0.9, 0.09) * prega(y * 44 + onda * 2) * pedaco(2, 33);
    const virilha = morro(y, 0.16, 0.12) * prega(y * 20 + Math.sin(v - 0.8) * 2.8) * pedaco(1, 13);
    return joelho * 0.75 + canela * 0.9 + virilha * 0.55 + onda * 0.22;
  }
  return 0;
}

const TUBOS = ['tronco', 'bracoE', 'bracoD', 'perna'] as const;
const ASPEREZA: Record<Parte, number> = {
  tronco: 0.82,
  bracoE: 0.82,
  bracoD: 0.82,
  perna: 0.84,
  capacete: 0.24,
  viseira: 0.07,
  luva: 0.72,
  bota: 0.55,
  sola: 0.9,
  joelheira: 0.5,
  gola: 0.9,
  detalhe: 0.5,
  radio: 0.45,
};

function tela(n: number) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  if (!g) throw new Error('Sem canvas 2D para o uniforme.');
  return [c, g] as const;
}

/** Desenha dentro de uma parte, com x e y de 0 a 1. */
function pincel(g: CanvasRenderingContext2D, n: number, parte: Parte) {
  const [px, py, pl, pa] = FOLHA[parte].map((k) => k * n) as [number, number, number, number];
  return {
    faixa(cor: string, x: number, y: number, l: number, a: number) {
      g.fillStyle = cor;
      g.fillRect(px + x * pl, py + y * pa, l * pl, a * pa);
    },
    forma(cor: string, pontos: readonly (readonly [number, number])[]) {
      g.fillStyle = cor;
      g.beginPath();
      for (const [x, y] of pontos) g.lineTo(px + x * pl, py + y * pa);
      g.fill();
    },
    /** `largura` é o máximo que o texto ocupa. */
    texto(cor: string, dito: string, x: number, y: number, altura: number, largura: number) {
      g.fillStyle = cor;
      g.font = `800 ${altura * pa}px 'Archivo Variable', Arial, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(dito, px + x * pl, py + y * pa, largura * pl);
    },
  };
}

function desenharCores(g: CanvasRenderingContext2D, n: number, c: CoresDoUniforme) {
  const tudo = (parte: Parte, cor: string) => pincel(g, n, parte).faixa(cor, 0, 0, 1, 1);
  const costura = 'rgba(0,0,0,.28)';

  tudo('tronco', c.tronco);
  const t = pincel(g, n, 'tronco');
  if (c.metade) t.faixa(c.metade, 0.25, 0, 0.75, 1);
  // Do lado do corpo, a faixa do ombro com um vivo de cada borda.
  if (c.ombro !== c.tronco)
    for (const x of [0, 0.5]) {
      t.faixa(c.ombro, x - 0.045, 0, 0.09, 0.76);
      if (x === 0) t.faixa(c.ombro, 0.955, 0, 0.045, 0.76);
    }
  for (const x of [0.052, 0.442, 0.552, 0.942]) t.faixa(c.detalhe, x, 0.1, 0.006, 0.64);
  // Da cintura para baixo é a calça; o cinto cobre a emenda.
  t.faixa(c.calca, 0, 0.76, 1, 0.24);
  t.faixa('#121317', 0, 0.735, 1, 0.045);
  t.faixa('#8d9097', 0.238, 0.738, 0.024, 0.038);
  t.faixa('#17181c', 0, 0, 1, 0.012);
  // Zíper, pala das costas e bolso.
  t.faixa(costura, 0.2475, 0.02, 0.005, 0.71);
  t.faixa(costura, 0.57, 0.245, 0.36, 0.006);
  t.faixa(costura, 0.29, 0.4, 0.07, 0.006);
  t.texto(c.letra, c.nome, 0.75, 0.36, 0.125, 0.235);
  t.faixa(c.detalhe, 0.65, 0.45, 0.2, 0.014);
  t.texto(c.metade ? '#15161a' : c.letra, c.nome, 0.178, 0.33, 0.052, 0.085);
  t.faixa(c.detalhe, 0.3, 0.315, 0.05, 0.028);

  for (const parte of ['bracoE', 'bracoD'] as const) {
    tudo(parte, c.tronco);
    const b = pincel(g, n, parte);
    if (c.metade && parte === 'bracoE') b.faixa(c.metade, 0, 0, 1, 1);
    if (c.ombro !== c.tronco) b.faixa(c.ombro, 0, 0, 1, 0.46);
    b.faixa(c.detalhe, 0, 0.455, 1, 0.022);
    b.faixa(costura, 0, 0.94, 1, 0.012);
    // Para fora: a direita do braço direito, a esquerda do esquerdo.
    const fora = parte === 'bracoE' ? 0.5 : 0;
    for (const x of [fora, fora + 1]) b.faixa(c.detalhe, x - 0.02, 0.5, 0.04, 0.42);
  }

  tudo('perna', c.calca);
  const p = pincel(g, n, 'perna');
  // A mesma folha veste as duas pernas: faixa dos dois lados, bolso e barra.
  for (const x of [0, 0.5, 1]) p.faixa(c.detalhe, x - 0.012, 0.08, 0.024, 0.84);
  for (const x of [0.07, 0.36]) p.faixa(costura, x, 0.3, 0.07, 0.008);
  p.faixa(costura, 0, 0.955, 1, 0.01);

  tudo('capacete', c.capacete);
  const k = pincel(g, n, 'capacete');
  const clara = claridade(c.capacete) > 0.35;
  // Uma faixa no alto, de trás para a frente, e uma cunha de cada lado.
  k.faixa(c.detalhe, 0.225, 0, 0.05, 0.42);
  k.faixa(c.detalhe, 0.715, 0, 0.07, 1);
  k.forma(c.detalhe, [
    [0.5, 0.42],
    [0.68, 0.5],
    [0.68, 0.58],
    [0.5, 0.52],
  ]);
  k.forma(c.detalhe, [
    [1, 0.42],
    [0.82, 0.5],
    [0.82, 0.58],
    [1, 0.52],
  ]);
  // A borracha em volta da viseira, a saída de ar do queixo e a borda de baixo.
  k.faixa('#0c0d10', 0.018, 0.43, 0.464, 0.27);
  for (const x of [0.17, 0.27]) k.faixa('#0c0d10', x, 0.8, 0.06, 0.045);
  k.faixa('#0c0d10', 0, 0.92, 1, 0.08);
  k.texto(clara ? '#15161a' : '#ffffff', c.nome, 0.635, 0.74, 0.1, 0.125);
  k.texto(clara ? '#15161a' : '#ffffff', c.nome, 0.865, 0.74, 0.1, 0.125);

  tudo('viseira', '#0b0d12');
  tudo('luva', c.luva);
  pincel(g, n, 'luva').faixa(c.detalhe, 0, 0, 1, 0.16);
  tudo('bota', '#17181c');
  tudo('sola', '#0d0d0f');
  tudo('joelheira', '#1d1e23');
  tudo('gola', '#1a1b1f');
  tudo('detalhe', c.detalhe);
  tudo('radio', '#0f1013');
}

/** Clareia o lombo e escurece o vinco, para a dobra aparecer até de longe e sem relevo. */
function sombrear(g: CanvasRenderingContext2D, n: number, relevo: Float32Array) {
  const img = g.getImageData(0, 0, n, n);
  const d = img.data;
  for (let i = 0; i < relevo.length; i += 1) {
    const h = relevo[i] ?? 0;
    if (h === 0) continue;
    const k = 1 + 0.17 * h;
    for (let c = i * 4; c < i * 4 + 3; c += 1) d[c] = (d[c] ?? 0) * k;
  }
  g.putImageData(img, 0, 0);
}

function relevoDoTecido(n: number) {
  const relevo = new Float32Array(n * n);
  for (const parte of TUBOS) {
    const [x0, y0, l, a] = FOLHA[parte].map((k) => k * n) as [number, number, number, number];
    for (let y = 0; y < a; y += 1)
      for (let x = 0; x < l; x += 1) relevo[(y0 + y) * n + x0 + x] = dobras(parte, x / l, y / a);
  }
  return relevo;
}

function normais(relevo: Float32Array, n: number) {
  const [c, g] = tela(n);
  const img = g.createImageData(n, n);
  const forca = n / 190;
  const h = (x: number, y: number) =>
    relevo[Math.min(n - 1, Math.max(0, y)) * n + Math.min(n - 1, Math.max(0, x))] ?? 0;
  for (let y = 0; y < n; y += 1)
    for (let x = 0; x < n; x += 1) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * forca;
      const dy = (h(x, y + 1) - h(x, y - 1)) * forca;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * n + x) * 4;
      img.data[i] = (0.5 - dx / l / 2) * 255;
      img.data[i + 1] = (0.5 + dy / l / 2) * 255;
      img.data[i + 2] = (0.5 + 1 / l / 2) * 255;
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  return c;
}

/** Um material só veste o corpo inteiro: cada material a mais seria mais um desenho por pessoa. */
export function materialDoUniforme(u: Uniforme) {
  const leve = u.nivel === 'leve';
  const n = leve ? 512 : u.nivel === 'medio' ? 1024 : 2048;
  // O relevo é liso: metade do tamanho da cor basta.
  const m = Math.min(1024, n / (leve ? 1 : 2));
  const relevo = relevoDoTecido(m);
  const [sombra, gs] = tela(m);
  gs.fillStyle = '#808080';
  gs.fillRect(0, 0, m, m);
  sombrear(gs, m, relevo);

  const [cores, g] = tela(n);
  desenharCores(g, n, coresDoUniforme(u));
  g.globalCompositeOperation = 'soft-light';
  g.drawImage(sombra, 0, 0, n, n);

  const [aspera, ga] = tela(64);
  for (const parte of Object.keys(FOLHA) as Parte[]) {
    const v = Math.round(ASPEREZA[parte] * 255);
    pincel(ga, 64, parte).faixa(`rgb(${v},${v},${v})`, 0, 0, 1, 1);
  }
  const textura = (c: HTMLCanvasElement, cor = false) => {
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = leve ? 1 : 4;
    if (cor) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const material = new THREE.MeshStandardMaterial({
    map: textura(cores, true),
    roughnessMap: textura(aspera),
    roughness: 1,
    metalness: 0,
  });
  if (!leve) material.normalMap = textura(normais(relevo, m));
  return material;
}
