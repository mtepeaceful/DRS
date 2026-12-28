// 1ª pessoa: Texturas feitas no navegador (asfalto, grama, brita, zebra, borracha).
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { REAL } from './contexto';
import { sorte } from './cena';
import { QUALIDADE } from './qualidade';
import { AMBIENTE } from './ambiente';

// ---------- texturas feitas no navegador ----------
export function tela(n: number) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return [c, c.getContext('2d')!] as const;
}
export function paraTextura(c: HTMLCanvasElement, cor = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = QUALIDADE.anisotropia;
  if (cor) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Ruído de valor que se repete sem emenda. */
export function ruido(
  n: number,
  escalas: (readonly [celulas: number, peso: number, celulasNaAltura?: number])[],
  acaso = sorte,
) {
  const out = new Float32Array(n * n);
  for (const [celulas, peso, altas = celulas] of escalas) {
    const g = new Float32Array(celulas * altas).map(() => acaso());
    const at = (x: number, y: number) =>
      g[(((y % altas) + altas) % altas) * celulas + (((x % celulas) + celulas) % celulas)]!;
    for (let y = 0; y < n; y += 1)
      for (let x = 0; x < n; x += 1) {
        const fx = (x / n) * celulas;
        const fy = (y / n) * altas;
        const ix = Math.floor(fx);
        const iy = Math.floor(fy);
        const tx = fx - ix;
        const ty = fy - iy;
        const sx = tx * tx * (3 - 2 * tx);
        const sy = ty * ty * (3 - 2 * ty);
        const v =
          (at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) +
          (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy;
        out[y * n + x]! += v * peso;
      }
  }
  return out;
}
export function pintar(
  n: number,
  f: (x: number, y: number, i: number) => [number, number, number],
) {
  const [c, g] = tela(n);
  const img = g.createImageData(n, n);
  for (let y = 0; y < n; y += 1)
    for (let x = 0; x < n; x += 1) {
      const i = y * n + x;
      const [r, gg, b] = f(x, y, i);
      img.data.set([r, gg, b, 255], i * 4);
    }
  g.putImageData(img, 0, 0);
  return c;
}
export function normalDe(alt: Float32Array, n: number, forca: number) {
  return pintar(n, (x, y) => {
    const h = (xx: number, yy: number) => alt[((yy + n) % n) * n + ((xx + n) % n)]!;
    const dx = (h(x + 1, y) - h(x - 1, y)) * forca;
    const dy = (h(x, y + 1) - h(x, y - 1)) * forca;
    const l = Math.hypot(dx, dy, 1);
    return [
      ((-dx / l) * 0.5 + 0.5) * 255,
      ((-dy / l) * 0.5 + 0.5) * 255,
      ((1 / l) * 0.5 + 0.5) * 255,
    ];
  });
}
export const TA = QUALIDADE.texturaDoAsfalto;
/** O asfalto de quem não tem dados em circuitos3d.ts (sRGB, 0 a 255). */
export const ASFALTO_BASE = [50, 50, 53] as const;
/** Quanto o grão soma, em média, à cor do asfalto. */
export const GRAO_MEDIO = 4.5;
export const graoAsfalto = ruido(TA, [
  [TA / 2, 0.5],
  [TA / 8, 0.3],
  [8, 0.2],
]);
export const asfaltoCor = paraTextura(
  pintar(TA, (_x, _y, i) => {
    // A cor do asfalto do circuito (circuitos3d.ts), sempre seca: quem molha é o material.
    const [r0, g0, b0] = REAL?.asfalto ?? ASFALTO_BASE;
    const v = graoAsfalto[i]! * GRAO_MEDIO * 2 + (sorte() > 0.996 ? 8 : 0);
    return [r0 + v, g0 + v, b0 + v];
  }),
);
export const asfaltoNormal = paraTextura(normalDe(graoAsfalto, TA, 1.6), false);
export const asfaltoAspereza = paraTextura(
  pintar(TA, (_x, _y, i) => {
    const v = 215 + graoAsfalto[i]! * 40;
    return [v, v, v];
  }),
  false,
);
export const capim = ruido(256, [
  [128, 0.55],
  [32, 0.25],
  [6, 0.2],
]);
export const gramaCor = paraTextura(
  pintar(256, (_x, _y, i) => {
    const v = capim[i]!;
    return [44 + v * 30, 78 + v * 48, 34 + v * 18];
  }),
);
export const gramaNormal = paraTextura(normalDe(capim, 256, 3), false);
export const pedras = ruido(256, [
  [96, 0.7],
  [24, 0.3],
]);
export const britaCor = paraTextura(
  pintar(256, (_x, _y, i) => {
    const v = pedras[i]!;
    return [150 + v * 70, 135 + v * 62, 108 + v * 50];
  }),
);
export const britaNormal = paraTextura(normalDe(pedras, 256, 10), false);
export const zebraCor = (() => {
  const [c, g] = tela(128);
  g.fillStyle = REAL?.zebra[0] ?? '#c22b25';
  g.fillRect(0, 0, 64, 128);
  g.fillStyle = REAL?.zebra[1] ?? '#e9e7e1';
  g.fillRect(64, 0, 64, 128);
  // sujeira de pneu
  for (let k = 0; k < 900; k += 1) {
    g.fillStyle = `rgba(30,30,30,${sorte() * 0.12})`;
    g.fillRect(sorte() * 128, sorte() * 128, 3, 2);
  }
  return paraTextura(c);
})();
// A linha da borracha: escura no meio, some nas bordas.
export const borracha = (() => {
  const [c, g] = tela(64);
  const gr = g.createLinearGradient(0, 0, 64, 0);
  gr.addColorStop(0, 'rgba(10,10,10,0)');
  gr.addColorStop(0.5, 'rgba(10,10,10,0.14)');
  gr.addColorStop(1, 'rgba(10,10,10,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return paraTextura(c);
})();

// ---------- mapa de detalhe: um só para todo o chão ----------
/**
 * Quatro desenhos sem emenda num arquivo: manchas grandes (R), grão (G), riscos no sentido
 * da pista (B) e trincas seladas com piche (A). Trocam as contas de ruído por ponto do
 * shader por leituras de textura: mais leve, e o mipmap tira o chuvisco de longe.
 */
export function mapaDeDetalhe() {
  const n = QUALIDADE.nivel === 'leve' ? 256 : 512;
  // Sorteio próprio: não mexe na ordem do sorteio da cena.
  let semente = 20261222;
  const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  /** Média 0,5 e desvio 0,16: os cortes do shader valem para qualquer canal. */
  const nivelar = (a: Float32Array) => {
    let media = 0;
    for (const v of a) media += v / a.length;
    let desvio = 0;
    for (const v of a) desvio += (v - media) ** 2 / a.length;
    const ganho = 0.16 / Math.sqrt(desvio);
    return a.map((v) => Math.min(1, Math.max(0, 0.5 + (v - media) * ganho)));
  };
  const canais = [
    nivelar(
      ruido(
        n,
        [
          [4, 0.4],
          [9, 0.35],
          [21, 0.25],
        ],
        acaso,
      ),
    ),
    nivelar(
      ruido(
        n,
        [
          [47, 0.5],
          [n / 4, 0.5],
        ],
        acaso,
      ),
    ),
    nivelar(
      ruido(
        n,
        [
          [n / 4, 0.6, 5],
          [31, 0.4, 3],
        ],
        acaso,
      ),
    ),
  ];
  const [, g] = tela(n);
  g.fillStyle = '#000';
  g.fillRect(0, 0, n, n);
  g.lineCap = 'round';
  for (let k = 0; k < 13; k += 1) {
    // Quase todas ao longo da pista (emenda da pavimentadora); poucas atravessam.
    const aoLongo = k % 4 !== 3;
    const passos = 14 + Math.floor(acaso() * 26);
    const salto = n / 36;
    let x = acaso() * n;
    let y = acaso() * n;
    let desvio = 0;
    g.strokeStyle = `rgba(255,255,255,${0.3 + acaso() * 0.5})`;
    g.lineWidth = (n / 512) * (1.2 + acaso() * 1.3);
    g.beginPath();
    for (let j = 0; j <= passos; j += 1) {
      // Repetida nos vizinhos: a linha que sai de um lado entra pelo outro.
      const antes = [x, y] as const;
      desvio = desvio * 0.85 + (acaso() - 0.5) * salto * 0.22;
      if (aoLongo) [x, y] = [x + desvio, y + salto];
      else [x, y] = [x + salto, y + desvio];
      for (const dx of [-n, 0, n])
        for (const dy of [-n, 0, n]) {
          g.moveTo(antes[0] + dx, antes[1] + dy);
          g.lineTo(x + dx, y + dy);
        }
      x = (x + n) % n;
      y = (y + n) % n;
    }
    g.stroke();
  }
  const trincas = g.getImageData(0, 0, n, n).data;
  const pontos = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i += 1) {
    for (let k = 0; k < 3; k += 1) pontos[i * 4 + k] = canais[k]![i]! * 255;
    pontos[i * 4 + 3] = trincas[i * 4]!;
  }
  const t = new THREE.DataTexture(pontos, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = QUALIDADE.anisotropia;
  t.needsUpdate = true;
  return AMBIENTE.guardar(t);
}
