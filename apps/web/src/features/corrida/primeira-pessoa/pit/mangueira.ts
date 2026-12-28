// Pit stop em 3D: a mangueira de ar de cada pistola. Desce do braço do pórtico
// (cenario-do-box.ts) até o punho e segue a pistola aonde ela for, sem passar do chão.
import * as THREE from 'three';
import { CANTOS, type ObjetoNoBox } from './tipos';

/** De onde cada mangueira desce, no quadro do box (z sem lado). */
export const BRACO_DO_PORTICO = { frente: 1.85, tras: -1.65, y: 4.05, z: 1.3 } as const;
/** O fim do punho, no eixo da pistola. */
const PUNHO = { x: -0.32, y: -0.2 };
/** Quanto a barriga da mangueira se afasta de quem usa a pistola (m). */
const AO_LADO = 0.75;
const TRECHOS = 16;
const LADOS = 5;
const RAIO = 0.014;

export function criarMangueira(canto: number, material: THREE.Material) {
  const nome = CANTOS[canto] ?? 'FD';
  const ax = nome.startsWith('F') ? BRACO_DO_PORTICO.frente : BRACO_DO_PORTICO.tras;
  const s = nome.endsWith('D') ? 1 : -1;
  const az = s * BRACO_DO_PORTICO.z;
  const ay = BRACO_DO_PORTICO.y;
  const n = (TRECHOS + 1) * LADOS;
  const posicoes = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  const normais = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  posicoes.setUsage(THREE.DynamicDrawUsage);
  normais.setUsage(THREE.DynamicDrawUsage);
  const indices: number[] = [];
  for (let i = 0; i < TRECHOS; i += 1)
    for (let k = 0; k < LADOS; k += 1) {
      const a = i * LADOS + k;
      const b = i * LADOS + ((k + 1) % LADOS);
      indices.push(a, a + LADOS, b, b, a + LADOS, b + LADOS);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', posicoes);
  geo.setAttribute('normal', normais);
  geo.setIndex(indices);
  const malha = new THREE.Mesh(geo, material);
  malha.castShadow = true;
  // Os pontos mudam a cada quadro: a caixa medida no começo não vale.
  malha.frustumCulled = false;
  const eixo = new Float32Array((TRECHOS + 1) * 3);
  // Direto nas listas: pelas funções do atributo cada número virava um objeto por quadro.
  const pos = posicoes.array;
  const nor = normais.array;

  return {
    malha,
    animar(o: ObjetoNoBox) {
      const cr = Math.cos(o.rumo);
      const sr = Math.sin(o.rumo);
      const ca = Math.cos(o.arfa);
      const sa = Math.sin(o.arfa);
      // O punho e, para baixo e para trás dele, a barriga da mangueira (tudo no quadro do box).
      const px = PUNHO.x * ca - PUNHO.y * sa;
      const bx = o.x + px * cr;
      const by = o.y + PUNHO.x * sa + PUNHO.y * ca;
      const bz = o.z - px * sr;
      // Passa ao lado de quem segura (à direita dele), não por dentro do tronco.
      const cx = bx - cr * 0.55 + sr * AO_LADO;
      const cy = by - 0.75;
      const cz = bz + sr * 0.55 + cr * AO_LADO;
      const topo = ay - 2.1;
      for (let i = 0; i <= TRECHOS; i += 1) {
        const t = i / TRECHOS;
        const v = 1 - t;
        const a = v * v * v;
        const b = 3 * v * v * t;
        const c = 3 * v * t * t;
        const d = t * t * t;
        // Do quadro do box para o eixo da pistola: a malha é filha dela.
        const x = a * ax + b * (ax * 0.7 + cx * 0.3) + c * cx + d * bx - o.x;
        const y = Math.max(0.03, a * ay + b * topo + c * cy + d * by) - o.y;
        const z = a * az + b * (az * 0.7 + cz * 0.3) + c * cz + d * bz - o.z;
        const lx = x * cr - z * sr;
        eixo[i * 3] = lx * ca + y * sa;
        eixo[i * 3 + 1] = y * ca - lx * sa;
        eixo[i * 3 + 2] = x * sr + z * cr;
      }
      for (let i = 0; i <= TRECHOS; i += 1) {
        const p = Math.max(0, i - 1);
        const q = Math.min(TRECHOS, i + 1);
        let tx = (eixo[q * 3] ?? 0) - (eixo[p * 3] ?? 0);
        let ty = (eixo[q * 3 + 1] ?? 0) - (eixo[p * 3 + 1] ?? 0);
        let tz = (eixo[q * 3 + 2] ?? 0) - (eixo[p * 3 + 2] ?? 0);
        const longe = Math.hypot(tx, ty, tz) || 1;
        tx /= longe;
        ty /= longe;
        tz /= longe;
        // Dois lados a 90° do tubo: um deitado (contra o eixo menos alinhado) e o outro.
        let ux: number;
        let uy: number;
        let uz: number;
        if (Math.abs(tz) < 0.9) {
          const w = Math.hypot(tx, ty) || 1;
          ux = ty / w;
          uy = -tx / w;
          uz = 0;
        } else {
          const w = Math.hypot(ty, tz) || 1;
          ux = 0;
          uy = tz / w;
          uz = -ty / w;
        }
        const vx = ty * uz - tz * uy;
        const vy = tz * ux - tx * uz;
        const vz = tx * uy - ty * ux;
        for (let k = 0; k < LADOS; k += 1) {
          const g = (k / LADOS) * Math.PI * 2;
          const c = Math.cos(g);
          const d = Math.sin(g);
          const nx = ux * c + vx * d;
          const ny = uy * c + vy * d;
          const nz = uz * c + vz * d;
          const j = (i * LADOS + k) * 3;
          nor[j] = nx;
          nor[j + 1] = ny;
          nor[j + 2] = nz;
          pos[j] = (eixo[i * 3] ?? 0) + nx * RAIO;
          pos[j + 1] = (eixo[i * 3 + 1] ?? 0) + ny * RAIO;
          pos[j + 2] = (eixo[i * 3 + 2] ?? 0) + nz * RAIO;
        }
      }
      posicoes.needsUpdate = normais.needsUpdate = true;
    },
  };
}
