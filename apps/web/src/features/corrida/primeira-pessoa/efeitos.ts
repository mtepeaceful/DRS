// 1ª pessoa: Compositor (antisserrilhado, brilho, lente, cor) e ajuste automático.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { NIVEL, q } from './contexto';
import { POS, cena, leve, renderer } from './cena';
import { solDir } from './ceu';
import { SOL } from './luz';
import { FPS_ALVO, QUALIDADE } from './qualidade';
import { criarEscalaAutomatica } from './escala-automatica';
import { CLIMA } from './clima';
import { camera } from './cameras';
import { aoTrocarCoresVivas, coresVivasLigadas } from './cores-vivas';
import { MIRAGEM } from './ambientacao';
import { AMBIENTE, type QuadroVisual } from './ambiente';
import type { Acerto } from './perfil';
import { ABRIGO } from './particulas';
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
// O reflexo do poste numa onda da poça passa de 100 vezes o branco e virava uma bola de luz.
brilho.materialHighPassFilter.fragmentShader = brilho.materialHighPassFilter.fragmentShader.replace(
  'texture2D( tDiffuse, vUv )',
  'min( texture2D( tDiffuse, vUv ), vec4( 6.0 ) )',
);
// Brilho: à noite, e só no que tem luz própria (o limiar do perfil fica acima do branco).
if (!leve && (q.get('brilho') === '1' || E.brilho.ligado)) compositor.addPass(brilho);
export const lente = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    velocidade: { value: 0 },
    // Panning: quanto o fundo anda na tela com a lente aberta (o carro em foco fica nítido).
    arrasto: { value: new THREE.Vector2() },
    amostras: { value: leve ? 4 : 10 },
    // Água na lente (0 a 1), o relógio das gotas e a proporção da tela.
    agua: { value: 0 },
    gotas: { value: new THREE.Vector2() },
    proporcao: { value: innerWidth / innerHeight },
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
  fragmentShader: `uniform sampler2D tDiffuse; uniform float velocidade; uniform vec2 arrasto; uniform int amostras; uniform float agua; uniform vec2 gotas; uniform float proporcao; uniform float tempo; uniform vec2 solTela; uniform float raios; uniform vec2 miragem; uniform vec4 nitido; varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  // Gotas pousadas na lente: nascem cheias, encolhem e voltam em outro lugar. Devolve onde o
  // ponto está dentro da gota (-1 a 1) e quanto dela existe ali.
  vec3 pousadas(vec2 p, float n, float quantas, float tamanho){
    vec2 g = p*n; vec2 cel = floor(g);
    float s = h(cel + n);
    float t = gotas.x*(0.14 + 0.2*s) + s*17.0;
    float vez = floor(t); float vida = t - vez;
    float existe = step(h(cel*1.31 + vez*1.7 + n), quantas);
    vec2 meio = 0.32 + 0.36*vec2(h(cel + vez*3.1), h(cel + vez*5.3 + 9.0));
    vec2 rel = g - cel - meio;
    float acaso = h(cel + vez + 2.0);
    // Contorno torto, cada gota de um jeito: água de verdade não faz círculo.
    float volta = atan(rel.y, rel.x);
    float raio = tamanho*(0.3 + 0.7*acaso*acaso)*(1.0 + 0.24*sin(volta*2.0 + s*20.0) + 0.14*sin(volta*3.0 + acaso*30.0));
    raio *= smoothstep(0.0, 0.03, vida)*(1.0 - 0.6*smoothstep(0.35, 1.0, vida));
    vec2 dentro = rel/max(raio, 0.001);
    return vec3(dentro, existe*(1.0 - smoothstep(0.55, 1.0, length(dentro)))*(1.0 - smoothstep(0.85, 1.0, vida)));
  }
  // Com o carro rápido o vento arrasta a água do meio para a borda, em fios finos.
  vec3 escorrendo(vec2 d, float r){
    float a = atan(d.y, d.x)*12.7324; float fio = floor(a);
    float s = h(vec2(fio, 4.0));
    float t = gotas.y*(0.35 + 0.5*s) + s*23.0;
    float vez = floor(t); float vida = t - vez;
    float existe = step(h(vec2(fio, vez + 1.0)), 0.3*velocidade);
    float cabeca = mix(0.2, 1.15, vida*vida);
    float lado = (fract(a) - 0.5)*r*0.0785/0.0045;
    float atras = (cabeca - r)/(0.05 + 0.12*vida);
    float largura = mix(1.0, 0.25, clamp(atras, 0.0, 1.0));
    float corpo = smoothstep(-0.06, 0.0, atras)*(1.0 - smoothstep(0.5, 1.0, atras));
    return vec3(normalize(d + 1e-4).yx*vec2(-1.0, 1.0)*lado, existe*corpo*(1.0 - smoothstep(largura*0.6, largura, abs(lado))));
  }
  void main(){
    vec2 uv = vUv;
    if (miragem.y > 0.0) {
      // Ar quente do deserto: o horizonte treme.
      float faixa = smoothstep(0.05, 0.0, abs(uv.y - miragem.x));
      uv.x += sin(uv.y * 520.0 + tempo * 7.0) * 0.0016 * faixa * miragem.y;
      uv.y += cos(uv.x * 300.0 + tempo * 5.0) * 0.0009 * faixa * miragem.y;
    }
    vec2 centro = vec2(0.5,0.55);
    // O carro em foco fica sempre nítido: sem borrão, sem separar as cores e sem gota na frente.
    vec2 folga = vec2(0.03);
    vec2 dentroDoCarro = smoothstep(nitido.xy - folga, nitido.xy, uv) * smoothstep(nitido.zw + folga, nitido.zw, uv);
    float carro = dentroDoCarro.x * dentroDoCarro.y;
    float bordaDaGota = 0.0;
    if (agua > 0.01) {
      // A gota é uma lente: mostra a cena em volta de cabeça para baixo, sem cor própria.
      vec2 p = vec2(uv.x*proporcao, uv.y);
      vec2 dl = vec2((uv.x - centro.x)*proporcao, uv.y - centro.y);
      vec3 grande = pousadas(p, 11.0, 0.16*agua, 0.2);
      vec3 miuda = pousadas(p + 3.7, 26.0, 0.2*agua, 0.24);
      vec3 fio = escorrendo(dl, length(dl));
      vec3 gota = grande.z > 0.0 ? grande : miuda;
      float forcaDaGota = grande.z > 0.0 ? 0.06 : 0.035;
      if (fio.z > gota.z) { gota = fio; forcaDaGota = 0.03; }
      gota.z *= 1.0 - carro;
      uv -= gota.xy*vec2(1.0/proporcao, 1.0)*forcaDaGota*gota.z;
      uv = clamp(uv, 0.001, 0.999);
      bordaDaGota = gota.z*smoothstep(0.45, 0.95, length(gota.xy));
    }
    vec2 d = uv-centro; float r = length(d);
    // Borrão radial nas bordas e mais forte no chão perto da câmera (asfalto passando rápido).
    float forca = velocidade*(smoothstep(0.18,0.75,r)*0.045 + smoothstep(0.32,0.0,uv.y)*0.035);
    forca *= 1.0 - carro;
    float separar = 0.0025 * (1.0 - carro);
    // O chão corre mais que o horizonte.
    vec2 corre = arrasto*(1.0 - carro)*mix(0.35, 1.0, smoothstep(0.75, 0.35, uv.y));
    vec3 cor = vec3(0.0); float soma = 0.0;
    for (int k=0;k<12;k++){ if(k>=amostras) break; float t=float(k)/float(amostras); cor += texture2D(tDiffuse, uv - d*forca*t + corre*(t - 0.5)).rgb; soma+=1.0; }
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
    cor *= 1.0 - 0.16*bordaDaGota;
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
  const float MEIO = 0.42;
  void main(){
    vec3 c = texture2D(tDiffuse,vUv).rgb * clarear;
    float l = dot(c, vec3(0.299,0.587,0.114));
    c = mix(vec3(l), c, saturacao);
    // Contraste em curva, girando no cinza médio: claro e escuro se afastam sem esmagar o preto
    // nem estourar o branco.
    c = clamp(c, 0.0, 1.0);
    c = mix(1.0 - (1.0 - MEIO) * pow((1.0 - c) / (1.0 - MEIO), vec3(contraste)), MEIO * pow(c / MEIO, vec3(contraste)), step(c, vec3(MEIO)));
    c *= mix(sombra, luz, smoothstep(0.0, 0.8, l));
    float n = fract(sin(dot(vUv * 913.0 + tempo, vec2(12.9898,78.233))) * 43758.5453) - 0.5;
    c += n * grao;
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
  }`,
});
type Canal = readonly [number, number, number];
const misturar = (v: THREE.IUniform, a: Canal, b: Canal, t: number) => {
  (v.value as THREE.Vector3).set(
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  );
};
/**
 * No médio e no leve faltam céu de foto e sombras longas, e a imagem fica lavada: o
 * "Cores vivas" reforça cor e contraste (o acerto de cor já roda). No Leve não há
 * passes de lente: quem reforça é um filtro do navegador, na própria tela do 3D.
 */
const REFORCO = { saturacao: 1.2, contraste: 1.08 };
const SEM_REFORCO = { saturacao: 1, contraste: 1 };
let acertoNaTela: Parameters<typeof porAcerto> | null = null;
/** No Leve não há passes: o reforço é um filtro na própria tela do 3D. */
function filtrarATela() {
  renderer.domElement.style.filter =
    coresVivasLigadas() && NIVEL === 'leve'
      ? `saturate(${REFORCO.saturacao}) contrast(${REFORCO.contraste})`
      : '';
}
filtrarATela();
aoTrocarCoresVivas(() => {
  filtrarATela();
  if (acertoNaTela) porAcerto(...acertoNaTela);
});
/** Põe o acerto de cor `de`, já `t` (0 a 1) do caminho até o `para`. */
function porAcerto(de: Acerto, para: Acerto = de, t = 0) {
  acertoNaTela = [de, para, t];
  const vivo = coresVivasLigadas() && NIVEL !== 'leve' ? REFORCO : SEM_REFORCO;
  const a = ACERTOS[de];
  const b = ACERTOS[para];
  const u = cor.uniforms as Record<
    'saturacao' | 'contraste' | 'sombra' | 'luz' | 'grao',
    THREE.IUniform
  >;
  u.saturacao.value = (a.saturacao + (b.saturacao - a.saturacao) * t) * vivo.saturacao;
  u.contraste.value = (a.contraste + (b.contraste - a.contraste) * t) * vivo.contraste;
  misturar(u.sombra, a.sombra, b.sombra, t);
  misturar(u.luz, a.luz, b.luz, t);
  u.grao.value = a.grao + (b.grao - a.grao) * t;
}
/** Alguém escolheu o acerto (modo foto ou ?lut=): o clima não troca mais. */
let escolhido = false;
export function usarAcerto(nome: Acerto) {
  escolhido = true;
  porAcerto(nome);
}
const pedido = q.get('lut');
if (pedido && pedido in ACERTOS) usarAcerto(pedido as Acerto);
else porAcerto(E.acerto);
compositor.addPass(cor);
/** O acerto de cor vai junto com o céu fechando (e volta quando ele abre). */
let nubladoAntes = 0;
export function acertoPeloClima() {
  if (escolhido || !CLIMA.podeMudar || CLIMA.nublado === nubladoAntes) return;
  nubladoAntes = CLIMA.nublado;
  porAcerto(E.acerto, E.acertoDaChuva, nubladoAntes);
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
export function prepararLente(v: QuadroVisual) {
  ABRIGO.value += ((v.noTunel ? 1 : 0) - ABRIGO.value) * Math.min(1, v.dt * 4);
  const agua = lente.uniforms as {
    agua: THREE.IUniform<number>;
    gotas: THREE.IUniform<THREE.Vector2>;
    proporcao: THREE.IUniform<number>;
  };
  agua.agua.value = CLIMA.chuva * E.gotasNaLente * (1 - ABRIGO.value);
  // Somado quadro a quadro: com tempo × velocidade, acelerar fazia as gotas pularem.
  agua.gotas.value.x += v.dt * (1 + v.borrao * 2);
  agua.gotas.value.y += v.dt * (0.6 + v.borrao);
  agua.proporcao.value = v.camera.aspect;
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
// Quem decide quando baixar e quando subir é escala-automatica.ts.
export const ESCALA_BASE = renderer.getPixelRatio();
export let escalaAgora = ESCALA_BASE;
export let posLigado = true;
export const escalaAutomatica = criarEscalaAutomatica(FPS_ALVO);
export let degrau = 0; // 0 normal · 1 sem sombra · 2 sem efeitos de lente
export function trocarEscala(nova: number) {
  escalaAgora = nova;
  // setPixelRatio já refaz o tamanho: chamar setSize em seguida alocava tudo duas vezes.
  renderer.setPixelRatio(nova);
  compositor.setPixelRatio(nova);
}
/**
 * Compila os materiais da cena para onde ela é desenhada de verdade (o alvo do compositor, sem
 * a curva de tons, que entra no fim). Compilar para a tela fazia outra versão de cada um, que
 * nunca era usada, e a certa só nascia no primeiro quadro.
 */
export function compilarTudo() {
  if (POS && posLigado) renderer.setRenderTarget(alvo);
  renderer.compile(cena, camera);
  renderer.setRenderTarget(null);
}
/** Primeiro a resolução cai (até a metade), depois a sombra, depois os efeitos de lente. */
export function ajustarQualidade(agora: number) {
  const ajuste = escalaAutomatica.quadro(agora, degrau === 2 || escalaAgora < ESCALA_BASE);
  if (ajuste === 'baixar') {
    if (escalaAgora > 0.55) trocarEscala(Math.max(0.5, escalaAgora * 0.85));
    else if (degrau === 0) {
      degrau = 1;
      SOL.semSombra();
      if (contato) contato.enabled = false;
    } else if (degrau === 1) {
      degrau = 2;
      posLigado = false;
    }
  } else if (ajuste === 'subir') {
    if (degrau === 2) {
      degrau = 1;
      posLigado = true;
    } else trocarEscala(Math.min(ESCALA_BASE, escalaAgora / 0.85));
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
