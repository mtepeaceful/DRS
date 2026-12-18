// 1ª pessoa: Céu, sol, luz do céu e reflexos.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { CHUVA, ID, dados, hora, q } from './contexto';
import { cena, leve, renderer } from './cena';
import { QUALIDADE } from './qualidade';

const FLORESTA = dados.marca === 'floresta';

// ---------- céu, sol e reflexos ----------
export const NOITE0 = hora === 'noite';
export const elevacao = hora === 'entardecer' ? 6 : hora === 'noite' ? -8 : CHUVA ? 30 : 38;
export const azimute = 215;
export const solDir = new THREE.Vector3().setFromSphericalCoords(
  1,
  THREE.MathUtils.degToRad(90 - elevacao),
  THREE.MathUtils.degToRad(azimute),
);
// Nuvens por pista: o mesmo céu sempre que voltar à pista (sorteio pelo nome dela).
const NUVENS = (() => {
  let h = 7;
  for (const c of ID) h = (h * 31 + c.charCodeAt(0)) % 9973;
  const acaso = (h % 1000) / 1000;
  if (CHUVA) return { cobertura: 0.85, densidade: 0.75, altura: 0.35, inicio: h };
  if (hora === 'noite') return { cobertura: 0.25, densidade: 0.2, altura: 0.6, inicio: h };
  if (hora === 'entardecer')
    return { cobertura: 0.35 + acaso * 0.2, densidade: 0.45, altura: 0.55, inicio: h };
  return { cobertura: 0.18 + acaso * 0.3, densidade: 0.35 + acaso * 0.2, altura: 0.5, inicio: h };
})();
export function montarCeu() {
  const ceu = new Sky();
  ceu.scale.setScalar(9000);
  const u = ceu.material.uniforms;
  u.turbidity!.value = CHUVA ? 18 : hora === 'entardecer' ? 8 : 4.5;
  u.rayleigh!.value = CHUVA ? 0.6 : hora === 'entardecer' ? 2.6 : 1.6;
  u.mieCoefficient!.value = CHUVA ? 0.03 : 0.005;
  u.mieDirectionalG!.value = 0.8;
  u.sunPosition!.value.copy(solDir);
  // Nuvens de verdade (o céu do three.js já tem): quantas e onde mudam por pista e hora.
  u.cloudCoverage!.value = NUVENS.cobertura;
  u.cloudDensity!.value = NUVENS.densidade;
  u.cloudElevation!.value = NUVENS.altura;
  u.cloudScale!.value = 0.00018;
  u.cloudSpeed!.value = 0.00003;
  u.time!.value = NUVENS.inicio;
  return ceu;
}
/** O céu anda devagar (as nuvens se mexem). */
export function animarCeu(decorrido: number) {
  ceu.material.uniforms.time!.value = NUVENS.inicio + decorrido;
}
export const ceu = montarCeu();
ceu.renderOrder = -100; // primeiro: o chão não grava profundidade
cena.add(ceu);
export const HORIZONTE = new THREE.Color(
  NOITE0 ? '#0c1220' : CHUVA ? '#9aa3ab' : hora === 'entardecer' ? '#e0b08a' : '#b4cce6',
);
cena.fog = new THREE.FogExp2(HORIZONTE, CHUVA ? 0.0042 : hora === 'entardecer' ? 0.0011 : 0.00085);
if (QUALIDADE.atmosfera) arComProfundidade();

/**
 * Ar com profundidade: a névoa de sempre, mais azulada longe, mais grossa perto do chão
 * e clareando na direção do sol (o brilho do sol no ar). Vale para todo material com névoa.
 */
function arComProfundidade() {
  const v = (x: THREE.Vector3 | THREE.Color) =>
    x instanceof THREE.Color
      ? `vec3(${x.r.toFixed(4)},${x.g.toFixed(4)},${x.b.toFixed(4)})`
      : `vec3(${x.x.toFixed(4)},${x.y.toFixed(4)},${x.z.toFixed(4)})`;
  const corDoSol = new THREE.Color(
    NOITE0 ? '#1a2236' : hora === 'entardecer' ? '#ffb57a' : CHUVA ? '#c4c8cc' : '#fff1d6',
  );
  const forcaDoSol = NOITE0 ? 0 : hora === 'entardecer' ? 0.9 : CHUVA ? 0.15 : 0.45;
  // Floresta (Spa) e chuva: névoa baixa entre as árvores.
  const nevoaBaixa = FLORESTA ? 1.0 : CHUVA ? 0.3 : 0.35;
  THREE.ShaderChunk.fog_pars_vertex =
    '#ifdef USE_FOG\n varying float vFogDepth;\n varying vec3 vFogDir;\n#endif';
  THREE.ShaderChunk.fog_vertex =
    '#ifdef USE_FOG\n vFogDepth = - mvPosition.z;\n vFogDir = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;\n#endif';
  THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogDir;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif`;
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  vec3 dirDoAr = normalize( vFogDir );
  float distDoAr = length( vFogDir );
  #ifdef FOG_EXP2
    // Mais grosso perto do chão: a altura média do raio até o ponto.
    float alturaDoAr = max( 0.0, cameraPosition.y + dirDoAr.y * distDoAr * 0.5 );
    float densidadeDoAr = fogDensity * ( 1.0 + ${nevoaBaixa.toFixed(2)} * exp( - alturaDoAr / 40.0 ) );
    float fogFactor = 1.0 - exp( - densidadeDoAr * densidadeDoAr * distDoAr * distDoAr );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  float viaSol = pow( max( dot( dirDoAr, ${v(solDir)} ), 0.0 ), 6.0 ) * ${forcaDoSol.toFixed(2)};
  vec3 corDoAr = mix( fogColor, ${v(corDoSol)}, viaSol );
  // Longe: puxa para o azul do céu (perspectiva aérea).
  corDoAr = mix( corDoAr, corDoAr * vec3( 0.86, 0.94, 1.08 ), smoothstep( 300.0, 2500.0, distDoAr ) * ${NOITE0 ? '0.0' : '1.0'} );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, corDoAr, fogFactor );
#endif`;
}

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
sol.shadow.mapSize.set(leve ? 1024 : 2048, leve ? 1024 : 2048); // luz.ts ajusta pelo nível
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
