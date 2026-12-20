// 1ª pessoa: Texturas feitas no navegador (asfalto, grama, brita, zebra, borracha).
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { CHUVA, REAL } from './contexto';
import { sorte } from './cena';
import { QUALIDADE } from './qualidade';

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
export function ruido(n: number, escalas: [number, number][]) {
  const out = new Float32Array(n * n);
  for (const [celulas, peso] of escalas) {
    const g = new Float32Array(celulas * celulas).map(() => sorte());
    const at = (x: number, y: number) =>
      g[(((y % celulas) + celulas) % celulas) * celulas + (((x % celulas) + celulas) % celulas)]!;
    for (let y = 0; y < n; y += 1)
      for (let x = 0; x < n; x += 1) {
        const fx = (x / n) * celulas;
        const fy = (y / n) * celulas;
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
export const graoAsfalto = ruido(TA, [
  [TA / 2, 0.5],
  [TA / 8, 0.3],
  [8, 0.2],
]);
export const asfaltoCor = paraTextura(
  pintar(TA, (_x, _y, i) => {
    // A cor do asfalto do circuito (circuitos3d.ts); sem dados, o cinza de sempre.
    const [r0, g0, b0] = REAL?.asfalto ?? [50, 50, 53];
    const v = (CHUVA ? -16 : 0) + graoAsfalto[i]! * (CHUVA ? 10 : 9) + (sorte() > 0.996 ? 8 : 0);
    return [r0 + v, g0 + v, b0 + v];
  }),
);
export const asfaltoNormal = paraTextura(normalDe(graoAsfalto, TA, 1.6), false);
export const asfaltoAspereza = paraTextura(
  pintar(TA, (_x, _y, i) => {
    const v = (CHUVA ? 70 : 215) + graoAsfalto[i]! * 40;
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
  gr.addColorStop(0.5, `rgba(10,10,10,${CHUVA ? 0.1 : 0.28})`);
  gr.addColorStop(1, 'rgba(10,10,10,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return paraTextura(c);
})();
