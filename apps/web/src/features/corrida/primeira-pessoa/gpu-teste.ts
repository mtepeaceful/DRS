// 1ª pessoa: teste do WebGPU, só com ?gpu=webgpu. A mesma cena é desenhada por um
// WebGPURenderer do three (que volta sozinho para WebGL2 se o navegador não tiver WebGPU)
// num canvas por cima do de sempre, com um contador de quadros por segundo no canto.
// É um teste de desempenho: sem o pós-processamento (lente, cor, contato) e sem os
// shaders feitos à mão (céu gerado, pingos, detalhes do asfalto), que são de WebGL.
// O código do WebGPU só é baixado quando a chave está ligada.
import type * as THREE from 'three';
import { q } from './contexto';
import { cena, renderer } from './cena';

export const GPU = q.get('gpu') === 'webgpu';

type Desenhista = {
  render: (c: THREE.Scene, cam: THREE.Camera) => void;
  setSize: (w: number, h: number) => void;
  toneMappingExposure: number;
};
let gpu: Desenhista | null = null;
let preparado = false;
const placar = document.createElement('div');
let quadros = 0;
let desde = performance.now();
let nomeDoBackend = 'WebGPU';

if (GPU) {
  Object.assign(placar.style, {
    position: 'fixed',
    left: '12px',
    bottom: '12px',
    padding: '6px 10px',
    background: 'rgba(0,0,0,0.75)',
    color: '#7CFC9A',
    font: '700 13px ui-monospace, monospace',
    zIndex: '30',
    pointerEvents: 'none',
  });
  placar.textContent = 'WebGPU: iniciando…';
  document.body.append(placar);
  void import('three/webgpu').then(async ({ WebGPURenderer }) => {
    const r = new WebGPURenderer({ antialias: true });
    r.setPixelRatio(renderer.getPixelRatio());
    r.setSize(innerWidth, innerHeight);
    r.toneMapping = renderer.toneMapping;
    r.outputColorSpace = renderer.outputColorSpace;
    r.shadowMap.enabled = true;
    Object.assign(r.domElement.style, {
      position: 'fixed',
      inset: '0',
      pointerEvents: 'none',
      zIndex: '1',
    });
    document.body.append(r.domElement);
    await r.init();
    const backend = (r as unknown as { backend: { isWebGPUBackend?: boolean } }).backend;
    nomeDoBackend = backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2 (sem WebGPU aqui)';
    addEventListener('resize', () => r.setSize(innerWidth, innerHeight));
    gpu = r as unknown as Desenhista;
  });
}

/** Desenha o quadro pelo WebGPU. Devolve false enquanto ele não está pronto. */
export function desenharComGpu(camera: THREE.Camera) {
  if (!gpu) return false;
  if (!preparado) {
    preparado = true;
    // Shaders de WebGL não rodam no WebGPU: essas peças ficam escondidas no teste.
    cena.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m && (m as THREE.ShaderMaterial).isShaderMaterial) o.visible = false;
    });
    // Os reflexos vêm do próprio fundo (o WebGPU prepara o mapa sozinho).
    const fundo = cena.background as THREE.Texture | null;
    const temFoto = Boolean(fundo && (fundo as THREE.Texture).isTexture);
    cena.environment = temFoto ? fundo : null;
    // Sem céu de foto (Leve e Médio), o fundo fica na cor do horizonte.
    if (!temFoto && cena.fog) cena.background = cena.fog.color.clone();
    // O canvas de sempre fica invisível mas continua recebendo o mouse (câmera livre).
    renderer.domElement.style.opacity = '0';
  }
  gpu.toneMappingExposure = renderer.toneMappingExposure;
  gpu.render(cena, camera);
  quadros += 1;
  const agora = performance.now();
  if (agora - desde > 500) {
    placar.textContent = `${nomeDoBackend} · ${Math.round((quadros * 1000) / (agora - desde))} fps`;
    quadros = 0;
    desde = agora;
  }
  return true;
}
