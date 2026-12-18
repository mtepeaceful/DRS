// 1ª pessoa: Compositor (antisserrilhado, brilho, lente, cor) e ajuste automático.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { CHUVA, hora, q } from './contexto';
import { cena, leve, renderer } from './cena';
import { NOITE, solDir } from './ceu';
import { SOL } from './luz';
import { QUALIDADE } from './qualidade';
import { camera } from './cameras';
import { MIRAGEM } from './ambientacao';

// Antisserrilhado: MSAA 4x no quadro do compositor (bordas do carro, muros, alambrado)
// + SMAA no fim. No PC fraco, só o SMAA.
export const alvo = new THREE.WebGLRenderTarget(1, 1, {
  type: THREE.HalfFloatType,
  samples: QUALIDADE.msaa,
});
export const compositor = new EffectComposer(renderer, alvo);
compositor.setPixelRatio(renderer.getPixelRatio());
compositor.setSize(innerWidth, innerHeight);
compositor.addPass(new RenderPass(cena, camera));
// Sombra de contato (alto e ultra): escurece onde as coisas se encostam (pneu no asfalto,
// base do muro, asa no corpo do carro).
const contato = QUALIDADE.oclusao ? new GTAOPass(cena, camera, innerWidth, innerHeight) : null;
if (contato) {
  contato.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1, scale: 1 });
  contato.updatePdMaterial({
    lumaPhi: 10,
    depthPhi: 2,
    normalPhi: 3,
    radius: 4,
    rings: 2,
    samples: 12,
  });
  contato.blendIntensity = 0.85;
  compositor.addPass(contato);
}
export const brilho = new UnrealBloomPass(
  new THREE.Vector2(innerWidth / 2, innerHeight / 2),
  NOITE ? 0.5 : 0.22,
  0.5,
  NOITE ? 0.8 : 0.92,
);
// Brilho: à noite (de dia o céu claro virava névoa branca).
if (!leve && (q.get('brilho') === '1' || NOITE)) compositor.addPass(brilho);
export const lente = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    velocidade: { value: 0 },
    amostras: { value: leve ? 4 : 10 },
    chuva: { value: CHUVA ? 1 : 0 },
    tempo: { value: 0 },
    // Raios de sol: onde o sol está na tela (0..1) e a força (entardecer forte, dia de leve).
    solTela: { value: new THREE.Vector2(0.5, 0.5) },
    raios: { value: 0 },
    // Ar quente do escapamento: posição na tela, raio e força.
    calor: { value: new THREE.Vector4(0.5, 0.5, 0.05, 0) },
    // Miragem do deserto: onde está o horizonte na tela (y) e a força.
    miragem: { value: new THREE.Vector2(0.5, 0) },
  },
  vertexShader:
    'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float velocidade; uniform int amostras; uniform float chuva; uniform float tempo; uniform vec2 solTela; uniform float raios; uniform vec4 calor; uniform vec2 miragem; varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){
    vec2 uv = vUv;
    if (calor.w > 0.0) {
      // O ar tremendo atrás do carro (fica dentro de uma elipse sobre o escapamento).
      vec2 a = (uv - calor.xy) / vec2(calor.z*1.6, calor.z);
      float dentro = smoothstep(1.0, 0.2, length(a)) * calor.w;
      uv += vec2(sin(uv.y*260.0 + tempo*38.0), cos(uv.x*210.0 - tempo*31.0)) * 0.0022 * dentro;
    }
    if (miragem.y > 0.0) {
      // Ar quente do deserto: o horizonte treme.
      float faixa = smoothstep(0.05, 0.0, abs(uv.y - miragem.x));
      uv.x += sin(uv.y * 520.0 + tempo * 7.0) * 0.0016 * faixa * miragem.y;
      uv.y += cos(uv.x * 300.0 + tempo * 5.0) * 0.0009 * faixa * miragem.y;
    }
    vec2 centro = vec2(0.5,0.55); vec2 d = uv-centro; float r = length(d);
    float forca = velocidade*smoothstep(0.18,0.75,r)*0.045;
    vec3 cor = vec3(0.0); float soma = 0.0;
    for (int k=0;k<12;k++){ if(k>=amostras) break; float t=float(k)/float(amostras); cor += texture2D(tDiffuse, uv - d*forca*t).rgb; soma+=1.0; }
    cor/=soma;
    cor.r = mix(cor.r, texture2D(tDiffuse, uv + d*0.0025*r).r, 0.5);
    cor.b = mix(cor.b, texture2D(tDiffuse, uv - d*0.0025*r).b, 0.5);
    if (raios > 0.0) {
      // Raios de sol: o que é claro (céu) arrastado na direção do sol; árvores e prédios
      // cortam a luz em fachos.
      vec2 passo = (solTela - vUv) / 24.0; vec2 p = vUv; float luz = 0.0; float peso = 1.0;
      for (int k=0;k<24;k++){ p += passo; vec3 c = texture2D(tDiffuse, p).rgb; c = c/(1.0+c); luz += smoothstep(0.86,0.97,max(c.r,max(c.g,c.b)))*peso; peso *= 0.95; }
      float perto = smoothstep(0.55, 0.0, length((vUv - solTela)*vec2(1.6,1.0)));
      cor += vec3(1.0,0.78,0.5) * luz/24.0 * raios * perto * perto;
    }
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

// Raios de sol e ar quente: o motor chama antes de desenhar.
const FORCA_DOS_RAIOS =
  !QUALIDADE.atmosfera || CHUVA || NOITE ? 0 : hora === 'entardecer' ? 0.9 : 0.3;
const ponto = new THREE.Vector3();
export function prepararLente(escape: THREE.Vector3 | null, quente: number) {
  const u = lente.uniforms as Record<'solTela' | 'raios' | 'calor' | 'miragem', THREE.IUniform>;
  if (MIRAGEM) {
    camera.getWorldDirection(ponto);
    ponto.y = 0;
    ponto.normalize().multiplyScalar(2000).add(camera.position).project(camera);
    (u.miragem.value as THREE.Vector2).set(ponto.y * 0.5 + 0.5, ponto.z < 1 ? 1 : 0);
  }
  if (FORCA_DOS_RAIOS) {
    ponto.copy(camera.position).addScaledVector(solDir, 1000).project(camera);
    const naFrente = ponto.z < 1 ? 1 : 0;
    const fora = Math.max(Math.abs(ponto.x), Math.abs(ponto.y));
    (u.solTela.value as THREE.Vector2).set(ponto.x * 0.5 + 0.5, ponto.y * 0.5 + 0.5);
    u.raios.value = FORCA_DOS_RAIOS * naFrente * THREE.MathUtils.clamp(1.6 - fora * 0.6, 0, 1);
  }
  const calor = u.calor.value as THREE.Vector4;
  if (escape && quente > 0.02 && QUALIDADE.efeitosDoCarro) {
    ponto.copy(escape).project(camera);
    const dist = camera.position.distanceTo(escape);
    calor.set(
      ponto.x * 0.5 + 0.5,
      ponto.y * 0.5 + 0.5 + 0.02,
      Math.min(0.12, 1.4 / dist),
      ponto.z < 1 ? quente : 0,
    );
  } else calor.w = 0;
}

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
  // A meta do nível (60 ou 30 quadros): primeiro a resolução cai (até a metade), depois a
  // sombra, depois os efeitos de lente. Com folga, volta a subir até a do nível.
  const meta = 1000 / QUALIDADE.fpsAlvo;
  if (mediaDoQuadro > Math.max(meta * 1.12, 18)) {
    ultimoAjuste = agora;
    if (escalaAgora > 0.55) trocarEscala(Math.max(0.5, escalaAgora * 0.85));
    else if (degrau === 0) {
      degrau = 1;
      SOL.semSombra();
      if (contato) contato.enabled = false;
    } else if (degrau === 1) {
      degrau = 2;
      posLigado = false;
    }
  } else if (mediaDoQuadro < meta * 0.8 && agora - ultimoAjuste > 6000) {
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
