import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';

/**
 * As formas orgânicas do piloto. O corpo é um campo de distância (bolhas e
 * cápsulas que se fundem, negativas por dentro), e a malha é esse campo visto de
 * um eixo para fora. O cinto e o apoio do pescoço deitam no mesmo campo: nada
 * atravessa nada.
 */
export type Campo = (x: number, y: number, z: number) => number;
type Tres = readonly [number, number, number];

export const suave = (de: number, ate: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - de) / (ate - de)));
  return t * t * (3 - 2 * t);
};

/** Um ovo com um raio para cada lado. */
export function bolha([cx, cy, cz]: Tres, [rx, ry, rz]: Tres): Campo {
  return (x, y, z) => {
    const a = (x - cx) / rx;
    const b = (y - cy) / ry;
    const c = (z - cz) / rz;
    const k = Math.sqrt(a * a + b * b + c * c);
    if (k < 1e-6) return -Math.min(rx, ry, rz);
    return (k * (k - 1)) / Math.sqrt((a / rx) ** 2 + (b / ry) ** 2 + (c / rz) ** 2);
  };
}

/** De um ponto a outro, com o raio de cada ponta. */
export function capsula(a: Tres, b: Tres, raio: number, fim = raio): Campo {
  const [vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const quadrado = vx * vx + vy * vy + vz * vz;
  return (x, y, z) => {
    const px = x - a[0];
    const py = y - a[1];
    const pz = z - a[2];
    const t = Math.min(1, Math.max(0, (px * vx + py * vy + pz * vz) / quadrado));
    const fora = Math.sqrt((px - vx * t) ** 2 + (py - vy * t) ** 2 + (pz - vz * t) ** 2);
    return fora - (raio + (fim - raio) * t);
  };
}

/** Junta os campos sem quina: `k` é o tamanho da curva entre um e outro. */
export function fundir(k: number, ...campos: Campo[]): Campo {
  return (x, y, z) => {
    let d = Number.POSITIVE_INFINITY;
    for (const campo of campos) {
      const outro = campo(x, y, z);
      const falta = k - Math.abs(d - outro);
      if (outro < d) d = outro;
      if (falta > 0) d -= (falta * falta) / (4 * k);
    }
    return d;
  };
}

/** De onde o raio que chega de fora encosta no campo: a distância até a origem. */
export function encostar(campo: Campo, o: Tres, d: Tres, folga = 0, longe = 0.4) {
  let r = longe;
  for (let i = 0; i < 160 && r > 0; i += 1) {
    const falta = campo(o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r) - folga;
    if (falta < 0.0004) break;
    r -= falta * 0.85;
  }
  return Math.max(0, r);
}

const sorteio = (x: number, y: number, z: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
};

const curva = (t: number) => t * t * (3 - 2 * t);

/** Ruído liso, de 0 a 1. */
export function ruido(x: number, y: number, z: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const u = curva(x - i);
  const v = curva(y - j);
  const w = curva(z - k);
  const em = (a: number, b: number) => {
    const de = sorteio(i, j + a, k + b);
    return de + (sorteio(i + 1, j + a, k + b) - de) * u;
  };
  const baixo = em(0, 0) + (em(1, 0) - em(0, 0)) * v;
  const alto = em(0, 1) + (em(1, 1) - em(0, 1)) * v;
  return baixo + (alto - baixo) * w;
}

/** Uma prega de pano: a crista é fina e o vale é largo. De 0 a 1. */
export const prega = (x: number, y: number, z: number) =>
  (1 - Math.abs(2 * ruido(x, y, z) - 1)) ** 2.4;

/** Uma grade de pontos vira malha, com a frente do lado de fora. */
export function grade(
  colunas: number,
  linhas: number,
  ponto: (i: number, j: number) => Tres,
  uv: (i: number, j: number) => readonly [number, number] = () => [0, 0],
) {
  const posicoes: number[] = [];
  const uvs: number[] = [];
  const faces: number[] = [];
  for (let j = 0; j <= linhas; j += 1)
    for (let i = 0; i <= colunas; i += 1) {
      posicoes.push(...ponto(i, j));
      uvs.push(...uv(i, j));
      if (i < colunas && j < linhas) {
        const a = j * (colunas + 1) + i;
        const b = a + colunas + 1;
        faces.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(posicoes, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

/** Nas malhas que dão a volta, a primeira e a última coluna são o mesmo lugar: uma luz só. */
export function fecharVolta(g: BufferGeometry, colunas: number, linhas: number) {
  const n = g.getAttribute('normal');
  const soma = new Vector3();
  for (let j = 0; j <= linhas; j += 1) {
    const a = j * (colunas + 1);
    const b = a + colunas;
    soma.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, soma.x, soma.y, soma.z);
    n.setXYZ(b, soma.x, soma.y, soma.z);
  }
  return g;
}

/**
 * Uma fita de verdade (com espessura) deitada no campo. `raio` diz, a cada passo
 * e em cada borda (−1 a 1), de onde e para onde olhar; `folga`, a altura.
 */
export function fita(
  campo: Campo,
  passos: number,
  raio: (t: number, borda: number) => readonly [Tres, Tres],
  folga: (t: number) => number,
  espessura: number,
) {
  // Borda de baixo, quatro pontos por cima e a outra borda.
  const cortes = [-1, -1, -0.86, 0, 0.86, 1, 1] as const;
  const alturas = [-0.3, 0.75, 1, 1, 1, 0.75, -0.3] as const;
  let ao_longo = 0;
  let antes: Tres | null = null;
  const comprimentos: number[] = [];
  const pontos = Array.from({ length: passos + 1 }, (_, j) => {
    const t = j / passos;
    const deitada = [-1, 0, 1].map((borda) => {
      const [o, d] = raio(t, borda);
      return encostar(campo, o, d);
    }) as [number, number, number];
    const linha = cortes.map((borda, i): Tres => {
      const [o, d] = raio(t, borda);
      // O cinto é duro: acompanha o corpo de uma borda à outra, sem afundar no meio.
      const meio = (deitada[0] + deitada[2]) / 2;
      const reto = borda < 0 ? deitada[0] : borda > 0 ? deitada[2] : meio;
      const r = Math.max(reto, borda === 0 ? deitada[1] : 0) + folga(t);
      const alto = r + espessura * (alturas[i] ?? 1);
      return [o[0] + d[0] * alto, o[1] + d[1] * alto, o[2] + d[2] * alto];
    });
    const centro = linha[3] as Tres;
    if (antes)
      ao_longo += Math.hypot(centro[0] - antes[0], centro[1] - antes[1], centro[2] - antes[2]);
    antes = centro;
    comprimentos.push(ao_longo);
    return linha;
  });
  return grade(
    cortes.length - 1,
    passos,
    (i, j) => pontos[j]?.[i] ?? [0, 0, 0],
    (i, j) => [(cortes[i] ?? 0) * 0.025, comprimentos[j] ?? 0],
  );
}

/** Um tubo por uma linha de pontos: `raio(t, a)` dá a grossura em cada volta. */
export function tuboNaLinha(
  linha: readonly Vector3[],
  colunas: number,
  raio: (t: number, a: number) => number,
) {
  const linhas = linha.length - 1;
  const eixo = new Vector3();
  const lado = new Vector3();
  const cima = new Vector3();
  const voltas = linha.map((p, j) => {
    eixo
      .subVectors(linha[Math.min(linhas, j + 1)] as Vector3, linha[Math.max(0, j - 1)] as Vector3)
      .normalize();
    lado.set(0, 0, 1).addScaledVector(eixo, -eixo.z).normalize();
    cima.crossVectors(lado, eixo);
    return Array.from({ length: colunas + 1 }, (_, i): Tres => {
      const a = (i / colunas) * Math.PI * 2;
      const r = raio(j / linhas, a);
      return [
        p.x + (cima.x * Math.cos(a) + lado.x * Math.sin(a)) * r,
        p.y + (cima.y * Math.cos(a) + lado.y * Math.sin(a)) * r,
        p.z + (cima.z * Math.cos(a) + lado.z * Math.sin(a)) * r,
      ];
    });
  });
  const inteiro = (linha[0] as Vector3).distanceTo(linha[linhas] as Vector3);
  return fecharVolta(
    grade(
      colunas,
      linhas,
      (i, j) => voltas[j]?.[i] ?? [0, 0, 0],
      (i, j) => [(i / colunas) * 0.4, (j / linhas) * inteiro],
    ),
    colunas,
    linhas,
  );
}
