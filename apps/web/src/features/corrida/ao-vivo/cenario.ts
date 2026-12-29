import { circuitoDaProva } from '@drs/contracts';
import type { Pista } from '../pista';
import { pontoNaLinhaIdeal } from './linhaIdeal';
import { dentroDoPit, ladoDoPitNo2D, lugarDoBox, PIT_NO_2D, pitDaPista } from './pit-lane';
import { type Textura, textura } from './texturas';

/**
 * O cenário da pista na corrida 2D: zebras, brita, asfalto com borracha,
 * faixas, setores, placas de freada, pit lane, arquibancadas, o que marca
 * cada circuito (árvores de Monza, mar de Mônaco, neon de Las Vegas…) e a
 * hora do dia. Tudo vira grupos de Path2D montados uma vez por pista: cada
 * quadro só pinta alguns grupos. No PC fraco ("leve") fica só o essencial.
 */

export type HoraDaCorrida = 'dia' | 'entardecer' | 'noite';

type Marca = 'parque' | 'floresta' | 'campo' | 'cidade' | 'neon' | 'deserto' | 'dunas' | 'marina';

type Lado = 'fora' | 'dentro';

interface Agua {
  /** Onde fica (fração da volta) e de que lado do traçado. */
  fracao: number;
  lado: Lado;
  /** Raio e distância da pista (no mundo de 0 a 1000). */
  raio: number;
  distancia: number;
}

interface Extra {
  tipo: 'roda-gigante' | 'torre' | 'estadio' | 'esfera' | 'predio-sobre-a-pista' | 'tunel';
  fracao: number;
  lado?: Lado;
  distancia?: number;
  /** Até onde vai (túnel): fração da volta. */
  ate?: number;
}

export interface DadosDoCenario {
  hora: HoraDaCorrida;
  marca: Marca;
  agua?: Agua[];
  /** Lago no meio do traçado (Albert Park, Interlagos). */
  lagoNoMeio?: boolean;
  extras?: Extra[];
  /** As curvas famosas: nome e onde ficam (fração da volta, aproximada; o ponto vai para a curva mais perto). */
  curvas: (readonly [string, number])[];
}

/**
 * Cada circuito como ele é: corridas de noite (Bahrein, Jidá, Singapura, Las
 * Vegas, Catar), o entardecer de Abu Dhabi, o que tem em volta e os nomes das
 * curvas famosas, na ordem da volta.
 */
export const CENARIOS: Record<string, DadosDoCenario> = {
  albert_park: {
    hora: 'dia',
    marca: 'parque',
    lagoNoMeio: true,
    curvas: [
      ['Jones', 0.06],
      ['Lauda', 0.35],
      ['Clark', 0.468],
      ['Waite', 0.65],
    ],
  },
  shanghai: {
    hora: 'dia',
    marca: 'campo',
    curvas: [
      ['Caracol (T1)', 0.049],
      ['Hairpin (T14)', 0.81],
    ],
  },
  suzuka: {
    hora: 'dia',
    marca: 'parque',
    extras: [{ tipo: 'roda-gigante', fracao: 0.03, lado: 'fora', distancia: 120 }],
    curvas: [
      ['S Curves', 0.16],
      ['Dunlop', 0.228],
      ['Degner', 0.263],
      ['Hairpin', 0.381],
      ['Spoon', 0.64],
      ['130R', 0.881],
      ['Casio Triangle', 0.931],
    ],
  },
  bahrain: {
    hora: 'noite',
    marca: 'deserto',
    extras: [{ tipo: 'torre', fracao: 0.02, lado: 'fora', distancia: 90 }],
    curvas: [
      ['Curva 1', 0.1],
      ['Curva 4', 0.25],
      ['Curva 10', 0.608],
    ],
  },
  jeddah: {
    hora: 'noite',
    marca: 'cidade',
    agua: [{ fracao: 0.5, lado: 'fora', raio: 260, distancia: 230 }],
    curvas: [
      ['Curva 1', 0.083],
      ['Curva 13', 0.6],
      ['Curva 27', 0.919],
    ],
  },
  miami: {
    hora: 'dia',
    marca: 'cidade',
    agua: [{ fracao: 0.62, lado: 'dentro', raio: 70, distancia: 110 }],
    extras: [{ tipo: 'estadio', fracao: 0.3, lado: 'dentro', distancia: 150 }],
    curvas: [
      ['Curva 1', 0.043],
      ['Curva 11', 0.55],
      ['Curva 17', 0.881],
    ],
  },
  villeneuve: {
    hora: 'dia',
    marca: 'parque',
    agua: [
      { fracao: 0.5, lado: 'fora', raio: 220, distancia: 180 },
      { fracao: 0.0, lado: 'fora', raio: 160, distancia: 150 },
    ],
    curvas: [
      ['Senna', 0.1],
      ['Hairpin', 0.66],
      ['Muro dos Campeões', 0.953],
    ],
  },
  monaco: {
    hora: 'dia',
    marca: 'cidade',
    agua: [{ fracao: 0.78, lado: 'fora', raio: 230, distancia: 160 }],
    extras: [{ tipo: 'tunel', fracao: 0.52, ate: 0.6 }],
    curvas: [
      ['Sainte Dévote', 0.068],
      ['Massenet', 0.272],
      ['Casino', 0.34],
      ['Mirabeau', 0.36],
      ['Grand Hotel', 0.375],
      ['Portier', 0.44],
      ['Nouvelle Chicane', 0.644],
      ['Tabac', 0.718],
      ['Piscine', 0.828],
      ['Rascasse', 0.878],
    ],
  },
  catalunya: {
    hora: 'dia',
    marca: 'campo',
    curvas: [
      ['Elf', 0.151],
      ['Repsol', 0.34],
      ['Campsa', 0.519],
      ['La Caixa', 0.71],
    ],
  },
  red_bull_ring: {
    hora: 'dia',
    marca: 'floresta',
    curvas: [
      ['Niki Lauda', 0.074],
      ['Remus', 0.29],
      ['Schlossgold', 0.481],
      ['Rindt', 0.846],
    ],
  },
  silverstone: {
    hora: 'dia',
    marca: 'campo',
    extras: [{ tipo: 'predio-sobre-a-pista', fracao: 0.985, lado: 'fora', distancia: 70 }],
    curvas: [
      ['Abbey', 0.043],
      ['Village', 0.15],
      ['Brooklands', 0.36],
      ['Luffield', 0.4],
      ['Copse', 0.49],
      ['Maggotts', 0.58],
      ['Becketts', 0.66],
      ['Chapel', 0.71],
      ['Stowe', 0.86],
      ['Vale', 0.9],
      ['Club', 0.95],
    ],
  },
  spa: {
    hora: 'dia',
    marca: 'floresta',
    curvas: [
      ['La Source', 0.031],
      ['Eau Rouge', 0.15],
      ['Les Combes', 0.319],
      ['Rivage', 0.408],
      ['Pouhon', 0.525],
      ['Stavelot', 0.685],
      ['Blanchimont', 0.863],
      ['Bus Stop', 0.956],
    ],
  },
  hungaroring: {
    hora: 'dia',
    marca: 'campo',
    curvas: [
      ['Curva 1', 0.078],
      ['Curva 4', 0.35],
      ['Chicane', 0.528],
      ['Curva 14', 0.869],
    ],
  },
  zandvoort: {
    hora: 'dia',
    marca: 'dunas',
    agua: [{ fracao: 0.35, lado: 'fora', raio: 320, distancia: 300 }],
    curvas: [
      ['Tarzan', 0.096],
      ['Hugenholtz', 0.219],
      ['Scheivlak', 0.492],
      ['Hans Ernst', 0.842],
      ['Arie Luyendyk', 0.9],
    ],
  },
  monza: {
    hora: 'dia',
    marca: 'parque',
    curvas: [
      ['Rettifilo', 0.119],
      ['Curva Grande', 0.185],
      ['Roggia', 0.32],
      ['Lesmo 1', 0.388],
      ['Lesmo 2', 0.442],
      ['Ascari', 0.625],
      ['Parabolica', 0.84],
    ],
  },
  madring: {
    hora: 'dia',
    marca: 'cidade',
    curvas: [
      ['Curva 1', 0.05],
      ['La Monumental', 0.45],
    ],
  },
  baku: {
    hora: 'dia',
    marca: 'cidade',
    agua: [{ fracao: 0.88, lado: 'fora', raio: 260, distancia: 190 }],
    curvas: [
      ['Curva 1', 0.028],
      ['Cidade Velha', 0.396],
      ['Castelo', 0.419],
      ['Curva 16', 0.607],
    ],
  },
  marina_bay: {
    hora: 'noite',
    marca: 'cidade',
    agua: [{ fracao: 0.62, lado: 'fora', raio: 180, distancia: 160 }],
    extras: [{ tipo: 'roda-gigante', fracao: 0.1, lado: 'fora', distancia: 110 }],
    curvas: [
      ['Curva 1', 0.069],
      ['Anderson Bridge', 0.572],
      ['Curva 14', 0.658],
    ],
  },
  americas: {
    hora: 'dia',
    marca: 'campo',
    extras: [{ tipo: 'torre', fracao: 0.9, lado: 'dentro', distancia: 80 }],
    curvas: [
      ['Curva 1', 0.06],
      ['Esses', 0.219],
      ['Curva 11', 0.431],
      ['Estádio', 0.857],
    ],
  },
  rodriguez: {
    hora: 'dia',
    marca: 'cidade',
    extras: [{ tipo: 'estadio', fracao: 0.86, lado: 'dentro', distancia: 70 }],
    curvas: [
      ['Curva 1', 0.265],
      ['Esses', 0.46],
      ['Foro Sol', 0.835],
      ['Peraltada', 0.919],
    ],
  },
  interlagos: {
    hora: 'dia',
    marca: 'cidade',
    lagoNoMeio: true,
    curvas: [
      ['S do Senna', 0.071],
      ['Curva do Sol', 0.119],
      ['Descida do Lago', 0.321],
      ['Ferradura', 0.465],
      ['Pinheirinho', 0.575],
      ['Bico de Pato', 0.631],
      ['Mergulho', 0.69],
      ['Junção', 0.75],
    ],
  },
  vegas: {
    hora: 'noite',
    marca: 'neon',
    extras: [{ tipo: 'esfera', fracao: 0.22, lado: 'dentro', distancia: 90 }],
    curvas: [
      ['Curva 1', 0.018],
      ['Sphere', 0.225],
      ['Strip', 0.65],
      ['Curva 14', 0.803],
    ],
  },
  losail: {
    hora: 'noite',
    marca: 'deserto',
    curvas: [
      ['Curva 1', 0.09],
      ['Curva 6', 0.353],
      ['Curva 16', 0.881],
    ],
  },
  yas_marina: {
    hora: 'entardecer',
    marca: 'marina',
    agua: [{ fracao: 0.62, lado: 'fora', raio: 150, distancia: 120 }],
    extras: [{ tipo: 'predio-sobre-a-pista', fracao: 0.9, lado: 'fora', distancia: 0 }],
    curvas: [
      ['Curva 1', 0.05],
      ['Hairpin (T5)', 0.244],
      ['Marina', 0.669],
      ['Hotel', 0.94],
    ],
  },
};

/** Um grupo do desenho: um caminho, pintado de um jeito só. */
interface Grupo {
  caminho: Path2D;
  /** Grão por cima da cor (fica de fora no PC fraco). */
  textura?: Textura;
  preencher?: string;
  contorno?: string;
  largura?: number;
  tracejado?: number[];
  /** Pula no PC fraco. */
  pesado?: boolean;
}

export interface NomeDaCurva {
  nome: string;
  x: number;
  y: number;
}

export interface PlacaDeFreada {
  texto: string;
  x: number;
  y: number;
  angulo: number;
}

export interface CenarioDesenhavel {
  hora: HoraDaCorrida;
  /** A cor do chão (o fundo). */
  chao: string;
  /** O grão do chão: grama com faixas de corte, areia ou nenhum (cidade). */
  texturaDoChao: Textura | null;
  /** Onde ficam os postes (o brilho deles no chão, à noite). */
  luzesDaNoite: [number, number][] | null;
  /** Embaixo do asfalto: chão, água, cenário, brita. */
  embaixo: Grupo[];
  /** Por cima do asfalto, embaixo dos carros: borracha, faixas e zebras. */
  naPista: Grupo[];
  /** Por cima dos carros: túnel e prédio sobre a pista. */
  porCima: Grupo[];
  curvas: NomeDaCurva[];
  placas: PlacaDeFreada[];
  /** Onde começa o 2º e o 3º setor (fração da volta), para o mini-mapa. */
  setores: readonly [number, number];
  leve: boolean;
}

/**
 * Amostras do traçado por volta: 720 no quadro de 1000; na escala real
 * (pista.mundo maior) mais, para as curvas ficarem lisas de perto. `M` é
 * quantas vezes mais amostras; `K`, quantas vezes o mundo é maior. Valem
 * durante cada montarCenario (o cenário é montado uma vez por pista).
 */
let AMOSTRAS = 720;
let M = 1;
let K = 1;
export const CORES_DOS_SETORES = ['#e10600', '#00a3ff', '#f5c400'] as const;
const CORES_DOS_BOXES = [
  '#00d2be',
  '#e8002d',
  '#3671c6',
  '#ff8000',
  '#229971',
  '#ff87bc',
  '#64c4ff',
  '#b6babd',
  '#52e252',
  '#6692ff',
  '#c8c8c8',
];

function sorteador(texto: string) {
  let semente = 2166136261;
  for (const letra of texto) semente = Math.imul(semente ^ letra.charCodeAt(0), 16777619);
  return () => {
    semente = (semente + 0x6d2b79f5) | 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const em = (lista: ArrayLike<number>, i: number) =>
  lista[((i % lista.length) + lista.length) % lista.length] ?? 0;

/** O traçado amostrado: pontos, direção, normal (à esquerda), curva e velocidade. */
function amostrar(pista: Pista) {
  const x = new Float64Array(AMOSTRAS);
  const y = new Float64Array(AMOSTRAS);
  for (let i = 0; i < AMOSTRAS; i += 1) {
    const [px, py] = pista.pontoEm(i / AMOSTRAS);
    x[i] = px;
    y[i] = py;
  }
  const tx = new Float64Array(AMOSTRAS);
  const ty = new Float64Array(AMOSTRAS);
  for (let i = 0; i < AMOSTRAS; i += 1) {
    const dx = em(x, i + 1) - em(x, i - 1);
    const dy = em(y, i + 1) - em(y, i - 1);
    const tamanho = Math.hypot(dx, dy) || 1;
    tx[i] = dx / tamanho;
    ty[i] = dy / tamanho;
  }
  // Curva com sinal: positivo vira para o lado da normal.
  const curva = new Float64Array(AMOSTRAS);
  for (let i = 0; i < AMOSTRAS; i += 1) {
    let soma = 0;
    for (let j = -3 * M; j <= 3 * M; j += 1) {
      const a = Math.atan2(em(ty, i + j), em(tx, i + j));
      const b = Math.atan2(em(ty, i + j + 1), em(tx, i + j + 1));
      let giro = b - a;
      while (giro > Math.PI) giro -= Math.PI * 2;
      while (giro < -Math.PI) giro += Math.PI * 2;
      soma += giro;
    }
    // Por amostra do quadro de 1000 (720 por volta): os limites de curva valem em qualquer escala.
    curva[i] = (soma / (6 * M + 1)) * M;
  }
  const velocidade = new Float64Array(AMOSTRAS);
  for (let i = 0; i < AMOSTRAS; i += 1) {
    velocidade[i] = (pista.velocidadeEm(i / AMOSTRAS) - 80) / 250;
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < AMOSTRAS; i += 1) {
    cx += em(x, i);
    cy += em(y, i);
  }
  cx /= AMOSTRAS;
  cy /= AMOSTRAS;
  // A normal (à esquerda da direção) aponta para fora do traçado?
  const fora = new Int8Array(AMOSTRAS);
  for (let i = 0; i < AMOSTRAS; i += 1) {
    const nx = -em(ty, i);
    const ny = em(tx, i);
    fora[i] = nx * (em(x, i) - cx) + ny * (em(y, i) - cy) >= 0 ? 1 : -1;
  }
  return { x, y, tx, ty, curva, velocidade, cx, cy, fora };
}

type Amostras = ReturnType<typeof amostrar>;

/** O ponto a `distancia` da pista na amostra `i`, pela normal (positivo = esquerda). */
function aoLado(a: Amostras, i: number, distancia: number): [number, number] {
  return [em(a.x, i) - em(a.ty, i) * distancia, em(a.y, i) + em(a.tx, i) * distancia];
}

/** O sinal da normal que aponta para o lado pedido na amostra `i`. */
const sinalDoLado = (a: Amostras, i: number, lado: Lado) =>
  lado === 'fora' ? em(a.fora, i) : -em(a.fora, i);

/** Uma linha paralela ao traçado, de `inicio` a `fim` (amostras), deslocada. */
function paralela(
  caminho: Path2D,
  a: Amostras,
  inicio: number,
  fim: number,
  deslocamento: (i: number) => number,
) {
  // Por dentro de uma curva mais fechada que o deslocamento, a paralela "dá um nó"
  // (laçada que cruza o asfalto). Esse pedaço fica escondido: lá a borda de verdade
  // é a do outro trecho, mais perto do meio da pista.
  let desenhando = false;
  for (let i = inicio; i <= fim; i += 1) {
    const d = deslocamento(i);
    const [px, py] = aoLado(a, i, d);
    if (dentroDoAsfalto(a, i, px, py, Math.abs(d))) {
      desenhando = false;
      continue;
    }
    if (!desenhando) caminho.moveTo(px, py);
    else caminho.lineTo(px, py);
    desenhando = true;
  }
}

/** O ponto (a `d` do meio na amostra `i`) está mais perto de outro trecho do meio que `d`? */
function dentroDoAsfalto(a: Amostras, i: number, px: number, py: number, d: number) {
  if (d < 2) return false;
  const passo = Math.hypot(em(a.x, i + 1) - em(a.x, i), em(a.y, i + 1) - em(a.y, i)) || 1;
  const janela = Math.ceil((d * 3.2) / passo);
  const limite = (d - 1) ** 2;
  for (let k = -janela; k <= janela; k += 1) {
    if ((em(a.x, i + k) - px) ** 2 + (em(a.y, i + k) - py) ** 2 < limite) return true;
  }
  return false;
}

/** Um retângulo girado (sem DOMMatrix): centro, ângulo, largura e altura. */
function retanguloGirado(
  caminho: Path2D,
  cx: number,
  cy: number,
  angulo: number,
  largo: number,
  alto: number,
) {
  const c = Math.cos(angulo);
  const s = Math.sin(angulo);
  const cantos: [number, number][] = [
    [-largo / 2, -alto / 2],
    [largo / 2, -alto / 2],
    [largo / 2, alto / 2],
    [-largo / 2, alto / 2],
  ];
  cantos.forEach(([dx, dy], k) => {
    const px = cx + dx * c - dy * s;
    const py = cy + dx * s + dy * c;
    if (k === 0) caminho.moveTo(px, py);
    else caminho.lineTo(px, py);
  });
  caminho.closePath();
}

/** Os trechos de curva: amostras seguidas com velocidade baixa. */
function trechosDeCurva(a: Amostras) {
  const lenta = (i: number) => em(a.velocidade, i) < 0.6;
  // Começa num ponto rápido para não cortar uma curva no meio.
  let partida = 0;
  while (partida < AMOSTRAS && lenta(partida)) partida += 1;
  const trechos: { inicio: number; fim: number; apice: number }[] = [];
  for (let passo = 0; passo < AMOSTRAS; passo += 1) {
    const i = partida + passo;
    if (!lenta(i) || lenta(i - 1)) continue;
    let fim = i;
    while (fim - i < AMOSTRAS && lenta(fim + 1)) fim += 1;
    let apice = i;
    for (let j = i; j <= fim; j += 1) if (em(a.velocidade, j) < em(a.velocidade, apice)) apice = j;
    trechos.push({ inicio: i, fim, apice });
  }
  return trechos;
}

/** A distância de um ponto até o traçado (grade de 12 unidades, feita uma vez por pista). */
function mapaDeDistancia(a: Amostras) {
  const passo = 12 * Math.max(1, K / 3);
  const minimo = -160 * K;
  const lado = Math.ceil((1320 * K) / passo);
  const grade = new Float32Array(lado * lado);
  for (let gy = 0; gy < lado; gy += 1) {
    for (let gx = 0; gx < lado; gx += 1) {
      const px = minimo + gx * passo;
      const py = minimo + gy * passo;
      let melhor = Infinity;
      for (let i = 0; i < AMOSTRAS; i += 3 * M) {
        const d = (em(a.x, i) - px) ** 2 + (em(a.y, i) - py) ** 2;
        if (d < melhor) melhor = d;
      }
      grade[gy * lado + gx] = Math.sqrt(melhor);
    }
  }
  return (px: number, py: number) => {
    const gx = Math.round((px - minimo) / passo);
    const gy = Math.round((py - minimo) / passo);
    if (gx < 0 || gy < 0 || gx >= lado || gy >= lado) return Infinity;
    return grade[gy * lado + gx] ?? Infinity;
  };
}

const CHAO: Record<Marca, string> = {
  parque: '#2b4428',
  floresta: '#243d24',
  campo: '#2f4a2b',
  cidade: '#1f2024',
  neon: '#18161f',
  deserto: '#3d3122',
  dunas: '#3a3a28',
  marina: '#2a2a25',
};

const TEXTURA_DO_CHAO: Record<Marca, Textura | null> = {
  parque: 'grama',
  floresta: 'grama',
  campo: 'grama',
  cidade: null,
  neon: null,
  deserto: 'areia',
  dunas: 'areia',
  marina: null,
};

/** Pistas de rua têm área de escape de asfalto; as outras, grama até a zebra. */
const DE_RUA = new Set<Marca>(['cidade', 'neon', 'marina']);

const escurecer = (hex: string, fator: number) => {
  const n = Number.parseInt(hex.slice(1), 16);
  const c = (v: number) =>
    Math.round(v * fator)
      .toString(16)
      .padStart(2, '0');
  return `#${c((n >> 16) & 255)}${c((n >> 8) & 255)}${c(n & 255)}`;
};

/**
 * Monta o cenário de uma pista (uma vez: guarde o resultado). `comprimento`
 * em km, para as placas de 100, 200 e 300 m; `leve` para o PC fraco.
 */
export function montarCenario(
  pista: Pista,
  id: string,
  comprimento: number,
  leve: boolean,
  pitCompleto = false,
): CenarioDesenhavel {
  const dados = CENARIOS[id] ?? { hora: 'dia', marca: 'campo', curvas: [] };
  K = (pista.mundo ?? 1000) / 1000;
  M = Math.max(1, Math.round(K));
  AMOSTRAS = 720 * M;
  // Na escala real as coisas em volta ficam do tamanho de verdade (árvore de 2 a 6 m).
  const TAMANHO = K > 1 ? 1.8 : 1;
  const a = amostrar(pista);
  // A largura da pista (40 a 56): o que fica em volta anda junto para fora.
  const MEIA_PISTA = pista.largura / 2;
  const mais = MEIA_PISTA - 20;
  const sorte = sorteador(id);
  const noite = dados.hora === 'noite';
  const tom = noite ? 0.55 : dados.hora === 'entardecer' ? 0.85 : 1;
  const chao = escurecer(CHAO[dados.marca], tom);
  const longe = leve ? () => Infinity : mapaDeDistancia(a);
  const trechos = trechosDeCurva(a);
  const indice = (fracao: number) => Math.round((((fracao % 1) + 1) % 1) * AMOSTRAS);

  const embaixo: Grupo[] = [];
  const naPista: Grupo[] = [];
  const porCima: Grupo[] = [];

  // Água (mar, lago, marina): embaixo de tudo.
  const agua = new Path2D();
  const ondas = new Path2D();
  const iates = new Path2D();
  const centrosDaAgua: [number, number, number][] = [];
  for (const lago of dados.agua ?? []) {
    const i = indice(lago.fracao);
    const [px, py] = aoLado(a, i, sinalDoLado(a, i, lago.lado) * lago.distancia * K);
    centrosDaAgua.push([px, py, lago.raio * K]);
  }
  if (dados.lagoNoMeio) {
    let raio = Infinity;
    for (let i = 0; i < AMOSTRAS; i += 4 * M) {
      raio = Math.min(raio, Math.hypot(em(a.x, i) - a.cx, em(a.y, i) - a.cy));
    }
    centrosDaAgua.push([a.cx, a.cy, Math.max(30 * K, raio * 0.6)]);
  }
  for (const [px, py, raio] of centrosDaAgua) {
    agua.moveTo(px + raio, py);
    agua.ellipse(px, py, raio, raio * 0.8, 0.3, 0, Math.PI * 2);
    for (let k = 0; k < 18; k += 1) {
      const ox = px + (sorte() - 0.5) * raio * 1.4;
      const oy = py + (sorte() - 0.5) * raio * 1.1;
      if (longe(ox, oy) < 50) continue;
      ondas.moveTo(ox, oy);
      ondas.quadraticCurveTo(ox + 6, oy - 3, ox + 12, oy);
      if (k % 3 === 0 && dados.marca !== 'parque') {
        iates.moveTo(ox + 8, oy + 8);
        iates.ellipse(ox, oy + 8, 8, 3, 0.2, 0, Math.PI * 2);
      }
    }
  }
  const dentroDaAgua = (px: number, py: number) =>
    centrosDaAgua.some(([cx, cy, r]) => Math.hypot(px - cx, py - cy) < r * 0.95);
  if (centrosDaAgua.length > 0) {
    embaixo.push({ caminho: agua, preencher: noite ? '#0a1c2b' : '#0f3550' });
    embaixo.push({
      caminho: ondas,
      contorno: 'rgba(255,255,255,0.18)',
      largura: 1.2,
      pesado: true,
    });
    embaixo.push({ caminho: iates, preencher: '#e8e8ea', pesado: true });
  }

  // O que tem em volta: árvores, prédios, dunas, palmeiras, neon.
  if (!leve) {
    const quantos: Record<Marca, { arvores: number; predios: number }> = {
      parque: { arvores: 1100, predios: 20 },
      floresta: { arvores: 1500, predios: 0 },
      campo: { arvores: 260, predios: 25 },
      cidade: { arvores: 90, predios: 420 },
      neon: { arvores: 20, predios: 480 },
      deserto: { arvores: 40, predios: 15 },
      dunas: { arvores: 160, predios: 10 },
      marina: { arvores: 120, predios: 140 },
    };
    const arvores = Math.round(quantos[dados.marca].arvores * K);
    const predios = Math.round(quantos[dados.marca].predios * K);
    const copaEscura = new Path2D();
    const copaClara = new Path2D();
    for (let k = 0; k < arvores; k += 1) {
      const px = (-140 + sorte() * 1280) * K;
      const py = (-140 + sorte() * 1280) * K;
      const raio = (4 + sorte() * 7) * TAMANHO;
      if (longe(px, py) < 52 + raio || dentroDaAgua(px, py)) continue;
      copaEscura.moveTo(px + raio, py);
      copaEscura.arc(px, py, raio, 0, Math.PI * 2);
      copaClara.moveTo(px - raio * 0.2 + raio * 0.5, py - raio * 0.3);
      copaClara.arc(px - raio * 0.2, py - raio * 0.3, raio * 0.5, 0, Math.PI * 2);
    }
    const verde = dados.marca === 'deserto' || dados.marca === 'dunas' ? '#2f4a22' : '#0f2a14';
    embaixo.push({ caminho: copaEscura, preencher: escurecer(verde, tom), pesado: true });
    embaixo.push({
      caminho: copaClara,
      preencher: escurecer(
        dados.marca === 'deserto' || dados.marca === 'dunas' ? '#4f6b33' : '#24502a',
        tom,
      ),
      pesado: true,
    });

    if (dados.marca === 'deserto' || dados.marca === 'dunas') {
      const dunas = new Path2D();
      for (let k = 0; k < 60 * K; k += 1) {
        const px = (-140 + sorte() * 1280) * K;
        const py = (-140 + sorte() * 1280) * K;
        if (longe(px, py) < 70 || dentroDaAgua(px, py)) continue;
        dunas.moveTo(px + 30, py);
        dunas.ellipse(
          px,
          py,
          (30 + sorte() * 30) * TAMANHO,
          (10 + sorte() * 8) * TAMANHO,
          sorte() * 3,
          0,
          Math.PI * 2,
        );
      }
      embaixo.push({
        caminho: dunas,
        preencher: escurecer(dados.marca === 'dunas' ? '#4d4a33' : '#55432c', tom),
        pesado: true,
      });
    }

    const telhados = new Path2D();
    const janelas = new Path2D();
    const neon: Path2D[] = [new Path2D(), new Path2D(), new Path2D()];
    for (let k = 0; k < predios; k += 1) {
      const px = (-140 + sorte() * 1280) * K;
      const py = (-140 + sorte() * 1280) * K;
      const largo = (12 + sorte() * 26) * TAMANHO;
      const alto = (12 + sorte() * 26) * TAMANHO;
      if (longe(px, py) < 50 + Math.max(largo, alto) * 0.7 || dentroDaAgua(px, py)) continue;
      telhados.rect(px - largo / 2, py - alto / 2, largo, alto);
      if (noite || dados.marca === 'neon') {
        for (let jx = 3; jx < largo - 2; jx += 5) {
          for (let jy = 3; jy < alto - 2; jy += 5) {
            if (sorte() < 0.45) janelas.rect(px - largo / 2 + jx, py - alto / 2 + jy, 1.6, 1.6);
          }
        }
      }
      if (dados.marca === 'neon' && sorte() < 0.5) {
        neon[k % 3]?.rect(px - largo / 2, py - alto / 2, largo, alto);
      }
    }
    embaixo.push({
      caminho: telhados,
      preencher: escurecer(dados.marca === 'marina' ? '#4a4a52' : '#34353c', tom),
      contorno: 'rgba(0,0,0,0.35)',
      largura: 1,
      pesado: true,
    });
    if (noite || dados.marca === 'neon') {
      embaixo.push({ caminho: janelas, preencher: 'rgba(255, 214, 120, 0.75)', pesado: true });
    }
    if (dados.marca === 'neon') {
      ['#ff2bd6', '#00e5ff', '#a64dff'].forEach((cor, k) => {
        const caminho = neon[k];
        if (!caminho) return;
        embaixo.push({ caminho, contorno: `${cor}33`, largura: 7, pesado: true });
        embaixo.push({ caminho, contorno: cor, largura: 1.6, pesado: true });
      });
    }
  }

  // Área de escape de asfalto só nas pistas de rua; nas outras, grama até a
  // zebra e brita só do lado de fora das curvas.
  if (DE_RUA.has(dados.marca)) {
    const escape = new Path2D();
    paralela(escape, a, 0, AMOSTRAS, () => 0);
    escape.closePath();
    embaixo.push({
      caminho: escape,
      contorno: escurecer('#3a3b40', tom),
      largura: MEIA_PISTA * 2 + 16,
      textura: 'asfalto',
    });
  }
  const brita = new Path2D();
  const zebras = new Path2D();
  for (const trecho of trechos) {
    const lado = -Math.sign(em(a.curva, trecho.apice)) || 1;
    // Curva de verdade só onde a pista dobra forte; as de alta ficam lisas.
    if (Math.abs(em(a.curva, trecho.apice)) < 0.02) continue;
    // Brita: fora da curva, depois da zebra, crescendo com a força da curva.
    const forca = Math.min(1, Math.max(0.35, (Math.abs(em(a.curva, trecho.apice)) - 0.02) / 0.04));
    const inicio = Math.max(trecho.inicio - 4 * M, trecho.apice - 16 * M);
    const fim = Math.min(trecho.fim + 8 * M, trecho.apice + 22 * M);
    paralela(brita, a, inicio, fim, () => lado * (30 + mais));
    for (let i = fim; i >= inicio; i -= 1) {
      const [px, py] = aoLado(
        a,
        i,
        lado * (30 + mais + 48 * forca * Math.sin(((i - inicio) / (fim - inicio)) * Math.PI)),
      );
      brita.lineTo(px, py);
    }
    brita.closePath();
    // Zebras: por dentro no ápice e por fora na saída.
    paralela(zebras, a, trecho.apice - 9 * M, trecho.apice + 6 * M, () => -lado * (MEIA_PISTA + 4));
    paralela(zebras, a, trecho.apice + 3 * M, trecho.apice + 15 * M, () => lado * (MEIA_PISTA + 4));
  }
  embaixo.push({ caminho: brita, preencher: escurecer('#a08a62', tom), textura: 'brita' });

  // Arquibancadas: na reta dos boxes (do lado oposto) e por fora das curvas famosas.
  const arquibancadas = new Path2D();
  const torcida = new Path2D();
  const arquibancada = (i: number, lado: number, comprimentoEmAmostras: number) => {
    const inicio = i - Math.floor(comprimentoEmAmostras / 2);
    const fim = inicio + comprimentoEmAmostras;
    paralela(arquibancadas, a, inicio, fim, () => lado * (52 + mais));
    for (let j = fim; j >= inicio; j -= 1) {
      const [px, py] = aoLado(a, j, lado * (72 + mais));
      arquibancadas.lineTo(px, py);
    }
    arquibancadas.closePath();
    if (!leve) {
      for (let j = inicio; j <= fim; j += 1) {
        for (let fila = 0; fila < 4; fila += 1) {
          if (sorte() < 0.3) continue;
          const [px, py] = aoLado(a, j, lado * (55 + mais + fila * 4.5));
          torcida.rect(px - 0.9, py - 0.9, 1.8, 1.8);
        }
      }
    }
  };
  const doCircuito = circuitoDaProva({ circuito: id, pitCompleto });
  const lane = doCircuito && pista.tracado ? pitDaPista(pista, doCircuito) : null;
  const ladoDosBoxes = ladoDoPitNo2D(pista);
  arquibancada(0, -ladoDosBoxes, 40 * M);

  // Nomes das curvas: no ápice mais perto da fração dada.
  const curvas: NomeDaCurva[] = [];
  for (const [nome, fracao] of dados.curvas) {
    // A fração já é a do ápice (conferida pista a pista); aqui só acerta o fundo da curva
    // (no máximo ±10 amostras). Antes pegava o ponto mais lento de ±5% da volta e um nome
    // caía na curva vizinha mais lenta (Eau Rouge em La Source, Roggia em Lesmo).
    const alvo = indice(fracao);
    let melhor = alvo;
    for (let passo = 0; passo < 10 * M; passo += 1) {
      const agora = em(a.velocidade, melhor);
      const antes = em(a.velocidade, melhor - 1);
      const depois = em(a.velocidade, melhor + 1);
      if (antes >= agora && depois >= agora) break;
      melhor += depois < antes ? 1 : -1;
    }
    const lado = -Math.sign(em(a.curva, melhor)) || 1;
    const [px, py] = aoLado(a, melhor, lado * (64 + mais));
    // Duas curvas no mesmo ápice (Massenet e Casino): o segundo nome vai um pouco adiante.
    if (curvas.some((outra) => Math.hypot(outra.x - px, outra.y - py) < 45)) {
      const [qx, qy] = aoLado(a, alvo, lado * (64 + mais));
      if (curvas.some((outra) => Math.hypot(outra.x - qx, outra.y - qy) < 45)) continue;
      curvas.push({ nome, x: qx, y: qy });
      continue;
    }
    curvas.push({ nome, x: px, y: py });
    arquibancada(melhor, lado, 16 * M);
  }
  embaixo.push({ caminho: arquibancadas, preencher: escurecer('#4b4d55', tom) });
  embaixo.push({
    caminho: torcida,
    preencher: noite ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.55)',
    pesado: true,
  });

  // Pit lane e boxes: sai da pista e volta para ela em rampa, com as linhas do limitador.
  const metros = Math.max(1, comprimento * 1000);
  const daMetragem = (m: number) => (m / metros) * AMOSTRAS;
  const naFaixa = (m: number) => {
    const k = lane ? dentroDoPit(lane, m) : 1;
    const naBorda = pista.largura / 2 - 5;
    return ladoDosBoxes * (naBorda + (PIT_NO_2D.faixa + mais - naBorda) * k);
  };
  if (lane) {
    const pitLane = new Path2D();
    const de = Math.floor(daMetragem(lane.liga - lane.rampa));
    const ate = Math.ceil(daMetragem(lane.desliga + lane.rampa));
    for (let i = de; i <= ate; i += 1) {
      const [px, py] = aoLado(a, i, naFaixa((i / AMOSTRAS) * metros));
      if (i === de) pitLane.moveTo(px, py);
      else pitLane.lineTo(px, py);
    }
    embaixo.push({ caminho: pitLane, contorno: escurecer('#2f2f35', tom), largura: 13 });
    const linhas = new Path2D();
    for (const m of [lane.liga, lane.desliga]) {
      const i = Math.round(daMetragem(m));
      const [px, py] = aoLado(a, i, naFaixa(m) - 6.5);
      const [qx, qy] = aoLado(a, i, naFaixa(m) + 6.5);
      linhas.moveTo(px, py);
      linhas.lineTo(qx, qy);
    }
    embaixo.push({ caminho: linhas, contorno: '#f2f2f2', largura: 1.4 });
  }
  const boxes = CORES_DOS_BOXES.map(() => new Path2D());
  const garagens = new Path2D();
  let voltaNoMundo = 0;
  for (let i = 0; i < AMOSTRAS; i += 1)
    voltaNoMundo += Math.hypot(em(a.x, i + 1) - em(a.x, i), em(a.y, i + 1) - em(a.y, i));
  const larguraDoBox = lane
    ? ((lane.ultimoBox - lane.primeiroBox) / 21 / metros) * voltaNoMundo * 0.94
    : 6;
  for (let k = 0; k < 22; k += 1) {
    const m = lane ? lugarDoBox(lane, k / 21) : (k / 21 - 0.5) * 250;
    const f = daMetragem(m);
    const i = Math.floor(f);
    const [ax, ay] = aoLado(a, i, ladoDosBoxes * (PIT_NO_2D.garagem + mais));
    const [bx, by] = aoLado(a, i + 1, ladoDosBoxes * (PIT_NO_2D.garagem + mais));
    const px = ax + (bx - ax) * (f - i);
    const py = ay + (by - ay) * (f - i);
    const angulo = Math.atan2(em(a.ty, i), em(a.tx, i));
    retanguloGirado(garagens, px, py, angulo, larguraDoBox, 8);
    const daEquipe = boxes[Math.floor(k / 2) % CORES_DOS_BOXES.length];
    if (daEquipe) retanguloGirado(daEquipe, px, py, angulo, larguraDoBox, 8);
  }
  embaixo.push({ caminho: garagens, preencher: '#55565e' });
  boxes.forEach((caminho, k) =>
    embaixo.push({ caminho, contorno: CORES_DOS_BOXES[k] ?? '#fff', largura: 1.2, pesado: true }),
  );

  // Luzes de noite: postes dos dois lados, com o brilho no chão (entra depois
  // da luz do horário, para clarear de verdade).
  let luzesDaNoite: [number, number][] | null = null;
  if (noite) {
    const brilho: [number, number][] = [];
    const postes = new Path2D();
    for (let i = 0; i < AMOSTRAS; i += 9 * M) {
      for (const lado of [-1, 1]) {
        const [px, py] = aoLado(a, i, lado * (34 + mais));
        brilho.push([px, py]);
        postes.moveTo(px + 1.8, py);
        postes.arc(px, py, 1.8, 0, Math.PI * 2);
      }
    }
    luzesDaNoite = leve ? null : brilho;
    naPista.push({ caminho: postes, preencher: '#fff3cf' });
  }

  // Na pista: borracha no traçado ideal, faixas brancas e zebras.
  const borracha = new Path2D();
  // Na linha ideal, a mesma que os carros seguem.
  for (let i = 0; i <= AMOSTRAS; i += 1) {
    const [px, py] = pontoNaLinhaIdeal(pista, i / AMOSTRAS);
    if (i === 0) borracha.moveTo(px, py);
    else borracha.lineTo(px, py);
  }
  // Bem fraca e espalhada: só escurece de leve, sem virar um risco preto.
  naPista.push({ caminho: borracha, contorno: 'rgba(12,12,14,0.05)', largura: 22, pesado: true });
  naPista.push({ caminho: borracha, contorno: 'rgba(12,12,14,0.06)', largura: 12, pesado: true });
  const faixas = new Path2D();
  paralela(faixas, a, 0, AMOSTRAS, () => MEIA_PISTA - 1.2);
  paralela(faixas, a, 0, AMOSTRAS, () => -(MEIA_PISTA - 1.2));
  naPista.push({ caminho: faixas, contorno: 'rgba(225,225,222,0.85)', largura: 1.4 });
  // Zebras em blocos de 7 × 8, vermelho e branco sem saturar (como na TV).
  naPista.push({ caminho: zebras, contorno: escurecer('#d8d8d4', tom), largura: 8 });
  naPista.push({
    caminho: zebras,
    contorno: escurecer('#b3302a', tom),
    largura: 8,
    tracejado: [7, 7],
  });

  // Setores (tempo igual, como no motor): as cores ficam só no mini-mapa, nada pintado na pista.
  const setores = [pista.distanciaNoTempo(1 / 3) % 1, pista.distanciaNoTempo(2 / 3) % 1] as const;

  // Placas de 300, 200 e 100 m antes das freadas fortes (vindo de uma reta).
  const placas: PlacaDeFreada[] = [];
  const amostrasPorMetro = AMOSTRAS / Math.max(1, comprimento * 1000);
  for (const trecho of trechos) {
    let maisRapida = 0;
    for (let j = 1; j <= 40 * M; j += 1) {
      maisRapida = Math.max(maisRapida, em(a.velocidade, trecho.inicio - j));
    }
    if (maisRapida < 0.85 || em(a.velocidade, trecho.apice) > 0.45) continue;
    const lado = -Math.sign(em(a.curva, trecho.apice)) || 1;
    for (const metros of [300, 200, 100]) {
      const i = trecho.inicio - Math.round(metros * amostrasPorMetro);
      const [px, py] = aoLado(a, i, lado * (31 + mais));
      placas.push({
        texto: String(metros / 100),
        x: px,
        y: py,
        angulo: Math.atan2(em(a.ty, i), em(a.tx, i)),
      });
    }
  }

  // Marcas de cada circuito: roda-gigante, torre, estádio, Sphere, prédio sobre a pista, túnel.
  for (const extra of dados.extras ?? []) {
    const i = indice(extra.fracao);
    const sinal = sinalDoLado(a, i, extra.lado ?? 'fora');
    const [px, py] = aoLado(a, i, sinal * (extra.distancia ?? 100) * K);
    // As marcas grandes (roda-gigante, torre, estádio, Sphere) do tamanho de verdade.
    const G = K > 1 ? K / 2 : 1;
    if (extra.tipo === 'roda-gigante') {
      const aro = new Path2D();
      aro.arc(px, py, 30 * G, 0, Math.PI * 2);
      for (let k = 0; k < 12; k += 1) {
        const ang = (k / 12) * Math.PI * 2;
        aro.moveTo(px, py);
        aro.lineTo(px + Math.cos(ang) * 30 * G, py + Math.sin(ang) * 30 * G);
      }
      embaixo.push({ caminho: aro, contorno: noite ? '#7fd7ff' : '#e6e6ea', largura: 1.6 });
      const gondolas = new Path2D();
      for (let k = 0; k < 12; k += 1) {
        const ang = (k / 12) * Math.PI * 2;
        gondolas.rect(
          px + Math.cos(ang) * 30 * G - 2 * G,
          py + Math.sin(ang) * 30 * G - 2 * G,
          4 * G,
          4 * G,
        );
      }
      embaixo.push({ caminho: gondolas, preencher: '#e10600' });
    } else if (extra.tipo === 'torre') {
      const torre = new Path2D();
      torre.arc(px, py, 12 * G, 0, Math.PI * 2);
      embaixo.push({ caminho: torre, preencher: '#8a8d96', contorno: '#1a1a1e', largura: 2 });
      const topo = new Path2D();
      topo.arc(px, py, 6 * G, 0, Math.PI * 2);
      embaixo.push({ caminho: topo, preencher: noite ? '#ffd36b' : '#c9ccd2' });
    } else if (extra.tipo === 'estadio') {
      const anel = new Path2D();
      anel.ellipse(px, py, 58 * G, 40 * G, 0.4, 0, Math.PI * 2);
      embaixo.push({ caminho: anel, preencher: '#5a5c66', contorno: '#2a2b30', largura: 2 });
      const campo = new Path2D();
      campo.ellipse(px, py, 36 * G, 22 * G, 0.4, 0, Math.PI * 2);
      embaixo.push({ caminho: campo, preencher: '#2f6a32' });
    } else if (extra.tipo === 'esfera') {
      const cores = ['#ffd400', '#ff2bd6', '#00e5ff'];
      cores.forEach((cor, k) => {
        const esfera = new Path2D();
        esfera.arc(px, py, (34 - k * 10) * G, 0, Math.PI * 2);
        embaixo.push({ caminho: esfera, preencher: cor });
      });
    } else if (extra.tipo === 'predio-sobre-a-pista') {
      // O hotel de Yas Marina passa por cima da pista; em Silverstone, o prédio "Wing" ao lado.
      const angulo = Math.atan2(em(a.ty, i), em(a.tx, i));
      const caminho = new Path2D();
      retanguloGirado(caminho, px, py, angulo, 52, 100);
      (extra.distancia === 0 ? porCima : embaixo).push({
        caminho,
        preencher: dados.hora === 'entardecer' ? 'rgba(90, 120, 170, 0.55)' : '#cfd3da',
        contorno: dados.hora === 'entardecer' ? '#9be7ff' : '#3a3b40',
        largura: 1.6,
      });
    } else {
      // O túnel (Mônaco): um teto escuro por cima dos carros.
      const teto = new Path2D();
      const fim = indice(extra.ate ?? extra.fracao + 0.05);
      paralela(teto, a, i, fim < i ? fim + AMOSTRAS : fim, () => 30 + mais);
      for (let j = fim < i ? fim + AMOSTRAS : fim; j >= i; j -= 1) {
        const [qx, qy] = aoLado(a, j, -(30 + mais));
        teto.lineTo(qx, qy);
      }
      teto.closePath();
      porCima.push({ caminho: teto, preencher: 'rgba(40, 40, 46, 0.78)' });
      const lampadas = new Path2D();
      paralela(lampadas, a, i, fim < i ? fim + AMOSTRAS : fim, () => 0);
      porCima.push({
        caminho: lampadas,
        contorno: 'rgba(255, 230, 170, 0.6)',
        largura: 1.5,
        tracejado: [3, 9],
      });
    }
  }

  return {
    hora: dados.hora,
    chao,
    texturaDoChao: TEXTURA_DO_CHAO[dados.marca],
    luzesDaNoite,
    embaixo,
    naPista,
    porCima,
    curvas,
    placas,
    setores,
    leve,
  };
}

/** A hora da corrida nesta pista (dia, entardecer ou noite). */
export function horaDaPista(id: string): HoraDaCorrida {
  return CENARIOS[id]?.hora ?? 'dia';
}

/** Pinta uma camada do cenário (os grupos pesados ficam de fora no PC fraco). */
export function pintarGrupos(
  contexto: CanvasRenderingContext2D,
  grupos: readonly Grupo[],
  leve: boolean,
) {
  for (const grupo of grupos) {
    if (leve && grupo.pesado) continue;
    const grao = grupo.textura && !leve ? textura(contexto, grupo.textura) : null;
    if (grupo.preencher) {
      contexto.fillStyle = grupo.preencher;
      contexto.fill(grupo.caminho);
      if (grao) {
        contexto.fillStyle = grao;
        contexto.fill(grupo.caminho);
      }
    }
    if (grupo.contorno) {
      contexto.strokeStyle = grupo.contorno;
      contexto.lineWidth = grupo.largura ?? 1;
      contexto.setLineDash(grupo.tracejado ?? []);
      // Tracejado com ponta reta: blocos de zebra, não bolinhas.
      const ponta = contexto.lineCap;
      if (grupo.tracejado) contexto.lineCap = 'butt';
      contexto.stroke(grupo.caminho);
      contexto.lineCap = ponta;
      if (grao && !grupo.preencher) {
        contexto.strokeStyle = grao;
        contexto.stroke(grupo.caminho);
      }
    }
  }
  contexto.setLineDash([]);
}

const GUARDADOS = new WeakMap<Pista, Map<string, CenarioDesenhavel>>();

/** O cenário guardado da pista (monta na primeira vez). */
export function cenarioDaPista(
  pista: Pista,
  id: string,
  comprimento: number,
  leve: boolean,
  pitCompleto = false,
) {
  let daPista = GUARDADOS.get(pista);
  if (!daPista) {
    daPista = new Map();
    GUARDADOS.set(pista, daPista);
  }
  const chave = `${id}:${leve ? 'leve' : 'cheio'}:${pitCompleto ? 'pit' : ''}`;
  let cenario = daPista.get(chave);
  if (!cenario) {
    cenario = montarCenario(pista, id, comprimento, leve, pitCompleto);
    daPista.set(chave, cenario);
  }
  return cenario;
}
