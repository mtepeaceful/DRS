// 1ª pessoa: a chuva. Pingos caindo em volta da câmera e spray atrás dos carros; os dois
// seguem o clima ao vivo (clima.ts): somem no seco e aparecem quando a chuva chega.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { CHUVA } from './contexto';
import { cena, leve } from './cena';
import { CLIMA } from './clima';
import { tela } from './texturas';
import { PERFIL_VISUAL } from './perfil-da-pista';

const E = PERFIL_VISUAL.efeitos;

// ---------- chuva: spray atrás dos carros ----------
export const spray = (() => {
  if (!CHUVA && (!CLIMA.podeMudar || leve)) return null;
  const [c, g] = tela(64);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(225,230,235,0.5)');
  gr.addColorStop(1, 'rgba(225,230,235,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  const MAX = 400;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      map: t,
      size: 2.4,
      transparent: true,
      depthWrite: false,
      opacity: 0.22 * E.spray,
      sizeAttenuation: true,
      color: '#cfd6dc',
    }),
  );
  pts.frustumCulled = false;
  cena.add(pts);
  const vida = new Float32Array(MAX);
  const vel = new Float32Array(MAX * 3);
  let prox = 0;
  return {
    soltar(x: number, y: number, z: number, vx: number, vz: number) {
      const k = prox++ % MAX;
      const P = geo.attributes.position!.array as Float32Array;
      P.set([x + (Math.random() - 0.5) * 1.6, y, z + (Math.random() - 0.5) * 1.6], k * 3);
      vel.set(
        [
          vx * 0.35 + (Math.random() - 0.5) * 2,
          1 + Math.random() * 1.5,
          vz * 0.35 + (Math.random() - 0.5) * 2,
        ],
        k * 3,
      );
      vida[k] = 0.9;
    },
    passo(dt: number) {
      const P = geo.attributes.position!.array as Float32Array;
      for (let k = 0; k < MAX; k += 1) {
        if (vida[k]! <= 0) {
          P[k * 3 + 1] = -100;
          continue;
        }
        vida[k] = vida[k]! - dt;
        P[k * 3] = P[k * 3]! + vel[k * 3]! * dt;
        P[k * 3 + 1] = P[k * 3 + 1]! + vel[k * 3 + 1]! * dt;
        P[k * 3 + 2] = P[k * 3 + 2]! + vel[k * 3 + 2]! * dt;
      }
      geo.attributes.position!.needsUpdate = true;
    },
  };
})();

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
    },
    vertexShader: `uniform vec3 andou; uniform vec3 centro; uniform vec3 caixa; uniform vec3 vento;
    attribute float ponta; varying float vPonta; varying float vLonge;
    void main(){
      vec3 queda = vec3(0.0, -11.0, 0.0) - vento;
      vec3 p = mod(position + andou - centro + caixa * 0.5, caixa) + centro - caixa * 0.5;
      p += normalize(queda) * ponta * 0.55;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vPonta = ponta; vLonge = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
    fragmentShader: `uniform float forca; varying float vPonta; varying float vLonge;
    void main(){
      // Colado na câmera o risco vira uma linha atravessando a tela: some antes.
      float a = forca * (0.18 + 0.22 * vPonta) * smoothstep(30.0, 2.0, vLonge) * smoothstep(1.2, 3.0, vLonge);
      gl_FragColor = vec4(vec3(0.78, 0.82, 0.86), a);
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
  pingos.linhas.visible = CLIMA.chuva > 0.01;
  u.forca.value = CLIMA.chuva * E.pingos;
  (u.centro.value as THREE.Vector3).copy(camera.position);
  // O carro anda contra a chuva: o pingo vem inclinado na direção da câmera.
  const vento = (u.vento.value as THREE.Vector3).set(vx * 0.25, 0, vz * 0.25);
  // Soma o caminho quadro a quadro: com tempo × vento, mudar a velocidade teleportava a chuva.
  andou.x = (andou.x - vento.x * dt) % CAIXA.x;
  andou.y = (andou.y - 11 * dt) % CAIXA.y;
  andou.z = (andou.z - vento.z * dt) % CAIXA.z;
  (u.andou.value as THREE.Vector3).copy(andou);
}

/** O spray de um carro neste quadro: sai de trás das rodas, na velocidade dele. */
export function soltarSpray(raiz: THREE.Object3D, kmh: number) {
  if (!spray || kmh <= 60 || !raiz.visible || Math.random() >= CLIMA.molhado.value) return;
  const eixo = new THREE.Vector3(0, 1, 0);
  const tras = new THREE.Vector3(-2.6, 0.3, 0)
    .applyAxisAngle(eixo, raiz.rotation.y)
    .add(raiz.position);
  const v = new THREE.Vector3(kmh / 3.6, 0, 0).applyAxisAngle(eixo, raiz.rotation.y);
  for (let k = 0; k < 3; k += 1) spray.soltar(tras.x, tras.y, tras.z, v.x, v.z);
}
