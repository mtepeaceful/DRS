// 1ª pessoa: as faíscas do assoalho raspando no asfalto. Cada uma é um risco de luz, esticado
// pelo quanto ela anda na tela com a lente aberta: quanto mais rápido o carro, mais comprido.
// A placa de vídeo faz o caminho inteiro; aqui só entra o que nasce no quadro.
import * as THREE from 'three';
import { cena } from './cena';
import { NOITE } from './ceu';
import { camera } from './cameras';
import { CLIMA } from './clima';
import { COMPRIMENTO, alturaEm, kmhEm } from './contexto';
import { calmo } from './corrida3d';
import { QUALIDADE } from './qualidade';
import { pontoAqui, pontosDeRaspada } from './raspadas';

const LIGADO = QUALIDADE.efeitosDoCarro;
const RICO = QUALIDADE.nivel === 'ultra' ? 1.5 : QUALIDADE.nivel === 'alto' ? 1 : 0.6;
const MAX = LIGADO ? Math.round(2600 * RICO) : 0;
/** Faíscas por segundo de um carro raspando com tudo. */
const POR_SEGUNDO = 900 * RICO * (calmo ? 0.4 : 1);
/** Até onde (m) da câmera um carro solta faísca. */
const ALCANCE = 350;
const PONTOS = LIGADO ? pontosDeRaspada({ comprimento: COMPRIMENTO, kmhEm, alturaEm }) : [];

const atributo = (n: number) =>
  new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage);
const atributos = {
  origem: atributo(3),
  velocidade: atributo(3),
  // Nascimento, duração, força e tamanho do clarão (0 = é uma faísca).
  vida: atributo(4),
  // O chão no caminho dela: quanto sobe por metro e quanto essa subida aumenta.
  chao: atributo(2),
};
const geometria = new THREE.InstancedBufferGeometry();
geometria.instanceCount = MAX;
geometria.setAttribute(
  'position',
  new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
);
geometria.setIndex([0, 1, 2, 0, 2, 3]);
for (const [nome, a] of Object.entries(atributos)) geometria.setAttribute(nome, a);

const uniforms = {
  agora: { value: 0 },
  daCamera: { value: new THREE.Vector3() },
  /** O tamanho de um pixel a 1 m da câmera: de longe o risco não some entre dois pixels. */
  pixel: { value: 0.001 },
  brilho: { value: NOITE ? 5 : 3.2 },
};
const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `uniform float agora; uniform vec3 daCamera; uniform float pixel;
  attribute vec3 origem; attribute vec3 velocidade; attribute vec4 vida; attribute vec2 chao;
  varying vec2 vCanto; varying float vIdade; varying float vForca; varying float vClarao;
  const float LENTE = 0.024;
  vec3 onde(float t){
    float andou = (1.0 - exp(-1.3 * t)) / 1.3;
    vec3 p = origem + vec3(velocidade.x, 0.0, velocidade.z) * andou;
    float longe = length(velocidade.xz) * andou;
    p.y += chao.x * longe + chao.y * longe * longe;
    // Sobe, cai e quica duas vezes, cada vez mais baixo.
    float v = velocidade.y; float q = t;
    for (int k = 0; k < 2; k++) { float voo = v / 4.9; if (q > voo) { q -= voo; v *= 0.45; } }
    p.y += max(0.0, v * q - 4.9 * q * q);
    return p;
  }
  void main(){
    float idade = agora - vida.x;
    float f = idade / max(vida.y, 0.001);
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vCanto = position.xy; vIdade = f; vForca = vida.z; vClarao = vida.w;
    if (f < 0.0 || f >= 1.0) return;
    vec3 a = (viewMatrix * vec4(onde(idade), 1.0)).xyz;
    if (a.z > -0.3) return;
    if (vida.w > 0.0) {
      a.xy += position.xy * vida.w * vec2(1.0, 0.55);
      gl_Position = projectionMatrix * vec4(a, 1.0);
      return;
    }
    // A ponta de trás: onde ela estava quando a lente abriu, com a câmera andando junto.
    float antes = min(LENTE, idade);
    vec3 b = (viewMatrix * vec4(onde(idade - antes) + daCamera * antes, 1.0)).xyz;
    vec3 risco = b - a;
    float tamanho = length(risco);
    risco = tamanho > 0.001 ? risco / tamanho : vec3(0.0, 1.0, 0.0);
    b = a + risco * clamp(tamanho, 0.05, 1.7);
    if (b.z > -0.3) return;
    vec3 p = position.x > 0.0 ? a : b;
    vec3 lado = cross(risco, p);
    lado /= max(length(lado), 0.0001);
    float largura = max(0.008, -p.z * pixel * 1.1);
    // De longe ela fica mais fina que um pixel: em vez de sumir, só enfraquece.
    vForca *= mix(0.45, 1.0, clamp(0.03 / largura, 0.0, 1.0));
    gl_Position = projectionMatrix * vec4(p + lado * position.y * largura, 1.0);
  }`,
  fragmentShader: `uniform float brilho;
  varying vec2 vCanto; varying float vIdade; varying float vForca; varying float vClarao;
  void main(){
    vec3 cor; float a;
    if (vClarao > 0.0) {
      float r = 1.0 - min(1.0, length(vCanto));
      a = r * r * (1.0 - vIdade) * vForca;
      cor = vec3(1.0, 0.42, 0.1);
    } else {
      // Branca de quente ao nascer, depois laranja e vermelha.
      cor = mix(vec3(1.0, 0.72, 0.34), vec3(1.0, 0.36, 0.05), smoothstep(0.0, 0.35, vIdade));
      cor = mix(cor, vec3(0.8, 0.12, 0.02), smoothstep(0.55, 1.0, vIdade));
      float ponta = smoothstep(-1.0, 0.7, vCanto.x);
      a = ponta * (1.0 - vCanto.y * vCanto.y) * (1.0 - vIdade * vIdade) * vForca * brilho;
    }
    if (a < 0.004) discard;
    gl_FragColor = vec4(cor * a, 1.0);
  }`,
  // A fita vira de lado conforme o risco aponta: as duas faces valem.
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  transparent: true,
  depthWrite: false,
});
const malha = new THREE.Mesh(geometria, material);
malha.name = 'faiscas-do-assoalho';
malha.frustumCulled = false;
malha.renderOrder = 7;
malha.visible = false;
if (MAX) cena.add(malha);

let proxima = 0;
let desde = 0;
let novas = 0;
/** Até quando há alguma acesa: depois disso a malha sai do desenho. */
let acesasAte = 0;

interface Nasce {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  dura: number;
  forca: number;
  clarao: number;
  sobe: number;
  curva: number;
  /** Há quanto tempo ela nasceu (s): as do mesmo quadro não saem todas juntas. */
  atraso: number;
}
function soltar(n: Nasce) {
  const i = proxima;
  proxima = (proxima + 1) % MAX;
  novas += 1;
  const nasceu = uniforms.agora.value - n.atraso;
  atributos.origem.setXYZ(i, n.x, n.y, n.z);
  atributos.velocidade.setXYZ(i, n.vx, n.vy, n.vz);
  atributos.vida.setXYZW(i, nasceu, n.dura, n.forca, n.clarao);
  atributos.chao.setXY(i, n.sobe, n.curva);
  acesasAte = Math.max(acesasAte, nasceu + n.dura);
}

const sorteio = (de: number, ate: number) => de + Math.random() * (ate - de);
const NASCE: Nasce = {
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  dura: 0,
  forca: 1,
  clarao: 0,
  sobe: 0,
  curva: 0,
  atraso: 0,
};

/** Uma faísca solta neste ponto do mundo (raspada no muro). */
export function faiscaEm(x: number, y: number, z: number, vx: number, vz: number) {
  if (!MAX) return;
  const fica = sorteio(0.4, 0.85);
  Object.assign(NASCE, { x, y, z, sobe: 0, curva: 0, clarao: 0, atraso: 0 });
  NASCE.vx = vx * fica + sorteio(-3, 3);
  NASCE.vy = sorteio(0.6, 3);
  NASCE.vz = vz * fica + sorteio(-3, 3);
  NASCE.dura = sorteio(0.25, 0.6);
  NASCE.forca = sorteio(0.5, 1);
  soltar(NASCE);
}

interface Raspando {
  resta: number;
  forca: number;
  ponto: number;
  sobra: number;
  fase: number;
}
const raspando = new WeakMap<THREE.Object3D, Raspando>();
const lugar = new THREE.Vector3();
const frente = new THREE.Vector3();

export interface Raspada {
  raiz: THREE.Object3D;
  assoalho: { x0: number; x1: number; y: number };
  /** Onde ele está na volta (m). */
  s: number;
  kmh: number;
  gLong: number;
  compressao: number;
  dt: number;
}

/** O assoalho de um carro neste quadro: decide se raspa e solta as faíscas. */
export function rasparAssoalho({ raiz, assoalho, s, kmh, gLong, compressao, dt }: Raspada) {
  if (!MAX || dt <= 0) return;
  let r = raspando.get(raiz);
  if (!r) raspando.set(raiz, (r = { resta: 0, forca: 0, ponto: -1, sobra: 0, fase: 0 }));
  const ponto = pontoAqui(PONTOS, s, COMPRIMENTO);
  const chegou = ponto >= 0 && ponto !== r.ponto;
  r.ponto = ponto;
  if (kmh < 180 || !raiz.visible) {
    r.resta = 0;
    return;
  }
  if (chegou) {
    r.resta = sorteio(0.55, 1);
    r.forca = sorteio(0.75, 1);
  } else if (r.resta <= 0) {
    // Fora dos pontos da volta: no fundo das compressões e no mergulho da freada forte.
    const noFundo = Math.max(0, (compressao - 0.05) / 0.15);
    const mergulho = kmh > 250 ? 0.4 * Math.min(1, Math.max(0, (-gLong - 1.5) / 2.5)) : 0;
    const quanto = Math.min(1, noFundo + mergulho);
    if (Math.random() < dt * 2.5 * quanto) {
      r.resta = sorteio(0.15, 0.45);
      r.forca = 0.35 + 0.5 * quanto;
    }
  }
  if (r.resta <= 0) return;
  r.resta -= dt;
  if (raiz.position.distanceToSquared(camera.position) > ALCANCE * ALCANCE) return;
  // Bate e solta: o assoalho toca aos trancos, não de uma vez só.
  r.fase += dt * sorteio(20, 45);
  const tranco = 0.3 + 0.7 * Math.abs(Math.sin(r.fase));
  const forca = r.forca * tranco * Math.min(1, r.resta * 6 + 0.2) * (1 - 0.65 * CLIMA.chuva);
  r.sobra += POR_SEGUNDO * forca * dt;
  const n = Math.floor(r.sobra);
  r.sobra -= n;
  raiz.updateMatrixWorld(true);
  frente.set(1, 0, 0).applyQuaternion(raiz.quaternion);
  const v = kmh / 3.6;
  const h0 = alturaEm(s);
  const h1 = alturaEm(s + 12) - h0;
  const h2 = alturaEm(s + 24) - h0;
  NASCE.curva = (h2 - 2 * h1) / 288;
  NASCE.sobe = h1 / 12 - NASCE.curva * 12;
  const nascer = (x: number, z: number) => {
    lugar.set(x, assoalho.y, z).applyMatrix4(raiz.matrixWorld);
    // Ao longo do que o carro andou no quadro: a 300 km/h são mais de 2 m de um para o outro.
    const antes = Math.random() * dt;
    const volta = v * antes;
    // O relógio só anda no fim do quadro (animarFaiscas).
    NASCE.atraso = antes - dt;
    NASCE.x = lugar.x - frente.x * volta;
    NASCE.y = lugar.y - frente.y * volta;
    NASCE.z = lugar.z - frente.z * volta;
  };
  for (let k = 0; k < n; k += 1) {
    nascer(sorteio(assoalho.x0, assoalho.x1), sorteio(-0.4, 0.4));
    // O asfalto segura umas mais que as outras: é o que abre o rastro atrás do carro.
    const anda = v * sorteio(0.35, 0.88);
    const abre = (Math.random() + Math.random() - 1) * 5;
    NASCE.vx = frente.x * anda - frente.z * abre;
    NASCE.vz = frente.z * anda + frente.x * abre;
    NASCE.vy = 0.5 + 3.8 * Math.random() ** 2.2;
    NASCE.dura = 0.2 + 0.7 * Math.random() ** 1.8;
    NASCE.forca = sorteio(0.45, 1);
    NASCE.clarao = 0;
    soltar(NASCE);
  }
  if (n > 0 && !calmo) {
    // O clarão no asfalto, embaixo da traseira.
    nascer(assoalho.x0, 0);
    NASCE.y += 0.12;
    NASCE.vx = frente.x * v * 0.9;
    NASCE.vz = frente.z * v * 0.9;
    NASCE.vy = 0;
    NASCE.dura = 0.09;
    NASCE.forca = (NOITE ? 0.5 : 0.22) * forca;
    NASCE.clarao = 0.8;
    soltar(NASCE);
  }
}

const camAntes = new THREE.Vector3();
/** Uma vez por quadro, depois da câmera: o relógio, a lente e o que nasceu. */
export function animarFaiscas(dt: number) {
  if (!MAX) return;
  if (dt > 0) {
    lugar.copy(camera.position).sub(camAntes).divideScalar(dt);
    // Corte de câmera não é velocidade: fica a de antes.
    if (lugar.lengthSq() < 150 * 150) uniforms.daCamera.value.copy(lugar);
  }
  camAntes.copy(camera.position);
  uniforms.pixel.value =
    Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(1, innerHeight);
  if (novas > 0) {
    for (const a of Object.values(atributos)) {
      if (novas < MAX) {
        const ate = desde + novas;
        a.addUpdateRange(desde * a.itemSize, (Math.min(ate, MAX) - desde) * a.itemSize);
        if (ate > MAX) a.addUpdateRange(0, (ate - MAX) * a.itemSize);
      }
      a.needsUpdate = true;
    }
    desde = proxima;
    novas = 0;
  }
  malha.visible = acesasAte > uniforms.agora.value;
  uniforms.agora.value += dt;
}
