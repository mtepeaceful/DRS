// 1ª pessoa: o que o carro mostra correndo. Faixa do composto nos pneus (gasta com a
// volta), disco de freio em brasa na freada forte, luz de chuva piscando (chuva ou
// recarga da bateria na freada), faíscas do assoalho.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- índices das tabelas de partículas são sempre válidos */
import * as THREE from 'three';
import { COR_DO_COMPOSTO } from '../ao-vivo/pitPop';
import { camera } from './cameras';
import { cena } from './cena';
import { QUALIDADE } from './qualidade';
import type { Carro } from './carros';
import { CLIMA } from './clima';
import { PERFIL_VISUAL } from './perfil-da-pista';

type Composto = keyof typeof COR_DO_COMPOSTO;

interface Roupa {
  faixa: THREE.MeshStandardMaterial;
  disco: THREE.MeshBasicMaterial;
  luz: THREE.MeshBasicMaterial;
  /** O brilho vermelho da luz de chuva no spray (só na chuva). */
  halo: THREE.SpriteMaterial;
  /** A luz de chuva espelhada no asfalto molhado. */
  espelho: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null;
  borrao: THREE.MeshBasicMaterial;
  /** O assoalho, no carro (onde saem as faíscas). */
  assoalho: { x0: number; x1: number; y: number };
  composto: string;
  desgaste: number;
  brasa: number;
  relogio: number;
}
const roupas = new WeakMap<Carro, Roupa>();
const LIGADO = QUALIDADE.efeitosDoCarro;
const GASTO = new THREE.Color('#5d5650');
const TEXTURA_DO_HALO = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  // Cai depressa e termina bem devagar: com queda reta via-se a borda do disco.
  gr.addColorStop(0.12, 'rgba(255,255,255,0.5)');
  gr.addColorStop(0.3, 'rgba(255,255,255,0.17)');
  gr.addColorStop(0.55, 'rgba(255,255,255,0.045)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

/** A luz de trás do carro, no próprio carro: altura do chão (m). */
const ALTURA_DA_LUZ = 0.48;
/** O reflexo da luz no chão: um risco macio, mais forte no meio. */
const CHAO_ESPELHADO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const olho = new THREE.Vector3();
/**
 * O reflexo fica entre a luz e a câmera, no ponto em que o asfalto faz espelho, e se estica
 * na direção dela (água sobre asfalto áspero, não vidro).
 */
function espelharLuz(c: Carro, espelho: NonNullable<Roupa['espelho']>, forca: number) {
  const luz = espelho.userData.luz as { x: number; chao: number };
  c.raiz.worldToLocal(olho.copy(camera.position));
  const dx = olho.x - luz.x;
  const longe = Math.hypot(dx, olho.z);
  const alto = Math.max(0.2, olho.y - luz.chao);
  espelho.visible = forca > 0.01 && longe > 1.5 && longe < 160;
  if (!espelho.visible) return;
  const noEspelho = (longe * ALTURA_DA_LUZ) / (ALTURA_DA_LUZ + alto);
  const metade = Math.min(noEspelho, 1 + longe * 0.2);
  espelho.position.set(
    luz.x + (dx / longe) * noEspelho,
    luz.chao + 0.015,
    (olho.z / longe) * noEspelho,
  );
  espelho.rotation.y = -Math.atan2(olho.z, dx);
  espelho.scale.set(metade * 2, 1, 0.6);
  espelho.material.opacity = forca;
}

/** O disco de freio em brasa, do lado de dentro da roda (aparece pelos raios do aro). */
function discoDeFreio(
  giro: THREE.Object3D,
  r: number,
  zMin: number,
  zMax: number,
  disco: THREE.Material,
) {
  const pivo = giro.parent!;
  const dentro = pivo.position.z > 0 ? -1 : 1;
  const d = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.035, 24).rotateX(Math.PI / 2),
    disco,
  );
  d.position.z = (zMin + zMax) / 2 + dentro * (zMax - zMin) * 0.18;
  d.renderOrder = 2;
  giro.add(d);
}

const PNEU = /sidewall|tire|tyre|tread/i;
/**
 * Troca a cor da faixa pintada no pneu do modelo pela cor do composto: onde a textura do
 * pneu tem cor (a faixa e o nome), vira a cor da faixa; o preto e o código de barras
 * (sem cor) ficam. A cor acompanha o material da faixa (composto e desgaste).
 * Devolve se achou o pneu do modelo.
 */
export function pintarFaixaDoModelo(giro: THREE.Object3D, faixa: THREE.MeshStandardMaterial) {
  let achou = false;
  const trocados = new Map<THREE.Material, THREE.Material>();
  giro.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    const m = o.material as THREE.Material;
    if (!(m instanceof THREE.MeshStandardMaterial) || !m.map || !PNEU.test(m.name)) return;
    achou = true;
    let novo = trocados.get(m);
    if (!novo) {
      const copia = m.clone();
      copia.onBeforeCompile = (sh) => {
        sh.uniforms.corDaFaixa = { value: faixa.color };
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform vec3 corDaFaixa;')
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
            float cromaDoPneu = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
            diffuseColor.rgb = mix(diffuseColor.rgb, corDaFaixa, smoothstep(0.08, 0.25, cromaDoPneu));`,
          );
      };
      copia.customProgramCacheKey = () => 'pneu-com-faixa';
      trocados.set(m, copia);
      novo = copia;
    }
    o.material = novo;
  });
  return achou;
}

/** Mede o carro e põe as peças: faixas, discos e a luz de chuva. Chamar logo depois de montar. */
export function vestirCarro(c: Carro) {
  c.raiz.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(c.raiz.matrixWorld).invert();
  const caixa = new THREE.Box3();
  const canto = new THREE.Vector3();
  c.raiz.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.visible) return;
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox!;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < 8; i += 1)
      caixa.expandByPoint(
        canto
          .set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)
          .applyMatrix4(m),
      );
  });
  const chao = caixa.min.y;
  const faixa = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 });
  const disco = new THREE.MeshBasicMaterial({
    color: '#000000',
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const luz = new THREE.MeshBasicMaterial({ color: '#2a0505', toneMapped: false });
  const halo = new THREE.SpriteMaterial({
    map: TEXTURA_DO_HALO,
    color: '#ff2a1a',
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: 0,
    toneMapped: false,
  });
  // Borrão do aro: roda girando rápido vira um disco cinza (como na TV e no olho).
  const borrao = new THREE.MeshBasicMaterial({
    color: '#3b3d40',
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  for (const giro of c.rodas) {
    // A largura do pneu: a malha da roda medida no eixo dela (z do giro).
    giro.updateMatrixWorld(true);
    const giroInv = new THREE.Matrix4().copy(giro.matrixWorld).invert();
    let zMin = Infinity;
    let zMax = -Infinity;
    giro.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const b =
        o.geometry.boundingBox ?? (o.geometry.computeBoundingBox(), o.geometry.boundingBox!);
      const m = new THREE.Matrix4().multiplyMatrices(giroInv, o.matrixWorld);
      for (let i = 0; i < 8; i += 1) {
        canto
          .set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)
          .applyMatrix4(m);
        zMin = Math.min(zMin, canto.z);
        zMax = Math.max(zMax, canto.z);
      }
    });
    if (!Number.isFinite(zMin)) continue;
    const r = c.raioRoda;
    // A faixa do composto: o pneu do modelo já vem com a faixa e o nome pintados (vermelho
    // ou amarelo, fixos). Pinta essa mesma faixa com a cor do composto em uso, no próprio
    // pneu. O aro solto por fora só fica para o modelo que não tem a faixa pintada.
    if (pintarFaixaDoModelo(giro, faixa)) {
      const tampa = new THREE.CircleGeometry(r * 0.74, 32);
      for (const [z, lado] of [
        [zMin + 0.004, -1],
        [zMax - 0.004, 1],
      ] as const) {
        const b = new THREE.Mesh(tampa, borrao);
        b.position.z = z + lado * 0.002;
        if (lado < 0) b.rotation.y = Math.PI;
        b.renderOrder = 3;
        giro.add(b);
      }
      if (LIGADO) discoDeFreio(giro, r, zMin, zMax, disco);
      continue;
    }
    const anel = new THREE.TorusGeometry(r * 0.8, r * 0.035, 6, 40);
    const tampa = new THREE.CircleGeometry(r * 0.74, 32);
    for (const [z, lado] of [
      [zMin + 0.004, -1],
      [zMax - 0.004, 1],
    ] as const) {
      const f = new THREE.Mesh(anel, faixa);
      f.position.z = z;
      giro.add(f);
      const b = new THREE.Mesh(tampa, borrao);
      b.position.z = z + lado * 0.002;
      if (lado < 0) b.rotation.y = Math.PI;
      b.renderOrder = 3;
      giro.add(b);
    }
    if (LIGADO) discoDeFreio(giro, r, zMin, zMax, disco);
  }
  c.raiz.userData.chao = chao;
  let espelho: Roupa['espelho'] = null;
  if (LIGADO) {
    espelho = new THREE.Mesh(
      CHAO_ESPELHADO,
      new THREE.MeshBasicMaterial({
        map: TEXTURA_DO_HALO,
        color: '#ff2a1a',
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -8,
        polygonOffsetUnits: -8,
      }),
    );
    espelho.userData.luz = { x: caixa.min.x + 0.2, chao };
    espelho.visible = false;
    espelho.renderOrder = 2;
    c.raiz.add(espelho);
    const lampada = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.16), luz);
    lampada.position.set(caixa.min.x + 0.32, chao + ALTURA_DA_LUZ, 0);
    c.raiz.add(lampada);
    const brilho = new THREE.Sprite(halo);
    brilho.scale.set(0.9, 0.6, 1);
    brilho.position.set(caixa.min.x + 0.2, chao + ALTURA_DA_LUZ, 0);
    c.raiz.add(brilho);
  }
  roupas.set(c, {
    faixa,
    disco,
    luz,
    halo,
    espelho,
    borrao,
    assoalho: { x0: caixa.min.x + 1.2, x1: caixa.min.x + 2.6, y: chao + 0.02 },
    composto: '',
    desgaste: -1,
    brasa: 0,
    relogio: 0,
  });
}

/** O material da faixa do pneu deste carro (a cor é a do composto e do desgaste). */
export const faixaDoCarro = (c: Carro) => roupas.get(c)?.faixa;

/** Cor da faixa pelo composto; quanto mais gasto, mais apagada e marrom. */
export function pneusDoCarro(c: Carro, composto: Composto | null, desgaste: number | null) {
  const r = roupas.get(c);
  if (!r || !composto) return;
  const gasto = Math.round(Math.min(100, Math.max(0, desgaste ?? 0)) / 5) * 5;
  if (r.composto === composto && r.desgaste === gasto) return;
  r.composto = composto;
  r.desgaste = gasto;
  r.faixa.color.set(COR_DO_COMPOSTO[composto]).lerp(GASTO, (gasto / 100) * 0.75);
  r.faixa.roughness = 0.45 + (gasto / 100) * 0.5;
}

// ---------- faíscas do assoalho ----------
const MAX = LIGADO ? 600 : 0;
const pos = new Float32Array(MAX * 3).fill(-1e4);
const vel = new Float32Array(MAX * 3);
const vida = new Float32Array(MAX);
const piso = new Float32Array(MAX);
const cores = new Float32Array(MAX * 3);
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
const faiscas = new THREE.Points(
  geo,
  new THREE.PointsMaterial({
    size: 0.06,
    map: (() => {
      // Faísca redonda, quente no meio.
      const c = document.createElement('canvas');
      c.width = c.height = 32;
      const g = c.getContext('2d')!;
      const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.4, 'rgba(255,255,255,0.6)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 32, 32);
      return new THREE.CanvasTexture(c);
    })(),
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  }),
);
faiscas.frustumCulled = false;
if (MAX) cena.add(faiscas);
let proxima = 0;
const ponto = new THREE.Vector3();
const direcao = new THREE.Vector3();
/** Uma faísca solta neste ponto do mundo (raspada no muro). */
export const faiscaEm = (x: number, y: number, z: number, vx: number, vz: number) => {
  if (MAX) soltar(x, y, z, vx, vz);
};
function soltar(x: number, y: number, z: number, vx: number, vz: number) {
  acesas = true;
  const i = proxima;
  proxima = (proxima + 1) % MAX;
  pos[i * 3] = x;
  pos[i * 3 + 1] = y;
  pos[i * 3 + 2] = z;
  piso[i] = y;
  vel[i * 3] = vx * 0.75 + (Math.random() - 0.5) * 4;
  vel[i * 3 + 1] = 0.6 + Math.random() * 1.8;
  vel[i * 3 + 2] = vz * 0.75 + (Math.random() - 0.5) * 4;
  vida[i] = 0.25 + Math.random() * 0.25;
}

/**
 * Depois de pôr o carro no lugar: brasa nos discos (freada forte), luz de chuva e
 * faíscas (alta velocidade, mais quando o carro afunda na freada ou numa ondulação).
 */
export function animarCarro(c: Carro, gLong: number, kmh: number, dt: number, compressao: number) {
  const r = roupas.get(c);
  if (!r) return;
  // O borrão aparece de ~90 km/h e fica firme acima de ~220 km/h (todos os níveis).
  r.borrao.opacity = Math.min(1, Math.max(0, (kmh - 90) / 130)) * 0.6;
  if (!LIGADO) return;
  r.relogio += dt;
  // Brasa: sobe rápido acima de 2,5 g de freada e esfria devagar.
  const alvo = kmh > 80 ? Math.min(1, Math.max(0, (-gLong - 2.5) / 2.5)) : 0;
  r.brasa += (alvo - r.brasa) * Math.min(1, dt * (alvo > r.brasa ? 5 : 0.8));
  const b = r.brasa;
  r.disco.color.setRGB(3.2 * b, 0.8 * b * b, 0.1 * b * b);
  // Luz de chuva: pisca sempre na chuva; no seco, pisca recarregando na freada.
  const recarga = gLong < -1.2 && kmh > 60;
  const acesa = (CLIMA.chuva > 0.3 || recarga) && Math.floor(r.relogio * 4) % 2 === 0;
  // Mais clara que o branco da tela: é o que o brilho da noite pega.
  if (acesa) r.luz.color.setRGB(7, 0.35, 0.2);
  else r.luz.color.setRGB(0.023, 0.002, 0.002);
  // Na chuva a luz acende o spray em volta (o vermelho que se vê de longe na TV).
  r.halo.opacity = acesa ? Math.min(1, CLIMA.chuva) * 0.6 : 0;
  if (r.espelho)
    espelharLuz(
      c,
      r.espelho,
      acesa && c.raiz.visible
        ? CLIMA.molhado.value * PERFIL_VISUAL.efeitos.reflexoDasLuzes * 0.8
        : 0,
    );
  // Faíscas só quando o assoalho raspa de verdade: o efeito solo cola o carro no chão e
  // ele bate no fundo das compressões (descida que vira subida, ondulação) ou mergulha
  // numa freada muito forte. Em reta lisa, nada.
  if (!c.raiz.visible || kmh < 180) return;
  const noFundo = Math.max(0, (compressao - 0.05) / 0.15);
  const mergulho = gLong < -3.5 && kmh > 250 ? 0.25 : 0;
  const chance = dt * 12 * Math.min(1, noFundo + mergulho) * (kmh / 300);
  if (chance <= 0) return;
  if (Math.random() > chance) return;
  const n = 2 + Math.floor(Math.random() * 6);
  direcao.set(kmh / 3.6, 0, 0).applyQuaternion(c.raiz.quaternion);
  for (let k = 0; k < n; k += 1) {
    ponto
      .set(
        r.assoalho.x0 + Math.random() * (r.assoalho.x1 - r.assoalho.x0),
        r.assoalho.y,
        (Math.random() - 0.5) * 0.7,
      )
      .applyMatrix4(c.raiz.matrixWorld);
    soltar(ponto.x, ponto.y, ponto.z, direcao.x, direcao.z);
  }
}

/** Alguma faísca ainda acesa: sem nenhuma, não há conta nem envio para a placa. */
let acesas = false;
/** As faíscas andam, caem e apagam (uma vez por quadro). */
export function animarFaiscas(dt: number) {
  if (!acesas) return;
  acesas = false;
  for (let i = 0; i < MAX; i += 1) {
    if (vida[i]! <= 0) {
      // Apagada: some de vez (bem embaixo do chão), nem a oclusão a enxerga.
      cores[i * 3] = cores[i * 3 + 1] = cores[i * 3 + 2] = 0;
      pos[i * 3 + 1] = -1e4;
      continue;
    }
    acesas = true;
    vida[i] = vida[i]! - dt;
    vel[i * 3 + 1] = vel[i * 3 + 1]! - 9.8 * dt;
    vel[i * 3] = vel[i * 3]! * (1 - dt * 2);
    vel[i * 3 + 2] = vel[i * 3 + 2]! * (1 - dt * 2);
    pos[i * 3] = pos[i * 3]! + vel[i * 3]! * dt;
    pos[i * 3 + 1] = pos[i * 3 + 1]! + vel[i * 3 + 1]! * dt;
    if (pos[i * 3 + 1]! < piso[i]!) {
      // Bate no asfalto e quica baixo.
      pos[i * 3 + 1] = piso[i]!;
      vel[i * 3 + 1] = Math.abs(vel[i * 3 + 1]!) * 0.3;
    }
    pos[i * 3 + 2] = pos[i * 3 + 2]! + vel[i * 3 + 2]! * dt;
    const f = Math.min(1, vida[i]! * 4);
    cores[i * 3] = 1.0 * f;
    cores[i * 3 + 1] = (0.55 + f * 0.3) * f;
    cores[i * 3 + 2] = 0.18 * f;
  }
  geo.attributes.position!.needsUpdate = true;
  geo.attributes.color!.needsUpdate = true;
}
