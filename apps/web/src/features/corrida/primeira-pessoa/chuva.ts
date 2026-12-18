// 1ª pessoa: Spray de chuva atrás dos carros.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { CHUVA } from './contexto';
import { cena } from './cena';
import { tela } from './texturas';

// ---------- chuva: spray atrás dos carros ----------
export const spray = (() => {
  if (!CHUVA) return null;
  const [c, g] = tela(64);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(225,230,235,0.5)');
  gr.addColorStop(1, 'rgba(225,230,235,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  const MAX = 400;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      map: t,
      size: 3.2,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
      sizeAttenuation: true,
      color: '#cfd6dc',
    }),
  );
  pts.frustumCulled = false;
  cena.add(pts);
  const vida = new Float32Array(MAX);
  const vel = new Float32Array(MAX * 3);
  let prox = 0;
  return {
    soltar(x: number, y: number, z: number, vx: number, vz: number) {
      const k = prox++ % MAX;
      const P = geo.attributes.position!.array as Float32Array;
      P.set([x + (Math.random() - 0.5) * 1.6, y, z + (Math.random() - 0.5) * 1.6], k * 3);
      vel.set(
        [
          vx * 0.35 + (Math.random() - 0.5) * 2,
          1 + Math.random() * 1.5,
          vz * 0.35 + (Math.random() - 0.5) * 2,
        ],
        k * 3,
      );
      vida[k] = 0.9;
    },
    passo(dt: number) {
      const P = geo.attributes.position!.array as Float32Array;
      for (let k = 0; k < MAX; k += 1) {
        if (vida[k]! <= 0) {
          P[k * 3 + 1] = -100;
          continue;
        }
        vida[k] = vida[k]! - dt;
        P[k * 3] = P[k * 3]! + vel[k * 3]! * dt;
        P[k * 3 + 1] = P[k * 3 + 1]! + vel[k * 3 + 1]! * dt;
        P[k * 3 + 2] = P[k * 3 + 2]! + vel[k * 3 + 2]! * dt;
      }
      geo.attributes.position!.needsUpdate = true;
    },
  };
})();
