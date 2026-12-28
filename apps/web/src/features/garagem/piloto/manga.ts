/**
 * A manga do macacão, do ombro até dentro da luva: um tubo com as dobras do
 * pano na forma (o leque de dentro do cotovelo, as diagonais do antebraço, o
 * amassado antes da luva). Desenhada esticada em +x, só o braço direito, com o
 * alto em +y e o lado de fora em +z; quem dobra é o esqueleto (bracos.ts).
 */
export interface Molde {
  posicao: ArrayLike<number>;
  normal: ArrayLike<number>;
  /** UV do tecido, em metros. */
  uv: ArrayLike<number>;
  /** UV do desenho (faixas e costuras): a volta e o comprimento, de 0 a 1. */
  desenho: ArrayLike<number>;
  /** A luz que chega em cada ponto, de 0 a 1. */
  sombra: ArrayLike<number>;
  osso: ArrayLike<number>;
  peso: ArrayLike<number>;
  indice: ArrayLike<number>;
}

/** O desenho do braço (m), o mesmo de scripts/gerar-luva.mjs. */
export const COTOVELO = 0.28;
export const PULSO = 0.53;
const COMECO = -0.062;
const FIM = 0.468;

/** Meia altura e meia largura ao longo do braço. A ponta entra na ombreira do tronco. */
const GROSSURA: readonly (readonly [x: number, altura: number, largura: number])[] = [
  [COMECO, 0, 0],
  [-0.056, 0.026, 0.024],
  [-0.04, 0.045, 0.042],
  [-0.015, 0.0555, 0.052],
  [0.02, 0.0575, 0.0545],
  [0.08, 0.057, 0.0545],
  [0.16, 0.0545, 0.0525],
  [0.24, 0.0525, 0.0515],
  [COTOVELO, 0.0525, 0.052],
  [0.33, 0.051, 0.05],
  [0.39, 0.0465, 0.046],
  [0.415, 0.0405, 0.04],
  [0.44, 0.034, 0.0335],
  [0.48, 0.027, 0.0265],
];

const { abs, cos, exp, floor, hypot, max, min, PI, sin } = Math;
const preso = (v: number, a = 0, b = 1) => min(b, max(a, v));
const suave = (v: number, de: number, ate: number) => {
  const t = preso((v - de) / (ate - de));
  return t * t * (3 - 2 * t);
};
const sino = (v: number, meio: number, largura: number) => exp(-(((v - meio) / largura) ** 2));

const sorte = (i: number, j: number, k: number) => {
  const s = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return s - floor(s);
};
/** Ruído suave no espaço, de -1 a 1. */
function ruido(x: number, y: number, z: number) {
  const [i, j, k] = [floor(x), floor(y), floor(z)];
  const [a, b, c] = [suave(x - i, 0, 1), suave(y - j, 0, 1), suave(z - k, 0, 1)];
  let soma = 0;
  for (let n = 0; n < 8; n += 1) {
    const [di, dj, dk] = [n & 1, (n >> 1) & 1, n >> 2];
    const peso = (di ? a : 1 - a) * (dj ? b : 1 - b) * (dk ? c : 1 - c);
    soma += peso * sorte(i + di, j + dj, k + dk);
  }
  return soma * 2 - 1;
}

function grossura(x: number): readonly [number, number] {
  const j = max(
    1,
    GROSSURA.findIndex(([limite]) => limite >= x),
  );
  const [a, b] = [GROSSURA[j - 1], GROSSURA[j]];
  if (!a || !b) return [0, 0];
  const [antes, depois] = [GROSSURA[j - 2] ?? a, GROSSURA[j + 1] ?? b];
  const largo = b[0] - a[0];
  const t = preso((x - a[0]) / largo);
  // Curva que passa por todos os pontos, sem quina.
  const em = (c: 1 | 2) => {
    const ma = ((b[c] - antes[c]) / (b[0] - antes[0])) * largo;
    const mb = ((depois[c] - a[c]) / (depois[0] - a[0])) * largo;
    const [t2, t3] = [t * t, t * t * t];
    return max(
      0,
      (2 * t3 - 3 * t2 + 1) * a[c] +
        (t3 - 2 * t2 + t) * ma +
        (3 * t2 - 2 * t3) * b[c] +
        (t3 - t2) * mb,
    );
  };
  return [em(1), em(2)];
}

/** Prega de pano: crista larga e vale estreito, de -1 a 1. */
const prega = (fase: number) => (abs(sin(fase / 2)) ** 0.8 - 0.66) * 2;

/** O relevo das dobras: `w` dá a volta a partir de cima (0), positivo para fora. */
function dobras(x: number, w: number) {
  const [s, c] = [sin(w), cos(w)];
  const solto = ruido(x * 16, c * 1.3, s * 1.3 + 3);
  const miudo = ruido(x * 42 + 5, c * 2.4, s * 2.4);
  let h = solto * 0.0034 + miudo * 0.0011;
  // Dentro do cotovelo o pano junta e abre em leque para os lados.
  const dentro = suave(c, -0.35, 0.75);
  const noCotovelo = x - COTOVELO + 0.012 * s;
  h +=
    prega(noCotovelo / (0.0032 + 0.0019 * w * w) + solto * 1.6 + 1.2) *
    0.0052 *
    dentro *
    sino(noCotovelo, 0, 0.034 + 0.02 * abs(w));
  // Por fora do cotovelo, pano esticado com pregas longas.
  h += prega(x * 95 + w + solto * 2.2) * 0.003 * (1 - dentro) * sino(noCotovelo, 0.005, 0.07);
  // As diagonais do antebraço e do braço, que a torção puxa.
  h +=
    prega(x * 78 + w * 2 + miudo * 1.1 + solto * 2.4) *
    0.0032 *
    sino(x, 0.37, 0.05) *
    (0.45 + 0.55 * suave(solto, -0.5, 0.5));
  h +=
    prega(x * 62 - w * 2 + solto * 2.6) *
    0.0036 *
    sino(x, 0.15, 0.075) *
    (0.4 + 0.6 * suave(miudo, -0.6, 0.4));
  // O que junta antes da luva.
  h += prega(x * 330 + solto * 3 + s * 1.5) * 0.0019 * sino(x, 0.402, 0.016);
  // Embaixo do braço, perto do tronco.
  h +=
    prega(x * 150 + solto * 2.5 - c * 2) *
    0.0034 *
    sino(x, 0.045, 0.045) *
    suave(-c - 0.3 * s, -0.1, 0.8);
  return h * suave(x, -0.055, 0.03) * (1 - 0.6 * suave(x, 0.45, FIM));
}

/** De 0 (ombro) a 3 (punho torcido): o antebraço torce aos poucos, como o de gente. */
function pesos(x: number) {
  const antebraco = suave(x, COTOVELO - 0.06, COTOVELO + 0.06);
  const meio = COTOVELO + 0.1;
  const a = preso((x - COTOVELO - 0.02) / (meio - COTOVELO - 0.02));
  const b = preso((x - meio) / (PULSO - 0.02 - meio));
  return [1 - antebraco, antebraco * (1 - a), antebraco * a * (1 - b), antebraco * a * b];
}

/** Onde ficam os anéis: mais juntos no cotovelo, no punho e na ponta do ombro. */
function lugares(aneis: number) {
  const PASSOS = 800;
  const em = (i: number) => COMECO + ((FIM - COMECO) * i) / PASSOS;
  const conta = [0];
  for (let i = 1; i <= PASSOS; i += 1) {
    const x = em(i);
    conta.push(
      (conta[i - 1] ?? 0) +
        1 +
        1.3 * sino(x, COTOVELO, 0.06) +
        1.1 * sino(x, 0.42, 0.04) +
        2 * sino(x, COMECO, 0.02),
    );
  }
  const total = conta[PASSOS] ?? 1;
  let i = 0;
  return Array.from({ length: aneis + 1 }, (_, j) => {
    while (i < PASSOS && (conta[i] ?? 0) < (total * j) / aneis) i += 1;
    return em(i);
  });
}

export function fazerManga(aneis: number, gomos: number): Molde {
  const xs = lugares(aneis);
  const volta = gomos + 1;
  const em = (j: number, k: number) =>
    preso(j, 0, aneis) * volta + ((((k % gomos) + gomos) % gomos) as number);
  const relevo = new Float32Array((aneis + 1) * volta);
  const posicao = new Float32Array(relevo.length * 3);
  const angulo = (k: number) => (k / gomos) * 2 * PI - PI;
  xs.forEach((x, j) => {
    const [ry, rz] = grossura(x);
    for (let k = 0; k <= gomos; k += 1) {
      const w = angulo(k);
      const h = dobras(x, w);
      relevo[j * volta + k] = h;
      posicao.set([x, cos(w) * (ry + h), sin(w) * (rz + h)], (j * volta + k) * 3);
    }
  });

  const [normal, uv, desenho, sombra, osso, peso, indice]: number[][] = [
    [],
    [],
    [],
    [],
    [],
    [],
    [],
  ];
  const ponto = (i: number, c: number) => posicao[i * 3 + c] ?? 0;
  xs.forEach((x, j) => {
    const doAnel = pesos(x);
    for (let k = 0; k <= gomos; k += 1) {
      const [a, b, c, d] = [em(j - 1, k), em(j + 1, k), em(j, k - 1), em(j, k + 1)];
      const e = [0, 1, 2].map((q) => ponto(b, q) - ponto(a, q)) as [number, number, number];
      const f = [0, 1, 2].map((q) => ponto(d, q) - ponto(c, q)) as [number, number, number];
      const n = [f[1] * e[2] - f[2] * e[1], f[2] * e[0] - f[0] * e[2], f[0] * e[1] - f[1] * e[0]];
      const tamanho = hypot(...n);
      normal?.push(...(j === 0 || tamanho < 1e-12 ? [-1, 0, 0] : n.map((v) => v / tamanho)));
      // Um vale mais fundo que a volta dele recebe menos luz.
      let vizinhos = 0;
      for (const p of [1, 2, 3]) {
        vizinhos += [em(j - p, k), em(j + p, k), em(j, k - p), em(j, k + p)].reduce(
          (soma, i) => soma + (relevo[i] ?? 0) / 12,
          0,
        );
      }
      const vale = max(0, vizinhos - (relevo[j * volta + k] ?? 0));
      sombra?.push(preso(1 - vale * 300, 0.3, 1) * (1 - 0.6 * suave(x, 0.42, 0.436)));
      uv?.push(angulo(k) * 0.052, x);
      desenho?.push(k / gomos, (x - COMECO) / (FIM - COMECO));
      osso?.push(0, 1, 2, 3);
      peso?.push(...doAnel);
      if (j < aneis && k < gomos) {
        const q = j * volta + k;
        indice?.push(q, q + 1, q + volta, q + 1, q + volta + 1, q + volta);
      }
    }
  });
  return { posicao, normal, uv, desenho, sombra, osso, peso, indice } as Molde;
}
