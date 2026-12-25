// Pit stop em 3D: a forma dos mecânicos. Tubos com a silhueta do macacão em volta dos ossos,
// capacete com viseira, mãos com dedos e botas, tudo numa malha só, na pose de repouso.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NivelDaCorrida } from '../nivel-da-corrida';
import { cl, lerp, suave } from './contas';
import { NO_REPOUSO, osso, type Osso } from './esqueleto';
import { FOLHA, type Parte } from './uniforme';

/**
 * A forma de cada mão. A palma olha para `vira` rad a partir de trás (0 = para trás, com o
 * braço solto; π/2 = para o corpo).
 */
export type Mao = 'barra' | 'punho' | 'apoio' | 'pneu' | 'solta';
export interface Maos {
  E: Mao;
  D: Mao;
}

type V3 = readonly [number, number, number];
type Peso = readonly (readonly [Osso, number])[];
/** Um corte do tubo: meio, para onde o tubo segue e meia largura em cada direção. */
interface Corte {
  meio: V3;
  /** Os dois eixos do corte (unitários): `a` para a frente do corpo, `b` para a direita dele. */
  a: V3;
  b: V3;
  frente: number;
  tras: number;
  lado: number;
  /** Só para um lado de b (padrão: igual a `lado`). */
  esquerda?: number;
  /** 2 = elipse; mais que isso, mais quadrado. */
  quadrado?: number;
  peso: Peso;
  /** De 0 a 1 ao longo da parte da folha. */
  v: number;
}
interface Detalhe {
  /** Divisões em volta do tubo grosso e do fino; multiplicador dos cortes; dedos separados. */
  volta: number;
  fino: number;
  cortes: number;
  dedos: boolean;
}
const DETALHE: Record<NivelDaCorrida, Detalhe> = {
  leve: { volta: 10, fino: 5, cortes: 0.55, dedos: false },
  medio: { volta: 14, fino: 5, cortes: 0.7, dedos: true },
  alto: { volta: 18, fino: 6, cortes: 0.9, dedos: true },
  ultra: { volta: 26, fino: 8, cortes: 1.25, dedos: true },
};

const DOIS_PI = Math.PI * 2;
const X: V3 = [1, 0, 0];
const Y: V3 = [0, 1, 0];
const Z: V3 = [0, 0, 1];

/** O volume com sinal, visto do meio dos pontos: negativo = faces viradas para dentro. */
function volume(pos: Float32Array, faces: readonly number[]) {
  const centro = new THREE.Vector3();
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < pos.length; i += 3) centro.add(a.fromArray(pos, i));
  centro.multiplyScalar(3 / pos.length);
  let soma = 0;
  for (let i = 0; i < faces.length; i += 3) {
    a.fromArray(pos, (faces[i] ?? 0) * 3).sub(centro);
    b.fromArray(pos, (faces[i + 1] ?? 0) * 3).sub(centro);
    c.fromArray(pos, (faces[i + 2] ?? 0) * 3).sub(centro);
    soma += a.dot(b.cross(c));
  }
  return soma;
}

/** Uma grade de pontos virada em malha. `ponto` escreve a posição de (i, j) em `p`. */
function grade(
  colunas: number,
  linhas: number,
  ponto: (x: number, y: number, p: THREE.Vector3) => void,
  parte: Parte,
  peso: Peso | ((y: number) => Peso),
  folha: (x: number, y: number) => readonly [number, number] = (x, y) => [x, y],
  fechada = true,
) {
  const total = (colunas + 1) * (linhas + 1);
  const pos = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const indices = new Uint16Array(total * 4);
  const pesos = new Float32Array(total * 4);
  const p = new THREE.Vector3();
  const [fx, fy, fl, fa] = FOLHA[parte];
  // Um respiro na borda: a cor da parte vizinha não vaza de longe.
  const borda = 0.004;
  let k = 0;
  for (let j = 0; j <= linhas; j += 1) {
    const y = j / linhas;
    const quem = typeof peso === 'function' ? peso(y) : peso;
    for (let i = 0; i <= colunas; i += 1, k += 1) {
      const x = i / colunas;
      ponto(x, y, p);
      p.toArray(pos, k * 3);
      const [u, v] = folha(x, y);
      uv[k * 2] = fx + borda + cl(u) * (fl - 2 * borda);
      uv[k * 2 + 1] = 1 - (fy + borda + cl(v) * (fa - 2 * borda));
      quem.slice(0, 4).forEach(([nome, quanto], q) => {
        indices[k * 4 + q] = osso(nome);
        pesos[k * 4 + q] = quanto;
      });
    }
  }
  const lista: number[] = [];
  for (let j = 0; j < linhas; j += 1)
    for (let i = 0; i < colunas; i += 1) {
      const a = j * (colunas + 1) + i;
      const b = a + colunas + 1;
      lista.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(pesos, 4));
  // O volume diz se as faces saíram para dentro (depende dos eixos de cada corte).
  if (volume(pos, lista) < 0)
    for (let i = 0; i < lista.length; i += 3) {
      const troca = lista[i + 1] ?? 0;
      lista[i + 1] = lista[i + 2] ?? 0;
      lista[i + 2] = troca;
    }
  g.setIndex(lista);
  g.computeVertexNormals();
  if (fechada) {
    // A primeira e a última coluna são o mesmo lugar: a luz não pode marcar a emenda.
    const n = g.getAttribute('normal') as THREE.BufferAttribute;
    const outra = new THREE.Vector3();
    for (let j = 0; j <= linhas; j += 1) {
      const a = j * (colunas + 1);
      p.fromBufferAttribute(n, a)
        .add(outra.fromBufferAttribute(n, a + colunas))
        .normalize();
      n.setXYZ(a, p.x, p.y, p.z);
      n.setXYZ(a + colunas, p.x, p.y, p.z);
    }
  }
  return g;
}

/** O ângulo da coluna: 0 = direita, 1/4 = frente, 1/2 = esquerda, 3/4 = costas (como na folha). */
const angulo = (x: number) => Math.PI / 2 - x * DOIS_PI;

/** Passa uma curva lisa por uma lista de números igualmente espaçados. */
function curva(lista: readonly number[], t: number) {
  const n = lista.length - 1;
  const k = Math.min(n - 1, Math.floor(t * n));
  const f = t * n - k;
  const em = (i: number) => lista[Math.min(n, Math.max(0, i))] ?? 0;
  const [a, b, c, d] = [em(k - 1), em(k), em(k + 1), em(k + 2)];
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
}

/** Um tubo pelos cortes, com as duas pontas fechadas. `rugas` = quanto o tecido sai do lugar. */
function tubo(cortes: readonly Corte[], volta: number, linhas: number, parte: Parte, rugas = 0) {
  const de = (f: (c: Corte) => number) => cortes.map(f);
  const meio = [0, 1, 2].map((k) => de((c) => c.meio[k as 0 | 1 | 2]));
  const a = [0, 1, 2].map((k) => de((c) => c.a[k as 0 | 1 | 2]));
  const b = [0, 1, 2].map((k) => de((c) => c.b[k as 0 | 1 | 2]));
  const frente = de((c) => c.frente);
  const tras = de((c) => c.tras);
  const direita = de((c) => c.lado);
  const esquerda = de((c) => c.esquerda ?? c.lado);
  const quadrado = de((c) => c.quadrado ?? 2);
  const vs = de((c) => c.v);
  const ultimo = cortes.length - 1;
  const num = (l: number[][], k: number, t: number) => curva(l[k] ?? [], t);
  // As pontas fecham no meio do primeiro e do último corte.
  const t = (y: number) => cl((y * (linhas + 2) - 1) / linhas);
  const ponta = (y: number) => y <= 1e-6 || y >= 1 - 1e-6;
  return grade(
    volta,
    linhas + 2,
    (x, y, p) => {
      const k = t(y);
      const w = angulo(x);
      const c = Math.cos(w);
      const s = Math.sin(w);
      const e = 2 / curva(quadrado, k);
      const ca = Math.sign(c) * Math.abs(c) ** e * curva(c > 0 ? frente : tras, k);
      const sb = Math.sign(s) * Math.abs(s) ** e * curva(s > 0 ? direita : esquerda, k);
      const v = curva(vs, k);
      const r = ponta(y)
        ? 0
        : 1 + rugas * (Math.sin(w * 2 + v * 21) + Math.sin(w * 3 - v * 47 + 1) * 0.7);
      p.set(
        num(meio, 0, k) + r * (ca * num(a, 0, k) + sb * num(b, 0, k)),
        num(meio, 1, k) + r * (ca * num(a, 1, k) + sb * num(b, 1, k)),
        num(meio, 2, k) + r * (ca * num(a, 2, k) + sb * num(b, 2, k)),
      );
    },
    parte,
    (y) => {
      const k = t(y) * ultimo;
      const i = Math.min(ultimo - 1, Math.floor(k));
      return misturar(cortes[i]?.peso ?? [], cortes[i + 1]?.peso ?? [], k - i);
    },
    (x, y) => [x, curva(vs, t(y))],
  );
}
function misturar(a: Peso, b: Peso, k: number): Peso {
  const soma = new Map<Osso, number>();
  for (const [nome, q] of a) soma.set(nome, q * (1 - k));
  for (const [nome, q] of b) soma.set(nome, (soma.get(nome) ?? 0) + q * k);
  return [...soma].filter(([, q]) => q > 1e-4);
}

const onde = (nome: Osso) => NO_REPOUSO[osso(nome)] ?? new THREE.Vector3();
const so = (nome: Osso): Peso => [[nome, 1]];
const entre2 = (a: Osso, b: Osso, k: number): Peso => [
  [a, 1 - k],
  [b, k],
];

/** Uma bola (ou meia) que enche a junta: o cotovelo e o joelho dobrados não murcham. */
function bola(
  meio: V3,
  raio: V3,
  parte: Parte,
  peso: Peso,
  colunas: number,
  folha: (x: number, y: number) => readonly [number, number],
) {
  return grade(
    colunas,
    Math.max(4, Math.round(colunas / 2)),
    (x, y, p) => {
      const w = angulo(x);
      const s = Math.sin(y * Math.PI);
      p.set(
        meio[0] + raio[0] * s * Math.cos(w),
        meio[1] + raio[1] * Math.cos(y * Math.PI),
        meio[2] + raio[2] * s * Math.sin(w),
      );
    },
    parte,
    peso,
    folha,
  );
}

// ---------- tronco ----------
function tronco(d: Detalhe) {
  const c = (
    y: number,
    x: number,
    frente: number,
    tras: number,
    lado: number,
    quadrado: number,
    peso: Peso,
  ): Corte => ({
    meio: [x, y, 0],
    a: X,
    b: Z,
    frente,
    tras,
    lado,
    quadrado,
    peso,
    v: cl((1.58 - y) / 0.735),
  });
  const cortes = [
    c(1.58, -0.004, 0.077, 0.081, 0.077, 2, entre2('peito', 'pescoco', 0.5)),
    c(1.54, -0.01, 0.079, 0.086, 0.094, 2, entre2('peito', 'pescoco', 0.15)),
    c(1.485, -0.01, 0.092, 0.1, 0.165, 2.1, so('peito')),
    c(1.42, -0.005, 0.114, 0.11, 0.18, 2.5, so('peito')),
    c(1.35, 0, 0.125, 0.113, 0.178, 2.6, so('peito')),
    c(1.28, 0, 0.122, 0.108, 0.17, 2.5, entre2('coluna', 'peito', 0.75)),
    c(1.21, 0.002, 0.115, 0.102, 0.162, 2.4, entre2('coluna', 'peito', 0.35)),
    c(1.14, 0.003, 0.114, 0.101, 0.16, 2.4, so('coluna')),
    c(1.08, 0.002, 0.117, 0.105, 0.163, 2.4, entre2('quadril', 'coluna', 0.7)),
    c(1.02, -0.002, 0.11, 0.108, 0.162, 2.4, entre2('quadril', 'coluna', 0.3)),
    c(0.96, -0.006, 0.108, 0.126, 0.176, 2.4, so('quadril')),
    c(0.9, -0.008, 0.092, 0.118, 0.165, 2.2, so('quadril')),
    c(0.845, -0.006, 0.05, 0.07, 0.1, 2, so('quadril')),
  ];
  const partes = [
    tubo(cortes, d.volta + 4, Math.round(24 * d.cortes), 'tronco', 0.008),
    // A gola alta e a balaclava, que somem dentro do capacete.
    tubo(
      [1.66, 1.6, 1.55, 1.52].map((y, i) => ({
        meio: [0.004 - 0.004 * i, y, 0] as const,
        a: X,
        b: Z,
        frente: [0.064, 0.064, 0.064, 0.05][i] ?? 0,
        tras: [0.068, 0.067, 0.066, 0.05][i] ?? 0,
        lado: [0.064, 0.063, 0.063, 0.05][i] ?? 0,
        peso: [so('cabeca'), so('pescoco'), entre2('peito', 'pescoco', 0.4), so('peito')][i] ?? [],
        v: i / 3,
      })),
      Math.max(8, d.volta - 6),
      4,
      'gola',
    ),
    // O rádio nas costas, preso no cinto.
    tubo(
      [1.115, 1.105, 1.0, 0.99].map((y, i) => ({
        meio: [-0.128, y, 0.07] as const,
        a: X,
        b: Z,
        frente: i % 3 ? 0.02 : 0.016,
        tras: i % 3 ? 0.024 : 0.018,
        lado: i % 3 ? 0.036 : 0.031,
        quadrado: 6,
        peso: so('quadril'),
        v: i / 3,
      })),
      8,
      3,
      'radio',
    ),
  ];
  return partes;
}

// ---------- braços ----------
function braco(s: 1 | -1, d: Detalhe) {
  const l = s > 0 ? 'D' : 'E';
  const ombro = onde(`braco${l}`);
  const [sup, inf] = [`braco${l}`, `antebraco${l}`] as const;
  const cotovelo = ombro.y - 0.29;
  const cortes: Corte[] = [];
  // Da base do pescoço, por cima do ombro, até virar para baixo.
  const curvaDoOmbro = [
    [-0.12, -0.002, 0, 0.074, 0],
    [-0.075, -0.006, 0.12, 0.075, 0.12],
    [-0.034, -0.012, 0.36, 0.074, 0.5],
    [-0.004, -0.026, 0.66, 0.071, 0.85],
    [0.006, -0.056, 0.9, 0.067, 1],
  ] as const;
  for (const [fora, y, k, r, p] of curvaDoOmbro) {
    // Deitado (k = 0) o corte tem o alto para cima; em pé (1), para fora.
    const w = (k * Math.PI) / 2;
    cortes.push({
      meio: [-0.004, ombro.y + y, ombro.z + s * fora],
      a: X,
      b: [0, Math.cos(w), s * Math.sin(w)],
      frente: r * 0.98,
      tras: r * 0.98,
      lado: r * 0.84,
      peso: entre2('peito', sup, p),
      v: 0.02 + 0.13 * k,
    });
  }
  const reto = (y: number, r: number, k: number, x = 0): Corte => ({
    meio: [x, y, ombro.z + s * 0.007 * cl((y - cotovelo) / 0.24)],
    a: X,
    // O mesmo lado da curva do ombro: para fora.
    b: [0, 0, s],
    frente: r,
    tras: r,
    lado: r * 0.94,
    peso: entre2(sup, inf, k),
    v: 0.16 + (0.84 * (ombro.y - 0.05 - y)) / 0.52,
  });
  cortes.push(
    reto(ombro.y - 0.1, 0.064, 0),
    reto(ombro.y - 0.16, 0.06, 0),
    reto(ombro.y - 0.22, 0.057, 0),
    reto(cotovelo + 0.03, 0.055, 0.12),
    reto(cotovelo, 0.054, 0.5),
    reto(cotovelo - 0.03, 0.055, 0.88),
    reto(cotovelo - 0.08, 0.055, 1),
    reto(cotovelo - 0.15, 0.049, 1),
    reto(cotovelo - 0.2, 0.043, 1),
    reto(cotovelo - 0.24, 0.036, 1),
  );
  const parte = `braco${l}` as const;
  return [
    tubo(cortes, d.volta - 4, Math.round(24 * d.cortes), parte, 0.014),
    bola(
      [-0.004, cotovelo, ombro.z],
      [0.051, 0.051, 0.047],
      parte,
      so(inf),
      d.volta - 6,
      (x, y) => [0.2 + 0.2 * Math.abs(x - 0.5), 0.74 + 0.06 * (y - 0.5)],
    ),
  ];
}

// ---------- mãos ----------
/** Um dedo: os pontos das juntas, em linha, com o raio em cada um. */
function dedo(pontos: readonly THREE.Vector3[], raio: number, lado: THREE.Vector3, d: Detalhe) {
  const dir = new THREE.Vector3();
  const alto = new THREE.Vector3();
  const cortes = pontos.map((p, i): Omit<Corte, 'peso'> => {
    dir
      .subVectors(pontos[Math.min(pontos.length - 1, i + 1)] ?? p, pontos[Math.max(0, i - 1)] ?? p)
      .normalize();
    alto.crossVectors(dir, lado).normalize();
    const r = raio * (i === pontos.length - 1 ? 0.62 : 1);
    return {
      meio: [p.x, p.y, p.z],
      a: [alto.x, alto.y, alto.z],
      b: [lado.x, lado.y, lado.z],
      frente: r,
      tras: r,
      lado: r,
      v: 0.5 + (0.5 * i) / pontos.length,
    };
  });
  return { cortes, volta: d.fino, linhas: pontos.length };
}

/** `raio` do que a mão fecha, quanto a palma vira, e quanto cada dedo dá a volta. */
const FORMAS: Record<Mao, { raio: number; vira: number; volta: number; afasta: number }> = {
  barra: { raio: 0.021, vira: 0, volta: 3.9, afasta: 0.021 },
  punho: { raio: 0.026, vira: Math.PI / 2, volta: 3.5, afasta: 0.024 },
  apoio: { raio: 0.055, vira: Math.PI / 2, volta: 1.7, afasta: 0.012 },
  pneu: { raio: 0.11, vira: 0.5, volta: 0.85, afasta: 0.004 },
  solta: { raio: 0.06, vira: 1.1, volta: 1.45, afasta: 0.004 },
};

/** Quanto a palma de cada forma olha para o corpo (quem vira o pulso precisa saber). */
export const viraDaMao = (forma: Mao) => FORMAS[forma].vira;

function mao(s: 1 | -1, forma: Mao, d: Detalhe) {
  const l = s > 0 ? 'D' : 'E';
  const nome = `mao${l}` as const;
  const pulso = onde(nome);
  const { raio, vira, volta, afasta } = FORMAS[forma];
  const peso = so(nome);
  // Modelada com a palma para trás (-x), os dedos para baixo e o polegar para dentro; depois
  // gira em volta do antebraço. `s` = para fora.
  const dorso = afasta + 0.013;
  const giro = new THREE.Matrix4()
    .makeTranslation(pulso.x, pulso.y, pulso.z)
    .multiply(new THREE.Matrix4().makeRotationY(-s * vira));
  const lado = new THREE.Vector3(0, 0, s);
  const partes: THREE.BufferGeometry[] = [];
  const corte = (y: number, x: number, grosso: number, largo: number, v: number, z = 0): Corte => ({
    meio: [x, y, s * z],
    a: X,
    b: [0, 0, s],
    frente: grosso,
    tras: grosso,
    lado: largo,
    quadrado: 2.6,
    peso,
    v,
  });
  // O punho da luva cobre a barra da manga; daí vem a palma.
  partes.push(
    tubo(
      [
        corte(0.066, 0, 0.044, 0.042, 0),
        corte(0.058, 0, 0.049, 0.047, 0.06),
        corte(0.022, 0, 0.045, 0.044, 0.18),
        corte(0.004, 0.002, 0.034, 0.035, 0.24),
        corte(-0.012, dorso * 0.4, 0.028, 0.034, 0.3),
        corte(-0.045, dorso * 0.85, 0.021, 0.043, 0.4),
        corte(-0.078, dorso, 0.018, 0.047, 0.45),
        corte(-0.1, dorso, 0.013, 0.044, 0.5),
      ],
      Math.max(8, d.volta - 10),
      Math.round(8 * d.cortes),
      'luva',
    ),
  );
  /** Os dedos seguem um círculo de raio `raio` encostado na palma, com a curva para dentro. */
  const fechar = (z: number, comprido: number, grosso: number, juntas: number) => {
    const r = raio + grosso;
    const cx = dorso - 0.013 - raio;
    const quanto = Math.min(volta, comprido / r);
    return Array.from({ length: juntas }, (_, i) => {
      const w = (i / (juntas - 1)) * quanto;
      return new THREE.Vector3(cx + r * Math.cos(w), -0.083 - r * Math.sin(w), s * z);
    });
  };
  const por = (x: ReturnType<typeof dedo>) =>
    partes.push(
      tubo(
        x.cortes.map((c) => ({ ...c, peso })),
        x.volta,
        x.linhas,
        'luva',
      ),
    );
  if (d.dedos) {
    const DEDOS = [
      [-0.033, 0.084],
      [-0.011, 0.094],
      [0.011, 0.088],
      [0.032, 0.07],
    ] as const;
    for (const [z, comprido] of DEDOS) por(dedo(fechar(z, comprido, 0.0115, 6), 0.0115, lado, d));
  } else {
    // De longe os quatro dedos são um só, largo.
    const x = dedo(fechar(0, 0.085, 0.012, 4), 0.012, lado, d);
    x.cortes.forEach((c) => (c.lado = 0.042));
    por({ ...x, volta: 8 });
  }
  // O polegar sai do lado de dentro e fecha por cima do que a mão segura.
  const fecha = cl((volta - 0.8) / 2);
  const polegar = [
    new THREE.Vector3(dorso * 0.7, -0.03, -s * 0.03),
    new THREE.Vector3(lerp(dorso * 0.5, dorso - 0.022, fecha), -0.055, -s * 0.052),
    new THREE.Vector3(lerp(-0.012, dorso - 0.05, fecha), -0.078, -s * lerp(0.06, 0.05, fecha)),
    new THREE.Vector3(lerp(-0.028, dorso - 0.068, fecha), -0.098, -s * lerp(0.056, 0.036, fecha)),
  ];
  por(dedo(polegar, 0.0135, new THREE.Vector3(0, 1, -s * 0.6).normalize(), d));
  for (const p of partes) p.applyMatrix4(giro);
  return partes;
}
// ---------- pernas ----------
function perna(s: 1 | -1, d: Detalhe) {
  const l = s > 0 ? 'D' : 'E';
  const quadril = onde(`coxa${l}`);
  const [sup, inf, pe] = [`coxa${l}`, `canela${l}`, `pe${l}`] as const;
  const joelho = quadril.y - 0.44;
  const z = quadril.z;
  const c = (
    y: number,
    x: number,
    frente: number,
    tras: number,
    lado: number,
    peso: Peso,
    dentro = 0,
  ): Corte => ({
    meio: [x, y, z - s * dentro],
    a: X,
    b: Z,
    frente,
    tras,
    lado,
    peso,
    v: cl((1.0 - y) / 0.9),
  });
  const cortes = [
    c(1.0, -0.004, 0.05, 0.055, 0.045, entre2('quadril', sup, 0.5)),
    c(0.975, -0.004, 0.083, 0.09, 0.072, entre2('quadril', sup, 0.65)),
    c(0.93, -0.004, 0.1, 0.108, 0.086, entre2('quadril', sup, 0.85)),
    c(0.86, 0, 0.1, 0.106, 0.09, so(sup), 0.004),
    c(0.78, 0.004, 0.095, 0.098, 0.088, so(sup), 0.004),
    c(0.69, 0.006, 0.087, 0.088, 0.081, so(sup), 0.002),
    c(0.6, 0.006, 0.079, 0.079, 0.074, so(sup)),
    c(joelho + 0.035, 0.004, 0.073, 0.073, 0.069, entre2(sup, inf, 0.1)),
    c(joelho, 0.002, 0.07, 0.07, 0.067, entre2(sup, inf, 0.5)),
    c(joelho - 0.035, -0.002, 0.069, 0.073, 0.067, entre2(sup, inf, 0.9)),
    c(0.41, -0.008, 0.066, 0.076, 0.067, so(inf)),
    c(0.33, -0.01, 0.063, 0.074, 0.065, so(inf)),
    c(0.24, -0.007, 0.06, 0.066, 0.061, so(inf)),
    c(0.17, -0.004, 0.061, 0.064, 0.06, so(inf)),
    c(0.115, -0.004, 0.064, 0.064, 0.06, entre2(inf, pe, 0.25)),
  ];
  const volta = d.volta - 2;
  return [
    tubo(cortes, volta, Math.round(28 * d.cortes), 'perna', 0.011),
    bola([0.002, joelho, z], [0.07, 0.07, 0.066], 'perna', so(inf), d.volta - 6, (x, y) => [
      0.15 + 0.2 * Math.abs(x - 0.5),
      0.72 + 0.08 * (y - 0.5),
    ]),
    // A joelheira: uma concha na frente do joelho, que vai com a canela.
    grade(
      Math.max(6, d.volta - 12),
      Math.max(4, Math.round(7 * d.cortes)),
      (i, j, p) => {
        // As divisões se juntam na borda, que mergulha no tecido sem serrilhar.
        const [x, y] = [i - 0.13 * Math.sin(DOIS_PI * i), j - 0.13 * Math.sin(DOIS_PI * j)];
        const w = (0.5 - x) * 2.3;
        const h = (0.5 - y) * 0.16;
        const borda = Math.min(x, 1 - x, y, 1 - y);
        const r = 0.055 + 0.03 * suave(borda / 0.09) + 0.004 * Math.cos(h * 30);
        const some = 1 - 0.22 * (Math.abs(h) / 0.085) ** 4;
        p.set(
          0.004 + r * Math.cos(w * some),
          joelho - 0.022 + h,
          z + r * 0.96 * Math.sin(w * some),
        );
      },
      'joelheira',
      // O alto acompanha um pouco a coxa: com o joelho dobrado a concha não abre.
      (y) => entre2(inf, sup, 0.5 * cl(1 - y / 0.45)),
      undefined,
      false,
    ),
  ];
}

function bota(s: 1 | -1, d: Detalhe) {
  const l = s > 0 ? 'D' : 'E';
  const nome = `pe${l}` as const;
  const o = onde(nome);
  const chao = -o.y;
  // Cortes do calcanhar à ponta: x, meia largura, altura do peito do pé e quanto a ponta sobe.
  const lista = [
    [-0.088, 0.02, 0.02, 0.012],
    [-0.08, 0.034, 0.055, 0.002],
    [-0.05, 0.04, 0.105, 0],
    [0, 0.041, 0.118, 0],
    [0.045, 0.043, 0.092, 0],
    [0.085, 0.048, 0.07, 0],
    [0.125, 0.048, 0.056, 0.002],
    [0.155, 0.038, 0.044, 0.006],
    [0.172, 0.018, 0.028, 0.013],
  ] as const;
  const pe = (sola: boolean) =>
    tubo(
      lista.map(([x, largo, alto, sobe], i): Corte => {
        const topo = sola ? sobe + 0.018 : alto + 0.004;
        const base = sola ? sobe : sobe + 0.008;
        const meio = (topo + base) / 2;
        return {
          meio: [o.x + x, o.y + chao + meio, o.z + (s * (0.006 * i)) / 8],
          a: Y,
          b: [0, 0, -1],
          frente: topo - meio,
          tras: meio - base,
          lado: largo + (sola ? 0.004 : 0),
          quadrado: sola ? 5 : 2.5,
          peso: so(nome),
          v: i / 8,
        };
      }),
      Math.max(8, d.volta - 8),
      Math.round(9 * d.cortes) + 2,
      sola ? 'sola' : 'bota',
    );
  return [pe(false), pe(true)];
}

// ---------- capacete ----------
const FIM_DO_CASCO = 2.42;
/** A casca do capacete em volta da cabeça: `w` dá a volta, `a` desce do alto até a borda. */
function casco(w: number, a: number, fora: number, p: THREE.Vector3) {
  const c = onde('cabeca');
  const s = Math.sin(a);
  const frente = Math.cos(w);
  // Embaixo do meio a frente continua larga (a queixeira) e a nuca fecha.
  const abaixo = Math.max(0, a - Math.PI / 2);
  const queixo = Math.max(s, 1 - 0.13 * abaixo * abaixo);
  const nuca = Math.max(s, 1 - 0.55 * abaixo * abaixo);
  const k = frente > 0 ? lerp(nuca, queixo, suave(frente * 1.6)) : nuca;
  const cheio = a > Math.PI / 2 ? k : s;
  const rx = (frente > 0 ? 0.15 : 0.143) * cheio + fora;
  const rz = 0.127 * cheio + fora;
  p.set(
    c.x + 0.008 + rx * frente * (frente > 0 ? 1 + 0.05 * abaixo * frente : 1),
    c.y + 0.092 + (0.142 + fora) * Math.cos(a) - 0.012 * abaixo * Math.max(0, frente),
    c.z + rz * Math.sin(w),
  );
}
function capacete(d: Detalhe) {
  const peso = so('cabeca');
  const volta = d.volta + 4;
  const linhas = Math.round(16 * d.cortes) + 1;
  const partes = [
    grade(
      volta,
      linhas,
      (x, y, p) => {
        // A última volta entra: a borda de baixo tem espessura e esconde o oco.
        const a = Math.min(1, (y * linhas) / (linhas - 1)) * FIM_DO_CASCO;
        casco(angulo(x), a, 0, p);
        if (y > 1 - 1e-6) p.set(lerp(p.x, 0, 0.55), p.y + 0.012, p.z * 0.45);
      },
      'capacete',
      peso,
    ),
    // A viseira: de têmpora a têmpora, um pouco para fora, com a borda enfiada na casca.
    grade(
      Math.max(8, d.volta - 4),
      Math.max(4, Math.round(6 * d.cortes)),
      (x, y, p) => {
        const w = (0.5 - x) * 2.62;
        const borda = x < 1e-6 || x > 1 - 1e-6 || y < 1e-6 || y > 1 - 1e-6;
        const ponta = Math.abs(x - 0.5) * 2;
        const meio = 1.4 - 0.02 * ponta;
        const alto = 0.27 * (1 - 0.4 * ponta ** 5);
        casco(w, meio + (y - 0.5) * 2 * alto, borda ? -0.004 : 0.006, p);
      },
      'viseira',
      peso,
      undefined,
      false,
    ),
  ];
  // O pino da viseira e a concha do fone, dos dois lados.
  for (const s of [1, -1] as const) {
    const p = new THREE.Vector3();
    casco((s * Math.PI) / 2, 1.5, 0, p);
    const disco = (x: number, y: number, raio: number, fora: number, parte: Parte) =>
      tubo(
        [-0.02, fora - 0.003, fora].map((k, i) => ({
          meio: [p.x + x, p.y + y, p.z + s * k] as const,
          a: X,
          b: [0, -s, 0] as const,
          frente: raio * (i === 2 ? 0.85 : 1),
          tras: raio * (i === 2 ? 0.85 : 1),
          lado: raio * (i === 2 ? 0.85 : 1),
          peso,
          v: i / 2,
        })),
        Math.max(8, d.volta - 10),
        2,
        parte,
      );
    partes.push(disco(0.004, 0.002, 0.018, 0.008, 'detalhe'));
    if (d.dedos) partes.push(disco(-0.022, -0.055, 0.034, 0.007, 'radio'));
  }
  return partes;
}

/** O corpo inteiro. Quem usa a ferramenta decide a forma das mãos. */
export function modelarCorpo(nivel: NivelDaCorrida, maos: Maos) {
  const d = DETALHE[nivel];
  const partes = [...tronco(d), ...capacete(d)];
  for (const s of [1, -1] as const)
    partes.push(
      ...braco(s, d),
      ...mao(s, s > 0 ? maos.D : maos.E, d),
      ...perna(s, d),
      ...bota(s, d),
    );
  const inteiro = mergeGeometries(partes);
  for (const p of partes) p.dispose();
  return inteiro;
}
