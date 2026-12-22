// 1ª pessoa: o que o carro deixa para trás quando erra: fumaça de pneu, poeira da brita e da
// grama, faíscas no muro e a marca de borracha no asfalto. Tudo em dois buffers fixos.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- buffers fixos: os índices são sempre válidos */
import * as THREE from 'three';
import { cena, leve } from './cena';
import { tela } from './texturas';
import { PERFIL_VISUAL } from './perfil-da-pista';

const MAX = leve ? 160 : 500;
const pos = new Float32Array(MAX * 3).fill(-1e3);
const cor = new Float32Array(MAX * 4);
const tamanho = new Float32Array(MAX).fill(1);
const vel = new Float32Array(MAX * 3);
const vida = new Float32Array(MAX);
const dura = new Float32Array(MAX).fill(1);
const forca = new Float32Array(MAX);
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('color', new THREE.BufferAttribute(cor, 4));
geo.setAttribute('tamanho', new THREE.BufferAttribute(tamanho, 1));
const material = new THREE.PointsMaterial({
  size: 1,
  map: (() => {
    const [c, g] = tela(64);
    g.clearRect(0, 0, 64, 64);
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0.7)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.3)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })(),
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  sizeAttenuation: true,
});
// Cada nuvem cresce enquanto some: o tamanho vem do ponto, não do material.
material.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader
    .replace('uniform float size;', 'uniform float size;\nattribute float tamanho;')
    .replace('gl_PointSize = size;', 'gl_PointSize = size * tamanho;');
};
const nuvens = new THREE.Points(geo, material);
nuvens.frustumCulled = false;
nuvens.renderOrder = 6;
cena.add(nuvens);

export type TipoDeNuvem = 'fumaca' | 'brita' | 'grama';
const CORES: Readonly<Record<TipoDeNuvem, readonly [number, number, number, number]>> = {
  fumaca: [0.86, 0.87, 0.89, 0.8],
  brita: [0.62, 0.54, 0.42, 0.75],
  grama: [0.42, 0.36, 0.24, 0.65],
};
let proxima = 0;
let vivas = 0;
/** Uma nuvem em (x, y, z), andando com um pouco da velocidade do carro. */
export function soltarNuvem(
  tipo: TipoDeNuvem,
  x: number,
  y: number,
  z: number,
  vx: number,
  vz: number,
) {
  const k = proxima;
  proxima = (proxima + 1) % MAX;
  pos.set([x + (Math.random() - 0.5) * 0.6, y, z + (Math.random() - 0.5) * 0.6], k * 3);
  vel.set(
    [
      vx * 0.25 + (Math.random() - 0.5) * 2,
      0.5 + Math.random() * 1.2,
      vz * 0.25 + (Math.random() - 0.5) * 2,
    ],
    k * 3,
  );
  dura[k] = vida[k] = tipo === 'fumaca' ? 1.6 + Math.random() * 0.8 : 1.3 + Math.random() * 0.9;
  const [r, g, b, a] = CORES[tipo];
  cor.set([r, g, b, 0], k * 4);
  forca[k] = tipo === 'fumaca' ? a : a * PERFIL_VISUAL.efeitos.poeira;
  tamanho[k] = 0.8;
  vivas = Math.max(vivas, 1);
}

// ---------- marcas de borracha ----------
const TRECHOS = leve ? 300 : 1200;
const chaoPos = new Float32Array(TRECHOS * 12).fill(-1e3);
const indices = new Uint16Array(TRECHOS * 6);
for (let k = 0; k < TRECHOS; k += 1) {
  const b = k * 4;
  indices.set([b, b + 1, b + 2, b + 1, b + 3, b + 2], k * 6);
}
const chaoGeo = new THREE.BufferGeometry();
chaoGeo.setAttribute('position', new THREE.BufferAttribute(chaoPos, 3));
chaoGeo.setIndex(new THREE.BufferAttribute(indices, 1));
const marcas = new THREE.Mesh(
  chaoGeo,
  new THREE.MeshBasicMaterial({
    color: '#0b0b0c',
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -8,
    polygonOffsetUnits: -8,
  }),
);
marcas.frustumCulled = false;
marcas.renderOrder = 1;
cena.add(marcas);
let trecho = 0;
interface PontoDaMarca {
  x: number;
  y: number;
  z: number;
}
const ultimos = new WeakMap<object, PontoDaMarca[]>();
/** Risca o asfalto do último ponto de cada roda até o de agora (`rodas` no mundo). */
export function riscar(dono: object, rodas: readonly PontoDaMarca[], ligado: boolean) {
  const antes = ultimos.get(dono);
  if (!ligado) {
    if (antes) ultimos.delete(dono);
    return;
  }
  ultimos.set(dono, [...rodas]);
  if (!antes) return;
  rodas.forEach((b, i) => {
    const a = antes[i];
    if (!a) return;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.02 || d > 25) return;
    const nx = (-dz / d) * 0.13;
    const nz = (dx / d) * 0.13;
    chaoPos.set(
      [
        ...[a.x + nx, a.y, a.z + nz, a.x - nx, a.y, a.z - nz],
        ...[b.x + nx, b.y, b.z + nz, b.x - nx, b.y, b.z - nz],
      ],
      trecho * 12,
    );
    trecho = (trecho + 1) % TRECHOS;
    chaoGeo.attributes.position!.needsUpdate = true;
  });
}

/** Uma vez por quadro. */
export function animarRastros(dt: number) {
  if (!vivas) return;
  vivas = 0;
  for (let k = 0; k < MAX; k += 1) {
    if (vida[k]! <= 0) {
      cor[k * 4 + 3] = 0;
      pos[k * 3 + 1] = -1e3;
      continue;
    }
    vivas += 1;
    vida[k] = vida[k]! - dt;
    for (let j = 0; j < 3; j += 1) {
      const n = k * 3 + j;
      vel[n] = vel[n]! * Math.max(0, 1 - dt * 1.4);
      pos[n] = pos[n]! + vel[n]! * dt;
    }
    const f = Math.max(0, vida[k]! / dura[k]!);
    tamanho[k] = 0.9 + (1 - f) * 3.4;
    cor[k * 4 + 3] = forca[k]! * Math.min(1, (1 - f) * 8) * f;
  }
  for (const nome of ['position', 'color', 'tamanho']) geo.attributes[nome]!.needsUpdate = true;
}
