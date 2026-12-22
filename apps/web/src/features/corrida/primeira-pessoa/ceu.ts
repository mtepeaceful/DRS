// 1ª pessoa: Céu, sol, luz do céu e reflexos.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { CHUVA, hora, q } from './contexto';
import { cena, leve, renderer } from './cena';
import { QUALIDADE } from './qualidade';
import { ceuDeFoto } from './ativos3d';
import { CLIMA } from './clima';
import { AMBIENTE } from './ambiente';
import { descartar } from './limpeza';
import { prepararLuzDoCeu } from './luz-do-ceu';
import { PERFIL_VISUAL } from './perfil-da-pista';
import type { CeuDeFoto } from './perfil';

const PERFIL = PERFIL_VISUAL.atmosfera;

// ---------- céu de foto (HDR CC0): 5 climas ----------
/**
 * Medidas de cada céu (tiradas do HDR original na conversão): onde está o sol (posição
 * na imagem, 0–1, e elevação em graus), a cor do céu logo acima do horizonte como ela
 * aparece no fundo (a névoa termina nela) e a escala que iguala o HDR ao fundo. Mais a luz do
 * sol, a de preenchimento e a exposição de cada clima.
 */
export type { CeuDeFoto };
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
    horizonte: [0.63, 0.67, 0.79],
    corDoSol: '#fff4e6',
    sol: 4.6,
    ceu: 0.35,
    exposicao: 0.9,
  },
  nublado: {
    u: 209.4 / 360,
    elevacao: 23.1,
    escala: 0.35,
    horizonte: [0.26, 0.28, 0.32],
    corDoSol: '#e9eef5',
    sol: 0.7,
    ceu: 1.7,
    exposicao: 1.25,
  },
  entardecer: {
    u: 217.6 / 360,
    elevacao: 6,
    escala: 0.339,
    horizonte: [0.4, 0.35, 0.36],
    corDoSol: '#ffb070',
    sol: 2.4,
    ceu: 0.85,
    exposicao: 1.2,
  },
  tempestade: {
    u: 215.3 / 360,
    elevacao: 9,
    escala: 0.151,
    horizonte: [0.1, 0.105, 0.125],
    corDoSol: '#c9d2e0',
    sol: 0.3,
    ceu: 2,
    exposicao: 1.25,
  },
  noite: {
    u: 200.8 / 360,
    elevacao: 50.4,
    escala: 0.061,
    horizonte: [0.05, 0.055, 0.053],
    corDoSol: '#c8d6ff',
    sol: 0.25,
    ceu: 0.5,
    exposicao: 1,
  },
};
/** O céu desta corrida (perfil/atmosfera.ts; ?ceu= força um). */
export const CEU = PERFIL.ceu;
const FOTO = QUALIDADE.fotos ? CEUS[CEU] : null;
const CEU_DA_CHUVA = CEUS[PERFIL.ceuDaChuva];
/** Giro do céu (e do sol dele) em volta da pista, em radianos. */
const GIRO = THREE.MathUtils.degToRad(PERFIL.giroDoCeu);
/** Quanto o céu de foto brilha: o de chuva é uma foto de dia, à noite ele apaga. */
const BRILHO = CHUVA ? PERFIL.tempestade.brilho : 1;

// ---------- céu, sol e reflexos ----------
export const NOITE0 = hora === 'noite';
export const elevacao = FOTO ? FOTO.elevacao : PERFIL.sol.elevacao;
export const { azimute } = PERFIL.sol;
export const solDir = FOTO
  ? (() => {
      // Mesma conta do three para o fundo equiretangular: u = atan2(z, x) / 2π + 0,5.
      const fi = (FOTO.u - 0.5) * Math.PI * 2 - GIRO;
      const e = THREE.MathUtils.degToRad(FOTO.elevacao);
      return new THREE.Vector3(Math.cos(fi) * Math.cos(e), Math.sin(e), Math.sin(fi) * Math.cos(e));
    })()
  : new THREE.Vector3().setFromSphericalCoords(
      1,
      THREE.MathUtils.degToRad(90 - elevacao),
      THREE.MathUtils.degToRad(azimute),
    );
const NUVENS = PERFIL.nuvens;
/**
 * O céu gerado não sabe fechar: com o ar carregado, o clarão em volta do sol passava de 10
 * vezes o branco e estourava a pista molhada. `fechado` (0 a 1) cobre tudo com nuvem cinza, que
 * termina no horizonte na cor da névoa da chuva.
 */
const CEU_FECHADO = `
  float ondas = fbm( direction.xz / ( max( direction.y, 0.0 ) + 0.25 ) * 1.5 + time * 0.002, time * 0.01 );
  vec3 cinza = corFechada * mix( 1.0, 0.6, smoothstep( 0.0, 0.6, direction.y ) ) * ( 1.0 + 0.22 * ondas );
  texColor = mix( texColor, cinza, fechado );
  gl_FragColor = vec4( texColor, 1.0 );`;
export function montarCeu() {
  const ceu = new Sky();
  ceu.material.fragmentShader = ceu.material.fragmentShader
    .replace(
      'uniform float time;',
      'uniform float time; uniform float fechado; uniform vec3 corFechada;',
    )
    .replace('gl_FragColor = vec4( texColor, 1.0 );', CEU_FECHADO);
  ceu.material.uniforms.fechado = { value: CHUVA ? 1 : 0 };
  ceu.material.uniforms.corFechada = {
    value: new THREE.Color(PERFIL.nevoa.corNaChuva).multiply(new THREE.Color(PERFIL.nevoa.tom)),
  };
  ceu.scale.setScalar(9000);
  const u = ceu.material.uniforms;
  u.turbidity!.value = PERFIL.ar.turbidez;
  u.rayleigh!.value = PERFIL.ar.rayleigh;
  u.mieCoefficient!.value = PERFIL.ar.mie;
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
  ceu.material.uniforms.fechado!.value = n;
  const nevoa = cena.fog as THREE.FogExp2;
  nevoa.density = NEVOA_SECA + (PERFIL.nevoa.densidadeNaChuva - NEVOA_SECA) * n;
  nevoa.color.copy(HORIZONTE).lerp(HORIZONTE_DA_CHUVA, n);
  // A luz vai até a mesma da corrida que já começa com chuva.
  ATMOSFERA.sol = 1 + (NA_CHUVA.sol / LUZ_BASE.sol - 1) * n;
  ATMOSFERA.ceu = 1 + (NA_CHUVA.ceu / LUZ_BASE.ceu - 1) * n;
  ATMOSFERA.exposicao = EXPOSICAO_SECA + (NA_CHUVA.exposicao - EXPOSICAO_SECA) * n;
  if (ceuDaChuva) {
    (ceuDaChuva.material as THREE.MeshBasicMaterial).opacity = n;
    ceuDaChuva.visible = n > 0.001;
  }
  misturarReflexos(n);
}
export const ceu = montarCeu();
ceu.renderOrder = -100; // primeiro: o chão não grava profundidade
cena.add(ceu);
/** A cor do ar no horizonte: a da foto (a névoa some dentro do céu) ou a do perfil. */
function corDoAr(foto: (typeof CEUS)[CeuDeFoto] | null, brilhoDele: number, cor: string) {
  const c = foto
    ? new THREE.Color().setRGB(...foto.horizonte).multiplyScalar(brilhoDele)
    : new THREE.Color(cor);
  return c.multiply(new THREE.Color(PERFIL.nevoa.tom));
}
export const HORIZONTE = corDoAr(FOTO, BRILHO, PERFIL.nevoa.cor);
const NEVOA_SECA = PERFIL.nevoa.densidade;
cena.fog = new THREE.FogExp2(HORIZONTE.clone(), CHUVA ? PERFIL.nevoa.densidadeNaChuva : NEVOA_SECA);
// A cor do ar quando a tempestade chega no meio da corrida.
const HORIZONTE_DA_CHUVA = corDoAr(
  QUALIDADE.fotos ? CEU_DA_CHUVA : null,
  PERFIL.tempestade.brilho,
  PERFIL.nevoa.corNaChuva,
);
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
  const corDoSol = new THREE.Color(PERFIL.nevoa.corDoSol);
  const { forcaDoSol, baixa: nevoaBaixa } = PERFIL.nevoa;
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

let reflexos: THREE.WebGLRenderTarget;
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
  reflexos = AMBIENTE.guardar(gerador.fromScene(sala, 0, 1, 10000));
  gerador.dispose();
  descartar(sala);
  cena.environment = reflexos.texture;
  cena.environmentIntensity = Number(q.get('env') ?? PERFIL.reflexos * PERFIL.ajuste.reflexos);
}
/** À noite quem ilumina são os refletores, iguais na chuva: a câmera não abre mais. */
const exposicaoDe = (foto: typeof FOTO) =>
  (NOITE0 ? 1 : (foto?.exposicao ?? 1)) * PERFIL.ajuste.exposicao;
const EXPOSICAO_SECA = exposicaoDe(FOTO);
/** Luz de base do céu (o motor tira um pouco no túnel e a chuva muda). */
export const ATMOSFERA = {
  env: cena.environmentIntensity,
  exposicao: EXPOSICAO_SECA,
  ceuDeFoto: false,
  /** Quanto do sol e da luz do céu passam (a tempestade apaga o sol e clareia o céu). */
  sol: 1,
  ceu: 1,
};
/** O HDR de um céu vira reflexo e luz de preenchimento (sem o disco do sol). */
function reflexoDaFoto(gerador: THREE.PMREMGenerator, luz: THREE.Texture, foto: typeof FOTO) {
  const { data, width, height } = luz.image as { data: Uint16Array; width: number; height: number };
  const cor = new THREE.Color(foto!.corDoSol);
  const noChao = (foto!.sol * Math.sin(THREE.MathUtils.degToRad(foto!.elevacao))) / Math.PI;
  prepararLuzDoCeu(data, width, height, {
    escala: foto!.escala,
    teto: TETO_DO_CEU,
    solNoChao: [cor.r * noChao, cor.g * noChao, cor.b * noChao],
  });
  luz.needsUpdate = true;
  return AMBIENTE.guardar(gerador.fromEquirectangular(luz));
}
/** O ponto mais claro do céu nos reflexos (1 = branco); acima disto é o sol. */
const TETO_DO_CEU = 1.5;
/** Com a escala da foto, o céu ilumina e reflete com o mesmo brilho que tem no fundo. */
const reflexoDe = (foto: typeof FOTO, brilhoDele: number) =>
  Number(q.get('env') ?? foto!.escala * brilhoDele * PERFIL.ajuste.reflexos);

// Tempestade que pode chegar: o céu de chuva fica pronto numa esfera por cima do céu de
// agora e aparece aos poucos (a opacidade segue o céu fechando). Os reflexos vão junto.
let ceuDaChuva: THREE.Mesh | null = null;
/** Os reflexos do seco, os da chuva e a mistura dos dois, que é a que a cena usa. */
interface MisturaDeReflexos {
  seco: THREE.WebGLRenderTarget;
  chuva: THREE.WebGLRenderTarget;
  agora: THREE.WebGLRenderTarget;
  /** Desenha as seis faces do cubo, por dentro desta caixa. */
  olho: THREE.CubeCamera;
  caixa: THREE.Mesh;
  nivel: THREE.IUniform<number>;
  parte: THREE.IUniform<number>;
}
let mistura: MisturaDeReflexos | null = null;
/** Em quantos passos os reflexos trocam (um a cada meio segundo). */
const PASSOS_DA_MISTURA = 24;
let passoDaMistura = 0;
/** O nível do cubo que falta misturar neste passo (Infinity = pronto). */
let nivelQueFalta = Infinity;
function misturarReflexos(n: number) {
  const passo = Math.round(n * PASSOS_DA_MISTURA);
  if (!mistura) return;
  const { agora, olho, caixa, nivel, parte } = mistura;
  const niveis = agora.texture.mipmaps!.length;
  if (passo !== passoDaMistura && nivelQueFalta >= niveis) {
    passoDaMistura = passo;
    parte.value = passo / PASSOS_DA_MISTURA;
    // Com o céu do seco inteiro, a cena usa o reflexo dele sem mistura nenhuma.
    if (passo) nivelQueFalta = 0;
    else cena.environment = mistura.seco.texture;
  }
  if (nivelQueFalta >= niveis) return;
  // O reflexo é um cubo com um nível para cada aspereza: um nível por quadro (6 desenhos
  // pequenos), em vez de todos de uma vez no mesmo quadro.
  const k = nivelQueFalta;
  nivelQueFalta += 1;
  nivel.value = k;
  olho.activeMipmapLevel = k;
  agora.viewport.set(0, 0, agora.width >> k, agora.height >> k);
  olho.update(renderer, caixa as unknown as THREE.Scene);
  agora.viewport.set(0, 0, agora.width, agora.height);
  // Só entra na cena com todos os níveis no lugar.
  if (nivelQueFalta === niveis) cena.environment = agora.texture;
}
function prepararMistura(gerador: THREE.PMREMGenerator, luz: THREE.Texture) {
  const seco = reflexos;
  const chuva = reflexoDaFoto(gerador, luz, CEU_DA_CHUVA);
  // O mesmo formato dos outros dois; o conteúdo entra no primeiro passo da mistura.
  const agora = AMBIENTE.guardar(gerador.fromEquirectangular(luz)) as THREE.WebGLCubeRenderTarget;
  const nivel = { value: 0 };
  const parte = { value: 0 };
  const material = AMBIENTE.guardar(
    new THREE.ShaderMaterial({
      uniforms: {
        seco: { value: seco.texture },
        chuva: { value: chuva.texture },
        parte,
        nivel,
        // A cena multiplica tudo pela escala do seco: a chuva entra já na medida dela.
        ganho: {
          value: reflexoDe(CEU_DA_CHUVA, PERFIL.tempestade.brilho) / reflexoDe(FOTO, BRILHO),
        },
      },
      vertexShader:
        'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform samplerCube seco; uniform samplerCube chuva; uniform float parte; uniform float nivel; uniform float ganho; varying vec3 vDir;
      void main(){ gl_FragColor = vec4(mix(textureLod(seco, vDir, nivel).rgb, textureLod(chuva, vDir, nivel).rgb * ganho, parte), 1.0); }`,
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const caixa = new THREE.Mesh(AMBIENTE.guardar(new THREE.BoxGeometry(5, 5, 5)), material);
  mistura = { seco, chuva, agora, parte, nivel, caixa, olho: new THREE.CubeCamera(1, 10, agora) };
}

// Céu de foto: troca o fundo e os reflexos quando o arquivo chega (a corrida já está rodando).
if (FOTO) {
  const vemChuva = !CHUVA && CLIMA.podeMudar;
  void Promise.all([ceuDeFoto(CEU), vemChuva ? ceuDeFoto(PERFIL.ceuDaChuva) : null]).then(
    ([[fundo, luz], daChuva]) => {
      const [fundoDaChuva, luzDaChuva] = daChuva ?? [null, null];
      // A pista foi embora enquanto o arquivo baixava.
      if (AMBIENTE.limpo) {
        luz?.dispose();
        luzDaChuva?.dispose();
        return;
      }
      if (fundo) {
        cena.background = fundo;
        cena.backgroundIntensity = BRILHO;
        cena.backgroundRotation.y = GIRO;
        ceu.visible = false;
        ATMOSFERA.ceuDeFoto = true;
      }
      if (fundoDaChuva) porCeuDaChuva(fundoDaChuva);
      if (luz) {
        const gerador = new THREE.PMREMGenerator(renderer);
        const nova = reflexoDaFoto(gerador, luz, FOTO);
        cena.environment = nova.texture;
        cena.environmentRotation.y = GIRO;
        AMBIENTE.soltar(reflexos);
        reflexos = nova;
        ATMOSFERA.env = reflexoDe(FOTO, BRILHO);
        if (luzDaChuva) prepararMistura(gerador, luzDaChuva);
        gerador.dispose();
      }
      luz?.dispose();
      luzDaChuva?.dispose();
    },
  );
}
function porCeuDaChuva(fundo: THREE.Texture) {
  fundo.mapping = THREE.UVMapping;
  const esfera = new THREE.Mesh(
    new THREE.SphereGeometry(8000, 48, 24),
    new THREE.MeshBasicMaterial({
      map: fundo,
      color: new THREE.Color().setScalar(PERFIL.tempestade.brilho),
      side: THREE.BackSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    }),
  );
  // A esfera do three gira ao contrário do fundo equiretangular e começa do lado oposto:
  // assim o clarão da tempestade fica onde está quando a corrida já larga na chuva.
  esfera.scale.x = -1;
  esfera.rotation.y = Math.PI + GIRO;
  esfera.renderOrder = -99;
  esfera.visible = false;
  esfera.onBeforeRender = (_r, _c, cam) => esfera.position.copy(cam.position);
  cena.add(esfera);
  ceuDaChuva = esfera;
}
// Níveis sem foto: de noite o céu gerado fica preto. Um degradê do brilho da cidade no
// horizonte até o azul-escuro do alto, na cor da névoa.
if (!FOTO && hora === 'noite') {
  const tela = document.createElement('canvas');
  tela.width = 4;
  tela.height = 256;
  const g = tela.getContext('2d')!;
  const degrade = g.createLinearGradient(0, 0, 0, 128);
  degrade.addColorStop(0, '#03050b');
  degrade.addColorStop(0.6, '#070b16');
  degrade.addColorStop(0.9, '#0f1628');
  degrade.addColorStop(1, `#${HORIZONTE.getHexString()}`);
  g.fillStyle = degrade;
  g.fillRect(0, 0, 4, 256);
  const fundo = new THREE.CanvasTexture(tela);
  fundo.colorSpace = THREE.SRGBColorSpace;
  fundo.mapping = THREE.EquirectangularReflectionMapping;
  cena.background = AMBIENTE.guardar(fundo);
  ceu.visible = false;
}
// De noite o sol fica abaixo do horizonte: a luz forte vem dos refletores, de cima (antes vinha de baixo do chão).
export const NOITE = hora === 'noite';
export const luzDir = NOITE ? new THREE.Vector3(0.25, 1, 0.15).normalize() : solDir.clone();
/** Sem céu de foto, na chuva: pouco sol (senão a pista molhada brilha) e muita luz do céu. */
const GERADO_NA_CHUVA = { sol: 0.35, ceu: 1.5 };
export const sol = new THREE.DirectionalLight(
  FOTO && !NOITE
    ? FOTO.corDoSol
    : NOITE
      ? '#fff6e8'
      : hora === 'entardecer'
        ? '#ffb27a'
        : '#fff4e2',
  FOTO && !NOITE
    ? FOTO.sol
    : NOITE
      ? 1.6
      : CHUVA
        ? GERADO_NA_CHUVA.sol
        : hora === 'entardecer'
          ? 2.2
          : 3.2,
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
  FOTO && !NOITE ? FOTO.ceu : NOITE ? 0.9 : CHUVA ? GERADO_NA_CHUVA.ceu : 0.55,
);
cena.add(ceuLuz);
const { ajuste, tempestade } = PERFIL;
sol.intensity *= ajuste.sol * (CHUVA ? tempestade.sol : 1);
ceuLuz.intensity *= ajuste.ceu * (CHUVA ? tempestade.ceu : 1);
export const LUZ_BASE = { sol: sol.intensity, ceu: ceuLuz.intensity, env: 0 };
/** A luz com a tempestade fechada: a mesma de quem larga na chuva. À noite, os refletores ficam. */
const NA_CHUVA = {
  sol:
    (NOITE ? 1.6 : QUALIDADE.fotos ? CEU_DA_CHUVA.sol : GERADO_NA_CHUVA.sol) *
    ajuste.sol *
    tempestade.sol,
  ceu:
    (NOITE ? 0.9 : QUALIDADE.fotos ? CEU_DA_CHUVA.ceu : GERADO_NA_CHUVA.ceu) *
    ajuste.ceu *
    tempestade.ceu,
  exposicao: exposicaoDe(QUALIDADE.fotos ? CEU_DA_CHUVA : null),
};
