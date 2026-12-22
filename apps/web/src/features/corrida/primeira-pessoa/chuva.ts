// 1ª pessoa: a chuva. Pingos caindo em volta da câmera, spray atrás dos carros e, no seco, a
// poeira que eles levantam. Tudo segue o clima ao vivo (clima.ts) e a velocidade de cada carro.
import * as THREE from 'three';
import { CHUVA } from './contexto';
import { cena, leve } from './cena';
import { camera } from './cameras';
import { CLIMA } from './clima';
import { ABRIGO, LUZ_DO_AR, NASCE, nascer } from './particulas';
import { PERFIL_VISUAL } from './perfil-da-pista';

const E = PERFIL_VISUAL.efeitos;

// ---------- atrás dos carros: spray no molhado, poeira no seco ----------
let dtAgora = 0;
/** O relógio do que os carros soltam: a quantidade é por segundo, não por quadro. */
export const spray = {
  passo(dt: number) {
    dtAgora = dt;
  },
};
const COR_DO_SPRAY = new THREE.Color(0.95, 0.97, 1);
const COR_DA_POEIRA = new THREE.Color(PERFIL_VISUAL.superficie.corDaPoeira);
/** Até onde (m) um carro solta spray: mais longe a névoa já esconde. */
const ALCANCE = leve ? 140 : 320;
const POR_SEGUNDO = leve ? 16 : 64;
/** De onde sai: as duas rodas de trás e o difusor (que joga mais alto). */
const SAIDAS = [
  { lado: -0.8, alto: 0.25, sobe: 1.6, abre: 1.6 },
  { lado: 0.8, alto: 0.25, sobe: 1.6, abre: 1.6 },
  { lado: 0, alto: 0.45, sobe: 3.4, abre: 0.9 },
] as const;
const frente = new THREE.Vector3();
const inteiro = (n: number) => Math.floor(n + Math.random());

/** O carro que está soltando agora (um objeto só, reaproveitado). */
const DE = { x: 0, z: 0, cos: 1, sen: 0, v: 0, chao: 0, ladeira: 0 };
function soltar(saida: (typeof SAIDAS)[number], arrasto: number) {
  const { cos, sen, v, ladeira } = DE;
  // Espalhadas no caminho que o carro andou no quadro: sem isto o rastro sai em bolinhas.
  const tras = 2.5 + Math.random() * v * dtAgora;
  const lado = saida.lado + (Math.random() - 0.5) * 0.5;
  const abre = Math.sign(saida.lado) * saida.abre * Math.random() + (Math.random() - 0.5) * 2;
  NASCE.x = DE.x - cos * tras - sen * lado;
  NASCE.z = DE.z - sen * tras + cos * lado;
  const chaoAtras = DE.chao - ladeira * tras;
  NASCE.y = chaoAtras + saida.alto;
  NASCE.vx = cos * v * arrasto - sen * abre;
  NASCE.vz = sen * v * arrasto + cos * abre;
  NASCE.chao = chaoAtras;
  NASCE.ladeira = ladeira * v * arrasto;
  nascer();
}

/** O que um carro levanta neste quadro. Chamar para cada carro, depois de ele andar. */
export function soltarSpray(raiz: THREE.Object3D, kmh: number) {
  if (dtAgora <= 0 || kmh <= 60 || !raiz.visible) return;
  const longe = raiz.position.distanceTo(camera.position);
  if (longe > ALCANCE) return;
  const molhado = CLIMA.molhado.value * (1 - CLIMA.linhaSeca.value * 0.6);
  const v = kmh / 3.6;
  const cos = Math.cos(raiz.rotation.y);
  const sen = -Math.sin(raiz.rotation.y);
  // A subida da pista, pela frente do carro.
  const ladeira = frente.set(1, 0, 0).applyQuaternion(raiz.quaternion).y;
  const chao = raiz.position.y + ((raiz.userData.chao as number | undefined) ?? 0);
  // De longe, menos nuvens e maiores: a mesma cara com menos trabalho.
  const detalhe = 1 - 0.6 * Math.min(1, longe / ALCANCE);
  DE.x = raiz.position.x;
  DE.z = raiz.position.z;
  DE.cos = cos;
  DE.sen = sen;
  DE.v = v;
  DE.chao = chao;
  DE.ladeira = ladeira;
  if (molhado > 0.03 && E.spray > 0) {
    const rapido = Math.min(1, kmh / 280);
    const quantas = inteiro(POR_SEGUNDO * detalhe * (0.35 + 0.65 * rapido) * dtAgora);
    for (let k = 0; k < quantas; k += 1) {
      const saida = SAIDAS[Math.floor(Math.random() * SAIDAS.length)] ?? SAIDAS[0];
      NASCE.vy = saida.sobe * (0.5 + rapido) * (0.6 + Math.random() * 0.8);
      NASCE.dura = 0.9 + rapido * (0.7 + Math.random() * 0.7);
      NASCE.tamanho = 0.9;
      NASCE.tamanhoNoFim = (2.8 + 3 * rapido) / Math.sqrt(detalhe);
      NASCE.freio = 1.6;
      NASCE.cor.copy(COR_DO_SPRAY);
      NASCE.forca = Math.min(1, 0.65 * E.spray * molhado * (0.3 + 0.7 * rapido));
      soltar(saida, 0.3 + Math.random() * 0.25);
    }
  }
  const seco = 1 - CLIMA.molhado.value * 4;
  if (E.poeiraNoRastro > 0 && seco > 0 && kmh > 120) {
    const quantas = inteiro(POR_SEGUNDO * 0.5 * detalhe * dtAgora);
    for (let k = 0; k < quantas; k += 1) {
      NASCE.vy = 0.4 + Math.random() * 0.7;
      NASCE.dura = 0.9 + Math.random() * 0.8;
      NASCE.tamanho = 0.5;
      NASCE.tamanhoNoFim = 2.6;
      NASCE.freio = 2;
      NASCE.cor.copy(COR_DA_POEIRA);
      NASCE.forca = 0.5 * E.poeiraNoRastro * seco * Math.min(1, kmh / 300);
      soltar(SAIDAS[Math.random() < 0.5 ? 0 : 1], 0.15 + Math.random() * 0.2);
    }
  }
}

// ---------- pingos caindo: riscos finos numa caixa que anda com a câmera (tudo no shader) ----------
const PINGOS = leve ? 1200 : 4000;
const CAIXA = new THREE.Vector3(60, 24, 60);
const pingos = (() => {
  if (!CHUVA && !CLIMA.podeMudar) return null;
  const base = new Float32Array(PINGOS * 2 * 3);
  const ponta = new Float32Array(PINGOS * 2);
  for (let k = 0; k < PINGOS; k += 1) {
    const x = Math.random() * CAIXA.x,
      y = Math.random() * CAIXA.y,
      z = Math.random() * CAIXA.z;
    base.set([x, y, z, x, y, z], k * 6);
    ponta[k * 2 + 1] = 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(base, 3));
  geo.setAttribute('ponta', new THREE.BufferAttribute(ponta, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      andou: { value: new THREE.Vector3() },
      centro: { value: new THREE.Vector3() },
      caixa: { value: CAIXA },
      vento: { value: new THREE.Vector3() },
      forca: { value: 0 },
      luz: LUZ_DO_AR,
    },
    vertexShader: `uniform vec3 andou; uniform vec3 centro; uniform vec3 caixa; uniform vec3 vento;
    attribute float ponta; varying float vPonta; varying float vLonge;
    void main(){
      vec3 queda = vec3(0.0, -11.0, 0.0) - vento;
      vec3 p = mod(position + andou - centro + caixa * 0.5, caixa) + centro - caixa * 0.5;
      // O risco é o quanto o pingo andou com o obturador aberto: com o carro rápido, estica.
      p += normalize(queda) * ponta * clamp(length(queda) * 0.034, 0.3, 1.1);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vPonta = ponta; vLonge = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
    fragmentShader: `uniform float forca; uniform vec3 luz; varying float vPonta; varying float vLonge;
    void main(){
      // Colado na câmera o risco vira uma linha atravessando a tela: some antes.
      float a = forca * (0.3 + 0.35 * vPonta) * smoothstep(30.0, 2.0, vLonge) * smoothstep(1.2, 3.0, vLonge);
      gl_FragColor = vec4(luz * 1.35, a);
    }`,
    transparent: true,
    depthWrite: false,
  });
  const linhas = new THREE.LineSegments(geo, material);
  linhas.frustumCulled = false;
  linhas.renderOrder = 5;
  cena.add(linhas);
  return { linhas, material };
})();

const andou = new THREE.Vector3();
/** A cada quadro: pingos em volta da câmera (inclinados pela velocidade do carro). */
export function animarChuva(dt: number, camera: THREE.Camera, vx: number, vz: number) {
  if (!pingos) return;
  const u = pingos.material.uniforms as Record<
    'andou' | 'centro' | 'vento' | 'forca',
    THREE.IUniform
  >;
  const forca = CLIMA.chuva * E.pingos * (1 - ABRIGO.value);
  pingos.linhas.visible = forca > 0.01;
  u.forca.value = forca;
  (u.centro.value as THREE.Vector3).copy(camera.position);
  // O carro anda contra a chuva: o pingo vem inclinado na direção da câmera.
  const vento = (u.vento.value as THREE.Vector3).set(vx * 0.25, 0, vz * 0.25);
  // Soma o caminho quadro a quadro: com tempo × vento, mudar a velocidade teleportava a chuva.
  andou.x = (andou.x - vento.x * dt) % CAIXA.x;
  andou.y = (andou.y - 11 * dt) % CAIXA.y;
  andou.z = (andou.z - vento.z * dt) % CAIXA.z;
  (u.andou.value as THREE.Vector3).copy(andou);
}
