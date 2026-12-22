// 1ª pessoa: Compositor (antisserrilhado, brilho, lente, cor) e ajuste automático.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { CHUVA, q } from './contexto';
import { cena, leve, renderer } from './cena';
import { solDir } from './ceu';
import { SOL } from './luz';
import { QUALIDADE } from './qualidade';
import { CLIMA } from './clima';
import { camera } from './cameras';
import { MIRAGEM } from './ambientacao';
import { AMBIENTE } from './ambiente';
import type { Acerto } from './perfil';
import { PERFIL_VISUAL } from './perfil-da-pista';

export type { Acerto };
const E = PERFIL_VISUAL.efeitos;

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
  E.brilho.forca,
  E.brilho.raio,
  E.brilho.limiar,
);
// Brilho: à noite (de dia o céu claro virava névoa branca).
if (!leve && (q.get('brilho') === '1' || E.brilho.ligado)) compositor.addPass(brilho);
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
    // Miragem do deserto: onde está o horizonte na tela (y) e a força.
    miragem: { value: new THREE.Vector2(0.5, 0) },
    // O carro em foco na tela (caixa em 0..1: x0, y0, x1, y1): fica sempre nítido.
    nitido: { value: new THREE.Vector4(0, 0, 0, 0) },
  },
  vertexShader:
    'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float velocidade; uniform int amostras; uniform float chuva; uniform float tempo; uniform vec2 solTela; uniform float raios; uniform vec2 miragem; uniform vec4 nitido; varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){
    vec2 uv = vUv;
    if (miragem.y > 0.0) {
      // Ar quente do deserto: o horizonte treme.
      float faixa = smoothstep(0.05, 0.0, abs(uv.y - miragem.x));
      uv.x += sin(uv.y * 520.0 + tempo * 7.0) * 0.0016 * faixa * miragem.y;
      uv.y += cos(uv.x * 300.0 + tempo * 5.0) * 0.0009 * faixa * miragem.y;
    }
    vec2 centro = vec2(0.5,0.55); vec2 d = uv-centro; float r = length(d);
    // Borrão radial nas bordas e mais forte no chão perto da câmera (asfalto passando rápido).
    float forca = velocidade*(smoothstep(0.18,0.75,r)*0.045 + smoothstep(0.32,0.0,uv.y)*0.035);
    // O carro em foco não borra (nem separa as cores): só a pista e o cenário.
    vec2 folga = vec2(0.03);
    vec2 dentroDoCarro = smoothstep(nitido.xy - folga, nitido.xy, uv) * smoothstep(nitido.zw + folga, nitido.zw, uv);
    float carro = dentroDoCarro.x * dentroDoCarro.y;
    forca *= 1.0 - carro;
    float separar = 0.0025 * (1.0 - carro);
    vec3 cor = vec3(0.0); float soma = 0.0;
    for (int k=0;k<12;k++){ if(k>=amostras) break; float t=float(k)/float(amostras); cor += texture2D(tDiffuse, uv - d*forca*t).rgb; soma+=1.0; }
    cor/=soma;
    cor.r = mix(cor.r, texture2D(tDiffuse, uv + d*separar*r).r, 0.5);
    cor.b = mix(cor.b, texture2D(tDiffuse, uv - d*separar*r).b, 0.5);
    if (raios > 0.0) {
      // Raios de sol: o que é claro (céu) arrastado na direção do sol; árvores e prédios
      // cortam a luz em fachos.
      vec2 passo = (solTela - vUv) / 24.0; vec2 p = vUv; float luz = 0.0; float peso = 1.0;
      for (int k=0;k<24;k++){ p += passo; vec3 c = texture2D(tDiffuse, p).rgb; c = c/(1.0+c); luz += smoothstep(0.86,0.97,max(c.r,max(c.g,c.b)))*peso; peso *= 0.95; }
      float perto = smoothstep(0.55, 0.0, length((vUv - solTela)*vec2(1.6,1.0)));
      cor += vec3(1.0,0.78,0.5) * luz/24.0 * raios * perto * perto;
    }
    if (chuva > 0.01) {
      // Riscos de chuva passando pela tela (rápidos, finos, inclinados pela velocidade).
      vec2 p = vec2(vUv.x*90.0 + vUv.y*(8.0+velocidade*20.0), vUv.y*3.0 + tempo*6.0);
      float coluna = floor(p.x); float fase = h(vec2(coluna,1.0));
      float gota = smoothstep(0.92,1.0,fract(p.y + fase*7.0)) * step(1.0 - 0.22*chuva, fase) * smoothstep(0.45,0.0,abs(fract(p.x)-0.5));
      cor = mix(cor, vec3(0.82,0.86,0.9), gota*0.2);
      cor = mix(cor, vec3(0.6,0.64,0.68), 0.12*chuva);
      // Gotas na lente: cada gota distorce o que está atrás (lente de água) e, com o carro
      // rápido, escorre para fora do meio da tela até sumir.
      vec2 g = vUv*vec2(16.0,9.0);
      vec2 cel = floor(g); vec2 f = fract(g)-0.5;
      float sorteio = h(cel+3.7);
      float vida = fract(tempo*(0.08+velocidade*0.25) + sorteio*7.0);
      vec2 meio = (vec2(h(cel+1.3), h(cel+8.1))-0.5)*0.5 + normalize(d+1e-4)*vida*velocidade*0.9;
      float raio = mix(0.1,0.26,h(cel+5.0))*(1.0-vida*0.5);
      float dd = length(f-meio);
      float existe = step(sorteio, ${(0.28 * E.gotasNaLente).toFixed(4)}*chuva);
      float dentro = existe*smoothstep(raio, raio*0.8, dd);
      // A gota clareia e amacia o que está atrás, com um brilho no alto e a borda escura.
      vec2 rel = (f-meio)/max(raio,0.01);
      float brilho = smoothstep(0.35, 0.0, length(rel - vec2(-0.3, 0.35)));
      float borda = existe*smoothstep(raio*0.6, raio, dd)*smoothstep(raio*1.08, raio*0.95, dd);
      cor = mix(cor, cor*1.08 + 0.03, dentro*0.8);
      cor += dentro*brilho*0.25;
      cor *= 1.0 - borda*0.18;
    }
    float vin = smoothstep(0.95,0.35,r);
    cor *= mix(0.72,1.0,vin);
    gl_FragColor = vec4(cor,1.0);
  }`,
});
compositor.addPass(lente);
compositor.addPass(new OutputPass());
if (!leve) compositor.addPass(new SMAAPass());
/**
 * Acerto de cor por clima (o "LUT"): saturação, contraste, cor nas sombras e nas luzes,
 * e grão. O modo foto troca o acerto na hora; ?lut= escolhe um na URL.
 */
export const ACERTOS = {
  neutro: { saturacao: 0.94, contraste: 1.04, sombra: [1, 1, 1], luz: [1, 0.995, 0.975], grao: 0 },
  transmissao: {
    saturacao: 1.04,
    contraste: 1.1,
    sombra: [0.97, 1, 1.04],
    luz: [1.03, 1, 0.95],
    grao: 0.012,
  },
  nublado: {
    saturacao: 0.9,
    contraste: 1.08,
    sombra: [0.96, 1, 1.05],
    luz: [1, 1, 1.01],
    grao: 0.014,
  },
  dourado: {
    saturacao: 1.08,
    contraste: 1.08,
    sombra: [0.92, 0.95, 1.06],
    luz: [1.08, 0.98, 0.86],
    grao: 0.012,
  },
  tempestade: {
    saturacao: 0.78,
    contraste: 1.12,
    sombra: [0.94, 1, 1.06],
    luz: [0.98, 1, 1.03],
    grao: 0.02,
  },
  noite: {
    saturacao: 0.92,
    contraste: 1.1,
    sombra: [0.9, 0.96, 1.12],
    luz: [1.04, 1, 0.94],
    grao: 0.025,
  },
  cinema: {
    saturacao: 0.86,
    contraste: 1.16,
    sombra: [0.9, 1.0, 1.08],
    luz: [1.08, 1.0, 0.9],
    grao: 0.03,
  },
  'preto-e-branco': { saturacao: 0, contraste: 1.2, sombra: [1, 1, 1], luz: [1, 1, 1], grao: 0.03 },
} as const satisfies Record<Acerto, object>;
export const cor = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    saturacao: { value: 0.94 },
    contraste: { value: 1.04 },
    sombra: { value: new THREE.Vector3(1, 1, 1) },
    luz: { value: new THREE.Vector3(1, 0.995, 0.975) },
    grao: { value: 0 },
    clarear: { value: 1 },
    tempo: { value: 0 },
  },
  vertexShader:
    'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float saturacao; uniform float contraste; uniform vec3 sombra; uniform vec3 luz; uniform float grao; uniform float clarear; uniform float tempo; varying vec2 vUv;
  void main(){
    vec3 c = texture2D(tDiffuse,vUv).rgb * clarear;
    float l = dot(c, vec3(0.299,0.587,0.114));
    c = mix(vec3(l), c, saturacao);
    c = (c - 0.5) * contraste + 0.5;
    c *= mix(sombra, luz, smoothstep(0.0, 0.8, l));
    float n = fract(sin(dot(vUv * 913.0 + tempo, vec2(12.9898,78.233))) * 43758.5453) - 0.5;
    c += n * grao;
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
  }`,
});
/** Põe um acerto de cor (modo foto e clima). */
export function usarAcerto(nome: Acerto) {
  const a = ACERTOS[nome];
  const u = cor.uniforms as Record<
    'saturacao' | 'contraste' | 'sombra' | 'luz' | 'grao',
    THREE.IUniform
  >;
  u.saturacao.value = a.saturacao;
  u.contraste.value = a.contraste;
  (u.sombra.value as THREE.Vector3).set(a.sombra[0], a.sombra[1], a.sombra[2]);
  (u.luz.value as THREE.Vector3).set(a.luz[0], a.luz[1], a.luz[2]);
  u.grao.value = a.grao;
}
const pedido = q.get('lut');
usarAcerto(pedido && pedido in ACERTOS ? (pedido as Acerto) : E.acerto);
compositor.addPass(cor);
/** A tempestade chegou no meio da corrida: o acerto de cor troca uma vez só. */
let acertoDaChuva = false;
export function acertoPeloClima() {
  if (!CLIMA.podeMudar || acertoDaChuva || CLIMA.nublado <= 0.5) return;
  acertoDaChuva = true;
  usarAcerto(E.acertoDaChuva);
}
AMBIENTE.registrar({
  nome: 'compositor',
  limpar() {
    for (const passe of compositor.passes) passe.dispose();
    // O brilho só entra na fila à noite, mas já nasce com os alvos dele.
    brilho.dispose();
    compositor.dispose();
  },
});

// Raios de sol (entardecer) e miragem: o motor chama antes de desenhar.
const FORCA_DOS_RAIOS = QUALIDADE.atmosfera ? E.raiosDeSol : 0;
const ponto = new THREE.Vector3();
export function prepararLente() {
  (lente.uniforms.chuva as THREE.IUniform<number>).value = CLIMA.chuva;
  const tempoDoGrao = cor.uniforms.tempo as THREE.IUniform<number>;
  tempoDoGrao.value = (tempoDoGrao.value + 0.37) % 97;
  const u = lente.uniforms as Record<'solTela' | 'raios' | 'miragem', THREE.IUniform>;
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

// A caixa do carro em foco na tela (para o borrão de velocidade não pegar nele).
const caixaDoCarro = new THREE.Box3();
const cantoNaTela = new THREE.Vector3();
export function carroNitido(raiz: THREE.Object3D | null) {
  const v = (lente.uniforms.nitido as THREE.IUniform<THREE.Vector4>).value;
  if (!raiz || !raiz.visible) {
    v.set(0, 0, 0, 0);
    return;
  }
  let local = raiz.userData.caixaLocal as THREE.Box3 | undefined;
  if (!local) {
    raiz.updateMatrixWorld(true);
    local = new THREE.Box3().setFromObject(raiz).applyMatrix4(raiz.matrixWorld.clone().invert());
    raiz.userData.caixaLocal = local;
  }
  caixaDoCarro.makeEmpty();
  let atras = false;
  for (let i = 0; i < 8; i += 1) {
    cantoNaTela
      .set(
        i & 1 ? local.max.x : local.min.x,
        i & 2 ? local.max.y : local.min.y,
        i & 4 ? local.max.z : local.min.z,
      )
      .applyMatrix4(raiz.matrixWorld)
      .project(camera);
    // Canto atrás da câmera (câmera dentro do carro): a caixa vale a tela de baixo inteira.
    if (cantoNaTela.z > 1) atras = true;
    caixaDoCarro.expandByPoint(cantoNaTela);
  }
  if (atras) {
    v.set(0, 0, 1, 0.45);
    return;
  }
  v.set(
    caixaDoCarro.min.x * 0.5 + 0.5,
    caixaDoCarro.min.y * 0.5 + 0.5,
    caixaDoCarro.max.x * 0.5 + 0.5,
    caixaDoCarro.max.y * 0.5 + 0.5,
  );
}
