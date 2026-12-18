// 1ª pessoa: Compositor (antisserrilhado, brilho, lente, cor) e ajuste automático.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { CHUVA, q } from './contexto';
import { cena, leve, renderer } from './cena';
import { NOITE, sol } from './ceu';
import { camera } from './cameras';

// Antisserrilhado: MSAA 4x no quadro do compositor (bordas do carro, muros, alambrado)
// + SMAA no fim. No PC fraco, só o SMAA.
export const alvo = new THREE.WebGLRenderTarget(1, 1, {
  type: THREE.HalfFloatType,
  samples: leve ? 0 : 4,
});
export const compositor = new EffectComposer(renderer, alvo);
compositor.setPixelRatio(renderer.getPixelRatio());
compositor.setSize(innerWidth, innerHeight);
compositor.addPass(new RenderPass(cena, camera));
export const brilho = new UnrealBloomPass(
  new THREE.Vector2(innerWidth / 2, innerHeight / 2),
  NOITE ? 0.5 : 0.22,
  0.5,
  NOITE ? 0.8 : 0.92,
);
if (!leve && (q.get('brilho') === '1' || NOITE)) compositor.addPass(brilho);
export const lente = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    velocidade: { value: 0 },
    amostras: { value: leve ? 4 : 10 },
    chuva: { value: CHUVA ? 1 : 0 },
    tempo: { value: 0 },
  },
  vertexShader:
    'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float velocidade; uniform int amostras; uniform float chuva; uniform float tempo; varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){
    vec2 centro = vec2(0.5,0.55); vec2 d = vUv-centro; float r = length(d);
    float forca = velocidade*smoothstep(0.18,0.75,r)*0.045;
    vec3 cor = vec3(0.0); float soma = 0.0;
    for (int k=0;k<12;k++){ if(k>=amostras) break; float t=float(k)/float(amostras); cor += texture2D(tDiffuse, vUv - d*forca*t).rgb; soma+=1.0; }
    cor/=soma;
    cor.r = mix(cor.r, texture2D(tDiffuse, vUv + d*0.0025*r).r, 0.5);
    cor.b = mix(cor.b, texture2D(tDiffuse, vUv - d*0.0025*r).b, 0.5);
    if (chuva > 0.5) {
      // Riscos de chuva passando pela tela (rápidos, finos, inclinados pela velocidade).
      vec2 p = vec2(vUv.x*90.0 + vUv.y*(8.0+velocidade*20.0), vUv.y*3.0 + tempo*6.0);
      float coluna = floor(p.x); float fase = h(vec2(coluna,1.0));
      float gota = smoothstep(0.92,1.0,fract(p.y + fase*7.0)) * step(0.55, fase) * smoothstep(0.45,0.0,abs(fract(p.x)-0.5));
      cor = mix(cor, vec3(0.82,0.86,0.9), gota*0.35);
      cor = mix(cor, vec3(0.6,0.64,0.68), 0.12);
    }
    float vin = smoothstep(0.95,0.35,r);
    cor *= mix(0.72,1.0,vin);
    gl_FragColor = vec4(cor,1.0);
  }`,
});
compositor.addPass(lente);
compositor.addPass(new OutputPass());
if (!leve) compositor.addPass(new SMAAPass());
export const cor = new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader:
    'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; float l=dot(c,vec3(0.299,0.587,0.114)); c=mix(vec3(l),c,1.12); c=smoothstep(-0.03,1.02,c); gl_FragColor=vec4(c,1.0);} `,
});
compositor.addPass(cor);

// ---------- PC lento: a qualidade se ajusta sozinha ----------
// Mede o tempo de cada quadro; abaixo de ~40 quadros por segundo baixa a resolução aos
// poucos, depois tira a sombra e os efeitos de lente. Sobrando folga, volta a subir.
export const ESCALA_BASE = renderer.getPixelRatio();
export let escalaAgora = ESCALA_BASE;
export let posLigado = true;
export let mediaDoQuadro = 16;
export let ultimoAjuste = 0;
export let ultimoQuadroReal = 0;
export let degrau = 0; // 0 normal · 1 sem sombra · 2 sem efeitos de lente
export function trocarEscala(nova: number) {
  escalaAgora = nova;
  renderer.setPixelRatio(nova);
  compositor.setPixelRatio(nova);
  renderer.setSize(innerWidth, innerHeight);
  compositor.setSize(innerWidth, innerHeight);
}
export function ajustarQualidade(agora: number) {
  const passo = ultimoQuadroReal ? agora - ultimoQuadroReal : 16;
  ultimoQuadroReal = agora;
  if (passo > 1500) return; // aba escondida ou pausa longa: não conta
  mediaDoQuadro += (Math.min(100, passo) - mediaDoQuadro) * 0.05;
  if (agora - ultimoAjuste < 1500) return;
  if (mediaDoQuadro > 25) {
    ultimoAjuste = agora;
    if (escalaAgora > 0.55) trocarEscala(Math.max(0.5, escalaAgora * 0.85));
    else if (degrau === 0) {
      degrau = 1;
      sol.castShadow = false;
    } else if (degrau === 1) {
      degrau = 2;
      posLigado = false;
    }
  } else if (mediaDoQuadro < 14 && agora - ultimoAjuste > 6000) {
    ultimoAjuste = agora;
    if (degrau === 2) {
      degrau = 1;
      posLigado = true;
    } else if (escalaAgora < ESCALA_BASE) trocarEscala(Math.min(ESCALA_BASE, escalaAgora / 0.85));
  }
}

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  compositor.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});
