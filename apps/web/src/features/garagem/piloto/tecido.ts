import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  Vector2,
} from 'three';

/**
 * O pano do piloto, desenhado em código: a trama do macacão e o amassado miúdo
 * que quebra o brilho. As dobras grandes ficam na malha. A UV das peças é em
 * metros (1 = 1 m), então tronco, mangas e luvas mostram a trama do mesmo tamanho.
 */
export interface Tecido {
  normalMap: DataTexture;
  normalScale: Vector2;
  roughnessMap: DataTexture;
  roughness: number;
}

/** Potência de 2: a folha se repete sem emenda. */
const LADO = 512;
/** Quanto de pano cabe numa folha (m). */
const FOLHA = 0.28;

/** Ruído suave de 0 a 1 que se repete a cada `celulas`. */
function ruido(celulas: number, semente: number) {
  const valores = Float32Array.from({ length: celulas * celulas }, (_, i) => {
    const s = Math.sin((i + 1) * 127.1 + semente * 311.7) * 43758.5453;
    return s - Math.floor(s);
  });
  const em = (x: number, y: number) =>
    valores[
      (((y % celulas) + celulas) % celulas) * celulas + (((x % celulas) + celulas) % celulas)
    ] ?? 0;
  return (u: number, v: number) => {
    const [x, y] = [u * celulas, v * celulas];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [a, b] = [x - i, y - j].map((t) => t * t * (3 - 2 * t)) as [number, number];
    const baixo = em(i, j) * (1 - a) + em(i + 1, j) * a;
    const alto = em(i, j + 1) * (1 - a) + em(i + 1, j + 1) * a;
    return baixo * (1 - b) + alto * b;
  };
}

function folha(cor: (x: number, y: number) => readonly [number, number, number]) {
  const dados = new Uint8Array(LADO * LADO * 4);
  for (let y = 0; y < LADO; y += 1) {
    for (let x = 0; x < LADO; x += 1) {
      const [r, g, b] = cor(x, y);
      const i = (y * LADO + x) * 4;
      dados[i] = r * 255;
      dados[i + 1] = g * 255;
      dados[i + 2] = b * 255;
      dados[i + 3] = 255;
    }
  }
  const textura = new DataTexture(dados, LADO, LADO, RGBAFormat);
  textura.wrapS = RepeatWrapping;
  textura.wrapT = RepeatWrapping;
  textura.magFilter = LinearFilter;
  textura.minFilter = LinearMipmapLinearFilter;
  textura.generateMipmaps = true;
  textura.anisotropy = 4;
  textura.repeat.set(1 / FOLHA, 1 / FOLHA);
  textura.needsUpdate = true;
  return textura;
}

let pronto: Tecido | undefined;

/** Os mapas do macacão. A mesma folha serve a todos: a cor é de cada material. */
export function tecidoDoMacacao(): Tecido {
  if (pronto) return pronto;
  const [largo, medio, fino] = [ruido(7, 1), ruido(19, 2), ruido(128, 3)];
  const altura = new Float32Array(LADO * LADO);
  for (let y = 0; y < LADO; y += 1) {
    for (let x = 0; x < LADO; x += 1) {
      const [u, v] = [x / LADO, y / LADO];
      // Sarja: fios na diagonal, um por cima e dois por baixo.
      const sarja =
        Math.sin(((x + y) / 8) * Math.PI * 2) * 0.5 + Math.cos((x / 4) * Math.PI) * 0.22;
      // O amassado: vales finos entre partes lisas.
      const vinco = Math.abs(largo(u, v) + medio(u, v) * 0.45 - 0.72);
      altura[y * LADO + x] =
        sarja * 0.32 + Math.min(vinco, 0.22) * 7 + medio(v, u) * 2.2 + fino(u, v) * 0.35;
    }
  }
  const em = (x: number, y: number) => altura[(y & (LADO - 1)) * LADO + (x & (LADO - 1))] ?? 0;
  pronto = {
    normalMap: folha((x, y) => {
      const dx = (em(x - 1, y) - em(x + 1, y)) * 0.5;
      const dy = (em(x, y - 1) - em(x, y + 1)) * 0.5;
      const n = Math.hypot(dx, dy, 1);
      return [0.5 + dx / n / 2, 0.5 + dy / n / 2, 0.5 + 1 / n / 2];
    }),
    normalScale: new Vector2(0.75, 0.75),
    roughnessMap: folha((x, y) => {
      const g = 0.86 + medio(x / LADO, y / LADO) * 0.14 - fino(y / LADO, x / LADO) * 0.06;
      return [1, g, 0];
    }),
    roughness: 0.88,
  };
  return pronto;
}
