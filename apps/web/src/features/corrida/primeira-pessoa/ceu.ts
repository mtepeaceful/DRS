// 1ª pessoa: Céu, sol, luz do céu e reflexos.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { CHUVA, hora, q } from './contexto';
import { cena, leve, renderer } from './cena';

// ---------- céu, sol e reflexos ----------
export const NOITE0 = hora === 'noite';
export const elevacao = hora === 'entardecer' ? 6 : hora === 'noite' ? -8 : CHUVA ? 30 : 38;
export const azimute = 215;
export const solDir = new THREE.Vector3().setFromSphericalCoords(
  1,
  THREE.MathUtils.degToRad(90 - elevacao),
  THREE.MathUtils.degToRad(azimute),
);
export function montarCeu() {
  const ceu = new Sky();
  ceu.scale.setScalar(9000);
  const u = ceu.material.uniforms;
  u.turbidity!.value = CHUVA ? 18 : hora === 'entardecer' ? 8 : 4.5;
  u.rayleigh!.value = CHUVA ? 0.6 : hora === 'entardecer' ? 2.6 : 1.6;
  u.mieCoefficient!.value = CHUVA ? 0.03 : 0.005;
  u.mieDirectionalG!.value = 0.8;
  u.sunPosition!.value.copy(solDir);
  return ceu;
}
export const ceu = montarCeu();
ceu.renderOrder = -100; // primeiro: o chão não grava profundidade
cena.add(ceu);
export const HORIZONTE = new THREE.Color(
  NOITE0 ? '#0c1220' : CHUVA ? '#9aa3ab' : hora === 'entardecer' ? '#e0b08a' : '#bcd0e4',
);
cena.fog = new THREE.FogExp2(HORIZONTE, CHUVA ? 0.0042 : hora === 'entardecer' ? 0.0011 : 0.00085);

{
  // Reflexos: o próprio céu + um chão verde-acinzentado, uma vez só.
  const sala = new THREE.Scene();
  sala.add(montarCeu());
  const chao = new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#4d5a45', side: THREE.BackSide }),
  );
  sala.add(chao);
  const gerador = new THREE.PMREMGenerator(renderer);
  cena.environment = gerador.fromScene(sala, 0, 1, 10000).texture;
  cena.environmentIntensity = Number(q.get('env') ?? (NOITE0 ? '0.12' : '0.3'));
}
// De noite o sol fica abaixo do horizonte: a luz forte vem dos refletores, de cima (antes vinha de baixo do chão).
export const NOITE = hora === 'noite';
export const luzDir = NOITE ? new THREE.Vector3(0.25, 1, 0.15).normalize() : solDir.clone();
export const sol = new THREE.DirectionalLight(
  NOITE ? '#fff6e8' : hora === 'entardecer' ? '#ffb27a' : '#fff4e2',
  NOITE ? 1.6 : hora === 'entardecer' ? 2.2 : CHUVA ? 0.9 : 3.2,
);
sol.castShadow = true;
sol.shadow.mapSize.set(leve ? 1024 : 2048, leve ? 1024 : 2048);
sol.shadow.camera.left = sol.shadow.camera.bottom = -22;
sol.shadow.camera.right = sol.shadow.camera.top = 22;
sol.shadow.camera.near = 1;
sol.shadow.camera.far = 300;
sol.shadow.bias = -0.0003;
sol.shadow.normalBias = 0.02;
cena.add(sol, sol.target);
export const ceuLuz = new THREE.HemisphereLight(
  NOITE ? '#8fa3c8' : hora === 'entardecer' ? '#ffd2b0' : '#c9dcf5',
  NOITE ? '#2a2a30' : '#3b4a30',
  NOITE ? 0.9 : CHUVA ? 0.9 : 0.35,
);
cena.add(ceuLuz);
export const LUZ_BASE = { sol: sol.intensity, ceu: ceuLuz.intensity, env: 0 };
