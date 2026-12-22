// 1ª pessoa: Céu, sol, luz do céu e reflexos.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { CHUVA, ID, dados, hora, q } from './contexto';
import { cena, leve, renderer } from './cena';
import { QUALIDADE } from './qualidade';
import { ceuDeFoto } from './ativos3d';
import { CLIMA } from './clima';

const FLORESTA = dados.marca === 'floresta';

// ---------- céu de foto (HDR CC0): 5 climas ----------
/**
 * Medidas de cada céu (tiradas do HDR original na conversão): onde está o sol (posição
 * na imagem, 0–1, e elevação em graus), a cor do horizonte (para a névoa) e a escala que
 * deixa o céu com o mesmo brilho médio. Mais o acerto de luz e cor de cada clima.
 */
export type CeuDeFoto = 'sol' | 'nublado' | 'entardecer' | 'tempestade' | 'noite';
export const CEUS: Record<
  CeuDeFoto,
  {
    u: number;
    elevacao: number;
    escala: number;
    horizonte: [number, number, number];
    corDoSol: string;
    sol: number;
    ceu: number;
    exposicao: number;
  }
> = {
  sol: {
    u: 214.2 / 360,
    elevacao: 47.9,
    escala: 1.677,
    horizonte: [0.446, 0.48, 0.584],
    corDoSol: '#fff4e6',
    sol: 3.4,
    ceu: 0.25,
    exposicao: 1,
  },
  nublado: {
    u: 209.4 / 360,
    elevacao: 23.1,
    escala: 0.35,
    horizonte: [0.694, 0.741, 0.833],
    corDoSol: '#e9eef5',
    sol: 0.9,
    ceu: 0.55,
    exposicao: 1.1,
  },
  entardecer: {
    u: 217.6 / 360,
    elevacao: 6,
    escala: 0.339,
    horizonte: [4.445, 2.759, 1.608],
    corDoSol: '#ffb070',
    sol: 2.4,
    ceu: 0.3,
    exposicao: 1,
  },
  tempestade: {
    u: 215.3 / 360,
    elevacao: 9,
    escala: 0.151,
    horizonte: [0.942, 0.8, 0.817],
    corDoSol: '#c9d2e0',
    sol: 0.35,
    ceu: 0.45,
    exposicao: 1.15,
  },
  noite: {
    u: 200.8 / 360,
    elevacao: 50.4,
    escala: 0.061,
    horizonte: [1.59, 2.057, 2.055],
    corDoSol: '#c8d6ff',
    sol: 0.25,
    ceu: 0.5,
    exposicao: 1,
  },
};
/** O céu desta corrida: pelo clima e pela hora; sem chuva, cada pista tem o seu (sorteio fixo). */
export const CEU: CeuDeFoto = (() => {
  const pedido = q.get('ceu');
  if (pedido && pedido in CEUS) return pedido as CeuDeFoto;
  if (CHUVA) return 'tempestade';
  if (hora === 'noite') return 'noite';
  if (hora === 'entardecer') return 'entardecer';
  let h = 3;
  for (const c of ID) h = (h * 37 + c.charCodeAt(0)) % 1009;
  return FLORESTA || h % 10 < 3 ? 'nublado' : 'sol';
})();
const FOTO = QUALIDADE.fotos ? CEUS[CEU] : null;

// ---------- céu, sol e reflexos ----------
export const NOITE0 = hora === 'noite';
export const elevacao = FOTO
  ? FOTO.elevacao
  : hora === 'entardecer'
    ? 6
    : hora === 'noite'
      ? -8
      : CHUVA
        ? 30
        : 38;
export const azimute = 215;
export const solDir = FOTO
  ? (() => {
      // Mesma conta do three para o fundo equiretangular: u = atan2(z, x) / 2π + 0,5.
      const fi = (FOTO.u - 0.5) * Math.PI * 2;
      const e = THREE.MathUtils.degToRad(FOTO.elevacao);
      return new THREE.Vector3(Math.cos(fi) * Math.cos(e), Math.sin(e), Math.sin(fi) * Math.cos(e));
    })()
  : new THREE.Vector3().setFromSphericalCoords(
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
  return { cobertura: 0.22 + acaso * 0.28, densidade: 0.35 + acaso * 0.2, altura: 0.5, inicio: h };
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
/** O céu anda devagar (as nuvens se mexem) e fecha quando a tempestade chega (clima.ts). */
export function animarCeu(decorrido: number, _dt = 0) {
  ceu.material.uniforms.time!.value = NUVENS.inicio + decorrido;
  if (CHUVA || !CLIMA.podeMudar) return;
  const n = CLIMA.nublado;
  ceu.material.uniforms.cloudCoverage!.value = NUVENS.cobertura + (0.9 - NUVENS.cobertura) * n;
  ceu.material.uniforms.turbidity!.value = 4.5 + 13 * n;
  const nevoa = cena.fog as THREE.FogExp2;
  nevoa.density = NEVOA_SECA + (0.0032 - NEVOA_SECA) * n;
  nevoa.color.copy(HORIZONTE).lerp(HORIZONTE_DA_CHUVA, n);
  ATMOSFERA.sol = 1 - 0.85 * n;
  ATMOSFERA.ceu = 1 + 1.2 * n;
  if (ceuDaChuva) (ceuDaChuva.material as THREE.MeshBasicMaterial).opacity = n;
  if (ceuDaChuva) ceuDaChuva.visible = n > 0.001;
  ATMOSFERA.exposicao = (FOTO?.exposicao ?? 1) + (CEUS.tempestade.exposicao - 1) * n;
}
export const ceu = montarCeu();
ceu.renderOrder = -100; // primeiro: o chão não grava profundidade
cena.add(ceu);
export const HORIZONTE = FOTO
  ? new THREE.Color().setRGB(
      ...(FOTO.horizonte.map((c) => Math.min(1, c * FOTO.escala * 0.75)) as [
        number,
        number,
        number,
      ]),
    )
  : new THREE.Color(
      NOITE0 ? '#0c1220' : CHUVA ? '#9aa3ab' : hora === 'entardecer' ? '#e0b08a' : '#b4cce6',
    );
const NEVOA_SECA = hora === 'entardecer' ? 0.0014 : 0.0011;
cena.fog = new THREE.FogExp2(HORIZONTE.clone(), CHUVA ? 0.0032 : NEVOA_SECA);
// A cor do ar quando a tempestade chega no meio da corrida.
const HORIZONTE_DA_CHUVA = QUALIDADE.fotos
  ? new THREE.Color().setRGB(
      ...(CEUS.tempestade.horizonte.map((c) => c * CEUS.tempestade.escala * 0.75) as [
        number,
        number,
        number,
      ]),
    )
  : new THREE.Color('#9aa3ab');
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
  const forcaDoSol = NOITE0 ? 0 : hora === 'entardecer' ? 0.45 : CHUVA ? 0.05 : 0.2;
  // Floresta (Spa) e chuva: névoa baixa entre as árvores.
  const nevoaBaixa = FLORESTA ? 0.5 : CHUVA ? 0.15 : 0.1;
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
/** Luz de base do céu (o motor tira um pouco no túnel e a chuva muda). */
export const ATMOSFERA = {
  env: cena.environmentIntensity,
  exposicao: FOTO?.exposicao ?? 1,
  ceuDeFoto: false,
  /** Quanto do sol e da luz do céu passam (a tempestade apaga o sol e clareia o céu). */
  sol: 1,
  ceu: 1,
};
// Tempestade que pode chegar: o céu de chuva fica pronto numa esfera por cima do céu de
// agora e aparece aos poucos (a opacidade segue o céu fechando).
let ceuDaChuva: THREE.Mesh | null = null;
if (!CHUVA && CLIMA.podeMudar && QUALIDADE.fotos) {
  void ceuDeFoto('tempestade').then(([fundo]) => {
    if (!fundo) return;
    fundo.mapping = THREE.UVMapping;
    const esfera = new THREE.Mesh(
      new THREE.SphereGeometry(8000, 48, 24),
      new THREE.MeshBasicMaterial({
        map: fundo,
        side: THREE.BackSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      }),
    );
    // A esfera do three começa o "u" no -x e gira ao contrário do fundo equiretangular.
    esfera.scale.x = -1;
    esfera.rotation.y = Math.PI / 2;
    esfera.renderOrder = -99;
    esfera.visible = false;
    esfera.onBeforeRender = (_r, _c, cam) => esfera.position.copy(cam.position);
    cena.add(esfera);
    ceuDaChuva = esfera;
  });
}
// Céu de foto: troca o fundo e os reflexos quando o arquivo chega (a corrida já está rodando).
if (FOTO) {
  void ceuDeFoto(CEU).then(([fundo, luz]) => {
    if (fundo) {
      cena.background = fundo;
      cena.backgroundIntensity = 1;
      ceu.visible = false;
      ATMOSFERA.ceuDeFoto = true;
    }
    if (luz) {
      const gerador = new THREE.PMREMGenerator(renderer);
      const anterior = cena.environment;
      cena.environment = gerador.fromEquirectangular(luz).texture;
      anterior?.dispose();
      gerador.dispose();
      luz.dispose();
      ATMOSFERA.env = Number(q.get('env') ?? String(FOTO.escala * 0.4));
    }
  });
}
// De noite o sol fica abaixo do horizonte: a luz forte vem dos refletores, de cima (antes vinha de baixo do chão).
export const NOITE = hora === 'noite';
export const luzDir = NOITE ? new THREE.Vector3(0.25, 1, 0.15).normalize() : solDir.clone();
export const sol = new THREE.DirectionalLight(
  FOTO && !NOITE
    ? FOTO.corDoSol
    : NOITE
      ? '#fff6e8'
      : hora === 'entardecer'
        ? '#ffb27a'
        : '#fff4e2',
  FOTO && !NOITE ? FOTO.sol : NOITE ? 1.6 : hora === 'entardecer' ? 2.2 : CHUVA ? 0.9 : 3.2,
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
  FOTO && !NOITE ? FOTO.ceu : NOITE ? 0.9 : CHUVA ? 0.9 : 0.35,
);
cena.add(ceuLuz);
export const LUZ_BASE = { sol: sol.intensity, ceu: ceuLuz.intensity, env: 0 };
