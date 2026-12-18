// 1ª pessoa: O renderizador, a cena e o sorteio fixo das texturas.
import * as THREE from 'three';
import lista from '../../garagem/arquivos-dos-modelos.json';
import { NIVEL, q } from './contexto';

// ---------- v2: visual realista ----------

export const ARQ2 = lista as Record<string, { leve: string; volante: string; completo: string }>;
export const leve = NIVEL === 'leve';
export const POS = q.get('pos') !== '0';

export const renderer = new THREE.WebGLRenderer({
  preserveDrawingBuffer: q.get('gravar') === '1',
  antialias: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(leve ? Number(q.get('escala') ?? '0.75') : Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = Number(q.get('exp') ?? '1');
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

export const cena = new THREE.Scene();
export let semente = 11;
export const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
