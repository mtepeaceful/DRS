// 1ª pessoa: as nuvens de partículas da corrida (spray, poeira, fumaça de pneu) num buffer só.
// A placa de vídeo faz a conta do caminho, do tamanho e da transparência de cada uma; aqui só
// entra o que nasce no quadro. A cor segue a luz do ar: à noite e na tempestade nada brilha
// sozinho.
import * as THREE from 'three';
import { cena, leve } from './cena';
import { NOITE, sol } from './ceu';
import { QUALIDADE } from './qualidade';
import { tela } from './texturas';

/** A luz que bate numa partícula branca: a do ar em volta, a do sol e, à noite, a dos postes. */
export const LUZ_DO_AR = { value: new THREE.Color(1, 1, 1) };
/** Quanto o carro em foco está coberto (0 = céu aberto, 1 = túnel): lá dentro não chove. */
export const ABRIGO = { value: 0 };

const POSTES = new THREE.Color(0.08, 0.075, 0.066);
const doSol = new THREE.Color();
function iluminar() {
  const luz = LUZ_DO_AR.value.copy((cena.fog as THREE.FogExp2).color);
  if (NOITE) luz.add(POSTES);
  // Metade do sol, espalhada para todo lado: a nuvem não tem face virada para ele.
  else luz.add(doSol.copy(sol.color).multiplyScalar((sol.intensity * 0.5) / Math.PI));
  luz.multiplyScalar(1 - ABRIGO.value * 0.6);
}

/** Um floco de nuvem: vários sopros juntos, para não parecer uma bola. */
function desenhoDaNuvem() {
  const [c, g] = tela(128);
  // Sorteio próprio: o desenho é sempre o mesmo e não gasta o das outras texturas.
  let semente = 4177;
  const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 26; k += 1) {
    const angulo = acaso() * Math.PI * 2;
    const longe = acaso() * 30;
    const x = 64 + Math.cos(angulo) * longe;
    const y = 64 + Math.sin(angulo) * longe;
    const raio = 14 + acaso() * 18;
    const sopro = g.createRadialGradient(x, y, 0, x, y, raio);
    sopro.addColorStop(0, 'rgba(255,255,255,0.2)');
    sopro.addColorStop(0.5, 'rgba(255,255,255,0.09)');
    sopro.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sopro;
    g.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(c);
}

/** Uma partícula que nasce. O objeto é reaproveitado: quem solta só muda os campos. */
export const NASCE = {
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  /** A altura do chão embaixo dela (a nuvem se apaga ao encostar nele). */
  chao: 0,
  /** Quanto o chão sobe por segundo no caminho dela (m/s): a nuvem acompanha a ladeira. */
  ladeira: 0,
  dura: 1,
  tamanho: 1,
  tamanhoNoFim: 2,
  /** Quanto o ar segura (1/s). */
  freio: 1.5,
  cor: new THREE.Color(1, 1, 1),
  forca: 1,
};

const MAX = leve ? 500 : QUALIDADE.fotos ? 3200 : 1800;
const atributo = (n: number) =>
  new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage);
const atributos = {
  origem: atributo(3),
  velocidade: atributo(3),
  // Nascimento, duração, tamanho no começo e no fim.
  vida: atributo(4),
  tinta: atributo(4),
  // Sorteio, freio do ar, altura do chão e quanto ele sobe na direção em que a nuvem anda.
  jeito: atributo(4),
};
// Um quadrado por partícula, sempre virado para a câmera. Não são pontos (THREE.Points): a placa
// limita o tamanho deles e apaga de uma vez o que tem o centro fora da tela.
const geometria = new THREE.InstancedBufferGeometry();
geometria.instanceCount = MAX;
geometria.setAttribute(
  'position',
  new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
);
geometria.setIndex([0, 1, 2, 0, 2, 3]);
for (const [nome, a] of Object.entries(atributos)) geometria.setAttribute(nome, a);

const relogio = { value: 0 };
const uniforms = {
  agora: relogio,
  luz: LUZ_DO_AR,
  desenho: { value: desenhoDaNuvem() },
  corDoAr: { value: new THREE.Color() },
  densidade: { value: 0 },
};
const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `uniform float agora; uniform float densidade;
  attribute vec3 origem; attribute vec3 velocidade; attribute vec4 vida; attribute vec4 tinta; attribute vec4 jeito;
  varying vec4 vTinta; varying vec2 vGiro; varying vec3 vChao; varying float vAr; varying vec2 vCanto;
  void main(){
    float idade = agora - vida.x;
    float f = idade / max(vida.y, 0.001);
    if (f < 0.0 || f >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    float andou = (1.0 - exp(-jeito.y * idade)) / jeito.y;
    vec3 p = origem + velocidade * andou;
    float subiu = jeito.w * andou;
    p.y += subiu;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    float tamanho = mix(vida.z, vida.w, 1.0 - (1.0 - f) * (1.0 - f));
    float longe = -mv.z;
    // Colada na câmera a nuvem taparia a tela (e o carro): some antes de chegar.
    float perto = smoothstep(3.5, 11.0, longe);
    if (perto <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vTinta = vec4(tinta.rgb, tinta.a * smoothstep(0.0, 0.08, f) * pow(1.0 - f, 1.3) * perto);
    float giro = jeito.x * 6.283 + (jeito.x - 0.5) * idade * 1.5;
    vGiro = vec2(cos(giro), sin(giro));
    vChao = vec3(p.y - jeito.z - subiu, tamanho * viewMatrix[1][1], tamanho * 0.22);
    vAr = 1.0 - exp(-densidade * densidade * longe * longe);
    vCanto = position.xy * 0.5;
    mv.xy += vCanto * tamanho;
    gl_Position = projectionMatrix * mv;
  }`,
  fragmentShader: `uniform sampler2D desenho; uniform vec3 luz; uniform vec3 corDoAr;
  varying vec4 vTinta; varying vec2 vGiro; varying vec3 vChao; varying float vAr; varying vec2 vCanto;
  void main(){
    vec2 c = vCanto;
    vec2 g = vec2(c.x * vGiro.x - c.y * vGiro.y, c.x * vGiro.y + c.y * vGiro.x);
    // Encostando no asfalto a nuvem se apaga: sem isto o chão cortava ela em linha reta.
    float solta = smoothstep(0.0, vChao.z, vChao.x + c.y * vChao.y);
    float a = texture2D(desenho, g + 0.5).a * vTinta.a * solta;
    if (a < 0.003) discard;
    vec3 cor = vTinta.rgb * luz * (0.95 + c.y * 0.35);
    gl_FragColor = vec4(mix(cor, corDoAr, vAr), a);
  }`,
  transparent: true,
  depthWrite: false,
});
const nuvens = new THREE.Mesh(geometria, material);
nuvens.frustumCulled = false;
nuvens.renderOrder = 6;
cena.add(nuvens);

let proxima = 0;
let desde = 0;
let novas = 0;
/** Solta a partícula descrita em NASCE. */
export function nascer() {
  const k = proxima;
  proxima = (proxima + 1) % MAX;
  novas += 1;
  const { origem, velocidade, vida, tinta, jeito } = atributos;
  origem.setXYZ(k, NASCE.x, NASCE.y, NASCE.z);
  velocidade.setXYZ(k, NASCE.vx, NASCE.vy, NASCE.vz);
  vida.setXYZW(k, relogio.value, NASCE.dura, NASCE.tamanho, NASCE.tamanhoNoFim);
  tinta.setXYZW(k, NASCE.cor.r, NASCE.cor.g, NASCE.cor.b, NASCE.forca);
  jeito.setXYZW(k, Math.random(), NASCE.freio, NASCE.chao, NASCE.ladeira);
}

/** Manda para a placa só o trecho do buffer que mudou neste quadro. */
function subir() {
  if (!novas) return;
  const quantas = Math.min(novas, MAX);
  const inicio = novas >= MAX ? 0 : desde;
  const ate = Math.min(quantas, MAX - inicio);
  for (const nome in atributos) {
    const a = atributos[nome as keyof typeof atributos];
    a.addUpdateRange(inicio * a.itemSize, ate * a.itemSize);
    if (quantas > ate) a.addUpdateRange(0, (quantas - ate) * a.itemSize);
    a.needsUpdate = true;
  }
  desde = proxima;
  novas = 0;
}

/** Uma vez por quadro, depois de os carros andarem. */
export function animarParticulas(dt: number) {
  relogio.value += dt;
  const ar = cena.fog as THREE.FogExp2;
  uniforms.corDoAr.value.copy(ar.color);
  uniforms.densidade.value = ar.density;
  iluminar();
  subir();
}
