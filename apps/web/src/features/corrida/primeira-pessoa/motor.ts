// 1ª pessoa: a corrida do 2D vista de dentro do carro, em 3D (three.js).
// Um arquivo só porque as partes dividem o mesmo estado (cena, pista, carros, relógio).
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { circuitoDaCorrida, velocidadeMedia } from '@drs/contracts';
import { tracadoEmMetros, perfilFisico } from './fisica';
import { alturaDaPista, campoDeAltura } from './relevo';
import { pistaDoCircuito, maximaNaVolta } from '../pista';
import { CENARIOS } from '../ao-vivo/cenario';
import lista from '../../garagem/arquivos-dos-modelos.json';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { materialRealista } from '../../garagem/materiais';
import {
  Classificacao,
  CorridaAoVivo,
  type CorridaAoVivoDTO,
  carroNaTela,
  carroParaCorrida,
  carrosOficiais,
  ESTRATEGIA_PADRAO,
  gridDeReserva,
  paraLargada,
  type ResultadoDaSessao,
  type VoltaDaCorrida,
  voltasDaCorrida,
} from '@drs/contracts';
import { gridDaPista, quadroDaCorrida, type QuadroDaCorrida } from '../ao-vivo/quadro';
import {
  boxDaEquipe,
  equipesNaOrdem,
  MEIA_DO_PIT,
  type ParadaNaTela,
  paradaNoRelogio,
} from '../ao-vivo/box';
import { posicaoNoRelogio, tempoEm, VAGAS_NO_GRID } from '../ao-vivo/relogio';
import { ANTES_DO_PIT_POP, CenaDoPitPop, DEPOIS_DO_PIT_POP } from '../ao-vivo/pitPop';
import { EquipeNoBox3D, type RodaNoBox } from './box3d';
import { fotoDoCarro, TEXTOS_DO_PIT_POP } from '../ao-vivo/pitPopNaTela';
import { carroDaEquipe } from '../../garagem/modelos';
import { coresDosCarros } from '../cores';
import { lerPonte } from './ponte';
import {
  CIRCUITOS_3D,
  escapeDeAsfaltoEm,
  type LadoDoMarco,
  larguraPorAmostra,
} from './circuitos3d';
import { criarOrbita } from './orbita';
import { aplicarTinta } from '../../garagem/tinta';
import { tintaDoCarro } from '../../garagem/sua-pintura';
import type { ModeloDoSite } from '../../garagem/modelos';
import './estilo.css';
// A corrida em 1ª pessoa (página própria: primeira-pessoa.html).
// Lê o mesmo traçado (pista.ts), o mesmo cenário (cenario.ts) e os mesmos
// carros .glb do site. Com ?de=corrida abre a corrida que estava na tela do 2D
// (fotoDaCorrida.ts); sem isso, monta uma corrida com pista, equipe e semente da URL.

const q = new URLSearchParams(location.search);
// Dentro da tela da corrida (iframe): o 3D lê o relógio e as voltas do 2D a cada quadro.
const DA_TELA = q.get('de') === 'tela' ? lerPonte() : null;
const FOTO = DA_TELA
  ? {
      corrida: DA_TELA.corrida,
      voltas: DA_TELA.voltas() as VoltaDaCorrida[],
      voce: DA_TELA.voce,
      relogio: DA_TELA.relogio(),
    }
  : null;
if (DA_TELA) document.body.classList.add('na-tela');
const ID = FOTO?.corrida.circuito ?? q.get('pista') ?? 'monza';
/** Índice do seu carro na corrida (0 na corrida montada aqui). */
const VOCE = FOTO?.voce ?? 0;
// Na tela da corrida começa na câmera livre (3ª pessoa, 360°): dá para ver a sua pintura.
let CAMERA = (q.get('camera') ?? (DA_TELA ? 'livre' : 'cockpit')) as
  'livre' | 'cockpit' | 'halo' | 'tcam' | 'chase' | 'cima';
const INGLES = q.get('lang') === 'en';
const NIVEL = (q.get('nivel') ?? 'medio') as 'leve' | 'medio';
const CHUVA = DA_TELA ? DA_TELA.chuva() : q.get('chuva') === '1';
const MEDIR = q.get('medir') === '1';

const pista = pistaDoCircuito(ID)!;
const circuito = circuitoDaCorrida(ID)!;
const dados = CENARIOS[ID] ?? { hora: 'dia', marca: 'campo', curvas: [] };
const hora = (q.get('hora') as typeof dados.hora | null) ?? dados.hora;
const media = velocidadeMedia(circuito, circuito.tempoDaVolta);
const maxima = maximaNaVolta(circuito, media);

// ---------- o traçado em metros (fisica.ts: o mesmo cálculo serve ao 2D) ----------
const COMPRIMENTO = (circuito.comprimento ?? 5) * 1000;
// O mesmo objeto que o 2D usa (pista.ts): uma pista só.
const TR = pista.tracado ?? tracadoEmMetros(pista.pontoEm, COMPRIMENTO);
const { N, PASSO, M, X, Z, TX, TZ, curvaLisa, LINHA_LISA } = TR;
const em = (a: ArrayLike<number>, i: number) => a[((i % N) + N) % N]!;
function suavizar(a: Float64Array, r: number, vezes = 1) {
  let atual = a;
  for (let k = 0; k < vezes; k += 1) {
    const nova = new Float64Array(N);
    for (let i = 0; i < N; i += 1) {
      let s = 0;
      for (let j = -r; j <= r; j += 1) s += em(atual, i + j);
      nova[i] = s / (2 * r + 1);
    }
    atual = nova;
  }
  return atual;
}
// Normal à esquerda: (tz, -tx) no plano xz visto de cima com y para cima.
const NX = (i: number) => em(TZ, i);
const NZ = (i: number) => -em(TX, i);
// Relevo (m) em cada amostra e a ponte de Suzuka.
const RELEVO_Q = q.get('relevo') !== '0';
const { Y: ALTURA, ponte: PONTE } = RELEVO_Q
  ? alturaDaPista(ID, N, PASSO, X, Z)
  : { Y: new Float64Array(N), ponte: null };
const naPonte = (i: number) =>
  PONTE !== null && Math.abs(((((i - PONTE.cima) % N) + N + N / 2) % N) - N / 2) < 60 / PASSO;
const CHAO = campoDeAltura(N, X, Z, ALTURA, naPonte);
const alturaEm = (s: number) => {
  const f = (((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO) / PASSO;
  const i = Math.floor(f);
  const t = f - i;
  return em(ALTURA, i) * (1 - t) + em(ALTURA, i + 1) * t;
};
// A física da volta: o 2D (distanciaNoTempo), o painel (km/h) e o 3D usam a mesma.
const PERFIL = perfilFisico(TR, circuito.tempoDaVolta, maxima ?? 330, ALTURA);
const PERFIL_ANTIGO = {
  distanciaNoTempo: pista.distanciaNoTempo,
  velocidadeNaVolta: pista.velocidadeNaVolta,
};
// (pista.ts já usa esta mesma física quando tem o traçado: aqui só vale para pista sem ele.)
if (q.get('fisica') !== 'antiga' && !pista.tracado) {
  (pista as { distanciaNoTempo: (f: number) => number }).distanciaNoTempo = PERFIL.distanciaNoTempo;
  (pista as { velocidadeNaVolta: (f: number, m: number, x?: number) => number }).velocidadeNaVolta =
    (f, m) => PERFIL.velocidadeNaVolta(f, m);
}
// Cada circuito com a largura dele (circuitos3d.ts); sem dados, 13 m na volta toda.
const REAL = CIRCUITOS_3D[ID] ?? null;
const MEIA_EM = larguraPorAmostra(REAL, N);
/** Meia largura do asfalto (m) na amostra i. */
const meia = (i: number) => em(MEIA_EM, i);
/** A meia largura típica da pista (para o que não depende do trecho). */
const MEIA = [...MEIA_EM].sort((a, b) => a - b)[Math.floor(N / 2)] ?? 6.5;
/** Meia largura no ponto s (m) da volta. */
const meiaEm = (s: number) =>
  meia(Math.floor((((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO) / PASSO));
/** Amostras onde a área de escape é asfalto pintado (no lugar da brita). */
const ESCAPE_ASFALTO = Uint8Array.from({ length: N }, (_, i) =>
  escapeDeAsfaltoEm(REAL, i / N) ? 1 : 0,
);

function noTracado(s: number, lado: number) {
  const f = (((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO) / PASSO;
  const i = Math.floor(f);
  const t = f - i;
  const x = em(X, i) * (1 - t) + em(X, i + 1) * t;
  const z = em(Z, i) * (1 - t) + em(Z, i + 1) * t;
  return new THREE.Vector3(x + NX(i) * lado, 0, z + NZ(i) * lado);
}
const linhaEm = (s: number) => {
  const f = (((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO) / PASSO;
  const i = Math.floor(f);
  const t = f - i;
  return em(LINHA_LISA, i) * (1 - t) + em(LINHA_LISA, i + 1) * t;
};
const fracaoDe = (s: number) => (((s / COMPRIMENTO) % 1) + 1) % 1;
const kmhEm = (s: number) => pista.velocidadeNaVolta(fracaoDe(s), media, maxima);
// ---------- v2: visual realista ----------

const ARQ2 = lista as Record<string, { leve: string; volante: string; completo: string }>;
const leve = NIVEL === 'leve';
const POS = q.get('pos') !== '0';

const renderer = new THREE.WebGLRenderer({
  preserveDrawingBuffer: q.get('gravar') === '1',
  antialias: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(leve ? Number(q.get('escala') ?? '0.75') : Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = Number(q.get('exp') ?? '1');
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const cena = new THREE.Scene();
let semente = 11;
const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;

// ---------- céu, sol e reflexos ----------
const NOITE0 = hora === 'noite';
const elevacao = hora === 'entardecer' ? 6 : hora === 'noite' ? -8 : CHUVA ? 30 : 38;
const azimute = 215;
const solDir = new THREE.Vector3().setFromSphericalCoords(
  1,
  THREE.MathUtils.degToRad(90 - elevacao),
  THREE.MathUtils.degToRad(azimute),
);
function montarCeu() {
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
const ceu = montarCeu();
ceu.renderOrder = -100; // primeiro: o chão não grava profundidade
cena.add(ceu);
const HORIZONTE = new THREE.Color(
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
const NOITE = hora === 'noite';
const luzDir = NOITE ? new THREE.Vector3(0.25, 1, 0.15).normalize() : solDir.clone();
const sol = new THREE.DirectionalLight(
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
const ceuLuz = new THREE.HemisphereLight(
  NOITE ? '#8fa3c8' : hora === 'entardecer' ? '#ffd2b0' : '#c9dcf5',
  NOITE ? '#2a2a30' : '#3b4a30',
  NOITE ? 0.9 : CHUVA ? 0.9 : 0.35,
);
cena.add(ceuLuz);
const LUZ_BASE = { sol: sol.intensity, ceu: ceuLuz.intensity, env: 0 };

// ---------- texturas feitas no navegador ----------
function tela(n: number) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return [c, c.getContext('2d')!] as const;
}
function paraTextura(c: HTMLCanvasElement, cor = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = leve ? 4 : 16;
  if (cor) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Ruído de valor que se repete sem emenda. */
function ruido(n: number, escalas: [number, number][]) {
  const out = new Float32Array(n * n);
  for (const [celulas, peso] of escalas) {
    const g = new Float32Array(celulas * celulas).map(() => sorte());
    const at = (x: number, y: number) =>
      g[(((y % celulas) + celulas) % celulas) * celulas + (((x % celulas) + celulas) % celulas)]!;
    for (let y = 0; y < n; y += 1)
      for (let x = 0; x < n; x += 1) {
        const fx = (x / n) * celulas;
        const fy = (y / n) * celulas;
        const ix = Math.floor(fx);
        const iy = Math.floor(fy);
        const tx = fx - ix;
        const ty = fy - iy;
        const sx = tx * tx * (3 - 2 * tx);
        const sy = ty * ty * (3 - 2 * ty);
        const v =
          (at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) +
          (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy;
        out[y * n + x]! += v * peso;
      }
  }
  return out;
}
function pintar(n: number, f: (x: number, y: number, i: number) => [number, number, number]) {
  const [c, g] = tela(n);
  const img = g.createImageData(n, n);
  for (let y = 0; y < n; y += 1)
    for (let x = 0; x < n; x += 1) {
      const i = y * n + x;
      const [r, gg, b] = f(x, y, i);
      img.data.set([r, gg, b, 255], i * 4);
    }
  g.putImageData(img, 0, 0);
  return c;
}
function normalDe(alt: Float32Array, n: number, forca: number) {
  return pintar(n, (x, y) => {
    const h = (xx: number, yy: number) => alt[((yy + n) % n) * n + ((xx + n) % n)]!;
    const dx = (h(x + 1, y) - h(x - 1, y)) * forca;
    const dy = (h(x, y + 1) - h(x, y - 1)) * forca;
    const l = Math.hypot(dx, dy, 1);
    return [
      ((-dx / l) * 0.5 + 0.5) * 255,
      ((-dy / l) * 0.5 + 0.5) * 255,
      ((1 / l) * 0.5 + 0.5) * 255,
    ];
  });
}
const TA = leve ? 256 : 512;
const graoAsfalto = ruido(TA, [
  [TA / 2, 0.5],
  [TA / 8, 0.3],
  [8, 0.2],
]);
const asfaltoCor = paraTextura(
  pintar(TA, (_x, _y, i) => {
    // A cor do asfalto do circuito (circuitos3d.ts); sem dados, o cinza de sempre.
    const [r0, g0, b0] = REAL?.asfalto ?? [50, 50, 53];
    const v = (CHUVA ? -16 : 0) + graoAsfalto[i]! * (CHUVA ? 14 : 16) + (sorte() > 0.992 ? 14 : 0);
    return [r0 + v, g0 + v, b0 + v];
  }),
);
const asfaltoNormal = paraTextura(normalDe(graoAsfalto, TA, 3), false);
const asfaltoAspereza = paraTextura(
  pintar(TA, (_x, _y, i) => {
    const v = (CHUVA ? 70 : 215) + graoAsfalto[i]! * 40;
    return [v, v, v];
  }),
  false,
);
const capim = ruido(256, [
  [128, 0.55],
  [32, 0.25],
  [6, 0.2],
]);
const gramaCor = paraTextura(
  pintar(256, (_x, _y, i) => {
    const v = capim[i]!;
    return [44 + v * 30, 78 + v * 48, 34 + v * 18];
  }),
);
const gramaNormal = paraTextura(normalDe(capim, 256, 3), false);
const pedras = ruido(256, [
  [96, 0.7],
  [24, 0.3],
]);
const britaCor = paraTextura(
  pintar(256, (_x, _y, i) => {
    const v = pedras[i]!;
    return [150 + v * 70, 135 + v * 62, 108 + v * 50];
  }),
);
const britaNormal = paraTextura(normalDe(pedras, 256, 10), false);
const zebraCor = (() => {
  const [c, g] = tela(128);
  g.fillStyle = REAL?.zebra[0] ?? '#c22b25';
  g.fillRect(0, 0, 64, 128);
  g.fillStyle = REAL?.zebra[1] ?? '#e9e7e1';
  g.fillRect(64, 0, 64, 128);
  // sujeira de pneu
  for (let k = 0; k < 900; k += 1) {
    g.fillStyle = `rgba(30,30,30,${sorte() * 0.12})`;
    g.fillRect(sorte() * 128, sorte() * 128, 3, 2);
  }
  return paraTextura(c);
})();
// A linha da borracha: escura no meio, some nas bordas.
const borracha = (() => {
  const [c, g] = tela(64);
  const gr = g.createLinearGradient(0, 0, 64, 0);
  gr.addColorStop(0, 'rgba(10,10,10,0)');
  gr.addColorStop(0.5, `rgba(10,10,10,${CHUVA ? 0.1 : 0.28})`);
  gr.addColorStop(1, 'rgba(10,10,10,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return paraTextura(c);
})();

// =====================================================================
// v3 (revisão): o cenário segue as mesmas regras do 2D (cenario.ts) e nada
// pode ficar em cima da pista. Tudo que fica ao lado passa pelo "espaço livre".
// =====================================================================

// ---------- tipo de circuito (dados reais) ----------
// Circuitos de rua de verdade: muro colado na pista, sem brita nem grama.
const RUA = ['monaco', 'baku', 'marina_bay', 'jeddah', 'vegas', 'madring'].includes(ID);
const MARCA = dados.marca;
const FLORESTA = MARCA === 'floresta';
const AREIA = MARCA === 'deserto' || MARCA === 'dunas';

// ---------- espaço livre: distância de qualquer ponto até o eixo da pista ----------
const LIVRE = (() => {
  const CEL = 2;
  const R = 120;
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity;
  for (let i = 0; i < N; i += 1) {
    x0 = Math.min(x0, X[i]!);
    x1 = Math.max(x1, X[i]!);
    z0 = Math.min(z0, Z[i]!);
    z1 = Math.max(z1, Z[i]!);
  }
  x0 -= R;
  z0 -= R;
  x1 += R;
  z1 += R;
  const W = Math.ceil((x1 - x0) / CEL) + 1;
  const H = Math.ceil((z1 - z0) / CEL) + 1;
  const campo = new Float32Array(W * H).fill(R);
  const raio = Math.ceil(R / CEL);
  for (let i = 0; i < N; i += 1) {
    const gx = Math.round((X[i]! - x0) / CEL);
    const gz = Math.round((Z[i]! - z0) / CEL);
    for (let a = -raio; a <= raio; a += 1) {
      const zz = gz + a;
      if (zz < 0 || zz >= H) continue;
      const pz = z0 + zz * CEL - Z[i]!;
      for (let b = -raio; b <= raio; b += 1) {
        const xx = gx + b;
        if (xx < 0 || xx >= W) continue;
        const d = Math.hypot(x0 + xx * CEL - X[i]!, pz);
        const k = zz * W + xx;
        if (d < campo[k]!) campo[k] = d;
      }
    }
  }
  return (x: number, z: number) => {
    const fx = (x - x0) / CEL;
    const fz = (z - z0) / CEL;
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix >= W - 1 || iz >= H - 1) return R;
    const tx = fx - ix;
    const tz = fz - iz;
    const k = iz * W + ix;
    return (
      (campo[k]! * (1 - tx) + campo[k + 1]! * tx) * (1 - tz) +
      (campo[k + W]! * (1 - tx) + campo[k + W + 1]! * tx) * tz
    );
  };
})();
/** Até onde dá para ir de lado (l = 1 esquerda, -1 direita) sem chegar mais perto de outro trecho da pista. */
const ATE = { 1: new Float64Array(N), [-1]: new Float64Array(N) } as Record<1 | -1, Float64Array>;
for (const l of [1, -1] as const)
  for (let i = 0; i < N; i += 1) {
    let d = meia(i);
    while (d < 220) {
      const px = X[i]! + NX(i) * l * d;
      const pz = Z[i]! + NZ(i) * l * d;
      if (LIVRE(px, pz) < d - 1.5) break;
      d += 1;
    }
    // O meio do caminho até o outro trecho (ou o lado de dentro de um grampo).
    ATE[l][i] = d - 1;
  }
const ateLado = (l: 1 | -1, i: number) => em(ATE[l], i);
const ponto = (i: number, d: number) =>
  new THREE.Vector3(em(X, i) + NX(i) * d, 0, em(Z, i) + NZ(i) * d);
const anguloDa = (i: number) => -Math.atan2(em(TZ, i), em(TX, i));

// Coisas grandes já colocadas (arquibancadas, prédios, água): árvores e prédios não encostam nelas.
const ocupado: { x: number; z: number; r: number }[] = [];
const livreDeObra = (x: number, z: number, r: number) =>
  ocupado.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r);

// ---------- as mesmas curvas do 2D (720 amostras, cenario.ts) ----------
const A2 = 720;
const DOIS = (() => {
  const x = new Float64Array(A2),
    y = new Float64Array(A2),
    tx = new Float64Array(A2),
    ty = new Float64Array(A2);
  for (let i = 0; i < A2; i += 1) [x[i], y[i]] = pista.pontoEm(i / A2);
  const e2 = (l: ArrayLike<number>, i: number) => l[((i % A2) + A2) % A2]!;
  for (let i = 0; i < A2; i += 1) {
    const dx = e2(x, i + 1) - e2(x, i - 1),
      dy = e2(y, i + 1) - e2(y, i - 1);
    const t = Math.hypot(dx, dy) || 1;
    tx[i] = dx / t;
    ty[i] = dy / t;
  }
  const curva = new Float64Array(A2);
  for (let i = 0; i < A2; i += 1) {
    let soma = 0;
    for (let j = -3; j <= 3; j += 1) {
      let g =
        Math.atan2(e2(ty, i + j + 1), e2(tx, i + j + 1)) - Math.atan2(e2(ty, i + j), e2(tx, i + j));
      while (g > Math.PI) g -= Math.PI * 2;
      while (g < -Math.PI) g += Math.PI * 2;
      soma += g;
    }
    curva[i] = soma / 7;
  }
  const vel = new Float64Array(A2);
  for (let i = 0; i < A2; i += 1) vel[i] = (pista.velocidadeEm(i / A2) - 80) / 250;
  const lenta = (i: number) => e2(vel, i) < 0.6;
  let partida = 0;
  while (partida < A2 && lenta(partida)) partida += 1;
  const trechos: { inicio: number; fim: number; apice: number }[] = [];
  for (let p = 0; p < A2; p += 1) {
    const i = partida + p;
    if (!lenta(i) || lenta(i - 1)) continue;
    let fim = i;
    while (fim - i < A2 && lenta(fim + 1)) fim += 1;
    let apice = i;
    for (let j = i; j <= fim; j += 1) if (e2(vel, j) < e2(vel, apice)) apice = j;
    trechos.push({ inicio: i, fim, apice });
  }
  return { curva: (i: number) => e2(curva, i), vel: (i: number) => e2(vel, i), trechos };
})();
/** Amostra do 2D (0..720) para a amostra do 3D. */
const de2 = (j: number) => Math.round((j / A2) * N);
/** Lado de fora da curva no 3D (a normal do 2D aponta para o lado contrário da do 3D). */
const foraDa = (j: number) => (Math.sign(DOIS.curva(j)) || 1) as 1 | -1;
/** Lado "fora do traçado" (para longe do centro), como sinalDoLado do 2D. */
let mx = 0,
  mz = 0;
for (let i = 0; i < N; i += 1) {
  mx += X[i]!;
  mz += Z[i]!;
}
mx /= N;
mz /= N;
const ladoQueSai = (i: number) =>
  (NX(i) * (em(X, i) - mx) + NZ(i) * (em(Z, i) - mz) >= 0 ? 1 : -1) as 1 | -1;

// Faixas de amostras do 3D marcadas por curva (zebras, brita).
const ZEBRA = { 1: new Uint8Array(N), [-1]: new Uint8Array(N) } as Record<1 | -1, Uint8Array>;
const BRITA = { 1: new Float64Array(N), [-1]: new Float64Array(N) } as Record<1 | -1, Float64Array>;
for (const t of DOIS.trechos) {
  if (Math.abs(DOIS.curva(t.apice)) < 0.02) continue;
  const fora = foraDa(t.apice);
  const dentro = -fora as 1 | -1;
  for (let i = de2(t.apice - 9); i <= de2(t.apice + 6); i += 1)
    ZEBRA[dentro][((i % N) + N) % N] = 1;
  for (let i = de2(t.apice + 3); i <= de2(t.apice + 15); i += 1) ZEBRA[fora][((i % N) + N) % N] = 1;
  if (RUA) continue;
  const ini = de2(Math.max(t.inicio - 4, t.apice - 16));
  const fim = de2(Math.min(t.fim + 8, t.apice + 22));
  for (let i = ini; i <= fim; i += 1) {
    const k = ((i % N) + N) % N;
    BRITA[fora][k] = Math.max(
      BRITA[fora][k]!,
      8 + 40 * Math.sin(((i - ini) / Math.max(1, fim - ini)) * Math.PI),
    );
  }
}

// Curvas que o 2D não marca (no 2D a média de 7 amostras apaga as chicanes, como a primeira de Monza):
// toda curva fechada e lenta do 3D também ganha zebra e, fora da rua, brita.
for (let i = 0; i < N; i += 1) {
  const c = em(curvaLisa, i);
  if (Math.abs(c) < 0.012 || kmhEm(i * PASSO) > 230) continue;
  const dentro = (Math.sign(c) || 1) as 1 | -1;
  ZEBRA[dentro][i] = 1;
  for (let k = 6; k <= 14; k += 1) ZEBRA[-dentro as 1 | -1][(i + k) % N] = 1;
  if (!RUA && kmhEm(i * PASSO) < 200)
    for (let k = -6; k <= 14; k += 1) {
      const j = (((i + k) % N) + N) % N;
      BRITA[-dentro as 1 | -1][j] = Math.max(BRITA[-dentro as 1 | -1][j]!, 22);
    }
}
{
  // Brita lisa nas pontas (sem degrau).
  for (const l of [1, -1] as const) BRITA[l] = suavizar(BRITA[l], 4, 2);
}

// ---------- pit lane (lado dos boxes do 2D = direita no 3D) ----------
// Lado do pit lane: o real do circuito; sem dados, a direita (o lado dos boxes do 2D).
const PIT_L: 1 | -1 = REAL?.pit === 'esquerda' ? 1 : -1;
const PIT_MEIA = Math.round(N * 0.035);
const naReta = (i: number) => {
  const k = ((i % N) + N) % N;
  return k <= PIT_MEIA ? k : k >= N - PIT_MEIA ? k - N : null;
};
/** Distância do meio da pit lane até o meio da pista (entra e sai em rampa, como no 2D). */
const pitDist = (i: number) => {
  const k = naReta(i);
  if (k === null) return null;
  const parte = Math.abs(k) / PIT_MEIA;
  return parte > 0.8 ? meia(i) + 3 + 12 * ((1 - parte) / 0.2) : meia(i) + 15;
};

// ---------- muros ----------
const MURO = { 1: new Float64Array(N), [-1]: new Float64Array(N) } as Record<1 | -1, Float64Array>;
const TEM_MURO = { 1: new Uint8Array(N), [-1]: new Uint8Array(N) } as Record<1 | -1, Uint8Array>;
for (const l of [1, -1] as const) {
  const desejo = new Float64Array(N);
  for (let k = 0; k < N; k += 1) {
    if (RUA) desejo[k] = meia(k) + 2.2 + (ZEBRA[l][k] ? 1.2 : 0);
    else desejo[k] = Math.max(meia(k) + 10, meia(k) + 4 + em(BRITA[l], k) + 6);
    const pd = l === PIT_L ? pitDist(k) : null;
    // Na reta dos boxes o muro deste lado é o muro dos boxes (entre a pista e a pit lane).
    if (pd !== null && Math.abs(naReta(k)!) / PIT_MEIA <= 0.8) desejo[k] = meia(k) + 3;
  }
  const liso = suavizar(desejo, 6, 2);
  for (let k = 0; k < N; k += 1) {
    const d = Math.min(liso[k]!, ateLado(l, k) - 1.2);
    MURO[l][k] = d;
    TEM_MURO[l][k] = d >= meia(k) + 1.2 ? 1 : 0;
  }
}
const muroEm = (l: 1 | -1, i: number) => em(MURO[l], i);

// ---------- chão ----------
const camadaChao = { n: 0 };
function faixa(
  a: (i: number) => number,
  b: (i: number) => number,
  onde: (i: number) => boolean,
  material: THREE.Material,
  y: number,
  metrosPorRepeticao: number,
  larguraUV = 1,
) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let v = 0;
  for (let i = 0; i <= N; i += 1) {
    const k = i % N;
    const pa = [em(X, k) + NX(k) * a(k), em(Z, k) + NZ(k) * a(k)];
    const pb = [em(X, k) + NX(k) * b(k), em(Z, k) + NZ(k) * b(k)];
    const h = y + em(ALTURA, k);
    pos.push(pa[0]!, h, pa[1]!, pb[0]!, h, pb[1]!);
    uv.push(0, v, larguraUV, v);
    v += PASSO / metrosPorRepeticao;
    if (i > 0 && onde(k) && onde((k - 1 + N) % N)) {
      const base = (i - 1) * 2;
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  // Todos os triângulos virados para cima (senão a face de trás fica preta com a luz de cima).
  for (let k = 0; k < idx.length; k += 3) {
    const [i0, i1, i2] = [idx[k]!, idx[k + 1]!, idx[k + 2]!];
    const ux = pos[i1 * 3]! - pos[i0 * 3]!,
      uz = pos[i1 * 3 + 2]! - pos[i0 * 3 + 2]!;
    const vx = pos[i2 * 3]! - pos[i0 * 3]!,
      vz = pos[i2 * 3 + 2]! - pos[i0 * 3 + 2]!;
    if (uz * vx - ux * vz < 0) [idx[k + 1], idx[k + 2]] = [i2, i1];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const nor = new Float32Array(pos.length);
  for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const tan = new Float32Array((pos.length / 3) * 4);
  for (let i = 0; i < tan.length; i += 4) tan.set([1, 0, 0, 1], i);
  geo.setAttribute('tangent', new THREE.BufferAttribute(tan, 4));
  material.depthWrite = false;
  // Com relevo o chão grava profundidade (morro esconde o que está atrás): a faixa fica por cima dele.
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  material.polygonOffsetUnits = -4 - camadaChao.n;
  const malha = new THREE.Mesh(geo, material);
  malha.userData.porAmostra = true;
  malha.renderOrder = -10 + camadaChao.n++ * 0.01;
  malha.receiveShadow = true;
  cena.add(malha);
  return malha;
}
const sempre = () => true;
const std = (o: THREE.MeshStandardMaterialParameters) =>
  new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o });

// Chão de fora: grama (parque, campo, floresta), areia (deserto, dunas) ou calçada (rua).
{
  const g = new THREE.PlaneGeometry(9000, 9000);
  g.rotateX(-Math.PI / 2);
  gramaCor.repeat.set(9000 / 3, 9000 / 3);
  gramaNormal.repeat.copy(gramaCor.repeat);
  const tom = RUA
    ? new THREE.Color('#8f8c86')
    : AREIA
      ? new THREE.Color(MARCA === 'dunas' ? '#d9c79a' : '#e3c08a')
      : new THREE.Color('#ffffff');
  const m = std({
    map: RUA || AREIA ? asfaltoCor.clone() : gramaCor,
    normalMap: RUA || AREIA ? asfaltoNormal : gramaNormal,
    roughness: 0.95,
    depthWrite: false,
    side: THREE.FrontSide,
    color: tom,
  });
  if (RUA || AREIA) {
    m.map!.repeat.set(9000 / 6, 9000 / 6);
    m.map!.needsUpdate = true;
  }
  const grama = !RUA && !AREIA;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvMundo = (modelMatrix * vec4(transformed,1.0)).xyz;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vMundo;\nfloat h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`,
      )
      .replace(
        '#include <map_fragment>',
        grama
          ? `#include <map_fragment>\nfloat faixaCorte = step(0.5, fract(vMundo.x/14.0));\nfloat mancha = vn(vMundo.xz/90.0)*0.6+vn(vMundo.xz/23.0)*0.4;\ndiffuseColor.rgb *= mix(0.86,1.08,faixaCorte*0.5+mancha*0.5);\ndiffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.15,1.05,0.7), smoothstep(0.55,0.85,mancha)*0.5);`
          : `#include <map_fragment>\nfloat mancha = vn(vMundo.xz/60.0)*0.6+vn(vMundo.xz/17.0)*0.4;\ndiffuseColor.rgb *= mix(0.85,1.1,mancha);`,
      );
  };
  const chao = new THREE.Mesh(g, m);
  chao.position.set(em(X, 0), CHAO.media - 0.02, em(Z, 0));
  chao.renderOrder = -20;
  chao.receiveShadow = true;
  chao.userData.porAmostra = true;
  cena.add(chao);
  if (!CHAO.plano) {
    // Relevo: malha de 6 m seguindo o campo de altura, 4 cm abaixo da pista, gravando profundidade.
    const C = 6;
    const W = Math.ceil((CHAO.x1 - CHAO.x0) / C),
      A = Math.ceil((CHAO.z1 - CHAO.z0) / C);
    const geo = new THREE.PlaneGeometry(W * C, A * C, W, A).rotateX(-Math.PI / 2);
    const P = geo.attributes.position!;
    for (let k = 0; k < P.count; k += 1) {
      const x = P.getX(k) + (CHAO.x0 + CHAO.x1) / 2,
        z = P.getZ(k) + (CHAO.z0 + CHAO.z1) / 2;
      P.setXYZ(k, x, CHAO.H(x, z) - 0.04, z);
      geo.attributes.uv!.setXY(k, x / 9000, -z / 9000);
    }
    geo.computeVertexNormals();
    const mr = m.clone();
    mr.onBeforeCompile = m.onBeforeCompile;
    mr.depthWrite = true;
    const relevo = new THREE.Mesh(geo, mr);
    relevo.renderOrder = -19;
    relevo.receiveShadow = true;
    relevo.userData.porAmostra = true;
    cena.add(relevo);
  }
}
// Dunas: faixa de grama em volta da pista; deserto: areia até a área de escape.
if (MARCA === 'dunas')
  faixa(
    (i) => -meia(i) - 30,
    (i) => meia(i) + 30,
    sempre,
    std({ map: gramaCor.clone(), normalMap: gramaNormal, roughness: 0.95 }),
    0.005,
    3,
    20,
  );

// Água (mar, lago, marina), como no 2D: no lugar e do tamanho certos.
const aguas: { x: number; z: number; rx: number; rz: number; ang: number }[] = [];
{
  for (const lago of dados.agua ?? []) {
    const i = Math.round(lago.fracao * N) % N;
    const l = lago.lado === 'fora' ? ladoQueSai(i) : (-ladoQueSai(i) as 1 | -1);
    const p = ponto(i, l * lago.distancia * M);
    aguas.push({ x: p.x, z: p.z, rx: lago.raio * M, rz: lago.raio * 0.8 * M, ang: 0.3 });
  }
  if (dados.lagoNoMeio) {
    let r = Infinity;
    for (let i = 0; i < N; i += 4) r = Math.min(r, Math.hypot(em(X, i) - mx, em(Z, i) - mz));
    const rr = Math.max(30 * M, r * 0.6);
    aguas.push({ x: mx, z: mz, rx: rr, rz: rr * 0.8, ang: 0.3 });
  }
  const agua = std({
    color: NOITE ? '#08182a' : '#1d4766',
    roughness: 0.06,
    metalness: 0.1,
    envMapIntensity: 2.2,
    side: THREE.FrontSide,
    depthWrite: false,
  });
  for (const a of aguas) {
    const geo = new THREE.CircleGeometry(1, 96);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, agua);
    m.scale.set(a.rx, 1, a.rz);
    m.rotation.y = -a.ang;
    m.position.set(a.x, -0.01, a.z);
    m.renderOrder = -15;
    m.receiveShadow = true;
    cena.add(m);
  }
}
const naAgua = (x: number, z: number, folga = 0) =>
  aguas.some((a) => {
    const c = Math.cos(a.ang),
      s = Math.sin(a.ang);
    const dx = x - a.x,
      dz = z - a.z;
    const u = dx * c + dz * s,
      v = -dx * s + dz * c;
    return (u / (a.rx + folga)) ** 2 + (v / (a.rz + folga)) ** 2 < 1;
  });

// Brita fora das curvas lentas (só onde o 2D tem brita), sem invadir outro trecho.
const britaFim = (l: 1 | -1, i: number) =>
  Math.min(meia(i) + 1.6 + em(BRITA[l], i), ateLado(l, i) - 0.5, muroEm(l, i) - 0.6);
for (const l of [1, -1] as const)
  faixa(
    (i) => l * (meia(i) + 1.6),
    (i) => l * britaFim(l, i),
    (i) => em(BRITA[l], i) > 0.5 && britaFim(l, i) > meia(i) + 2.5 && !ESCAPE_ASFALTO[i],
    std({ map: britaCor, normalMap: britaNormal, roughness: 1 }),
    0.01,
    6,
    4,
  );
// Escape de asfalto (Silverstone, Spa, Monza…): onde seria brita, asfalto mais claro com faixas.
const escapePintado = (() => {
  const [c, g] = tela(128);
  const [r0, g0, b0] = REAL?.asfalto ?? [50, 50, 53];
  g.fillStyle = `rgb(${r0 + 22},${g0 + 22},${b0 + 26})`;
  g.fillRect(0, 0, 128, 128);
  // Faixas azuis e vermelhas pintadas no chão, como nos escapes de verdade.
  g.fillStyle = '#2f5fa8';
  g.fillRect(0, 0, 128, 18);
  g.fillStyle = '#b8322c';
  g.fillRect(0, 64, 128, 10);
  for (let k = 0; k < 600; k += 1) {
    g.fillStyle = `rgba(20,20,20,${sorte() * 0.1})`;
    g.fillRect(sorte() * 128, sorte() * 128, 2, 2);
  }
  return paraTextura(c);
})();
for (const l of [1, -1] as const)
  faixa(
    (i) => l * (meia(i) + 1.6),
    (i) => l * britaFim(l, i),
    (i) => em(BRITA[l], i) > 0.5 && britaFim(l, i) > meia(i) + 2.5 && ESCAPE_ASFALTO[i] === 1,
    std({ map: escapePintado, normalMap: asfaltoNormal, roughness: 0.85 }),
    0.01,
    8,
    2,
  );
// Faixa de asfalto de escape colada na pista (na rua, o asfalto vai até o muro).
for (const l of [1, -1] as const)
  faixa(
    (i) => l * meia(i),
    (i) =>
      l * (RUA ? Math.max(meia(i) + 0.3, muroEm(l, i)) : Math.min(meia(i) + 1.6, ateLado(l, i))),
    sempre,
    std({
      map: asfaltoCor,
      normalMap: asfaltoNormal,
      roughnessMap: asfaltoAspereza,
      color: '#b9b9b9',
    }),
    0.015,
    12,
    0.5,
  );
const asfaltoPista = std({
  map: asfaltoCor,
  normalMap: asfaltoNormal,
  roughnessMap: asfaltoAspereza,
  normalScale: new THREE.Vector2(0.5, 0.5),
  color: CHUVA ? '#8d8a86' : '#dcd6cc',
  roughness: CHUVA ? 0.35 : 1,
  envMapIntensity: CHUVA ? 2.4 : 0.12,
});
faixa(
  (i) => -meia(i),
  (i) => meia(i),
  sempre,
  asfaltoPista,
  0.02,
  3,
  4.3,
);
// Pit lane e área dos boxes.
faixa(
  (i) => PIT_L * ((pitDist(i) ?? MEIA) - 6),
  (i) =>
    PIT_L * ((pitDist(i) ?? MEIA) + 6 + (Math.abs(naReta(i) ?? 99) / PIT_MEIA <= 0.8 ? 10 : 0)),
  (i) => pitDist(i) !== null,
  asfaltoPista,
  0.018,
  3,
  4.3,
);
// Borracha na linha ideal.
faixa(
  (i) => em(LINHA_LISA, i) - 2.2,
  (i) => em(LINHA_LISA, i) + 2.2,
  sempre,
  new THREE.MeshBasicMaterial({
    map: borracha,
    transparent: true,
    side: THREE.DoubleSide,
    fog: true,
  }),
  0.025,
  10,
);
const tinta = std({ color: '#ecebe6', roughness: 0.6 });
faixa(
  (i) => meia(i) - 0.35,
  (i) => meia(i) - 0.12,
  sempre,
  tinta,
  0.03,
  10,
);
faixa(
  (i) => -meia(i) + 0.12,
  (i) => -meia(i) + 0.35,
  sempre,
  tinta,
  0.03,
  10,
);
// Linha de chegada quadriculada e os boxes do grid de largada.
{
  const [c, g] = tela(128);
  for (let y = 0; y < 8; y += 1)
    for (let x = 0; x < 8; x += 1) {
      g.fillStyle = (x + y) % 2 ? '#111' : '#f2f2f2';
      g.fillRect(x * 16, y * 16, 16, 16);
    }
  const t = paraTextura(c);
  t.repeat.set(1, 1);
  faixa(
    (i) => -meia(i),
    (i) => meia(i),
    (i) => i === 0 || i === 1,
    std({ map: t, roughness: 0.6 }),
    0.032,
    2.5,
    6,
  );
  // As vagas do grid: as mesmas do 2D e do relógio (gridDaPista), uma marca na frente de
  // cada carro, lado alternado (a pole do lado oposto ao do 2D: y da tela = z do mundo).
  const vaga = gridDaPista(pista).metros;
  for (let k = 0; k < VAGAS_NO_GRID; k += 1) {
    const frente = (k + 0.5) * vaga - 2.9;
    const i = N - 1 - Math.round(frente / PASSO);
    const l = k % 2 ? 1 : -1;
    faixa(
      () => l * 1.2,
      () => l * 4.6,
      (j) => j === i || j === i + 1,
      tinta,
      0.032,
      10,
    );
  }
}
// Zebras: as mesmas do 2D (dentro no ápice, fora na saída).
const zebraMat = std({ map: zebraCor, roughness: 0.55 });
for (const l of [1, -1] as const)
  faixa(
    (i) => l * (meia(i) - 0.05),
    (i) => l * (meia(i) + 1.5),
    (i) => em(ZEBRA[l], i) === 1,
    zebraMat,
    0.05,
    4,
  );

// ---------- muros, alambrado, pneus ----------
function fita(
  l: 1 | -1,
  y0: number,
  y1: number,
  material: THREE.Material,
  desloca = 0,
  uvPorMetro = 0.25,
  dist: (i: number) => number = (i) => muroEm(l, i),
  onde: (i: number) => boolean = (i) => em(TEM_MURO[l], i) === 1,
) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let v = 0;
  for (let i = 0; i <= N; i += 1) {
    const k = i % N;
    const d = l * (dist(k) + desloca);
    const p = [em(X, k) + NX(k) * d, em(Z, k) + NZ(k) * d];
    const h = em(ALTURA, k);
    pos.push(p[0]!, y0 + h, p[1]!, p[0]!, y1 + h, p[1]!);
    uv.push(l > 0 ? v : -v, 0, l > 0 ? v : -v, 1);
    v += PASSO * uvPorMetro;
    if (i > 0 && onde(k) && onde((k - 1 + N) % N)) {
      const b = (i - 1) * 2;
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.castShadow = m.receiveShadow = !leve;
  m.userData.muro = true;
  m.userData.porAmostra = true;
  cena.add(m);
  return m;
}
const aco = std({ color: '#b8bcc2', metalness: 0.85, roughness: 0.35 });
const alambrado = (() => {
  const [c, g] = tela(128);
  g.clearRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(70,72,76,1)';
  g.lineWidth = 2;
  for (let k = -128; k < 256; k += 16) {
    g.beginPath();
    g.moveTo(k, 0);
    g.lineTo(k + 128, 128);
    g.moveTo(k + 128, 0);
    g.lineTo(k, 128);
    g.stroke();
  }
  g.fillStyle = '#3a3d42';
  g.fillRect(0, 0, 128, 4);
  return paraTextura(c);
})();
const placaPub = (() => {
  // Placas de propaganda inventadas (nenhuma marca real).
  const [c, g] = tela(512);
  const cores = [
    ['#0b1d3a', '#f5c400', 'DRS'],
    ['#e10600', '#ffffff', 'PIT POP'],
    ['#111111', '#1fd655', 'ASA ATIVA'],
    ['#f4f4f0', '#0b1d3a', 'BOX BOX'],
  ];
  cores.forEach(([fundo, letra, texto], k) => {
    g.fillStyle = fundo!;
    g.fillRect(k * 128, 0, 128, 512);
    g.fillStyle = letra!;
    g.font = `bold ${texto!.length > 4 ? 24 : 40}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.save();
    g.translate(k * 128 + 64, 256);
    g.scale(1, 4);
    g.fillText(texto!, 0, 14);
    g.restore();
  });
  return paraTextura(c);
})();
const MSAA = !leve;
for (const l of [1, -1] as const) {
  // Concreto com placas de propaganda (a face para a pista).
  fita(l, 0, 1.0, std({ map: placaPub, roughness: 0.7 }), 0.25, 1 / 14);
  // Guard-rail duplo por cima (na rua o muro é só concreto + alambrado).
  if (!RUA) {
    fita(l, 1.0, 1.25, aco, 0.05);
    fita(l, 1.32, 1.55, aco, 0.05);
  }
  const al = alambrado.clone();
  al.needsUpdate = true;
  fita(
    l,
    0.9,
    4.2,
    std({
      map: al,
      alphaTest: 0.45,
      alphaToCoverage: MSAA,
      transparent: false,
      roughness: 0.6,
      metalness: 0.4,
    }),
    RUA ? 0.4 : 1.2,
    1 / 1.2,
  );
}
// Muro e alambrado do lado de fora da pit lane (entre os boxes e a pista fica o muro dos boxes).
{
  const dentro = (i: number) => {
    const k = naReta(i);
    return k !== null && Math.abs(k) / PIT_MEIA <= 0.8;
  };
  fita(
    PIT_L,
    0,
    1.1,
    std({ color: '#d9d9d6', roughness: 0.8 }),
    0,
    0.25,
    (i) => (pitDist(i) ?? MEIA) - 6.5,
    (i) => dentro(i) && ateLado(PIT_L, i) > (pitDist(i) ?? 0) + 30,
  );
}
// Postes do alambrado e barreira de pneus nas áreas de escape.
{
  const postes: THREE.Matrix4[] = [];
  const pneus: THREE.Matrix4[] = [];
  for (const l of [1, -1] as const) {
    for (let i = 0; i < N; i += 2) {
      if (!em(TEM_MURO[l], i)) continue;
      const d = l * (muroEm(l, i) + (RUA ? 0.4 : 1.2));
      postes.push(
        new THREE.Matrix4().makeTranslation(em(X, i) + NX(i) * d, 2.2, em(Z, i) + NZ(i) * d),
      );
      if (!RUA && em(BRITA[l], i) > 6 && !leve) {
        for (let h = 0; h < 3; h += 1) {
          const dd = l * (muroEm(l, i) - 0.5);
          pneus.push(
            new THREE.Matrix4().makeTranslation(
              em(X, i) + NX(i) * dd,
              0.14 + h * 0.27,
              em(Z, i) + NZ(i) * dd,
            ),
          );
        }
      }
    }
  }
  const poste = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.05, 0.05, 4.4, 6),
    aco,
    postes.length,
  );
  postes.forEach((m, k) => poste.setMatrixAt(k, m));
  cena.add(poste);
  if (pneus.length) {
    const pneu = new THREE.InstancedMesh(
      new THREE.TorusGeometry(0.28, 0.14, 6, 10).rotateX(Math.PI / 2),
      std({ color: '#1a1a1a', roughness: 0.9 }),
      pneus.length,
    );
    pneus.forEach((m, k) => pneu.setMatrixAt(k, m));
    pneu.castShadow = true;
    cena.add(pneu);
  }
}

// ---------- boxes (garagens) e muro dos boxes ----------
const CORES_DOS_BOXES = [
  '#00d2be',
  '#e8002d',
  '#3671c6',
  '#ff8000',
  '#229971',
  '#ff87bc',
  '#64c4ff',
  '#b6babd',
  '#52e252',
  '#6692ff',
  '#c8c8c8',
];
{
  const predio = new THREE.Group();
  const garagem = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const corpo = std({ color: '#5b5d64', roughness: 0.7 });
  const lista: THREE.Matrix4[] = [];
  const cores: THREE.Color[] = [];
  for (let k = 0; k < 22; k += 1) {
    const i = (((-Math.round(PIT_MEIA * 0.7) + Math.round((k / 21) * PIT_MEIA * 1.4)) % N) + N) % N;
    const d = (pitDist(i) ?? MEIA + 15) + 6 + 10 + 6;
    if (d > ateLado(PIT_L, i) - 4) continue;
    const p = ponto(i, PIT_L * d);
    lista.push(
      new THREE.Matrix4().compose(
        p,
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), anguloDa(i)),
        new THREE.Vector3(PASSO * 3.1, 7, 12),
      ),
    );
    cores.push(new THREE.Color(CORES_DOS_BOXES[Math.floor(k / 2) % CORES_DOS_BOXES.length]!));
    ocupado.push({ x: p.x, z: p.z, r: 12 });
  }
  const g = new THREE.InstancedMesh(garagem, corpo, lista.length);
  lista.forEach((m, k) => {
    g.setMatrixAt(k, m);
    g.setColorAt(k, cores[k]!.clone().lerp(new THREE.Color('#5b5d64'), 0.55));
  });
  g.castShadow = g.receiveShadow = true;
  predio.add(g);
  cena.add(predio);
}

// ---------- árvores (quantas e onde, pela marca do 2D) ----------
const QUANTAS: Record<string, { arvores: number; predios: number }> = {
  parque: { arvores: 2600, predios: 20 },
  floresta: { arvores: 4200, predios: 0 },
  campo: { arvores: 900, predios: 40 },
  cidade: { arvores: 260, predios: 700 },
  neon: { arvores: 40, predios: 800 },
  deserto: { arvores: 60, predios: 20 },
  dunas: { arvores: 320, predios: 15 },
  marina: { arvores: 260, predios: 240 },
};
const sorteio = (() => {
  let s = 2166136261;
  for (const c of ID) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})();
/** Um ponto ao acaso perto da pista (até `longe` metros). */
function pontoPerto(longe: number) {
  const i = Math.floor(sorteio() * N);
  const l = sorteio() < 0.5 ? 1 : -1;
  const d = MEIA + 6 + sorteio() * longe;
  const p = ponto(i, l * d);
  p.x += (sorteio() - 0.5) * 20;
  p.z += (sorteio() - 0.5) * 20;
  return p;
}
const MURO_MAIS_LONGE = (x: number, z: number) => LIVRE(x, z);

// ---------- arquibancadas: reta dos boxes (lado oposto) e por fora das curvas famosas, como no 2D ----------
{
  const degraus: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 10; k += 1)
    degraus.push(new THREE.BoxGeometry(1, 0.5, 1 / 10).translate(0, 0.25 + k * 0.5, -k / 10));
  const estrutura = mergeGeometries(degraus);
  const publico = (() => {
    const [c, g] = tela(256);
    g.fillStyle = '#3c3f46';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 12)
      for (let x = 0; x < 256; x += 5) {
        g.fillStyle = `hsl(${sorteio() * 360},${30 + sorteio() * 50}%,${30 + sorteio() * 45}%)`;
        g.fillRect(x, y + 2, 4, 6);
        g.fillStyle = '#d9b48f';
        g.fillRect(x + 1, y, 2, 2);
      }
    return paraTextura(c);
  })();
  const lugares: THREE.Matrix4[] = [];
  const arquibancada = (centro: number, l: 1 | -1, amostras: number) => {
    // Módulos de 14 m, de frente para a pista, atrás do muro.
    const passoMod = Math.max(1, Math.round(14 / PASSO));
    for (let k = -Math.floor(amostras / 2); k <= Math.floor(amostras / 2); k += passoMod) {
      const i = (((centro + k) % N) + N) % N;
      const base = muroEm(l, i) + (RUA ? 3 : 6);
      // Precisa caber: 14 m de fundo sem chegar perto de outro trecho.
      if (base + 15 > ateLado(l, i) || !em(TEM_MURO[l], i)) continue;
      const p = ponto(i, l * base);
      if (naAgua(p.x, p.z, 8)) continue;
      // A frente (z local +) olha para a pista: no lado esquerdo isso já é o -normal; no direito, gira meia volta.
      const q2 = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        anguloDa(i) + (l < 0 ? Math.PI : 0),
      );
      lugares.push(new THREE.Matrix4().compose(p, q2, new THREE.Vector3(14.5, 2.2, 14)));
      const fundo = ponto(i, l * (base + 7));
      ocupado.push({ x: fundo.x, z: fundo.z, r: 11 });
    }
  };
  arquibancada(0, 1, de2(40));
  for (const [, fracao] of dados.curvas) {
    const alvo = Math.round(fracao * A2);
    // O mesmo ápice do 2D (cenario.ts): a fração já é a da curva, só acerta o fundo dela.
    let melhor = alvo;
    for (let passo = 0; passo < 10; passo += 1) {
      const antes = DOIS.vel(melhor - 1),
        depois = DOIS.vel(melhor + 1);
      if (antes >= DOIS.vel(melhor) && depois >= DOIS.vel(melhor)) break;
      melhor += depois < antes ? 1 : -1;
    }
    arquibancada(de2(melhor), foraDa(melhor), de2(16));
  }
  const concreto = std({ color: '#8a8d92', roughness: 0.9 });
  const arq = new THREE.InstancedMesh(estrutura, concreto, lugares.length);
  const rampa = new THREE.PlaneGeometry(1, 1)
    .rotateX(-Math.PI / 2 + Math.atan2(5, 1))
    .translate(0, 2.6, -0.45);
  publico.repeat.set(8, 4);
  const pub = new THREE.InstancedMesh(rampa, std({ map: publico, roughness: 0.9 }), lugares.length);
  const teto = new THREE.InstancedMesh(
    mergeGeometries([
      new THREE.BoxGeometry(1.05, 0.06, 0.75).translate(0, 6.6, -0.5),
      new THREE.BoxGeometry(0.02, 6.6, 0.02).translate(-0.5, 3.3, -0.86),
      new THREE.BoxGeometry(0.02, 6.6, 0.02).translate(0.5, 3.3, -0.86),
      new THREE.BoxGeometry(1.0, 5.4, 0.02).translate(0, 2.7, -0.9),
    ])!,
    std({ color: '#d6d8db', roughness: 0.5, metalness: 0.3 }),
    lugares.length,
  );
  lugares.forEach((m, k) => {
    arq.setMatrixAt(k, m);
    pub.setMatrixAt(k, m.clone().multiply(new THREE.Matrix4().makeScale(1, 1.01, 1.1)));
    teto.setMatrixAt(k, m);
  });
  for (const x of [arq, pub, teto]) {
    x.castShadow = !leve;
    x.receiveShadow = true;
    x.userData.arquibancada = true;
    cena.add(x);
  }
}

// ---------- marcas de cada circuito (cenario.ts: extras) ----------
const TUNEL: [number, number][] = [];
{
  for (const extra of dados.extras ?? []) {
    const i = Math.round(extra.fracao * N) % N;
    const l = (extra.lado ?? 'fora') === 'fora' ? ladoQueSai(i) : (-ladoQueSai(i) as 1 | -1);
    const p = ponto(i, l * (extra.distancia ?? 100) * M);
    if (extra.tipo === 'tunel') {
      const fim = Math.round((extra.ate ?? extra.fracao + 0.05) * N) % N;
      TUNEL.push([i, fim]);
      const dentro = (k: number) => (i <= fim ? k >= i && k <= fim : k >= i || k <= fim);
      const largo = (l2: 1 | -1) => (k: number) => Math.min(meia(k) + 3, ateLado(l2, k) - 0.5);
      const parede = std({ color: '#b9b4a8', roughness: 0.85 });
      for (const l2 of [1, -1] as const) fita(l2, 0, 6.5, parede, 0, 0.25, largo(l2), dentro);
      // Teto: uma faixa por cima, de muro a muro, com as lâmpadas no meio.
      const teto = std({ color: '#55524c', roughness: 0.9, side: THREE.DoubleSide });
      const mt = faixa(
        (k) => -largo(-1)(k),
        (k) => largo(1)(k),
        dentro,
        teto,
        6.5,
        6,
      );
      mt.material.depthWrite = true;
      mt.renderOrder = 0;
      mt.castShadow = true;
      const luz = new THREE.MeshBasicMaterial({ color: '#ffe2a8', side: THREE.DoubleSide });
      const lp = faixa(
        () => -0.3,
        () => 0.3,
        (k) => dentro(k) && k % 4 < 2,
        luz,
        6.45,
        6,
      );
      lp.material.depthWrite = true;
      lp.renderOrder = 0;
    } else if (extra.tipo === 'roda-gigante') {
      const r = 30 * M * 0.9;
      const g = new THREE.Group();
      const branco = std({
        color: NOITE ? '#9fe3ff' : '#e6e6ea',
        metalness: 0.6,
        roughness: 0.4,
        emissive: NOITE ? '#3fa9d8' : '#000000',
      });
      g.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.6, 8, 96), branco));
      for (let k = 0; k < 16; k += 1) {
        const raio = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, r * 2, 5), branco);
        raio.rotation.z = (k / 16) * Math.PI;
        g.add(raio);
        const a = (k / 16) * Math.PI * 2;
        const gond = new THREE.Mesh(
          new THREE.BoxGeometry(2.5, 2.5, 2.5),
          std({ color: '#e10600' }),
        );
        gond.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
        g.add(gond);
      }
      g.position.set(p.x, r + 4, p.z);
      g.rotation.y = anguloDa(i);
      cena.add(g);
      ocupado.push({ x: p.x, z: p.z, r: 20 });
    } else if (extra.tipo === 'torre') {
      const torre = new THREE.Mesh(
        new THREE.CylinderGeometry(5, 7, 60, 16).translate(0, 30, 0),
        std({ color: '#8a8d96', roughness: 0.6 }),
      );
      const topo = new THREE.Mesh(
        new THREE.CylinderGeometry(11, 9, 8, 16).translate(0, 64, 0),
        std({ color: '#c9ccd2', emissive: NOITE ? '#ffd36b' : '#000000', emissiveIntensity: 0.8 }),
      );
      torre.position.copy(p);
      topo.position.copy(p);
      cena.add(torre, topo);
      ocupado.push({ x: p.x, z: p.z, r: 14 });
    } else if (extra.tipo === 'estadio') {
      const anel = new THREE.Mesh(
        new THREE.CylinderGeometry(58 * M * 0.8, 62 * M * 0.8, 22, 48, 1, true).translate(0, 11, 0),
        std({ color: '#5a5c66', roughness: 0.8 }),
      );
      anel.scale.z = 40 / 58;
      anel.position.copy(p);
      anel.rotation.y = -0.4;
      cena.add(anel);
      ocupado.push({ x: p.x, z: p.z, r: 58 * M * 0.8 });
    } else if (extra.tipo === 'esfera') {
      // A Sphere de Las Vegas: 112 m de altura, tela de LED.
      const r = 56;
      const esfera = new THREE.Mesh(
        new THREE.SphereGeometry(r, 48, 32),
        new THREE.MeshStandardMaterial({
          color: '#111',
          emissive: '#ffd400',
          emissiveIntensity: 1.2,
          roughness: 0.5,
        }),
      );
      esfera.position.set(p.x, r - 6, p.z);
      esfera.userData.esfera = true;
      cena.add(esfera);
      ocupado.push({ x: p.x, z: p.z, r: r + 10 });
    } else if (extra.tipo === 'predio-sobre-a-pista') {
      const vidro = std({
        color: hora === 'entardecer' ? '#5a78aa' : '#cfd3da',
        roughness: 0.15,
        metalness: 0.6,
        emissive: hora === 'entardecer' ? '#2b6aa8' : '#000000',
        emissiveIntensity: 0.6,
      });
      const g = new THREE.Group();
      if ((extra.distancia ?? 0) === 0) {
        // Hotel de Yas Marina: dois prédios ligados por uma ponte por cima da pista.
        for (const l2 of [1, -1] as const) {
          const d = Math.min(meia(i) + 25, muroEm(l2, i) + 14);
          const b = new THREE.Mesh(new THREE.BoxGeometry(60, 30, 22).translate(0, 15, 0), vidro);
          b.position.copy(ponto(i, l2 * d));
          b.rotation.y = anguloDa(i);
          g.add(b);
          ocupado.push({ x: b.position.x, z: b.position.z, r: 32 });
        }
        const ponte = new THREE.Mesh(
          new THREE.BoxGeometry(30, 4, MEIA * 2 + 40).translate(0, 22, 0),
          vidro,
        );
        ponte.position.copy(ponto(i, 0));
        ponte.rotation.y = anguloDa(i);
        g.add(ponte);
      } else {
        const b = new THREE.Mesh(
          new THREE.BoxGeometry(100 * M * 0.6, 16, 40).translate(0, 8, 0),
          vidro,
        );
        b.position.copy(p);
        b.rotation.y = anguloDa(i);
        g.add(b);
        ocupado.push({ x: p.x, z: p.z, r: 35 });
      }
      g.traverse((o) => (o.castShadow = o.receiveShadow = true));
      cena.add(g);
    }
  }
}
const noTunel = (s: number) => {
  const k = Math.floor((((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO) / PASSO);
  return TUNEL.some(([a, b]) => (a <= b ? k >= a && k <= b : k >= a || k <= b));
};

// ---------- marcos reais do circuito (circuitos3d.ts) ----------
{
  const amostra = (fracao: number) => (((Math.round(fracao * N) % N) + N) % N) as number;
  const ladoDo = (lado: LadoDoMarco, i: number): 1 | -1 => {
    if (lado === 'esquerda') return 1;
    if (lado === 'direita') return -1;
    return lado === 'fora' ? ladoQueSai(i) : (-ladoQueSai(i) as 1 | -1);
  };
  /** Faixa com um texto grande (placas, passarelas, pódio). */
  const textoEmFaixa = (texto: string, fundo: string, cor = '#ffffff') => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 192;
    const g = c.getContext('2d')!;
    g.fillStyle = fundo;
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = cor;
    g.font = '900 120px Archivo, Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(texto, c.width / 2, c.height / 2 + 6, c.width - 60);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const chaoEm = (x: number, z: number) => CHAO.H(x, z);
  const metal = std({ color: '#2a2d33', metalness: 0.6, roughness: 0.45 });
  const concreto = std({ color: '#a9a59c', roughness: 0.9 });

  for (const marco of REAL?.marcos ?? []) {
    if (marco.tipo === 'placa') {
      const i = amostra(marco.fracao);
      const l = ladoDo(marco.lado, i);
      const d = Math.min(muroEm(l, i) + (marco.distancia ?? 14), ateLado(l, i) - 3);
      if (d < meia(i) + 3) continue;
      const p = ponto(i, l * d);
      const largura = Math.max(12, marco.texto.length * 1.7);
      const g = new THREE.Group();
      const quadro = new THREE.Mesh(
        new THREE.PlaneGeometry(largura, 3.2),
        new THREE.MeshStandardMaterial({
          map: textoEmFaixa(marco.texto, '#101114'),
          roughness: 0.6,
          side: THREE.DoubleSide,
        }),
      );
      quadro.position.y = 5.4;
      g.add(quadro);
      for (const x of [-largura / 2 + 1, largura / 2 - 1]) {
        const pe = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7, 0.35).translate(0, 3.5, 0), metal);
        pe.position.x = x;
        pe.position.z = -0.1;
        g.add(pe);
      }
      // De frente para quem vem: entre a pista e o sentido contrário da volta.
      const nx = -l * NX(i) * 0.55 - em(TX, i) * 0.85;
      const nz = -l * NZ(i) * 0.55 - em(TZ, i) * 0.85;
      g.rotation.y = Math.atan2(nx, nz);
      g.position.set(p.x, chaoEm(p.x, p.z), p.z);
      g.traverse((o) => (o.castShadow = true));
      cena.add(g);
      ocupado.push({ x: p.x, z: p.z, r: largura / 2 + 2 });
    } else if (marco.tipo === 'passarela') {
      const i = amostra(marco.fracao);
      const largo = Math.min(meia(i) + 6, ateLado(1, i) - 1, ateLado(-1, i) - 1);
      const g = new THREE.Group();
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3, 1.4, largo * 2 + 4), metal);
      deck.position.y = 7.6;
      g.add(deck);
      for (const z of [largo + 1, -largo - 1]) {
        const torre = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 9, 2.4).translate(0, 4.5, 0),
          metal,
        );
        torre.position.z = z;
        g.add(torre);
      }
      const faixaDaPassarela = new THREE.MeshStandardMaterial({
        map: textoEmFaixa(marco.texto, marco.cor),
        roughness: 0.7,
      });
      for (const lado of [1, -1]) {
        const banner = new THREE.Mesh(
          new THREE.PlaneGeometry(largo * 2, 2.2).rotateY((lado * Math.PI) / 2),
          faixaDaPassarela,
        );
        banner.position.set(lado * 1.52, 7.6, 0);
        g.add(banner);
      }
      const p = ponto(i, 0);
      g.position.set(p.x, em(ALTURA, i), p.z);
      g.rotation.y = anguloDa(i);
      g.traverse((o) => (o.castShadow = true));
      cena.add(g);
    } else if (marco.tipo === 'piscina') {
      const i = amostra(marco.fracao);
      const l = ladoDo(marco.lado, i);
      const d = Math.min(muroEm(l, i) + marco.distancia, ateLado(l, i) - 14);
      if (d < meia(i) + 12) continue;
      const p = ponto(i, l * d);
      const g = new THREE.Group();
      const borda = new THREE.Mesh(
        new THREE.BoxGeometry(54, 0.5, 26).translate(0, 0.25, 0),
        std({ color: '#eceae4', roughness: 0.6 }),
      );
      const agua = new THREE.Mesh(
        new THREE.PlaneGeometry(50, 22).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({
          color: '#1ea7d8',
          roughness: 0.08,
          metalness: 0.1,
          emissive: '#0b5f86',
          emissiveIntensity: 0.25,
        }),
      );
      agua.position.y = 0.52;
      g.add(borda, agua);
      // Raias da piscina olímpica.
      for (let k = -3; k <= 3; k += 1) {
        const raia = new THREE.Mesh(
          new THREE.PlaneGeometry(48, 0.25).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: '#f5f5f0' }),
        );
        raia.position.set(0, 0.55, k * 2.8);
        g.add(raia);
      }
      g.position.set(p.x, chaoEm(p.x, p.z), p.z);
      g.rotation.y = anguloDa(i);
      cena.add(g);
      ocupado.push({ x: p.x, z: p.z, r: 30 });
    } else if (marco.tipo === 'iates') {
      const casco = new THREE.BoxGeometry(16, 2.2, 4.4).translate(0, 1.1, 0);
      const cabine = new THREE.BoxGeometry(7, 2.2, 3.4).translate(-1.5, 3.3, 0);
      const branco = std({ color: '#f4f3ef', roughness: 0.35 });
      const vidro = std({ color: '#1a2430', roughness: 0.1, metalness: 0.5 });
      const a = amostra(marco.de);
      const b = amostra(marco.ate);
      const passo = Math.max(1, Math.round(26 / PASSO));
      for (let k = a; k !== b; k = (k + passo) % N) {
        if ((b - k + N) % N < passo) break;
        const l = ladoDo(marco.lado, k);
        const d = Math.min(muroEm(l, k) + marco.distancia + (k % 3) * 6, ateLado(l, k) - 6);
        if (d < meia(k) + 10) continue;
        const p = ponto(k, l * d);
        if (!livreDeObra(p.x, p.z, 8)) continue;
        const barco = new THREE.Group();
        barco.add(new THREE.Mesh(casco, branco), new THREE.Mesh(cabine, vidro));
        barco.position.set(p.x, 0.2, p.z);
        barco.rotation.y = anguloDa(k) + (k % 2 ? 0.08 : -0.08);
        barco.traverse((o) => (o.castShadow = true));
        cena.add(barco);
        ocupado.push({ x: p.x, z: p.z, r: 9 });
      }
    } else if (marco.tipo === 'podio-sobre-a-pista') {
      // Monza: o pódio fica pendurado por cima da reta, saindo do prédio dos boxes.
      const i = amostra(marco.fracao);
      const g = new THREE.Group();
      const lado = PIT_L;
      const largura = meia(i) * 2 + 10;
      const plataforma = new THREE.Mesh(
        new THREE.BoxGeometry(12, 2, largura * 0.7).translate(0, 12, 0),
        std({ color: '#d8dadf', roughness: 0.4, metalness: 0.2 }),
      );
      plataforma.position.z = lado * (largura * 0.5 - largura * 0.35);
      g.add(plataforma);
      const frente = new THREE.Mesh(
        new THREE.PlaneGeometry(largura * 0.7, 2).rotateY(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ map: textoEmFaixa('MONZA', '#c8102e'), roughness: 0.6 }),
      );
      frente.position.set(-6.02, 12, plataforma.position.z);
      g.add(frente);
      const pilar = new THREE.Mesh(new THREE.BoxGeometry(10, 14, 6).translate(0, 7, 0), concreto);
      pilar.position.z = lado * (largura * 0.5 + 3);
      g.add(pilar);
      const p = ponto(i, 0);
      g.position.set(p.x, em(ALTURA, i), p.z);
      g.rotation.y = anguloDa(i);
      g.traverse((o) => (o.castShadow = true));
      cena.add(g);
    } else if (marco.tipo === 'oval-antigo') {
      // A curva inclinada do oval antigo: concreto que sobe para fora, ao lado da pista atual.
      const a = amostra(marco.de);
      const b = amostra(marco.ate);
      const pos: number[] = [];
      const idx: number[] = [];
      let n = 0;
      for (let k = a; k !== b; k = (k + 1) % N) {
        const l = ladoDo(marco.lado, k);
        const d0 = Math.min(muroEm(l, k) + marco.distancia, ateLado(l, k) - 22);
        if (d0 < meia(k) + 8) continue;
        const p0 = ponto(k, l * d0);
        const p1 = ponto(k, l * (d0 + 16));
        const h0 = chaoEm(p0.x, p0.z);
        pos.push(p0.x, h0 + 0.3, p0.z, p1.x, h0 + 9, p1.z);
        if (n > 0) {
          const base = (n - 1) * 2;
          idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
        n += 1;
      }
      if (n > 1) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        const oval = new THREE.Mesh(
          geo,
          std({ color: '#8f8b83', roughness: 0.95, side: THREE.DoubleSide }),
        );
        oval.receiveShadow = true;
        cena.add(oval);
      }
    }
  }
}

// ---------- prédios (cidade, neon, marina...) ----------
{
  const total = Math.round(QUANTAS[MARCA]!.predios * (leve ? 0.4 : 1));
  const fachada = (() => {
    const [c, g] = tela(256);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 256, 256);
    for (let y = 8; y < 256; y += 16)
      for (let x = 6; x < 256; x += 12) {
        const v = 60 + sorteio() * 60;
        g.fillStyle = `rgb(${v},${v + 8},${v + 20})`;
        g.fillRect(x, y, 7, 9);
      }
    return paraTextura(c);
  })();
  const janelas = (() => {
    const [c, g] = tela(256);
    g.fillStyle = '#000';
    g.fillRect(0, 0, 256, 256);
    for (let y = 8; y < 256; y += 16)
      for (let x = 6; x < 256; x += 12) {
        if (sorteio() > 0.45) continue;
        g.fillStyle =
          MARCA === 'neon' && sorteio() < 0.3
            ? ['#ff2bd6', '#00e5ff', '#a64dff'][Math.floor(sorteio() * 3)]!
            : '#ffd678';
        g.fillRect(x, y, 7, 9);
      }
    return paraTextura(c);
  })();
  fachada.repeat.set(2, 3);
  janelas.repeat.set(2, 3);
  const mat = std({
    map: fachada,
    roughness: 0.6,
    metalness: 0.2,
    emissiveMap: NOITE || MARCA === 'neon' ? janelas : null,
    emissive: NOITE || MARCA === 'neon' ? '#ffffff' : '#000000',
    emissiveIntensity: NOITE ? 1.4 : 0.6,
    side: THREE.FrontSide,
  });
  const lista: THREE.Matrix4[] = [];
  const cores: THREE.Color[] = [];
  let tentativas = 0;
  while (lista.length < total && tentativas < total * 12) {
    tentativas += 1;
    const p = pontoPerto(RUA ? 140 : 380);
    const largo = 14 + sorteio() * 26;
    const fundo = 14 + sorteio() * 26;
    const raio = Math.hypot(largo, fundo) / 2;
    // Na rua, os prédios ficam logo atrás do muro; fora dela, longe da pista.
    const minimo = RUA ? MEIA + 6 : MEIA + 45;
    if (
      MURO_MAIS_LONGE(p.x, p.z) < minimo + raio ||
      naAgua(p.x, p.z, raio) ||
      !livreDeObra(p.x, p.z, raio)
    )
      continue;
    const alto =
      (MARCA === 'neon' || ID === 'monaco' || ID === 'marina_bay' ? 25 : 10) +
      sorteio() * (MARCA === 'neon' ? 120 : 45);
    lista.push(
      new THREE.Matrix4().compose(
        p,
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sorteio() * Math.PI),
        new THREE.Vector3(largo, alto, fundo),
      ),
    );
    cores.push(
      new THREE.Color().setHSL(
        0.08 + sorteio() * 0.06,
        0.1 + sorteio() * 0.25,
        MARCA === 'marina' ? 0.75 : 0.55 + sorteio() * 0.3,
      ),
    );
    ocupado.push({ x: p.x, z: p.z, r: raio });
  }
  if (lista.length) {
    const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const pr = new THREE.InstancedMesh(geo, mat, lista.length);
    lista.forEach((m, k) => {
      pr.setMatrixAt(k, m);
      pr.setColorAt(k, cores[k]!);
    });
    pr.castShadow = !leve;
    pr.receiveShadow = true;
    pr.userData.predios = true;
    cena.add(pr);
  }
  // Barcos na água (mar e marina; o lago do parque não tem).
  if (MARCA !== 'parque' && aguas.length) {
    const barcos: THREE.Matrix4[] = [];
    for (const a of aguas)
      for (let k = 0; k < 14; k += 1) {
        const x = a.x + (sorteio() - 0.5) * a.rx * 1.4;
        const z = a.z + (sorteio() - 0.5) * a.rz * 1.1;
        if (!naAgua(x, z, -12) || LIVRE(x, z) < 30) continue;
        const s = 10 + sorteio() * 30;
        barcos.push(
          new THREE.Matrix4().compose(
            new THREE.Vector3(x, 0.8, z),
            new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sorteio() * 3),
            new THREE.Vector3(s, s * 0.12, s * 0.3),
          ),
        );
      }
    const iate = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.5, 12, 6),
      std({ color: '#eeeeee', roughness: 0.3 }),
      barcos.length,
    );
    barcos.forEach((m, k) => iate.setMatrixAt(k, m));
    cena.add(iate);
  }
}

// ---------- árvores: nunca perto da pista, da água ou das obras ----------
{
  const [c, g] = tela(256);
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = '#4a3624';
  g.fillRect(120, 150, 16, 106);
  for (let k = 0; k < 900; k += 1) {
    const a = sorte() * Math.PI * 2;
    const r = Math.sqrt(sorte());
    const x = 128 + Math.cos(a) * r * 100;
    const y = 110 + Math.sin(a) * r * 95;
    const luz = 0.55 + (128 - y) / 380 + (x - 128) / 600 + sorte() * 0.25;
    g.fillStyle = `rgb(${30 * luz},${70 * luz},${28 * luz})`;
    g.beginPath();
    g.arc(x, y, 6 + sorte() * 10, 0, Math.PI * 2);
    g.fill();
  }
  const t = paraTextura(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  // Três placas cruzadas (de perto parece menos "papelão" que duas).
  const p1 = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const geo = mergeGeometries([
    p1,
    p1.clone().rotateY(Math.PI / 3),
    p1.clone().rotateY((2 * Math.PI) / 3),
  ])!;
  const nn = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let k = 0; k < nn.count; k += 1) nn.setXYZ(k, 0.25, 0.95, 0.15);
  const mat = new THREE.MeshBasicMaterial({
    map: t,
    alphaTest: 0.5,
    alphaToCoverage: MSAA,
    side: THREE.DoubleSide,
  });
  const lugares: THREE.Matrix4[] = [];
  const cores: THREE.Color[] = [];
  const total = Math.round(QUANTAS[MARCA]!.arvores * (leve ? 0.35 : 1));
  let tentativas = 0;
  while (lugares.length < total && tentativas < total * 10) {
    tentativas += 1;
    const p = pontoPerto(FLORESTA ? 260 : 420);
    const s = 9 + sorteio() * 11;
    // Fora do muro e do alambrado, com folga para a copa (metade da altura).
    const longe = LIVRE(p.x, p.z);
    if (
      longe < (FLORESTA ? MEIA + 22 : MEIA + 32) + s * 0.5 ||
      naAgua(p.x, p.z, s) ||
      !livreDeObra(p.x, p.z, s * 0.5)
    )
      continue;
    lugares.push(
      new THREE.Matrix4().compose(
        p,
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sorteio() * 3),
        new THREE.Vector3(s, s, s),
      ),
    );
    cores.push(
      new THREE.Color().setHSL(
        AREIA ? 0.22 : 0.2 + sorteio() * 0.1,
        0.3,
        (hora === 'entardecer' ? 0.42 : NOITE ? 0.3 : 0.62) + sorteio() * 0.18,
      ),
    );
  }
  const arv = new THREE.InstancedMesh(geo, mat, Math.max(1, lugares.length));
  arv.count = lugares.length;
  lugares.forEach((m, k) => {
    arv.setMatrixAt(k, m);
    arv.setColorAt(k, cores[k]!);
  });
  arv.userData.arvores = true;
  cena.add(arv);
}

// ---------- morros no horizonte (não na cidade de neon) ----------
if (MARCA !== 'neon') {
  const [c, g] = (() => {
    const cc = document.createElement('canvas');
    cc.width = 2048;
    cc.height = 256;
    return [cc, cc.getContext('2d')!] as const;
  })();
  const perfil = ruido(256, [
    [6, 0.5],
    [17, 0.3],
    [41, 0.2],
  ]);
  for (const [camada, cor, alt] of [
    [0, NOITE ? '#141a26' : AREIA ? '#b9a27f' : '#7d93a6', 0.9],
    [1, NOITE ? '#10141c' : AREIA ? '#a68c66' : '#6c8475', 0.55],
  ] as const) {
    g.fillStyle = cor;
    g.beginPath();
    g.moveTo(0, 256);
    for (let x = 0; x <= 2048; x += 4) {
      const v = perfil[(Math.floor(x / 8) % 256) + camada * 40 * 256]!;
      g.lineTo(x, 256 - v * 200 * alt * (AREIA ? 0.35 : 1) - 20);
    }
    g.lineTo(2048, 256);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = 3;
  const anel = new THREE.Mesh(
    new THREE.CylinderGeometry(3800, 3800, 420, 64, 1, true),
    new THREE.MeshBasicMaterial({
      map: t,
      transparent: true,
      side: THREE.BackSide,
      fog: false,
      color: hora === 'entardecer' ? '#e8b99a' : '#ffffff',
      opacity: CHUVA ? 0.35 : 0.85,
      depthWrite: false,
    }),
  );
  anel.position.set(mx, 170, mz);
  anel.renderOrder = -30;
  cena.add(anel);
}

// ---------- refletores de noite (postes dos dois lados, como no 2D) ----------
if (NOITE) {
  const lista: THREE.Matrix4[] = [];
  const passo = Math.max(2, Math.round(N / 80));
  for (let i = 0; i < N; i += passo)
    for (const l of [1, -1] as const) {
      const d = Math.min(muroEm(l, i) + 2, ateLado(l, i) - 1);
      if (d < meia(i) + 2) continue;
      lista.push(new THREE.Matrix4().makeTranslation(ponto(i, l * d).x, 0, ponto(i, l * d).z));
    }
  const poste = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.2, 0.3, 14, 6).translate(0, 7, 0),
    std({ color: '#3a3c42' }),
    lista.length,
  );
  const cabeca = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.4, 0.6, 1.2).translate(0, 14.2, 0),
    new THREE.MeshBasicMaterial({ color: '#fff3cf' }),
    lista.length,
  );
  // Brilho no asfalto embaixo de cada poste (luz falsa, barata).
  const [c, g] = tela(128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,236,190,0.16)');
  gr.addColorStop(1, 'rgba(255,236,190,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const poca = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: paraTextura(c),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    lista.length,
  );
  poca.renderOrder = -1;
  lista.forEach((m, k) => {
    poste.setMatrixAt(k, m);
    cabeca.setMatrixAt(k, m);
    const p = new THREE.Vector3().setFromMatrixPosition(m);
    poca.setMatrixAt(
      k,
      new THREE.Matrix4().compose(
        p.setY(0.04),
        new THREE.Quaternion(),
        new THREE.Vector3(26, 1, 26),
      ),
    );
  });
  cena.add(poste, cabeca, poca);
}

// ---------- placas 3-2-1 (mesma regra e mesmo lugar do 2D) e pórtico ----------
{
  const metros = (circuito.comprimento ?? 5) * 1000;
  const porMetro = A2 / metros;
  const faces = ['3', '2', '1'].map((t) => {
    const [c, g] = tela(128);
    g.fillStyle = '#f4f4f0';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#111';
    g.lineWidth = 8;
    g.strokeRect(4, 4, 120, 120);
    g.fillStyle = '#111';
    g.font = 'bold 92px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(t, 64, 98);
    return std({ map: paraTextura(c) });
  });
  for (const t of DOIS.trechos) {
    let maisRapida = 0;
    for (let j = 1; j <= 40; j += 1) maisRapida = Math.max(maisRapida, DOIS.vel(t.inicio - j));
    if (maisRapida < 0.85 || DOIS.vel(t.apice) > 0.45) continue;
    const l = foraDa(t.apice);
    [300, 200, 100].forEach((m, k) => {
      const i = ((de2(t.inicio - Math.round(m * porMetro)) % N) + N) % N;
      const d = Math.min(meia(i) + 2.6, muroEm(l, i) - 0.6);
      if (d < meia(i) + 1) return;
      // Face grande (±x) virada para quem vem: a placa fica de frente para o carro.
      const placa = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.3, 1.3), [
        faces[k]!,
        faces[k]!,
        aco,
        aco,
        aco,
        aco,
      ]);
      placa.position.copy(ponto(i, l * d)).setY(1.2);
      placa.rotation.y = anguloDa(i);
      placa.castShadow = true;
      placa.userData.placa = m;
      cena.add(placa);
    });
  }
  const portico = new THREE.Group();
  const metal = std({ color: '#1d2026', metalness: 0.6, roughness: 0.4 });
  const viga = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, meia(0) * 2 + 6), metal);
  viga.position.y = 7.5;
  const pe = new THREE.BoxGeometry(0.8, 7.5, 0.8).translate(0, 3.75, 0);
  for (const z of [meia(0) + 3, -meia(0) - 3]) {
    const p = new THREE.Mesh(pe, metal);
    p.position.z = z;
    portico.add(p);
  }
  portico.add(viga);
  for (let k = 0; k < 5; k += 1)
    for (const y of [7.2, 7.8]) {
      const luz = new THREE.Mesh(
        new THREE.CircleGeometry(0.2, 16),
        new THREE.MeshBasicMaterial({ color: '#2a0505' }),
      );
      luz.position.set(-0.61, y, (k - 2) * 0.75);
      luz.rotation.y = -Math.PI / 2;
      portico.add(luz);
    }
  portico.position.copy(noTracado(0, 0));
  portico.rotation.y = anguloDa(0);
  portico.traverse((o) => (o.castShadow = true));
  cena.add(portico);
}

// ---------- ponte de Suzuka: a reta de trás passa por cima ----------
if (PONTE) {
  const concreto = std({ color: '#9d9a93', roughness: 0.85 });
  const partes: THREE.BufferGeometry[] = [];
  const meio = Math.round(48 / PASSO);
  for (let j = -meio; j <= meio; j += 1) {
    const k = (((PONTE.cima + j) % N) + N) % N;
    const laje = new THREE.BoxGeometry(PASSO * 1.08, 1.3, meia(k) * 2 + 3.4);
    laje.rotateY(anguloDa(k)).translate(em(X, k), em(ALTURA, k) - 0.68, em(Z, k));
    partes.push(laje);
    for (const l of [1, -1]) {
      const p = ponto(k, l * (meia(k) + 1.5));
      partes.push(
        new THREE.BoxGeometry(PASSO * 1.08, 1.05, 0.3)
          .rotateY(anguloDa(k))
          .translate(p.x, em(ALTURA, k) + 0.5, p.z),
      );
    }
  }
  // Pilares dos dois lados da pista de baixo.
  for (const j of [-14, 14]) {
    const k = (((PONTE.cima + j) % N) + N) % N;
    for (const l of [1, -1]) {
      const p = ponto(k, l * (meia(k) + 4));
      const alto = em(ALTURA, k) - CHAO.H(p.x, p.z);
      partes.push(
        new THREE.BoxGeometry(1.4, alto, 1.4).translate(
          p.x,
          CHAO.H(p.x, p.z) + alto / 2 - 1.2,
          p.z,
        ),
      );
    }
  }
  const ponte = new THREE.Mesh(mergeGeometries(partes.map((g) => g.toNonIndexed())), concreto);
  ponte.castShadow = ponte.receiveShadow = true;
  ponte.renderOrder = -19; // antes do asfalto (que não grava profundidade e vai por cima)
  ponte.userData.porAmostra = true;
  cena.add(ponte);
}

// ---------- tudo o que está em volta acompanha o relevo ----------
if (!CHAO.plano) {
  const v = new THREE.Vector3();
  const mt = new THREE.Matrix4();
  for (const o of [...cena.children]) {
    if (
      o.userData.porAmostra ||
      o === ceu ||
      (o instanceof THREE.Light && !(o as THREE.PointLight).isPointLight)
    )
      continue;
    o.updateMatrixWorld(true);
    if (o instanceof THREE.InstancedMesh) {
      for (let k = 0; k < o.count; k += 1) {
        o.getMatrixAt(k, mt);
        v.setFromMatrixPosition(mt).applyMatrix4(o.matrixWorld);
        mt.elements[13] += CHAO.H(v.x, v.z);
        o.setMatrixAt(k, mt);
      }
      o.instanceMatrix.needsUpdate = true;
      o.computeBoundingSphere();
      continue;
    }
    const geo = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (o instanceof THREE.Mesh && geo && o.position.lengthSq() < 1 && o.scale.x === 1) {
      geo.computeBoundingBox();
      const tam = geo.boundingBox!.getSize(v);
      if (tam.x > 40 || tam.z > 40) {
        // Malha já no lugar do mundo (prédios, árvores juntas): cada ponto sobe com o chão.
        const P = geo.attributes.position!;
        for (let k = 0; k < P.count; k += 1) P.setY(k, P.getY(k) + CHAO.H(P.getX(k), P.getZ(k)));
        P.needsUpdate = true;
        geo.computeBoundingSphere();
        continue;
      }
    }
    o.position.y += CHAO.H(o.position.x, o.position.z);
  }
}

// ---------- o caminho do carro: linha ideal lisa (curva de Catmull-Rom) ----------
// Antes: reta entre pontos a cada 2,5 m e a direção olhando 3 m à frente.
// A direção mudava aos trancos a cada ponto (os "mini teleportes").
const LX = new Float64Array(N);
const LZ = new Float64Array(N);
for (let i = 0; i < N; i += 1) {
  LX[i] = X[i]! + NX(i) * LINHA_LISA[i]!;
  LZ[i] = Z[i]! + NZ(i) * LINHA_LISA[i]!;
}
const LXs = suavizar(LX as Float64Array, 2, 2);
const LZs = suavizar(LZ as Float64Array, 2, 2);
function noCaminho(s: number, lado: number) {
  const f = (((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO) / PASSO;
  const i = Math.floor(f);
  const t = f - i;
  // O desvio de lado nunca tira o carro do asfalto (antes, na chicane, rival ia parar na brita).
  const P = (k: number) => {
    const ok =
      Math.max(-(meia(k) - 1.3), Math.min(meia(k) - 1.3, em(LINHA_LISA, k) + lado)) -
      em(LINHA_LISA, k);
    return [em(LXs, k) + NX(k) * ok, em(LZs, k) + NZ(k) * ok] as const;
  };
  const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
  const cr = (p0: number, p1: number, p2: number, p3: number) =>
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  const dcr = (p0: number, p1: number, p2: number, p3: number) =>
    0.5 *
    (-p0 + p2 + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t + 3 * (-p0 + 3 * p1 - 3 * p2 + p3) * t * t);
  return {
    x: cr(a[0], b[0], c[0], d[0]),
    z: cr(a[1], b[1], c[1], d[1]),
    rumo: -Math.atan2(dcr(a[1], b[1], c[1], d[1]), dcr(a[0], b[0], c[0], d[0])),
  };
}

// ---------- carros ----------
const carregador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
interface Carro {
  raiz: THREE.Group;
  rodas: THREE.Object3D[];
  dianteiras: THREE.Object3D[];
  volante?: THREE.Object3D | undefined;
  tela?: { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; ultimo: string } | undefined;
  sombra: THREE.Mesh;
  s: number;
  ritmo: number;
  lado: number;
  raioRoda: number;
  altura: number;
  esterco: number;
  rumoAnterior?: number;
  /** Piloto: velocidade de lado (m/s), deriva (rad), rolagem e arfagem do chassi, ângulo da roda. */
  vl?: number;
  deriva?: number;
  inclinaChassi?: number;
  arfaChassi?: number;
  kmhAntes?: number;
  angRoda?: number;
}
/**
 * O eixo de verdade da roda: os pontos da banda de rodagem (os mais longe do
 * meio) formam um cilindro; o centro é a média deles e o eixo é a direção em
 * que eles menos se espalham (a largura do pneu, menor que o diâmetro).
 */
function eixoDaRoda(pivo: THREE.Object3D) {
  pivo.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(pivo.matrixWorld).invert();
  const pts: THREE.Vector3[] = [];
  pivo.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const p = o.geometry.attributes.position!;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const passo = Math.max(1, Math.floor(p.count / 6000));
    for (let i = 0; i < p.count; i += passo)
      pts.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m));
  });
  const padrao = { centro: new THREE.Vector3(), eixo: new THREE.Vector3(0, 0, 1) };
  if (pts.length < 30) return padrao;
  // Banda: distância do eixo z do pivô acima de 85% da maior.
  const raio = (v: THREE.Vector3) => Math.hypot(v.x, v.y);
  const maior = Math.max(...pts.map(raio));
  let banda = pts.filter((v) => raio(v) > maior * 0.85);
  let centro = new THREE.Vector3();
  let eixo = new THREE.Vector3(0, 0, 1);
  for (let volta = 0; volta < 3; volta += 1) {
    centro = banda.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(banda.length);
    const C = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (const v of banda) {
      const d = [v.x - centro.x, v.y - centro.y, v.z - centro.z];
      for (let a = 0; a < 3; a += 1)
        for (let b = 0; b < 3; b += 1) C[a * 3 + b] = C[a * 3 + b]! + d[a]! * d[b]!;
    }
    // Menor autovetor: potência em (traço·I − C).
    const tr = C[0]! + C[4]! + C[8]!;
    let w = [eixo.x, eixo.y, eixo.z];
    for (let k = 0; k < 100; k += 1) {
      const n = [0, 1, 2].map(
        (a) => tr * w[a]! - (C[a * 3]! * w[0]! + C[a * 3 + 1]! * w[1]! + C[a * 3 + 2]! * w[2]!),
      );
      const len = Math.hypot(...n) || 1;
      w = n.map((x) => x / len);
    }
    eixo = new THREE.Vector3(...(w as [number, number, number]));
    if (eixo.z < 0) eixo.negate();
    // Refaz a banda medindo a distância do eixo achado.
    const r2 = (v: THREE.Vector3) => v.clone().sub(centro).projectOnPlane(eixo).length();
    const m2 = Math.max(...pts.map(r2));
    banda = pts.filter((v) => r2(v) > m2 * 0.85);
    if (banda.length < 20) return padrao;
  }
  // Escolhe o eixo que menos "balança": gira os pontos em volta de cada candidato e mede
  // quanto a caixa deles muda (roda redonda no eixo certo: a caixa não muda).
  const balanco = (c: THREE.Vector3, e: THREE.Vector3) => {
    const amostra = pts.filter((_, i) => i % 3 === 0);
    const ext: number[][] = [];
    for (let k = 0; k < 8; k += 1) {
      const q = new THREE.Quaternion().setFromAxisAngle(e, (k / 8) * Math.PI);
      const b = new THREE.Box3();
      for (const v of amostra) b.expandByPoint(v.clone().sub(c).applyQuaternion(q));
      ext.push([b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z]);
    }
    let soma = 0;
    for (let d = 0; d < 6; d += 1)
      soma += Math.max(...ext.map((x) => x[d]!)) - Math.min(...ext.map((x) => x[d]!));
    // Deriva: quanto o MEIO da caixa anda girando (roda fora do centro ou torta). A malha
    // leve tem poucos lados e a caixa muda de tamanho girando, mas o meio fica parado.
    let deriva = 0;
    for (const x of ext)
      for (const y of ext)
        deriva = Math.max(
          deriva,
          Math.hypot(
            (x[0]! + x[3]! - y[0]! - y[3]!) / 2,
            (x[1]! + x[4]! - y[1]! - y[4]!) / 2,
            (x[2]! + x[5]! - y[2]! - y[5]!) / 2,
          ),
        );
    derivas.set(e, deriva);
    return soma;
  };
  const derivas = new Map<THREE.Vector3, number>();
  const centroZ = new THREE.Vector3(centro.x, centro.y, 0);
  const candidatos = [
    { centro: new THREE.Vector3(), eixo: new THREE.Vector3(0, 0, 1) },
    { centro: centroZ, eixo: new THREE.Vector3(0, 0, 1) },
    { centro, eixo },
  ].filter((x) => x.eixo.z > Math.cos(THREE.MathUtils.degToRad(40)));
  let melhor = candidatos[0]!,
    nota = Infinity;
  for (const x of candidatos) {
    const n = balanco(x.centro, x.eixo);
    if (n < nota - 1e-4) {
      nota = n;
      melhor = x;
    }
  }
  (pivo.userData as { balanco?: number }).balanco = Number.isFinite(nota) ? nota : 1;
  (pivo.userData as { deriva?: number }).deriva = derivas.get(melhor.eixo) ?? 1;
  return melhor;
}
const cache = new Map<string, Promise<THREE.Group>>();
function baixar(modelo: string, detalhe: 'leve' | 'completo') {
  const chave = modelo + detalhe;
  let p = cache.get(chave);
  if (!p) {
    p = carregador.loadAsync(`/modelos/${modelo}/${ARQ2[modelo]![detalhe]}`).then(({ scene }) => {
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.material = Array.isArray(o.material)
            ? o.material.map(materialRealista)
            : materialRealista(o.material);
          for (const m of Array.isArray(o.material) ? o.material : [o.material])
            if (/_number|^numbers/.test(m.name) && m.alphaTest === 0) m.alphaTest = 0.35;
        }
      });
      return scene;
    });
    cache.set(chave, p);
  }
  return p;
}
// Sombra de contato: escurece o asfalto bem embaixo do carro (o sol sozinho deixava o carro "flutuando").
const sombraTex = (() => {
  const [c, g] = tela(128);
  const gr = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.75)');
  gr.addColorStop(0.6, 'rgba(0,0,0,0.45)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const sombraMat = new THREE.MeshBasicMaterial({
  map: sombraTex,
  transparent: true,
  depthWrite: false,
  opacity: NOITE ? 0.85 : 0.7,
  polygonOffset: true,
  polygonOffsetFactor: -4,
  polygonOffsetUnits: -12,
});
async function montarCarro(modelo: string, s: number, ritmo: number, meu: boolean): Promise<Carro> {
  const raiz = (await baixar(modelo, meu && !leve ? 'completo' : 'leve')).clone(true);
  raiz.updateMatrixWorld(true);
  const rodas: THREE.Object3D[] = [];
  const dianteiras: THREE.Object3D[] = [];
  const comEixo: THREE.Object3D[] = [];
  raiz.traverse((o) => {
    if (o.userData.eixo && /^roda/.test(o.name)) comEixo.push(o);
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  // Raio de verdade do pneu (o modelo diz) e a altura para o pneu tocar o asfalto.
  let raioRoda = 0.36;
  let baixo = Infinity;
  for (const peca of comEixo) {
    const caixa = new THREE.Box3().setFromObject(peca);
    raioRoda = (caixa.max.y - caixa.min.y) / 2;
    baixo = Math.min(baixo, caixa.min.y);
  }
  const altura = 0.02 - (Number.isFinite(baixo) ? baixo : 0) - 0.008; // 8 mm de pneu amassado
  for (const peca of comEixo) {
    const pivo = new THREE.Group();
    pivo.rotation.order = 'YXZ';
    pivo.position.set(...(peca.userData.eixo as [number, number, number]));
    raiz.add(pivo);
    pivo.updateMatrixWorld(true);
    pivo.attach(peca);
    // A roda gira no eixo DELA, não no eixo lateral do carro: no modelo as rodas têm
    // cambagem (frente ~5°) e algumas malhas leves vêm tortas (até ~35°). Girar em z
    // fazia a roda "balançar" como se estivesse empenada.
    const { centro, eixo } = eixoDaRoda(pivo);
    // Gira quando o meio da roda anda menos de 4 cm numa volta (a malha leve, de poucos
    // lados, anda 1–3 cm: de longe não se vê). Antes o teste era o tamanho da caixa, que na
    // malha leve sempre falhava e deixava as rodas dos rivais paradas.
    const redonda = ((pivo.userData as { deriva?: number }).deriva ?? 1) < 0.04;
    // O pivô vai para o centro de verdade da roda: a dianteira esterça em volta de si mesma
    // (no ponto do modelo ela girava em volta de um ponto fora do centro e "andava").
    pivo.position.add(centro);
    peca.position.sub(centro);
    pivo.updateMatrixWorld(true);
    const giro = new THREE.Group();
    giro.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), eixo);
    giro.userData.base = giro.quaternion.clone();
    giro.userData.redonda = redonda;
    pivo.add(giro);
    pivo.updateMatrixWorld(true);
    giro.attach(peca);
    rodas.push(giro);
    if (/^rodaF/.test(peca.name)) dianteiras.push(pivo);
  }
  let volante: THREE.Object3D | undefined;
  let telaV: Carro['tela'];
  if (meu) {
    const original = raiz.getObjectByName('volante');
    const detalhado = (await carregador.loadAsync(`/modelos/${modelo}/${ARQ2[modelo]!.volante}`))
      .scene;
    detalhado.traverse((o) => {
      if (o instanceof THREE.Mesh)
        o.material = Array.isArray(o.material)
          ? o.material.map(materialRealista)
          : materialRealista(o.material);
    });
    if (original) {
      const centro = new THREE.Box3().setFromObject(original).getCenter(new THREE.Vector3());
      raiz.worldToLocal(centro);
      original.visible = false;
      const pivo = new THREE.Group();
      pivo.position.copy(centro);
      pivo.add(detalhado);
      raiz.add(pivo);
      volante = pivo;
      // A tela do volante (LCD) mostra a marcha e o km/h, como no carro de verdade.
      pivo.updateMatrixWorld(true);
      let lcd: THREE.Mesh | undefined;
      detalhado.traverse((o) => {
        if (o instanceof THREE.Mesh && /lcd/i.test((o.material as THREE.Material).name ?? ''))
          lcd = o;
      });
      if (lcd) {
        const caixa = new THREE.Box3();
        lcd.geometry.computeBoundingBox();
        caixa
          .copy(lcd.geometry.boundingBox!)
          .applyMatrix4(
            new THREE.Matrix4().copy(pivo.matrixWorld).invert().multiply(lcd.matrixWorld),
          );
        const tam = caixa.getSize(new THREE.Vector3());
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 128;
        const ctx = c.getContext('2d')!;
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        const plano = new THREE.Mesh(
          new THREE.PlaneGeometry(Math.max(tam.z, 0.05), Math.max(tam.y, 0.03)),
          new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
        );
        plano.rotation.y = -Math.PI / 2; // de frente para o piloto (olhando para +x)
        plano.position.copy(caixa.getCenter(new THREE.Vector3())).setX(caixa.min.x - 0.002);
        pivo.add(plano);
        telaV = { ctx, tex, ultimo: '' };
      }
    }
  }
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 2.6).rotateX(-Math.PI / 2), sombraMat);
  sombra.renderOrder = -2;
  cena.add(sombra);
  cena.add(raiz);
  return {
    raiz,
    rodas,
    dianteiras,
    volante,
    tela: telaV,
    sombra,
    s,
    ritmo,
    lado: 0,
    raioRoda,
    altura,
    esterco: 0,
  };
}

// ---------- câmeras e acabamento de lente ----------
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 12000);
const POSES = {
  // A livre usa só o campo de visão: a posição vem da órbita (orbita.ts).
  livre: { pos: new THREE.Vector3(-7.5, 2.1, 0), olha: new THREE.Vector3(4, 0.8, 0), fov: 58 },
  cockpit: { pos: new THREE.Vector3(0.32, 0.82, 0), olha: new THREE.Vector3(10, 0.52, 0), fov: 76 },
  halo: { pos: new THREE.Vector3(0.3, 1.04, 0), olha: new THREE.Vector3(10, 0.74, 0), fov: 74 },
  tcam: { pos: new THREE.Vector3(-0.12, 1.36, 0), olha: new THREE.Vector3(10, 0.5, 0), fov: 66 },
  chase: { pos: new THREE.Vector3(-7.5, 2.1, 0), olha: new THREE.Vector3(4, 0.8, 0), fov: 56 },
  cima: { pos: new THREE.Vector3(-40, 160, 0.01), olha: new THREE.Vector3(60, 0, 0), fov: 60 },
};
const ORDEM_DAS_CAMERAS = ['livre', 'chase', 'tcam', 'halo', 'cockpit'] as const;
const NOMES_DAS_CAMERAS = INGLES
  ? { livre: 'Free 360°', chase: 'Chase', tcam: 'T-Cam', halo: 'Halo', cockpit: 'Driver' }
  : { livre: 'Livre 360°', chase: 'Atrás', tcam: 'T-Cam', halo: 'Halo', cockpit: 'Piloto' };
// A câmera livre: arrastar gira em volta do carro, roda/pinça aproxima (orbita.ts).
const orbita = criarOrbita(renderer.domElement, () => {
  if (CAMERA !== 'livre') trocarCamera('livre');
  document.body.dataset.mexeu = 'sim';
});
setTimeout(() => (document.body.dataset.mexeu = 'sim'), 12_000);
function trocarCamera(nova: (typeof ORDEM_DAS_CAMERAS)[number]) {
  CAMERA = nova;
  for (const botao of document.querySelectorAll<HTMLButtonElement>('#cams [data-cam]'))
    botao.setAttribute('aria-pressed', String(botao.dataset.cam === nova));
}
{
  // Os botões das câmeras (também dentro da tela da corrida, onde o C não chega).
  const barra = document.getElementById('cams');
  if (barra) {
    for (const nome of ORDEM_DAS_CAMERAS) {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.dataset.cam = nome;
      botao.textContent = NOMES_DAS_CAMERAS[nome];
      botao.addEventListener('click', () => trocarCamera(nome));
      barra.insertBefore(botao, document.getElementById('foco-antes'));
    }
    const antes = document.getElementById('foco-antes');
    const depois = document.getElementById('foco-depois');
    antes?.addEventListener('click', () => focarProximo(-1));
    depois?.addEventListener('click', () => focarProximo(1));
    if (INGLES) {
      barra.setAttribute('aria-label', 'Camera');
      antes?.setAttribute('aria-label', 'Previous car');
      depois?.setAttribute('aria-label', 'Next car');
      const dica = document.getElementById('dica-livre');
      if (dica)
        dica.textContent = 'Drag to orbit · wheel or pinch: zoom · double-click: behind the car';
    }
    trocarCamera(CAMERA === 'cima' ? 'livre' : CAMERA);
    if (q.get('camera') === 'cima') CAMERA = 'cima';
  }
}
addEventListener('keydown', (e) => {
  if (e.key === 'c' || e.key === 'C') {
    const ordem = ORDEM_DAS_CAMERAS;
    trocarCamera(ordem[(ordem.indexOf(CAMERA as (typeof ordem)[number]) + 1) % ordem.length]!);
  }
  if (e.key === 'v' || e.key === 'V') orbita.voltarParaTras();
  if (e.key === '+' || e.key === '=') orbita.aproximar(1 / 1.25);
  if (e.key === '-' || e.key === '_') orbita.aproximar(1.25);
  if (e.key === '[' || e.key === ']') focarProximo(e.key === ']' ? 1 : -1);
});

// Antisserrilhado: MSAA 4x no quadro do compositor (bordas do carro, muros, alambrado)
// + SMAA no fim. No PC fraco, só o SMAA.
const alvo = new THREE.WebGLRenderTarget(1, 1, {
  type: THREE.HalfFloatType,
  samples: leve ? 0 : 4,
});
const compositor = new EffectComposer(renderer, alvo);
compositor.setPixelRatio(renderer.getPixelRatio());
compositor.setSize(innerWidth, innerHeight);
compositor.addPass(new RenderPass(cena, camera));
const brilho = new UnrealBloomPass(
  new THREE.Vector2(innerWidth / 2, innerHeight / 2),
  NOITE ? 0.5 : 0.22,
  0.5,
  NOITE ? 0.8 : 0.92,
);
if (!leve && (q.get('brilho') === '1' || NOITE)) compositor.addPass(brilho);
const lente = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    velocidade: { value: 0 },
    amostras: { value: leve ? 4 : 10 },
    chuva: { value: CHUVA ? 1 : 0 },
    tempo: { value: 0 },
  },
  vertexShader:
    'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float velocidade; uniform int amostras; uniform float chuva; uniform float tempo; varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){
    vec2 centro = vec2(0.5,0.55); vec2 d = vUv-centro; float r = length(d);
    float forca = velocidade*smoothstep(0.18,0.75,r)*0.045;
    vec3 cor = vec3(0.0); float soma = 0.0;
    for (int k=0;k<12;k++){ if(k>=amostras) break; float t=float(k)/float(amostras); cor += texture2D(tDiffuse, vUv - d*forca*t).rgb; soma+=1.0; }
    cor/=soma;
    cor.r = mix(cor.r, texture2D(tDiffuse, vUv + d*0.0025*r).r, 0.5);
    cor.b = mix(cor.b, texture2D(tDiffuse, vUv - d*0.0025*r).b, 0.5);
    if (chuva > 0.5) {
      // Riscos de chuva passando pela tela (rápidos, finos, inclinados pela velocidade).
      vec2 p = vec2(vUv.x*90.0 + vUv.y*(8.0+velocidade*20.0), vUv.y*3.0 + tempo*6.0);
      float coluna = floor(p.x); float fase = h(vec2(coluna,1.0));
      float gota = smoothstep(0.92,1.0,fract(p.y + fase*7.0)) * step(0.55, fase) * smoothstep(0.45,0.0,abs(fract(p.x)-0.5));
      cor = mix(cor, vec3(0.82,0.86,0.9), gota*0.35);
      cor = mix(cor, vec3(0.6,0.64,0.68), 0.12);
    }
    float vin = smoothstep(0.95,0.35,r);
    cor *= mix(0.72,1.0,vin);
    gl_FragColor = vec4(cor,1.0);
  }`,
});
compositor.addPass(lente);
compositor.addPass(new OutputPass());
if (!leve) compositor.addPass(new SMAAPass());
const cor = new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader:
    'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; float l=dot(c,vec3(0.299,0.587,0.114)); c=mix(vec3(l),c,1.12); c=smoothstep(-0.03,1.02,c); gl_FragColor=vec4(c,1.0);} `,
});
compositor.addPass(cor);

// ---------- PC lento: a qualidade se ajusta sozinha ----------
// Mede o tempo de cada quadro; abaixo de ~40 quadros por segundo baixa a resolução aos
// poucos, depois tira a sombra e os efeitos de lente. Sobrando folga, volta a subir.
const ESCALA_BASE = renderer.getPixelRatio();
let escalaAgora = ESCALA_BASE;
let posLigado = true;
let mediaDoQuadro = 16;
let ultimoAjuste = 0;
let ultimoQuadroReal = 0;
let degrau = 0; // 0 normal · 1 sem sombra · 2 sem efeitos de lente
function trocarEscala(nova: number) {
  escalaAgora = nova;
  renderer.setPixelRatio(nova);
  compositor.setPixelRatio(nova);
  renderer.setSize(innerWidth, innerHeight);
  compositor.setSize(innerWidth, innerHeight);
}
function ajustarQualidade(agora: number) {
  const passo = ultimoQuadroReal ? agora - ultimoQuadroReal : 16;
  ultimoQuadroReal = agora;
  if (passo > 1500) return; // aba escondida ou pausa longa: não conta
  mediaDoQuadro += (Math.min(100, passo) - mediaDoQuadro) * 0.05;
  if (agora - ultimoAjuste < 1500) return;
  if (mediaDoQuadro > 25) {
    ultimoAjuste = agora;
    if (escalaAgora > 0.55) trocarEscala(Math.max(0.5, escalaAgora * 0.85));
    else if (degrau === 0) {
      degrau = 1;
      sol.castShadow = false;
    } else if (degrau === 1) {
      degrau = 2;
      posLigado = false;
    }
  } else if (mediaDoQuadro < 14 && agora - ultimoAjuste > 6000) {
    ultimoAjuste = agora;
    if (degrau === 2) {
      degrau = 1;
      posLigado = true;
    } else if (escalaAgora < ESCALA_BASE) trocarEscala(Math.min(ESCALA_BASE, escalaAgora / 0.85));
  }
}

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  compositor.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

// ---------- chuva: spray atrás dos carros ----------
const spray = (() => {
  if (!CHUVA) return null;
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
      size: 3.2,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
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

// ---------- a corrida de verdade: o 3D lê o mesmo quadro do 2D ----------
// Antes o 3D andava sozinho (somando a velocidade do perfil). Agora ele pega,
// a cada quadro, onde cada carro está na corrida do site: o mesmo motor
// (CorridaAoVivo e Classificacao), o mesmo relógio, o mesmo quadroDaCorrida,
// a mesma parada no box (box.ts) e o mesmo Pit Pop.

const MODO = (FOTO ? 'corrida' : (q.get('modo') ?? 'corrida')) as 'corrida' | 'classificacao';
const EQUIPE = FOTO?.corrida.carros[VOCE]?.equipe ?? q.get('equipe') ?? 'mclaren';
const SEMENTE = Number(q.get('semente') ?? '7');
const SESSAO = Math.max(0, Math.min(2, Number(q.get('sessao') ?? '3') - 1));
const GRAVAR = q.get('gravar') === '1';
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches || q.get('calmo') === '1';

// ---------- o grid, a classificação e a corrida (igual a largarNoNavegador do site) ----------
const meuCarro = carroParaCorrida(
  'voce',
  {
    versao: 1,
    nome: 'Você',
    base: { ano: 2026, equipe: EQUIPE },
    pecas: {},
    pintura: null,
    volante: null,
  },
  null,
  ESTRATEGIA_PADRAO,
)!;
const TOTAL = FOTO?.corrida.voltas ?? voltasDaCorrida(ID);
const CLIMA = CHUVA ? ('forte' as const) : ('seco' as const);
const largadores = [
  paraLargada(meuCarro, CHUVA ? 'chuva' : 'medio', 'normal'),
  ...carrosOficiais(gridDeReserva(), circuito, SEMENTE, CLIMA, 1),
];
const pedidoBase = { semente: SEMENTE, circuito, voltas: TOTAL, carros: largadores, clima: CLIMA };
const classificacao = new Classificacao(pedidoBase);
const SESSOES: ResultadoDaSessao[] = [];
while (!classificacao.terminou) SESSOES.push(classificacao.proximaSessao());
const motor = new CorridaAoVivo({ ...pedidoBase, grid: classificacao.grid() });
let VOLTAS: VoltaDaCorrida[] = FOTO ? FOTO.voltas : [motor.largada()];
if (!FOTO) while (!motor.terminou) VOLTAS.push(motor.proximaVolta());
const DTO = FOTO
  ? FOTO.corrida
  : ({
      circuito: ID,
      voltas: TOTAL,
      tempoDaVolta: circuito.tempoDaVolta,
      carros: largadores.map((c) => carroNaTela(c, null)),
    } as Pick<CorridaAoVivoDTO, 'circuito' | 'carros' | 'voltas' | 'tempoDaVolta'>);
// Corrida de verdade (vinda do 2D): pode estar no meio; o relógio para na última volta pronta.
let FIM_DAS_VOLTAS = FOTO ? (tempoEm(VOLTAS, VOCE, VOLTAS.length - 1) ?? Infinity) : Infinity;
const EQUIPES = equipesNaOrdem(DTO.carros);
const CORES = coresDosCarros(DTO.carros);
const mapa = (f: number) => pista.distanciaNoTempo(f);

// As paradas de cada carro (uma vez só: a mesma conta do 2D, box.ts).
const paradasDe = (): ParadaNaTela[][] =>
  DTO.carros.map((c, k) => {
    const lista: ParadaNaTela[] = [];
    for (let v = 1; v < VOLTAS.length; v += 1) {
      if (!(VOLTAS[v]?.carros[k]?.box ?? 0)) continue;
      const inicio = tempoEm(VOLTAS, k, v - 1);
      if (inicio === null) continue;
      const p = paradaNoRelogio(
        VOLTAS,
        k,
        inicio,
        circuito.tempoDaVolta,
        boxDaEquipe(EQUIPES, c.equipe),
        mapa,
      );
      if (p) lista.push(p);
    }
    return lista;
  });
let PARADAS = paradasDe();
/** Corrida ao vivo: chegaram voltas novas no 2D? Refaz as paradas e o fim do relógio. */
function acompanharVoltas() {
  if (!DA_TELA) return;
  const novas = DA_TELA.voltas() as VoltaDaCorrida[];
  if (novas === VOLTAS && novas.length === VOLTAS_LIDAS) return;
  VOLTAS = novas;
  VOLTAS_LIDAS = novas.length;
  PARADAS = paradasDe();
  FIM_DAS_VOLTAS = Infinity;
}
let VOLTAS_LIDAS = VOLTAS.length;

// ---------- caminho no pit lane (o mesmo do 2D: ±MEIA_DO_PIT em volta da linha, entra e sai em rampa) ----------
// O meio do pit lane do cenário 3D (pitDist), do lado real dos boxes (PIT_L).
const ladoDoPit = (s: number) => meiaEm(s) + 15;
const PIT_M = MEIA_DO_PIT * 2 * COMPRIMENTO;
const suave = (k: number) => k * k * (3 - 2 * k);
function noPitLane(u: number, garagem: number, lado: number, fundo = 0) {
  const f = (u * 2 - 1) * MEIA_DO_PIT;
  const s = f * COMPRIMENTO;
  const parte = Math.abs(u * 2 - 1);
  const k = suave(Math.min(1, Math.max(0, (1 - parte) / 0.2)));
  // Perto do box, passa da faixa rápida para a faixa de trabalho (4 m mais perto das garagens).
  const trabalho = suave(Math.max(0, 1 - (Math.abs(u - garagem) * PIT_M) / 22));
  const desvio = PIT_L * (ladoDoPit(s) + (4 + fundo) * trabalho);
  const linha = linhaEm(s) + lado;
  const d = linha + (desvio - linha) * k;
  const p = noTracado(s, d);
  return { x: p.x, z: p.z, s };
}

/**
 * A parada em 3D: as mesmas horas do 2D (entrada, chegada ao box, saída do
 * box, volta à pista), com velocidade que não pula: freia da velocidade da
 * pista até o limitador, anda no limitador e para no box; na saída, o contrário.
 * O limitador sai da conta (o jogo encurta a perda no box para 65%).
 */
interface PlanoDoPit {
  v0: number;
  v1: number;
  lim: number;
  entrada: number;
  saida: number;
  u0: number;
  u1: number;
  chegou: number;
  saiu: number;
}
const planos = new WeakMap<ParadaNaTela, PlanoDoPit>();
// O carro freia antes da entrada do pit lane e acelera depois da saída, na pista:
// o caminho em 3D começa 6% antes da linha e termina 10% depois (o 2D usa ±3,5%).
const ANTES_DO_PIT = 0.06;
const DEPOIS_DO_PIT = 0.1;
const uDe = (fracao: number) => (fracao / MEIA_DO_PIT + 1) / 2;
function quandoPassa3D(k: number, alvo: number, de: number, ate: number) {
  let a = de,
    b = ate;
  for (let i = 0; i < 40; i += 1) {
    const m = (a + b) / 2;
    if (posicaoNoRelogio(VOLTAS, k, m, circuito.tempoDaVolta, mapa).progresso < alvo) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
function velocidadeNaPista(k: number, t: number) {
  const a = posicaoNoRelogio(VOLTAS, k, t - 0.05, circuito.tempoDaVolta, mapa).progresso;
  const b = posicaoNoRelogio(VOLTAS, k, t + 0.05, circuito.tempoDaVolta, mapa).progresso;
  return Math.max(10, ((b - a) * COMPRIMENTO) / 0.1);
}
/** Tempo para andar D metros: va → lim (aceleração aa), lim constante, lim → vb (ab). */
function tempoDaFase(D: number, va: number, lim: number, vb: number, aa: number, ab: number) {
  const d1 = Math.abs(va * va - lim * lim) / (2 * aa);
  const d2 = Math.abs(lim * lim - vb * vb) / (2 * ab);
  const resto = D - d1 - d2;
  return (
    Math.abs(va - lim) / aa + Math.abs(lim - vb) / ab + (resto > 0 ? resto / lim : 1e3 * -resto)
  );
}
function posNaFase(
  t: number,
  D: number,
  va: number,
  lim: number,
  vb: number,
  aa: number,
  ab: number,
) {
  const t1 = Math.abs(va - lim) / aa;
  const d1 = ((va + lim) / 2) * t1;
  const d2 = Math.abs(lim * lim - vb * vb) / (2 * ab);
  const t2 = Math.max(0, (D - d1 - d2) / lim);
  if (t < t1) {
    const a = (lim - va) / (t1 || 1);
    return { d: va * t + 0.5 * a * t * t, v: va + a * t };
  }
  if (t < t1 + t2) return { d: d1 + lim * (t - t1), v: lim };
  const t3 = Math.abs(lim - vb) / ab;
  const u = Math.min(t3, t - t1 - t2);
  const a = (vb - lim) / (t3 || 1);
  return { d: Math.min(D, d1 + lim * t2 + lim * u + 0.5 * a * u * u), v: lim + a * u };
}
const FREIO_PIT = 4.5 * 9.81,
  PARA = 1.5 * 9.81,
  SAI = 1.1 * 9.81,
  ACELERA = 1.3 * 9.81;
/**
 * A parada em 3D, com física: freia, anda no limitador, para o tempo que o 2D
 * manda (troca + fila), sai no limitador e acelera de volta. Começa e termina
 * no mesmo lugar e na mesma hora do 2D (com a velocidade da pista), e um
 * limitador só para a parada inteira fecha a conta.
 */
function planoDe(k: number, p: ParadaNaTela) {
  let plano = planos.get(p);
  if (!plano) {
    const base = p.volta - 1;
    const entrada = quandoPassa3D(
      k,
      base - ANTES_DO_PIT,
      p.entrada - circuito.tempoDaVolta * 0.2,
      p.entrada,
    );
    const fimDoBox = tempoEm(VOLTAS, k, base)! + (VOLTAS[p.volta]?.carros[k]?.box ?? 0);
    const saida = quandoPassa3D(
      k,
      base + DEPOIS_DO_PIT,
      fimDoBox,
      fimDoBox + circuito.tempoDaVolta * 0.4,
    );
    const u0 = uDe(-ANTES_DO_PIT),
      u1 = uDe(DEPOIS_DO_PIT);
    const v0 = velocidadeNaPista(k, entrada - 0.06);
    const v1 = velocidadeNaPista(k, saida + 0.06);
    const parado = p.saiu - p.chegou;
    const Din = (p.noPit - u0) * PIT_M,
      Dout = (u1 - p.noPit) * PIT_M;
    const total = (lim: number) =>
      tempoDaFase(Din, v0, lim, 0, FREIO_PIT, PARA) +
      parado +
      tempoDaFase(Dout, 0, lim, v1, SAI, ACELERA);
    let lo = 4,
      hi = Math.min(v0, v1);
    for (let i = 0; i < 60; i += 1) {
      const m = (lo + hi) / 2;
      if (total(m) > saida - entrada) lo = m;
      else hi = m;
    }
    const lim = (lo + hi) / 2;
    const chegou = entrada + tempoDaFase(Din, v0, lim, 0, FREIO_PIT, PARA);
    plano = { v0, v1, entrada, saida, u0, u1, lim, chegou, saiu: chegou + parado };
    planos.set(p, plano);
  }
  return plano;
}
function ondeNoPit3D(k: number, p: ParadaNaTela, t: number, saiuEm?: number) {
  const pl = { ...planoDe(k, p) };
  // A equipe liberou em outra hora (o minigame da sua parada): a saída anda junto.
  if (saiuEm !== undefined) pl.saiu = Math.max(pl.chegou, saiuEm);
  const limitador = pl.lim * 3.6;
  if (t < pl.chegou) {
    const r = posNaFase(
      t - pl.entrada,
      (p.noPit - pl.u0) * PIT_M,
      pl.v0,
      pl.lim,
      0,
      FREIO_PIT,
      PARA,
    );
    const u = pl.u0 + r.d / PIT_M;
    return { u, kmh: r.v * 3.6, parado: false, limitador: u > 0.1 ? limitador : 0 };
  }
  if (t < pl.saiu) return { u: p.noPit, kmh: 0, parado: true, limitador: 0 };
  const r = posNaFase(t - pl.saiu, (pl.u1 - p.noPit) * PIT_M, 0, pl.lim, pl.v1, SAI, ACELERA);
  const u = p.noPit + r.d / PIT_M;
  return { u, kmh: r.v * 3.6, parado: false, limitador: u < 0.9 ? limitador : 0 };
}

// ---------- os carros na cena ----------
interface Carro3D extends Carro {
  k: number;
  /** O caminho (m) no quadro anterior e a velocidade de verdade nele (m/s). */
  sAlvoAntes?: number;
  vNoCaminho?: number;
  /** Progresso suave (m) e velocidade (m/s): segue o quadro sem o degrau da troca de setor. */
  p3?: number;
  v3: number;
  modelo: string;
  alvoLado: number;
  noPit: boolean;
  kmh: number;
  sAnterior?: number;
  /** Metros que o carro tirou o pé para não encostar no da frente. */
  atraso?: number;
  atrasoAlvo?: number;
  va?: number;
}
let eu: Carro3D;
const outros: Carro3D[] = [];
/** O carro em que a câmera está: o seu, ou outro que você escolheu (aqui ou na tela da corrida). */
let focoK: number | null = null;
function carroEmFoco(): Carro3D {
  const k = DA_TELA?.foco ? DA_TELA.foco() : focoK;
  if (k === null || k === undefined || !eu || k === eu.k) return eu;
  return outros.find((c) => c.k === k) ?? eu;
}
/** O próximo (ou o anterior) na ordem da corrida, entre os carros que têm modelo. */
function focarProximo(passo: 1 | -1) {
  if (!eu) return;
  const posicao = (k: number) => ultimoQuadro?.carros[k]?.posicao ?? k;
  const lista = [eu, ...outros].sort((a, b) => posicao(a.k) - posicao(b.k));
  const agora = lista.indexOf(carroEmFoco());
  const proximo = lista[(agora + passo + lista.length) % lista.length]!;
  const k = proximo === eu ? null : proximo.k;
  if (DA_TELA?.focar) DA_TELA.focar(k);
  else focoK = k;
}
const VER_ATRAS = 150;
const VER_FRENTE = leve ? 300 : 800;

/** Rumo do caminho (rad) com o carro num lado fixo: base para a curvatura que o piloto vê à frente. */
const rumoNo = (s: number, lado: number) => noCaminho(s, lado).rumo;
function curvaturaEm(s: number, lado: number, meia = 3) {
  let d = rumoNo(s + meia, lado) - rumoNo(s - meia, lado);
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d / (meia * 2);
}
const EIXOS = 3.6; // entre-eixos de um F1 (m)
const Z0 = new THREE.Vector3(0, 0, 1);
const qGiro = new THREE.Quaternion();

/**
 * Põe o carro no ponto do caminho: pneu no asfalto, subida e descida, rodas e volante.
 * O chassi aponta para onde o carro ANDA (caminho + troca de lado), com deriva na curva,
 * rolagem pela força lateral e mergulho na freada. O volante vem da curva que o piloto vê
 * logo à frente (não da diferença quadro a quadro, que tremia as rodas).
 */
function colocar(
  c: Carro3D,
  x: number,
  z: number,
  sPista: number,
  rumoDir: number | null,
  ds: number,
  dt: number,
  kmh = 0,
  emCurva = 0,
) {
  const y = alturaEm(sPista);
  const inclina = Math.atan2(alturaEm(sPista + 2) - alturaEm(sPista - 2), 4);
  c.raiz.position.set(x, c.altura + y, z);
  let rumo = rumoDir ?? c.rumoAnterior ?? 0;
  if (c.rumoAnterior !== undefined) {
    while (rumo - c.rumoAnterior > Math.PI) rumo -= Math.PI * 2;
    while (rumo - c.rumoAnterior < -Math.PI) rumo += Math.PI * 2;
  }
  c.rumoAnterior = rumo;
  const v = kmh / 3.6;
  // Força lateral (g) e longitudinal (g) do que o carro está fazendo agora.
  const gLat = (v * v * emCurva) / 9.81;
  const gLong = c.kmhAntes === undefined || dt <= 0 ? 0 : (kmh - c.kmhAntes) / 3.6 / dt / 9.81;
  c.kmhAntes = kmh;
  const k = Math.min(1, dt * 6);
  // Deriva: o bico aponta um pouco para dentro da curva (mais na chuva).
  const derivaAlvo = Math.max(-0.07, Math.min(0.07, gLat * (CHUVA ? 0.014 : 0.0065)));
  c.deriva = (c.deriva ?? 0) + (derivaAlvo - (c.deriva ?? 0)) * k;
  c.inclinaChassi =
    (c.inclinaChassi ?? 0) +
    (Math.max(-0.03, Math.min(0.03, gLat * 0.0045)) - (c.inclinaChassi ?? 0)) * k;
  c.arfaChassi =
    (c.arfaChassi ?? 0) +
    (Math.max(-0.025, Math.min(0.015, Math.max(-6, Math.min(3, gLong)) * 0.0035)) -
      (c.arfaChassi ?? 0)) *
      Math.min(1, dt * 4);
  for (const chave of ['deriva', 'inclinaChassi', 'arfaChassi', 'rumoAnterior'] as const)
    if (!Number.isFinite(c[chave] ?? 0)) c[chave] = 0;
  if (!Number.isFinite(rumo)) rumo = c.rumoAnterior ?? 0;
  c.raiz.rotation.order = 'YZX';
  c.raiz.rotation.set(c.inclinaChassi, rumo + c.deriva, inclina + c.arfaChassi);
  // Roda da frente: só a geometria da curva (a curvatura já vem média de um trecho). Sem o
  // contra-esterço da deriva, que fazia a roda ir e voltar; reta = roda reta.
  const geometria = Math.atan(EIXOS * emCurva);
  const alvo = Math.abs(geometria) < 0.006 ? 0 : Math.max(-0.38, Math.min(0.38, geometria));
  const suave = c.esterco + (alvo - c.esterco) * Math.min(1, dt * 4);
  const passo = 1.2 * dt; // velocidade máxima de giro da roda (rad/s), como uma caixa de direção
  c.esterco += Math.max(-passo, Math.min(passo, suave - c.esterco));
  // Giro das rodas no eixo delas. Roda de malha torta demais (o meio anda > 4 cm) fica
  // parada: girando ela "bambeia" como empenada.
  // Acima de ~0,25 rad por quadro o olho vê a roda "voltar" ou tremer (efeito estroboscópio,
  // pior em PC lento, que pula quadros). Como numa câmera de TV, a roda rápida parece girar
  // devagar e para a frente.
  const real = Math.abs(ds) / c.raioRoda;
  const giraRoda = real <= 0.25 ? real : 0.25 * Math.max(0.45, 1 - (real - 0.25) / 1.2);
  c.angRoda = ((c.angRoda ?? 0) - giraRoda) % (Math.PI * 2);
  for (const r of c.rodas) {
    if (!r.userData.redonda) continue;
    qGiro.setFromAxisAngle(Z0, c.angRoda);
    r.quaternion.copy(r.userData.base as THREE.Quaternion).multiply(qGiro);
  }
  for (const r of c.dianteiras) r.rotation.y = c.esterco;
  if (c.volante) c.volante.rotation.x = -Math.max(-1.6, Math.min(1.6, c.esterco * 6));
  c.sombra.position.set(x, y + 0.035, z);
  c.sombra.rotation.order = 'YZX';
  c.sombra.rotation.set(0, rumo + c.deriva, inclina);
}
const PILOTO = q.get('piloto') !== '0';

// ---------- piloto: escolhe o lado na pista ----------
// O 2D diz ONDE o carro está na volta (isso não muda). O lado e a atitude são do piloto:
// cada um tem o seu jeito, na chuva foge da borracha, atrás de outro sai do vácuo para o lado
// de dentro da próxima curva, e quem está na frente fecha a porta.
const DENTRO = new Int8Array(N); // lado de dentro (+1/−1) da próxima curva forte, olhando 250 m
const CURVA_PERTO = new Float32Array(N); // metros até a próxima curva forte
{
  const olhar = Math.round(250 / PASSO);
  for (let i = 0; i < N; i += 1) {
    let melhor = 0,
      ondeM = 0;
    for (let j = 0; j < olhar; j += 1) {
      const c = Math.abs(em(curvaLisa, i + j));
      if (c > melhor + 1e-9) {
        melhor = c;
        ondeM = j;
      }
      if (melhor > 0.01 && c < melhor * 0.5) break;
    }
    const l = em(LINHA_LISA, i + ondeM);
    DENTRO[i] = melhor > 0.006 && Math.abs(l) > 0.3 ? (l > 0 ? 1 : -1) : 0;
    CURVA_PERTO[i] = melhor > 0.006 ? ondeM * PASSO : 999;
  }
}
const idx = (s: number) => ((Math.round(s / PASSO) % N) + N) % N;
/** Lado que o piloto quer (m a partir da linha ideal). `frente`/`atras`: rival mais perto (m e lado). */
function ladoDoPiloto(
  k: number,
  s: number,
  lado2D: number,
  frente?: { d: number; lado: number },
  atras?: { d: number; lado: number; azul?: boolean },
) {
  const i = idx(s);
  const linha = linhaEm(s);
  // Jeito de cada piloto: um pouco mais aberto ou fechado, mudando devagar pela volta.
  let alvo = lado2D + Math.sin(s / 170 + k * 1.7) * 0.28 + Math.sin(s / 61 + k * 2.9) * 0.12;
  // Chuva: a borracha da linha seca escorrega, o piloto procura asfalto limpo por fora dela.
  if (CHUVA) alvo += -0.45 * linha + Math.sin(s / 90 + k) * 0.35;
  const reta = Math.abs(em(curvaLisa, i)) < 0.004;
  // Ataque: até 40 m atrás de alguém, sai do ar sujo para o lado de dentro da próxima curva.
  if (frente && frente.d < 40 && reta && DENTRO[i]) {
    // Por dentro se cabe; se o da frente já fechou a porta, vai por fora.
    const dentro = DENTRO[i]!;
    const espacoDentro = meia(i) - dentro * frente.lado;
    const quer = frente.lado + (espacoDentro > 3.6 ? dentro : -dentro) * 2.6;
    const forca = Math.min(1, (40 - frente.d) / 20);
    alvo += (quer - linha - alvo) * forca;
  }
  // Bandeira azul: quem vem atrás está uma volta na frente. O retardatário sai da linha
  // (para o lado de fora da próxima curva) e deixa passar na primeira chance, sem brigar.
  if (atras?.azul && atras.d < 70) {
    const fora = DENTRO[i] ? -DENTRO[i]! : -(Math.sign(linha) || 1);
    const quer = fora * (meia(i) * 0.55);
    alvo += (quer - linha - alvo) * Math.min(1, (70 - atras.d) / 35);
  } else if (atras && atras.d < 25 && reta && DENTRO[i] && CURVA_PERTO[i]! < 220) {
    // Defesa: alguém a menos de 25 m atrás e curva chegando → fecha o lado de dentro.
    const quer = DENTRO[i]! * (meia(i) * 0.45);
    alvo += (quer - linha - alvo) * Math.min(1, (25 - atras.d) / 12) * 0.7;
  }
  return Math.max(-(meia(i) - 1.3), Math.min(meia(i) - 1.3, linha + alvo)) - linha;
}

/** Lado na pista: a mesma regra do 2D (desenhar.ts): colado no da frente, sai para o lado oposto. */
const COLADO = 0.008;
const DESVIO = (10 / 40) * MEIA * 2; // 10 de 40 de largura no 2D → metros
/** O meio da vaga do grid a partir do meio da pista (a marca vai de 1,2 a 4,6 m). */
const LADO_DA_VAGA_3D = 2.9;
function ladosDoQuadro(Q: QuadroDaCorrida, noPit: Set<number>) {
  const lados = new Map<number, number>();
  const naPista = Q.posicoes
    .map((posicao, indice) => ({ indice, posicao }))
    .filter(({ indice, posicao }) => posicao.ativo && !posicao.noBox && !noPit.has(indice))
    .sort((a, b) => b.posicao.progresso - a.posicao.progresso);
  let anterior = 0;
  naPista.forEach(({ indice, posicao }, i) => {
    const frente = naPista[i - 1];
    const d = frente ? frente.posicao.progresso - posicao.progresso : Infinity;
    const perto = Math.max(0, 1 - d / COLADO);
    const lado = perto > 0 ? (anterior >= 0 ? -1 : 1) : 0;
    lados.set(indice, lado * perto * DESVIO);
    anterior = perto > 0 ? lado : 0;
  });
  return lados;
}

// ---------- o relógio ----------
let relogio = 0;
let decorrido = 0;
let dtCorrida = 0;
const largadaDe = (k: number) => tempoEm(VOLTAS, k, 0) ?? 0;
function relogioInicial() {
  if (FOTO) return FOTO.relogio;
  if (q.get('box') === '1' && PARADAS[0]![0])
    return planoDe(0, PARADAS[0]![0]).entrada - Number(q.get('antes') ?? '2');
  const volta = Math.max(1, Math.min(TOTAL, Number(q.get('volta') ?? '2')));
  const inicio = tempoEm(VOLTAS, 0, volta - 1) ?? largadaDe(0);
  if (q.has('em')) {
    // Começa quando o seu carro chega nessa fração da volta (distância).
    const alvo = volta - 1 + Number(q.get('em'));
    let a = inicio - 5,
      b = inicio + circuito.tempoDaVolta * 1.6;
    for (let k = 0; k < 40; k += 1) {
      const m = (a + b) / 2;
      if (posicaoNoRelogio(VOLTAS, 0, m, circuito.tempoDaVolta, mapa).progresso < alvo) a = m;
      else b = m;
    }
    return a;
  }
  return inicio + Number(q.get('t') ?? '0') * circuito.tempoDaVolta;
}

// ---------- classificação: a sessão inteira, como na F1 ----------
// Todo mundo vai para a pista: sai do box no limitador, volta de saída devagar, volta
// rápida (o tempo do resultado), volta de desaceleração e box. Duas tentativas: uma no
// começo e outra no fim da sessão (a que vale é a última, a mais rápida).
const RES = SESSOES[SESSAO]!;
const tempoQ = new Map(RES.tempos.map((x) => [x.carro, x.tempo] as const));
const MELHOR_Q = Math.min(...RES.tempos.map((x) => x.tempo));
const DURACAO_Q = [18, 15, 12][SESSAO]! * 60;
const LIM_PIT = 80 / 3.6;
const fracao = (x: number) => x - Math.floor(x);
/** Distância (voltas) para um "tempo de volta rápida" u (voltas): passa de 1 sem problema. */
const distU = (u: number) => Math.floor(u) + mapa(fracao(u));
function tempoDaDistancia(d: number) {
  let a = 0,
    b = 1;
  for (let k = 0; k < 40; k += 1) {
    const m = (a + b) / 2;
    if (mapa(m) < d) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
interface Amostras {
  h: number;
  tipo: Uint8Array; // 0 pit (saindo), 1 pista, 2 pit (entrando)
  valor: Float32Array; // pit: posição no pit lane (0–1); pista: u
  kmh: Float32Array;
  push: number; // segundos do começo da tentativa até a volta rápida começar
  T: number;
  dur: number;
}
const U_SAIDA = tempoDaDistancia(MEIA_DO_PIT) - 1;
const U_ENTRADA = 1 + tempoDaDistancia(1 - MEIA_DO_PIT);
function tentativa(T: number, garagem: number): Amostras {
  const h = 0.05;
  const media = (COMPRIMENTO / T) * 3.6;
  const vNa = (u: number) => pista.velocidadeNaVolta(fracao(distU(u)), media);
  const r0 = Math.min(0.72, (LIM_PIT * 3.6) / vNa(U_SAIDA));
  const r1 = Math.min(0.62, (LIM_PIT * 3.6) / vNa(U_ENTRADA));
  const fator = (u: number) => {
    if (u < 0) {
      let f = r0 + (0.72 - r0) * suave(Math.min(1, (u - U_SAIDA) / 0.05));
      if (u > -0.07) f += (1 - f) * suave((u + 0.07) / 0.07);
      return f;
    }
    if (u <= 1) return 1;
    let f = 1 - 0.38 * suave(Math.min(1, (u - 1) / 0.06));
    if (u > U_ENTRADA - 0.05) f += (r1 - f) * suave(Math.min(1, (u - (U_ENTRADA - 0.05)) / 0.05));
    return f;
  };
  const tipo: number[] = [],
    valor: number[] = [],
    kmh: number[] = [];
  // Saindo do box: acelera até o limitador e anda até o fim do pit lane.
  let pu = garagem,
    v = 0;
  while (pu < 1) {
    tipo.push(0);
    valor.push(pu);
    kmh.push(v * 3.6);
    v = Math.min(LIM_PIT, v + 8 * h);
    pu += (v * h) / PIT_M;
  }
  // Na pista: volta de saída, volta rápida, desaceleração.
  let u = U_SAIDA,
    push = 0;
  while (u < U_ENTRADA) {
    tipo.push(1);
    valor.push(u);
    kmh.push(vNa(u) * fator(u));
    const antes = u;
    u += (fator(u) / T) * h;
    if (antes < 0 && u >= 0) push = (tipo.length - 1 + -antes / (u - antes)) * h;
  }
  // Entrando: limitador até perto da garagem, freia e para.
  pu = 0;
  v = LIM_PIT;
  while (v > 0.05) {
    tipo.push(2);
    valor.push(Math.min(pu, garagem));
    kmh.push(v * 3.6);
    const falta = (garagem - pu) * PIT_M;
    if (falta < (v * v) / 20) v = Math.max(0, v - 10 * h);
    pu += (v * h) / PIT_M;
  }
  return {
    h,
    tipo: Uint8Array.from(tipo),
    valor: Float32Array.from(valor),
    kmh: Float32Array.from(kmh),
    push,
    T,
    dur: tipo.length * h,
  };
}
interface Programa {
  garagem: number;
  fundo: number;
  voltas: { saida: number; a: Amostras }[];
}
const PROGRAMA = new Map<number, Programa>();
{
  let semente = (SEMENTE * 7919 + SESSAO * 104729) >>> 0;
  const acaso = () => {
    semente = (semente * 1664525 + 1013904223) >>> 0;
    return semente / 2 ** 32;
  };
  // Ordem de saída na tentativa final: espalhada nos últimos minutos, sem fila em cima da linha.
  const ordem = RES.tempos.map((x) => x.carro).sort(() => acaso() - 0.5);
  ordem.forEach((k, i) => {
    const T = tempoQ.get(k)!;
    // Os dois carros da equipe dividem a garagem: o segundo fica mais para dentro (lado a lado).
    const equipe = DTO.carros[k]!.equipe;
    const segundo = DTO.carros.findIndex((c) => c.equipe === equipe) !== k;
    const garagem = boxDaEquipe(EQUIPES, equipe);
    const a1 = tentativa(T * (1.004 + acaso() * 0.01), garagem);
    const a2 = tentativa(T, garagem);
    // A volta rápida final acaba antes da bandeira: saem em fila, ~4 s um do outro.
    const saida2 = DURACAO_Q - 6 - a2.push - a2.T - (ordem.length - 1 - i) * 4 - acaso() * 2;
    // A primeira tentativa acaba (carro de volta no box) pelo menos 1 min antes da segunda.
    const ultimaSaida1 = saida2 - a1.dur - 60;
    const voltas = [{ saida: saida2, a: a2 }];
    if (ultimaSaida1 > 10)
      voltas.unshift({ saida: 10 + acaso() * Math.min(ultimaSaida1 - 10, DURACAO_Q * 0.3), a: a1 });
    PROGRAMA.set(k, { garagem, fundo: segundo ? 2.8 : 0, voltas });
  });
}
type NaSessao =
  | { tipo: 'box'; garagem: number; fundo: number }
  | { tipo: 'pit'; u: number; garagem: number; fundo: number; kmh: number; saindo: boolean }
  | {
      tipo: 'pista';
      s: number;
      kmh: number;
      fase: 'saida' | 'rapida' | 'desacelerando';
      passou: number;
      T: number;
    };
/** Onde o carro k está na sessão no tempo t. */
function naSessao(k: number, t: number): NaSessao | null {
  const pr = PROGRAMA.get(k);
  if (!pr) return null;
  for (const { saida, a } of pr.voltas) {
    const x = t - saida;
    if (x < 0 || x >= a.dur) continue;
    let i = Math.min(a.tipo.length - 3, Math.floor(x / a.h));
    // Sem misturar amostras de pit lane e de pista (são medidas diferentes).
    let w = x / a.h - i;
    let val = a.valor[i]! + (a.valor[i + 1]! - a.valor[i]!) * w;
    if (a.tipo[i + 1] !== a.tipo[i]) {
      // Na troca pit lane ↔ pista: anda pela amostra seguinte, para trás (sem parar um quadro).
      const v1 = a.valor[i + 1]!,
        v2 = a.valor[i + 2] ?? v1;
      val = v1 - (1 - w) * (v2 - v1);
      i += 1;
      w = 0;
    }
    const kmh = a.kmh[i]! + (a.kmh[i + 1]! - a.kmh[i]!) * w;
    if (a.tipo[i] !== 1)
      return {
        tipo: 'pit',
        u: val,
        garagem: pr.garagem,
        fundo: pr.fundo,
        kmh,
        saindo: a.tipo[i] === 0,
      };
    const fase = val < 0 ? 'saida' : val <= 1 ? 'rapida' : 'desacelerando';
    return { tipo: 'pista', s: distU(val) * COMPRIMENTO, kmh, fase, passou: x - a.push, T: a.T };
  }
  return { tipo: 'box', garagem: pr.garagem, fundo: pr.fundo };
}
/** Melhor volta de cada carro até o tempo t (a classificação provisória). */
function melhoresAte(t: number) {
  const lista: { k: number; tempo: number }[] = [];
  for (const [k, pr] of PROGRAMA) {
    let melhor = Infinity;
    for (const { saida, a } of pr.voltas)
      if (t >= saida + a.push + a.T) melhor = Math.min(melhor, a.T);
    lista.push({ k, tempo: melhor });
  }
  return lista.sort((x, y) => x.tempo - y.tempo);
}
/** Compatível com o resto: progresso e km/h quando o carro está na pista. */
function naVoltaRapida3D(k: number, t: number) {
  const r = naSessao(k, t);
  return r && r.tipo === 'pista' ? { progresso: r.s / COMPRIMENTO, kmh: r.kmh } : null;
}
const INICIO_Q = (() => {
  const pr = PROGRAMA.get(VOCE) ?? PROGRAMA.get(0);
  const final = pr?.voltas.at(-1);
  return final ? final.saida - Number(q.get('antes') ?? '3') : 0;
})();

// ---------- painel ----------
const el = (id: string) => document.getElementById(id)!;
const hud = document.getElementById('hud')!;
// Relação fixa da temporada (8 marchas, corte a 12 000 rpm): a 8ª vai até ~365 km/h (Monza com asa aberta).
const CORTE = [0, 100, 140, 176, 211, 246, 282, 320, 365];
const RPM_MAX = 12000;
const RPM_SOBE = 11600;
let marcha = 1;
let trocando = 0;
const rpmDe = (kmh: number, m: number) => Math.max(4200, (kmh / CORTE[m]!) * RPM_MAX);
/** Tranco da troca de marcha (1 na hora da troca, some em ~0,2 s). */
let tranco = 0;
let gLong = 0;
let cabeca = 0;
function cambio(kmh: number, dt: number) {
  trocando = Math.max(0, trocando - dt);
  if (trocando > 0) return;
  if (marcha < 8 && rpmDe(kmh, marcha) > RPM_SOBE) {
    marcha += 1;
    trocando = 0.05;
    tranco = 1;
  } else if (marcha > 1 && rpmDe(kmh, marcha - 1) < RPM_SOBE * 0.86) {
    marcha -= 1;
    trocando = 0.08;
  }
}
const marchaCerta = (kmh: number) => {
  const m = CORTE.findIndex((v, k) => k > 0 && rpmDe(kmh, k) <= RPM_SOBE);
  return m < 1 ? 8 : m;
};
function pintarTela(c: Carro, kmh: number, limitador: boolean) {
  if (!c.tela) return;
  const texto = `${marcha}|${Math.round(kmh)}|${limitador}`;
  if (texto === c.tela.ultimo) return;
  c.tela.ultimo = texto;
  const g = c.tela.ctx;
  g.fillStyle = limitador ? '#0a1a3a' : '#05070a';
  g.fillRect(0, 0, 256, 128);
  const rpm = rpmDe(kmh, marcha);
  for (let k = 0; k < 15; k += 1) {
    const aceso = limitador ? Math.floor(decorrido * 6) % 2 === 0 : rpm > 9000 + k * 200;
    g.fillStyle = aceso
      ? limitador
        ? '#4b7bff'
        : k < 5
          ? '#1fd655'
          : k < 10
            ? '#e10600'
            : '#4b7bff'
      : '#1a1d22';
    g.fillRect(8 + k * 16.2, 6, 12, 12);
  }
  g.fillStyle = '#f5c400';
  g.font = 'bold 84px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(limitador ? 'L' : trocando > 0 ? '' : kmh < 1 ? 'N' : String(marcha), 128, 108);
  g.fillStyle = '#ffffff';
  g.font = 'bold 30px system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText(String(Math.round(kmh)), 10, 70);
  g.textAlign = 'right';
  g.fillText(String(Math.round(rpm / 100) * 100), 246, 70);
  c.tela.tex.needsUpdate = true;
}

// Mini-mapa com os pontos do quadro do 2D: o carro do 3D tem que estar no ponto.
const mini = el('mini') as HTMLCanvasElement;
const miniCtx = mini.getContext('2d')!;
const caixa2D = (() => {
  let a = Infinity,
    b = -Infinity,
    c = Infinity,
    d = -Infinity;
  for (let i = 0; i < 400; i += 1) {
    const [x, y] = pista.pontoEm(i / 400);
    a = Math.min(a, x);
    b = Math.max(b, x);
    c = Math.min(c, y);
    d = Math.max(d, y);
  }
  return { a, b, c, d };
})();
function desenharMini(pontos: { x: number; y: number; cor: string; eu: boolean }[]) {
  const W = mini.width,
    H = mini.height;
  const esc = Math.min((W - 16) / (caixa2D.b - caixa2D.a), (H - 16) / (caixa2D.d - caixa2D.c));
  const P = (x: number, y: number) =>
    [8 + (x - caixa2D.a) * esc, 8 + (y - caixa2D.c) * esc] as const;
  miniCtx.clearRect(0, 0, W, H);
  miniCtx.strokeStyle = '#ffffffcc';
  miniCtx.lineWidth = 3;
  miniCtx.beginPath();
  for (let i = 0; i <= 300; i += 1) {
    const [x, y] = P(...pista.pontoEm(i / 300));
    if (i) miniCtx.lineTo(x, y);
    else miniCtx.moveTo(x, y);
  }
  miniCtx.stroke();
  for (const p of [...pontos].sort((a, b) => Number(a.eu) - Number(b.eu))) {
    const [x, y] = P(p.x, p.y);
    miniCtx.fillStyle = p.cor;
    miniCtx.beginPath();
    miniCtx.arc(x, y, p.eu ? 6 : 3.5, 0, Math.PI * 2);
    miniCtx.fill();
    if (p.eu) {
      miniCtx.strokeStyle = '#fff';
      miniCtx.lineWidth = 2;
      miniCtx.stroke();
    }
  }
}

// Pit Pop dentro do 3D: na sua parada a câmera vai para o box (sem corte), a equipe
// troca os pneus em volta do carro no relógio da corrida e o anel de cada porca aparece
// por cima, na roda de verdade. O minigame é o mesmo (CenaDoPitPop).
const telaPop = el('pitpop') as HTMLCanvasElement;
let pop: { volta: number; trabalho: number; cena: CenaDoPitPop } | null = null;
let equipeDoBox: { equipe: EquipeNoBox3D; volta: number } | null = null;
let rodasDoCarro: RodaNoBox[] | null = null;
/** 0 = câmera de sempre, 1 = câmera do box (anda em tempo real, não no relógio da corrida). */
let naCameraDoBox = 0;
const cameraDoBox = new THREE.PerspectiveCamera(46, 1, 0.1, 4000);
function apertarPorca() {
  if (DA_TELA?.apertarPorca) return DA_TELA.apertarPorca();
  if (!pop) return false;
  return pop.cena.apertar(relogio - pop.trabalho);
}
addEventListener('keydown', (e) => {
  if (e.key !== ' ' || e.repeat || !popNaTela()) return;
  e.preventDefault();
  apertarPorca();
});
telaPop.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  apertarPorca();
});
/** A sua parada agora (u = relógio - trabalho) enquanto a cena dela dura. */
function popNaTela() {
  if (!pop) return null;
  const u = relogio - pop.trabalho;
  const acabou = pop.cena.liberado !== undefined && u > pop.cena.liberado + DEPOIS_DO_PIT_POP;
  return u >= -ANTES_DO_PIT_POP && !acabou ? { ...pop, u } : null;
}
function acharPitPop(p: ParadaNaTela | undefined) {
  if (DA_TELA) {
    // Na tela da corrida o minigame é o do 2D (que manda a jogada ao servidor).
    pop = DA_TELA.pitPop?.() ?? null;
    return;
  }
  // A equipe começa quando o carro do 3D chega ao box (e espera o colega, se houver).
  const trabalho = p ? planoDe(VOCE, p).chegou + p.espera : 0;
  if (p && relogio >= trabalho - ANTES_DO_PIT_POP && (!pop || pop.volta !== p.volta)) {
    pop = {
      volta: p.volta,
      trabalho,
      cena: new CenaDoPitPop({
        foto: fotoDoCarro(EQUIPE, DTO.carros[VOCE]?.pintura ?? q.get('pintura')),
        cor: CORES[VOCE] ?? '#ff8000',
        cor2: '#17171b',
        base: p.parado,
        parado: p.parado,
        lenta: p.lenta,
        antigo: p.antigo,
        novo: p.novo,
        jogavel: !GRAVAR,
        hora: hora === 'noite' ? 'noite' : hora === 'entardecer' ? 'entardecer' : 'dia',
        leve,
        textos: TEXTOS_DO_PIT_POP.pt,
      }),
    };
  }
  if (pop && !popNaTela() && pop.cena.liberado !== undefined) pop = null;
}
/** Quando o seu carro sai do box: na hora em que a equipe libera (Infinity enquanto trabalha). */
function saidaDoMeuBox(p: ParadaNaTela) {
  const agora = popNaTela();
  if (!agora || agora.volta !== p.volta) return undefined;
  const liberado = agora.cena.liberado;
  return liberado === undefined ? Infinity : agora.trabalho + liberado;
}
/** As rodas do seu carro no quadro do box (x para a frente, z para o lado), uma vez só. */
function rodasDoMeuCarro(cena: CenaDoPitPop) {
  if (rodasDoCarro) return rodasDoCarro;
  eu.raiz.updateMatrixWorld(true);
  const cenaRodas = [0, 1, 2, 3].map((j) => ({ j, ...cena.roda(j) }));
  rodasDoCarro = eu.rodas.slice(0, 4).map((r) => {
    const p = eu.raiz.worldToLocal(r.getWorldPosition(new THREE.Vector3()));
    const frente = p.x > 0;
    const lado = Math.sign(p.z) || 1;
    const par =
      cenaRodas.find((c) => c.frente === frente && c.lado === lado) ??
      cenaRodas.find((c) => c.frente === frente) ??
      cenaRodas[0]!;
    return { x: p.x, z: p.z, daCena: par.j };
  });
  return rodasDoCarro;
}
/** A equipe em volta do carro (antes da câmera): levanta o carro e tira e põe as rodas. */
function equipeNoBox(p: ParadaNaTela | undefined) {
  const agora = popNaTela();
  for (const r of eu.rodas) r.visible = true;
  if (!agora || !p || p.volta !== agora.volta) {
    equipeDoBox?.equipe.esconder();
    return;
  }
  if (!equipeDoBox || equipeDoBox.volta !== p.volta) {
    equipeDoBox?.equipe.esconder();
    // O quadro do box: onde o carro para (o mesmo caminho do pit lane) e para onde aponta.
    const a = noPitLane(p.noPit, p.noPit, 0);
    const b = noPitLane(p.noPit + 0.002, p.noPit, 0);
    const rumo = -Math.atan2(b.z - a.z, b.x - a.x);
    const g = noTracado(a.s, PIT_L * (ladoDoPit(a.s) + 14));
    const garagem = Math.sign((g.x - a.x) * Math.sin(rumo) + (g.z - a.z) * Math.cos(rumo)) || -1;
    if (equipeDoBox) cena.remove(equipeDoBox.equipe.grupo);
    const equipe = new EquipeNoBox3D(CORES[VOCE] ?? '#ff8000', eu.raioRoda, garagem);
    cena.add(equipe.grupo);
    equipe.colocar(a.x, alturaEm(a.s), a.z, rumo);
    equipeDoBox = { equipe, volta: p.volta };
  }
  const rodas = rodasDoMeuCarro(agora.cena);
  const { levantado, aparece } = equipeDoBox.equipe.atualizar(agora.cena, agora.u, rodas);
  eu.raiz.position.y += levantado;
  eu.rodas.slice(0, 4).forEach((r, i) => (r.visible = aparece[i] ?? true));
}
/** A câmera do box: alta, na frente e do lado do pit lane, olhando o carro parado. */
function camerasNoBox(dt: number) {
  const agora = popNaTela();
  const liberado = agora?.cena.liberado;
  const alvo = agora && equipeDoBox && (liberado === undefined || agora.u < liberado + 1.3) ? 1 : 0;
  naCameraDoBox = Math.max(
    0,
    Math.min(1, naCameraDoBox + (Math.sign(alvo - naCameraDoBox) * dt) / 1.1),
  );
  if (naCameraDoBox <= 0 || !equipeDoBox) return 0;
  const grupo = equipeDoBox.equipe.grupo;
  grupo.updateMatrixWorld(true);
  const garagem = equipeDoBox.equipe.ladoDaGaragem;
  cameraDoBox.position.set(6.2, 6.6, -garagem * 4.2).applyMatrix4(grupo.matrixWorld);
  cameraDoBox.up.set(0, 1, 0);
  cameraDoBox.lookAt(new THREE.Vector3(-0.9, 0, 0).applyMatrix4(grupo.matrixWorld));
  const k = naCameraDoBox * naCameraDoBox * (3 - 2 * naCameraDoBox);
  const de = camera.position.clone();
  const giro = camera.quaternion.clone();
  camera.position.lerpVectors(de, cameraDoBox.position, k);
  // Um arco para cima no meio da troca: a câmera não atravessa o carro nem o muro.
  camera.position.y += Math.sin(Math.PI * k) * 1.6;
  camera.quaternion.slerpQuaternions(giro, cameraDoBox.quaternion, k);
  return k;
}
/** Por cima do 3D: o anel nas porcas, a nota de cada aperto e o placar da parada. */
function desenharPitPop(k: number) {
  const agora = popNaTela();
  const visivel = Boolean(agora && k > 0.5 && rodasDoCarro);
  telaPop.hidden = !visivel;
  if (!agora || !visivel || !rodasDoCarro) return;
  const densidade = Math.min(2, devicePixelRatio || 1);
  const largura = Math.round(innerWidth * densidade);
  const altura = Math.round(innerHeight * densidade);
  if (telaPop.width !== largura || telaPop.height !== altura) {
    telaPop.width = largura;
    telaPop.height = altura;
  }
  telaPop.style.opacity = String(Math.min(1, (k - 0.5) * 4));
  eu.raiz.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  const rodas = rodasDoCarro;
  const naTela = (j: number) => {
    const r = rodas.find((x) => x.daCena === j);
    if (!r) return null;
    const centro = eu.raiz.localToWorld(new THREE.Vector3(r.x, 0, r.z));
    const borda = centro.clone().add(new THREE.Vector3(0, eu.raioRoda, 0));
    const a = centro.project(camera);
    const b = borda.project(camera);
    if (a.z > 1) return null;
    const x = (a.x * 0.5 + 0.5) * largura;
    const y = (-a.y * 0.5 + 0.5) * altura;
    const raio = Math.hypot((b.x - a.x) * 0.5 * largura, (b.y - a.y) * 0.5 * altura);
    return { x, y, raio: Math.max(10 * densidade, raio) };
  };
  agora.cena.desenharPorCima(
    telaPop.getContext('2d')!,
    largura,
    altura,
    agora.u,
    densidade,
    naTela,
  );
}

// ---------- laço ----------
const tempos: number[] = [];
let ultimo = performance.now();
let giro = 0;
let rolagem = 0;
let arfagem = 0;
let kmhAnterior = 0;
let tunel = 0;
let ultimoQuadro: QuadroDaCorrida | null = null;
const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(3).padStart(6, '0')}`;
const pontosDoMini: { x: number; y: number; cor: string; eu: boolean }[] = [];

function moverCarro(
  c: Carro3D,
  sAlvo: number,
  lado: number,
  kmh: number,
  dt: number,
  pit: { u: number; garagem: number; fundo?: number } | null,
) {
  let x: number, z: number, sPista: number, rumo: number | null;
  // Rede de segurança: número inválido nunca entra na cena (um NaN fica grudado nas molas e
  // apaga o carro e a câmera de vez). Sem posição válida, o carro fica onde estava.
  if (!Number.isFinite(sAlvo) || !Number.isFinite(dt)) return;
  if (!Number.isFinite(kmh)) kmh = c.kmh ?? 0;
  if (!Number.isFinite(lado)) lado = Number.isFinite(c.lado) ? c.lado : 0;
  for (const chave of ['lado', 'vl', 'atraso', 'atrasoAlvo', 'va', 'vNoCaminho'] as const)
    if (c[chave] !== undefined && !Number.isFinite(c[chave])) c[chave] = 0;
  if (c.sAlvoAntes !== undefined && !Number.isFinite(c.sAlvoAntes)) delete c.sAlvoAntes;
  // Lado: mola amortecida (vai e assenta sem tranco), no máximo 4 m/s e 0,6 g de lado.
  if (c.sAnterior === undefined) {
    c.lado = lado;
    c.vl = 0;
  } else if (dt > 0) {
    const w = 2.2;
    const acc = Math.max(-6, Math.min(6, w * w * (lado - c.lado) - 2 * w * (c.vl ?? 0)));
    c.vl = Math.max(-4, Math.min(4, (c.vl ?? 0) + acc * dt));
    c.lado += c.vl * dt;
  }
  const v = Math.max(1, kmh / 3.6);
  if (pit) {
    const a = noPitLane(pit.u, pit.garagem, c.lado, pit.fundo);
    const b = noPitLane(pit.u + 0.002, pit.garagem, c.lado, pit.fundo);
    x = a.x;
    z = a.z;
    sPista = a.s;
    rumo = Math.hypot(b.x - a.x, b.z - a.z) > 1e-4 ? -Math.atan2(b.z - a.z, b.x - a.x) : null;
  } else {
    const p = noCaminho(sAlvo, c.lado);
    x = p.x;
    z = p.z;
    sPista = sAlvo;
    // O carro aponta para onde anda: frente pelo caminho + o tanto que está indo de lado.
    // A frente é a velocidade de verdade no caminho (com o "tirar o pé" e a hitbox), não o
    // km/h do quadro: senão o carro anda de lado como caranguejo quando freia por trás de outro.
    if (dt > 0 && c.sAlvoAntes !== undefined) {
      const andou = sAlvo - c.sAlvoAntes;
      if (Math.abs(andou) < 60) c.vNoCaminho = andou / dt;
    }
    if (dt > 0) c.sAlvoAntes = sAlvo;
    const frente = Math.max(1, c.vNoCaminho ?? v);
    const i = idx(sAlvo);
    const tx = Math.cos(p.rumo),
      tz = -Math.sin(p.rumo);
    rumo = -Math.atan2(frente * tz + (c.vl ?? 0) * NZ(i), frente * tx + (c.vl ?? 0) * NX(i));
  }
  const ds =
    c.sAnterior === undefined ? 0 : Math.hypot(x - c.raiz.position.x, z - c.raiz.position.z);
  c.sAnterior = sPista;
  // Curva que o piloto vê ~0,15 s à frente (com o lado em que ele está), média de ~16 m
  // de pista: um ponto só tinha ruído e a roda tremia.
  const olhar = Math.max(4, Math.min(20, v * 0.15));
  const emCurva = pit ? 0 : curvaturaEm(sAlvo + olhar, c.lado, 8);
  colocar(c, x, z, sPista, rumo, ds, dt, kmh, emCurva);
  c.kmh = kmh;
  c.noPit = Boolean(pit);
  if (spray && kmh > 60 && c.raiz.visible) {
    const tras = new THREE.Vector3(-2.6, 0.3, 0)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), c.raiz.rotation.y)
      .add(c.raiz.position);
    const v = new THREE.Vector3(kmh / 3.6, 0, 0).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      c.raiz.rotation.y,
    );
    for (let k = 0; k < 2; k += 1) spray.soltar(tras.x, tras.y, tras.z, v.x, v.z);
  }
}

interface NaPista {
  c: Carro3D;
  s: number;
  lado: number;
  kmh: number;
  devagar?: boolean;
}
/** A caixa de cada carro (m): ~5,6 de comprido e 2 de largo, com uma folguinha. */
const HITBOX_COMPRIMENTO = 5.7;
const HITBOX_LARGURA = 2.05;
/** Lados de todos os carros na pista: piloto, espaço entre eles e o "tirar o pé" sem tranco. */
function resolverPista(pendentes: NaPista[], dt: number) {
  // Dois carros nunca no mesmo lugar: o 2D deixa encostar (carros colados a 0,1 s se sobrepõem
  // em 3D). Quem está até 7,5 m atrás e na mesma faixa vai para o lado com espaço.
  pendentes.sort((a, b) => b.s - a.s);
  if (PILOTO) {
    const dist = (de: number, para: number) => {
      const d = para - de;
      return (((d % COMPRIMENTO) + COMPRIMENTO * 1.5) % COMPRIMENTO) - COMPRIMENTO / 2;
    };
    const base = pendentes.map((x) => ({ s: x.s, lado: linhaEm(x.s) + (x.c.lado ?? 0) }));
    for (let i = 0; i < pendentes.length; i += 1) {
      const a = pendentes[i]!;
      let frente: { d: number; lado: number } | undefined,
        atras: { d: number; lado: number; azul: boolean } | undefined;
      let lado_a_lado = false;
      for (let j = 0; j < pendentes.length; j += 1) {
        if (j === i) continue;
        const d = dist(a.s, base[j]!.s);
        if (Math.abs(d) < 7 && Math.abs(base[j]!.lado - base[i]!.lado) < 4) lado_a_lado = true;
        if (d > 0.5 && d < 60 && (!frente || d < frente.d)) frente = { d, lado: base[j]!.lado };
        // Atrás na pista mas uma volta (ou mais) na frente na corrida: bandeira azul.
        if (d < -0.5 && d > -70 && (!atras || -d < atras.d))
          atras = { d: -d, lado: base[j]!.lado, azul: base[j]!.s - a.s > COMPRIMENTO / 2 };
      }
      // Roda com roda: ninguém joga o carro em cima do outro, cada um segura a sua linha.
      // Quem está devagar (volta de saída ou de desaceleração, na classificação) fica fora da linha.
      if (a.devagar) continue;
      a.lado =
        lado_a_lado && a.c.sAnterior !== undefined
          ? a.c.lado
          : ladoDoPiloto(a.c.k, a.s, a.lado, frente, atras);
    }
  }
  for (let i = 1; i < pendentes.length; i += 1) {
    const a = pendentes[i]!;
    for (let j = 0; j < i; j += 1) {
      const b = pendentes[j]!;
      let ds = b.s - a.s;
      ds = (((ds % COMPRIMENTO) + COMPRIMENTO * 1.5) % COMPRIMENTO) - COMPRIMENTO / 2;
      if (ds < -1 || ds > 14) continue;
      const la = linhaEm(a.s) + a.lado,
        lb = linhaEm(b.s) + b.lado;
      // Também olha onde os dois ESTÃO agora (o lado anda com mola e leva ~1 s para chegar).
      const agoraA = linhaEm(a.s) + a.c.lado,
        agoraB = linhaEm(b.s) + b.c.lado;
      if (
        Math.abs(la - lb) >= 2.6 &&
        Math.abs(la - agoraB) >= 2.6 &&
        (ds > 7.5 || Math.abs(agoraA - agoraB) >= 2.4)
      )
        continue;
      const opcoes = [Math.max(lb, agoraB) + 2.6, Math.min(lb, agoraB) - 2.6].filter(
        (x) => Math.abs(x) <= meiaEm(a.s) - 1.3,
      );
      if (!opcoes.length) continue;
      const melhor = opcoes.sort((x, y) => Math.abs(x - la) - Math.abs(y - la))[0]!;
      a.lado = melhor - linhaEm(a.s);
    }
  }
  // O "tirar o pé" é suave: o atraso segue o alvo com mola (no máximo 0,8 g a mais de freada).
  for (const x of pendentes) {
    const c = x.c;
    c.atrasoAlvo = Math.max(0, (c.atrasoAlvo ?? 0) - 1.2 * dt);
    if (dt > 0) {
      const w = 4;
      const acc = Math.max(
        -12,
        Math.min(12, w * w * (c.atrasoAlvo - (c.atraso ?? 0)) - 2 * w * (c.va ?? 0)),
      );
      c.va = Math.max(-5, Math.min(5, (c.va ?? 0) + acc * dt));
      c.atraso = Math.max(0, (c.atraso ?? 0) + c.va * dt);
    }
  }
  for (const x of pendentes) moverCarro(x.c, x.s - (x.c.atraso ?? 0), x.lado, x.kmh, dt, null);
  // Encostou mesmo assim (no 2D dá para andar a 0,2 s, que na chicane lenta é menos que um
  // carro)? Quem vem atrás abre de lado (até 12 cm por quadro) e, se não couber, tira o pé
  // um pouco (até 6 m atrás do 2D, devolvidos devagar quando abre espaço).
  for (let i = 1; i < pendentes.length; i += 1) {
    const a = pendentes[i]!;
    for (let j = 0; j < i; j += 1) {
      const b = pendentes[j]!;
      let ds = b.s - a.s;
      ds = (((ds % COMPRIMENTO) + COMPRIMENTO * 1.5) % COMPRIMENTO) - COMPRIMENTO / 2;
      if (ds < -1 || ds > 20) continue;
      const pa = a.c.raiz.position,
        pb = b.c.raiz.position;
      const dx = pb.x - pa.x,
        dz = pb.z - pa.z,
        r = a.c.raiz.rotation.y;
      const lon = dx * Math.cos(r) - dz * Math.sin(r);
      const lat = -(dx * Math.sin(r) + dz * Math.cos(r));
      if (Math.abs(lon) >= 11 || Math.abs(lat) >= 2.4) continue;
      // Vai encostar: pede para tirar o pé já (a mola leva uns 0,5 s).
      a.c.atrasoAlvo = Math.max(
        a.c.atrasoAlvo ?? 0,
        Math.min(
          6,
          (a.c.atrasoAlvo ?? 0) +
            Math.min(0.4, 11 - Math.abs(lon)) * (Math.abs(lat) < 1.9 ? 1 : 0.3),
        ),
      );
      if (Math.abs(lon) >= 5.6 || Math.abs(lat) >= 2.1) continue;
      const la = linhaEm(a.s) + a.c.lado,
        lb = linhaEm(b.s) + b.c.lado;
      let lado = la >= lb ? 1 : -1;
      const lim2 = meiaEm(a.s) - 1.3;
      if (Math.abs(la + lado * 0.2) > lim2) lado = -lado;
      // Abre de lado empurrando a velocidade de lado (sem pulo de posição).
      if (Math.abs(la + lado) <= lim2)
        a.c.vl = Math.max(-4, Math.min(4, (a.c.vl ?? 0) + lado * 0.5));
      moverCarro(a.c, a.s - (a.c.atraso ?? 0), a.lado, a.kmh, 0, null);
    }
  }
  // A hitbox: nada atravessa um carro. Se as molas acima não deram conta (chicane lenta,
  // fila na linha de chegada), separa na hora pelo lado mais curto: encostou de lado, abre
  // de lado o que falta; encostou de frente, quem vem atrás recua o que falta. Como isso
  // roda todo quadro, cada correção é do tamanho do que entrou num quadro (sem pulo).
  for (let i = 1; i < pendentes.length; i += 1) {
    const a = pendentes[i]!;
    for (let vez = 0; vez < 3; vez += 1) {
      const pa = a.c.raiz.position;
      const r = a.c.raiz.rotation.y;
      let pior: { lon: number; lat: number; b: NaPista } | null = null;
      let fundo = 0;
      for (let j = 0; j < i; j += 1) {
        const b = pendentes[j]!;
        const pb = b.c.raiz.position;
        const dx = pb.x - pa.x;
        const dz = pb.z - pa.z;
        if (dx * dx + dz * dz > 64) continue;
        const lon = dx * Math.cos(r) - dz * Math.sin(r);
        const lat = -(dx * Math.sin(r) + dz * Math.cos(r));
        const entrouLon = HITBOX_COMPRIMENTO - Math.abs(lon);
        const entrouLat = HITBOX_LARGURA - Math.abs(lat);
        if (entrouLon <= 0 || entrouLat <= 0) continue;
        const quanto = Math.min(entrouLon, entrouLat);
        if (quanto > fundo) {
          fundo = quanto;
          pior = { lon, lat, b };
        }
      }
      if (!pior) break;
      const entrouLat = HITBOX_LARGURA - Math.abs(pior.lat) + 0.02;
      const entrouLon = HITBOX_COMPRIMENTO - pior.lon + 0.05;
      // De lado: o lado de a (no caminho) se afasta de b, se couber na pista.
      const la = linhaEm(a.s) + a.c.lado;
      const lb = linhaEm(pior.b.s) + pior.b.c.lado;
      const sentido = la >= lb ? 1 : -1;
      const lim = meiaEm(a.s) - 1.3;
      const cabeDeLado = Math.abs(la + sentido * entrouLat) <= lim;
      const cabeOutro = Math.abs(lb - sentido * entrouLat) <= lim;
      if (entrouLat < entrouLon && cabeDeLado) {
        a.c.lado += sentido * entrouLat;
        if ((a.c.vl ?? 0) * sentido < 0) a.c.vl = 0;
      } else if (entrouLat < entrouLon && cabeOutro) {
        // Sem espaço do lado de a (na beira da pista): quem abre é o outro.
        const b = pior.b;
        b.c.lado -= sentido * entrouLat;
        if ((b.c.vl ?? 0) * sentido > 0) b.c.vl = 0;
        moverCarro(b.c, b.s - (b.c.atraso ?? 0), b.lado, b.kmh, 0, null);
      } else {
        a.c.atraso = (a.c.atraso ?? 0) + entrouLon;
        a.c.atrasoAlvo = Math.max(a.c.atrasoAlvo ?? 0, a.c.atraso);
        a.c.va = Math.min(0, a.c.va ?? 0);
      }
      moverCarro(a.c, a.s - (a.c.atraso ?? 0), a.lado, a.kmh, 0, null);
    }
  }
}

function quadro(agora: number) {
  // Escondido na tela da corrida (vista de cima): fica vivo, sem desenhar.
  if (!GRAVAR && DA_TELA?.visivel && !DA_TELA.visivel()) {
    ultimo = agora;
    requestAnimationFrame(quadro);
    return;
  }
  const dt = GRAVAR
    ? Number(q.get('acelera') ?? '1') / 30
    : Math.min(0.05, (agora - ultimo) / 1000);
  tempos.push(agora - ultimo);
  ultimo = agora;
  decorrido += dt;
  if (DA_TELA) {
    acompanharVoltas();
    const antes = relogio;
    relogio = DA_TELA.relogio();
    // Quanto a corrida andou neste quadro (0 em pausa, 8× no 8×).
    dtCorrida = Math.max(0, Math.min(2, relogio - antes));
  } else {
    const antes = relogio;
    relogio = Math.min(relogio + dt, FIM_DAS_VOLTAS);
    dtCorrida = relogio - antes;
  }
  pontosDoMini.length = 0;

  let kmh = 0;
  let limitador = 0;
  let parado = false;
  let textoPos: string;
  let textoVolta: string;
  let asaAberta = false;
  if (MODO === 'corrida') {
    const Q = quadroDaCorrida(DTO, VOLTAS, relogio, pista, mapa, { voce: VOCE });
    ultimoQuadro = Q;
    const noPit = new Set<number>();
    const paradaDe = new Map<number, ParadaNaTela>();
    const minhaParada = PARADAS[VOCE]!.find(
      (x) => relogio >= x.entrada - 30 && relogio <= planoDe(VOCE, x).saida + 6,
    );
    acharPitPop(minhaParada);
    PARADAS.forEach((lista, k) => {
      const p = lista.find((x) => {
        const pl = planoDe(k, x);
        // A sua saída do box é a da equipe (o minigame): o carro fica até ela liberar.
        const saiu = k === VOCE ? saidaDoMeuBox(x) : undefined;
        const fim = saiu === undefined ? pl.saida : pl.saida + Math.max(0, saiu - pl.saiu);
        return relogio >= pl.entrada && relogio <= fim;
      });
      if (p) {
        noPit.add(k);
        paradaDe.set(k, p);
      }
    });
    const lados = ladosDoQuadro(Q, noPit);
    const pendentes: NaPista[] = [];
    for (const c of [eu, ...outros]) {
      const qc = Q.carros[c.k]!;
      const p = paradaDe.get(c.k);
      if (p) {
        const o = ondeNoPit3D(c.k, p, relogio, c === eu ? saidaDoMeuBox(p) : undefined);
        moverCarro(c, 0, 0, o.kmh, dt, { u: o.u, garagem: p.noPit });
        if (c === eu) {
          kmh = o.kmh;
          limitador = o.parado ? 0 : o.limitador;
          parado = o.parado;
        }
      } else {
        // O 2D anda cada setor no seu tempo: na troca de setor a velocidade dá um degrau de 1–3%.
        // Aqui o carro segue o quadro com a velocidade contínua (erro de posição < 1 m).
        const h = 0.05;
        const p2 = qc.progresso * COMPRIMENTO;
        const p2b =
          posicaoNoRelogio(VOLTAS, c.k, relogio + h, circuito.tempoDaVolta, mapa).progresso *
          COMPRIMENTO;
        // Velocidade pela diferença centrada de ±0,3 s: sem atraso na freada, degrau espalhado em 0,6 s.
        const w = 0.3;
        const pa =
          posicaoNoRelogio(VOLTAS, c.k, relogio - w, circuito.tempoDaVolta, mapa).progresso *
          COMPRIMENTO;
        const pb =
          posicaoNoRelogio(VOLTAS, c.k, relogio + w, circuito.tempoDaVolta, mapa).progresso *
          COMPRIMENTO;
        const v2 = (pb - pa) / (2 * w);
        if (c.p3 === undefined || Math.abs(p2 - c.p3) > 25 || c.noPit || p2b === p2) {
          c.p3 = p2;
          c.v3 = v2;
        } else {
          c.v3 = v2;
          c.p3 += c.v3 * dtCorrida;
          c.p3 += (p2 - c.p3) * Math.min(1, 3 * dtCorrida);
        }
        // km/h de verdade: o perfil com a média do trecho que o carro está andando agora.
        // No grid a posição não traz noTempo: usa o progresso (antes virava NaN e o carro e a
        // câmera dele sumiam numa tela preta).
        const depois = posicaoNoRelogio(VOLTAS, c.k, relogio + h, circuito.tempoDaVolta, mapa);
        const agoraNo = Q.posicoes[c.k];
        const rate =
          ((depois.noTempo ?? depois.progresso) - (agoraNo?.noTempo ?? agoraNo?.progresso ?? 0)) /
          h;
        const kmhCalc = qc.ativo ? pista.velocidadeNaVolta(qc.fracao, COMPRIMENTO * 3.6 * rate) : 0;
        const kmhReal = Number.isFinite(kmhCalc) ? Math.max(0, kmhCalc) : 0;
        // No grid: na vaga pintada (lado alternado, 2,9 m do meio), entrando aos poucos no
        // traçado depois da largada. O lado do 2D é o oposto do 3D (y da tela = z do mundo).
        const g = Q.posicoes[c.k]?.noGrid ?? 0;
        const naVaga = g ? -Math.sign(g) * LADO_DA_VAGA_3D - linhaEm(c.p3) : 0;
        const lado = Math.abs(g) * naVaga + (1 - Math.abs(g)) * (lados.get(c.k) ?? 0);
        if (qc.ativo)
          pendentes.push({
            c,
            s: c.p3,
            lado,
            kmh: kmhReal,
            ...(Math.abs(g) > 0.3 ? { devagar: true } : {}),
          });
        else moverCarro(c, c.p3, 0, 0, dt, null);
        if (c === eu) {
          // O velocímetro mostra o km/h do quadro (quadro.ts), o MESMO número do 2D.
          // O kmhReal (ritmo do trecho) só move rodas e marchas.
          kmh = qc.ativo ? qc.kmh : 0;
          asaAberta = qc.drs === 'aberto';
        }
      }
      pontosDoMini.push({
        x: qc.ponto[0],
        y: qc.ponto[1],
        cor: CORES[c.k] ?? '#fff',
        eu: c === eu,
      });
    }
    resolverPista(pendentes, dt);
    // Rivais: só os que estão perto aparecem (os outros não pesam na placa de vídeo).
    const focado = carroEmFoco();
    for (const c of outros) {
      let d = (Q.carros[c.k]!.progresso - Q.carros[focado.k]!.progresso) * COMPRIMENTO;
      d = (((d % COMPRIMENTO) + COMPRIMENTO * 1.5) % COMPRIMENTO) - COMPRIMENTO / 2;
      c.raiz.visible = Q.carros[c.k]!.ativo && d > -VER_ATRAS && d < VER_FRENTE;
      c.sombra.visible = c.raiz.visible;
    }
    // Pontos do 2D de todos (para o mini-mapa), não só dos que têm modelo.
    for (const qc of Q.carros)
      if (!outros.some((c) => c.k === qc.indice) && qc.indice !== VOCE)
        pontosDoMini.push({
          x: qc.ponto[0],
          y: qc.ponto[1],
          cor: CORES[qc.indice] ?? '#fff',
          eu: false,
        });
    textoPos = `P${Q.carros[VOCE]!.posicao}`;
    textoVolta = `VOLTA ${Math.min(TOTAL, Q.volta)}/${TOTAL}`;
    equipeNoBox(minhaParada);
  } else {
    // Classificação: a sessão inteira, todo mundo na pista ao mesmo tempo.
    const pendentes: NaPista[] = [];
    const naPistaAgora = new Map<number, Extract<NaSessao, { tipo: 'pista' }>>();
    for (const c of [eu, ...outros]) {
      const r = naSessao(c.k, relogio);
      if (!r) {
        c.raiz.visible = c.sombra.visible = false;
        continue;
      }
      c.raiz.visible = c.sombra.visible = true;
      if (r.tipo === 'pista') {
        naPistaAgora.set(c.k, r);
        continue;
      }
      // No box (parado) ou no pit lane, no limitador.
      const u = r.tipo === 'box' ? r.garagem : r.u;
      const kmhPit = r.tipo === 'box' ? 0 : r.kmh;
      delete c.p3;
      moverCarro(c, 0, 0, kmhPit, dt, { u, garagem: r.garagem, fundo: r.fundo });
      if (c === eu) {
        kmh = kmhPit;
        parado = kmhPit < 0.5;
        limitador = r.tipo === 'pit' && kmhPit > 1 ? 80 : 0;
      }
      const [x, y] = pista.pontoEm(((((u * 2 - 1) * MEIA_DO_PIT) % 1) + 1) % 1);
      pontosDoMini.push({ x, y, cor: CORES[c.k] ?? '#fff', eu: c === eu });
    }
    // Quem está devagar abre a linha quando vem alguém em volta rápida até 250 m atrás:
    // vai para o lado de FORA da próxima curva e deixa o de dentro livre.
    const rapidos = [...naPistaAgora.values()].filter((r) => r.fase === 'rapida').map((r) => r.s);
    for (const c of [eu, ...outros]) {
      const r = naPistaAgora.get(c.k);
      if (!r) continue;
      const devagar = r.fase !== 'rapida';
      let lado = 0;
      if (devagar) {
        const vem = rapidos.some((s2) => {
          const d = (((r.s - s2) % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO;
          return d > 1 && d < 250;
        });
        const dentro = DENTRO[idx(r.s)] || (c.k % 2 ? 1 : -1);
        if (vem) lado = -dentro * (meiaEm(r.s) - 2) - linhaEm(r.s);
      }
      pendentes.push({
        c,
        s: r.s,
        lado: devagar ? lado : 0,
        kmh: r.kmh,
        devagar: devagar && lado !== 0,
      });
      if (c === eu) kmh = r.kmh;
      const [x, y] = pista.pontoEm((((r.s / COMPRIMENTO) % 1) + 1) % 1);
      pontosDoMini.push({ x, y, cor: CORES[c.k] ?? '#fff', eu: c === eu });
    }
    resolverPista(pendentes, dt);
    // Painel: sessão, posição provisória e o tempo que falta.
    const nome = ['Q1', 'Q2', 'Q3'][SESSAO]!;
    const falta = Math.max(0, DURACAO_Q - relogio);
    const relogioQ = `${Math.floor(falta / 60)}:${String(Math.floor(falta % 60)).padStart(2, '0')}`;
    const tabela = melhoresAte(relogio);
    const minha = tabela.findIndex((x) => x.k === eu.k);
    const tenho = tabela[minha] && Number.isFinite(tabela[minha].tempo);
    textoPos = tenho ? `${nome} · P${minha + 1}` : nome;
    const eu3 = naSessao(eu.k, relogio);
    if (eu3?.tipo === 'pista' && eu3.fase === 'rapida') {
      const T = eu3.T;
      const passou = Math.max(0, eu3.passou);
      const delta = passou * (1 - MELHOR_Q / T);
      textoVolta = `${fmt(passou)} · ${delta <= 0.0005 ? 'MELHOR' : '+' + delta.toFixed(3)}`;
      const setor = Math.min(2, Math.floor((passou / T) * 3));
      el('setores').innerHTML = [0, 1, 2]
        .map(
          (k) =>
            `<i class="${k < setor ? (T <= MELHOR_Q ? 'roxo' : 'amarelo') : k === setor ? 'agora' : ''}"></i>`,
        )
        .join('');
    } else if (eu3?.tipo === 'pista' && eu3.fase === 'saida') {
      textoVolta = `VOLTA DE SAÍDA · ${relogioQ}`;
      el('setores').innerHTML = '';
    } else if (
      falta <= 0 ||
      (eu3?.tipo === 'pista' && eu3.fase === 'desacelerando') ||
      (eu3?.tipo === 'pit' && !eu3.saindo) ||
      (eu3?.tipo === 'box' && tenho)
    ) {
      const T = tabela[minha]?.tempo ?? Infinity;
      const corte =
        falta > 0
          ? ''
          : RES.eliminados.includes(eu.k)
            ? 'FORA'
            : SESSAO < 2
              ? 'PASSA'
              : minha === 0
                ? 'POLE!'
                : '';
      textoVolta = Number.isFinite(T)
        ? `${fmt(T)} · P${minha + 1} ${corte}${falta > 0 ? ' · ' + relogioQ : ''}`
        : relogioQ;
    } else {
      textoVolta = `SAINDO DO BOX · ${relogioQ}`;
    }
  }
  spray?.passo(dt);
  if (!parado) cambio(kmh, dt);
  else marcha = 1;

  // Túnel: o céu e os reflexos somem, sobra a luz das lâmpadas.
  // A câmera (e a luz e a sombra) vão no carro em foco.
  const foco = carroEmFoco();
  tunel += ((noTunel(foco.sAnterior ?? 0) ? 1 : 0) - tunel) * Math.min(1, dt * 5);
  ceuLuz.intensity = LUZ_BASE.ceu * (1 - tunel * 0.75) + tunel * 0.25;
  sol.intensity = LUZ_BASE.sol * (1 - tunel);
  cena.environmentIntensity = (NOITE0 ? 0.12 : 0.3) * (1 - tunel * 0.8);
  sol.position.copy(foco.raiz.position).addScaledVector(luzDir, 120);
  sol.target.position.copy(foco.raiz.position);
  cena.traverse((o) => {
    if (o.userData.esfera)
      ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).emissive.setHSL(
        (decorrido * 0.05) % 1,
        0.9,
        0.5,
      );
  });

  // Câmera: presa no carro (com a subida e a descida), balanço só pelo que o carro faz.
  const pose = POSES[CAMERA];
  const aceleracao = (kmh - kmhAnterior) / 3.6 / Math.max(dt, 1e-3);
  kmhAnterior = kmh;
  const lateral = (eu.esterco / 3.5) * (kmh / 3.6) ** 2;
  rolagem +=
    ((calmo ? 0 : Math.max(-0.05, Math.min(0.05, lateral * 0.0012))) - rolagem) *
    Math.min(1, dt * 4);
  // Força de aceleração (g): a cabeça vai para trás quando acelera e para a frente na freada,
  // e cada troca de marcha dá um tranco curto (como na câmera onboard).
  gLong += (Math.max(-6, Math.min(2.5, aceleracao / 9.81)) - gLong) * Math.min(1, dt * 6);
  tranco *= Math.exp(-dt * 12);
  const cabecaAlvo = calmo ? 0 : Math.max(-0.09, Math.min(0.18, -gLong * 0.035)) + tranco * 0.035;
  cabeca += (cabecaAlvo - cabeca) * Math.min(1, dt * 7);
  arfagem +=
    ((calmo ? 0 : Math.max(-0.04, Math.min(0.03, aceleracao * 0.0012))) - arfagem) *
    Math.min(1, dt * 4);
  const rpmAgora = rpmDe(kmh, marcha) / RPM_MAX;
  giro += dt * (20 + 45 * rpmAgora);
  // Vibração do motor: cresce com o giro (não só com a velocidade).
  const tremor =
    calmo || CAMERA === 'chase' || CAMERA === 'livre' || foco !== eu
      ? 0
      : (0.0012 + 0.004 * rpmAgora * rpmAgora) * Math.sin(giro) * Math.sin(giro * 1.7);
  foco.raiz.updateMatrixWorld(true);
  // O balanço da cabeça é do seu carro (a física dele); nos outros, a câmera vai firme.
  const doOutro = foco !== eu;
  if (CAMERA === 'livre') {
    const { posicao, centro } = orbita.pose(foco.raiz, dt);
    camera.position.copy(posicao);
    camera.up.set(0, 1, 0);
    camera.lookAt(centro);
  } else {
    camera.position
      .copy(pose.pos)
      .add(new THREE.Vector3(doOutro ? 0 : cabeca, tremor, 0))
      .applyMatrix4(foco.raiz.matrixWorld);
    camera.up
      .set(0, 1, 0)
      .applyAxisAngle(new THREE.Vector3(1, 0, 0), doOutro ? 0 : rolagem)
      .transformDirection(foco.raiz.matrixWorld);
    camera.lookAt(
      pose.olha
        .clone()
        .add(new THREE.Vector3(0, doOutro ? 0 : arfagem * 10 - (calmo ? 0 : tranco * 0.06), 0))
        .applyMatrix4(foco.raiz.matrixWorld),
    );
  }
  // Na sua parada (com a câmera no seu carro): a câmera vai, sem corte, para o box e volta
  // quando o carro sai.
  const noBox = MODO === 'corrida' && foco === eu ? camerasNoBox(dt) : 0;
  ceu.position.copy(camera.position);
  // Campo de visão abre com a velocidade e mais um pouco enquanto acelera forte.
  const fovDoCarro =
    pose.fov + (calmo ? 0 : (kmh / 340) * 4 + Math.max(0, gLong) * 2.2 - Math.max(0, -gLong) * 0.4);
  const fov = fovDoCarro + (cameraDoBox.fov - fovDoCarro) * noBox;
  if (Math.abs(camera.fov - fov) > 0.05) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  lente.uniforms.velocidade!.value = calmo
    ? 0
    : Math.max(0, (kmh - 120) / 220) + Math.max(0, gLong) * 0.08;
  lente.uniforms.tempo!.value = decorrido;

  const rpm = rpmDe(kmh, marcha);
  el('kmh').textContent = String(Math.round(kmh));
  el('marcha').textContent = limitador ? 'L' : kmh < 1 ? 'N' : String(marcha);
  el('leds').style.setProperty(
    '--rpm',
    String(Math.max(0, Math.min(1, (rpm - 9000) / (RPM_MAX - 9000)))),
  );
  el('asa').classList.toggle('aberta', asaAberta);
  el('asa').hidden = MODO !== 'corrida';
  el('lim').hidden = !limitador;
  el('lim').textContent = `LIMITADOR ${Math.round(limitador)}`;
  el('volta').textContent = textoVolta;
  el('pos').textContent = textoPos;
  const nomeDoFoco =
    foco === eu ? '' : (DTO.carros[foco.k]?.piloto?.sigla ?? `#${foco.k + 1}`).toUpperCase();
  const etiquetaDoFoco = el('foco');
  if (etiquetaDoFoco.textContent !== nomeDoFoco) {
    etiquetaDoFoco.textContent = nomeDoFoco;
    etiquetaDoFoco.hidden = !nomeDoFoco;
  }
  el('cam').textContent = {
    livre: 'CÂMERA: LIVRE 360°',
    cima: 'DE CIMA',
    cockpit: 'CÂMERA: OLHOS DO PILOTO',
    halo: 'CÂMERA: ACIMA DO HALO',
    tcam: 'CÂMERA: T-CAM',
    chase: 'CÂMERA: ATRÁS',
  }[CAMERA];
  document.body.dataset.camera = CAMERA;
  pintarTela(eu, kmh, Boolean(limitador));
  desenharMini(pontosDoMini);

  desenharPitPop(noBox);
  if (!GRAVAR) ajustarQualidade(agora);
  camaraValida();
  if (POS && posLigado) compositor.render(dt);
  else renderer.render(cena, camera);
  if (MEDIR) medir();
  if (!GRAVAR) requestAnimationFrame(quadro);
}

// Última pose boa da câmera: se algo calcular NaN, a tela repete o quadro anterior em vez
// de ficar preta (e o carro volta assim que o número fica bom).
const camaraBoa = {
  p: new THREE.Vector3(0, 30, 0),
  q: new THREE.Quaternion(),
  fov: 60,
  tem: false,
};
function camaraValida() {
  const P = camera.position,
    Q = camera.quaternion;
  const ok = [P.x, P.y, P.z, Q.x, Q.y, Q.z, Q.w, camera.fov].every(Number.isFinite);
  if (ok) {
    camaraBoa.p.copy(P);
    camaraBoa.q.copy(Q);
    camaraBoa.fov = camera.fov;
    camaraBoa.tem = true;
    return;
  }
  if (camaraBoa.tem) {
    P.copy(camaraBoa.p);
    Q.copy(camaraBoa.q);
    camera.fov = camaraBoa.fov;
  } else {
    P.set(0, 30, 0);
    Q.identity();
    camera.fov = 60;
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

let medido = false;
function medir() {
  if (medido || decorrido < 10) return;
  medido = true;
  const t = tempos.slice(-300).sort((a, b) => a - b);
  const mediaMs = t.reduce((a, b) => a + b, 0) / t.length;
  (window as unknown as { MEDIDA: unknown }).MEDIDA = {
    fps: +(1000 / mediaMs).toFixed(1),
    msMedia: +mediaMs.toFixed(1),
    msP95: +t[Math.floor(t.length * 0.95)]!.toFixed(1),
    chamadas: renderer.info.render.calls,
    triangulos: renderer.info.render.triangles,
  };
}

(async () => {
  relogio = MODO === 'corrida' ? relogioInicial() : INICIO_Q;
  const montar = async (k: number) => {
    const modelo =
      k === VOCE ? (q.get('carro') ?? carroDaEquipe(EQUIPE)) : carroDaEquipe(DTO.carros[k]!.equipe);
    const c = (await montarCarro(modelo, 0, 1, k === VOCE)) as Carro3D;
    Object.assign(c, { k, modelo, alvoLado: 0, noPit: false, kmh: 0, v3: 0 });
    // A pintura da garagem (a sua e a de quem mais tiver uma), como na garagem.
    const pintura = DTO.carros[k]?.pintura ?? (k === VOCE ? q.get('pintura') : null);
    const tinta = pintura ? tintaDoCarro(pintura, modelo as ModeloDoSite) : null;
    if (tinta) aplicarTinta(c.raiz, tinta);
    return c;
  };
  const meuK = MODO === 'corrida' ? VOCE : 0;
  // Todos os 21 rivais (modelo leve); no PC fraco só os que largam perto de você.
  const quantos = leve ? 8 : DTO.carros.length - 1;
  const perto = [...DTO.carros.keys()]
    .filter((k) => k !== meuK)
    .sort((a, b) => Math.abs(a - meuK) - Math.abs(b - meuK))
    .slice(0, quantos);
  // O seu carro primeiro; os modelos dos rivais já baixam junto, em paralelo (cada modelo uma vez).
  const meu = montar(meuK);
  const rivais = Promise.all(perto.map((k) => meu.then(() => montar(k))));
  for (const k of perto) void baixar(carroDaEquipe(DTO.carros[k]!.equipe), 'leve').catch(() => {});
  eu = await meu;
  outros.push(...(await rivais));
  const Q0 =
    MODO === 'corrida' ? quadroDaCorrida(DTO, VOLTAS, relogio, pista, mapa, { voce: VOCE }) : null;
  marcha = marchaCerta(Q0?.carros[VOCE]?.kmh ?? naVoltaRapida3D(0, relogio)?.kmh ?? 120);
  hud.hidden = false;
  // Compila os materiais agora: a primeira troca para o 3D não engasga.
  renderer.compile(cena, camera);
  document.body.dataset.pronto = '1';
  DA_TELA?.aoFicarPronto?.();
  ultimo = performance.now();
  if (GRAVAR) (window as unknown as { passo: () => void }).passo = () => quadro(performance.now());
  else requestAnimationFrame(quadro);
})();

(window as unknown as { DBG: unknown }).DBG = {
  get qualidade() {
    return { escala: escalaAgora, degrau, media: mediaDoQuadro };
  },
  THREE,
  cena,
  camera,
  renderer,
  compositor,
  get eu() {
    return eu;
  },
  outros,
  X,
  Z,
  N,
  NX,
  NZ,
  MEIA,
  curvaLisa,
  LINHA_LISA,
  COMPRIMENTO,
  PASSO,
  kmhEm,
  LXs,
  LZs,
  quadro,
  LIVRE,
  ATE,
  MURO,
  TEM_MURO,
  M,
  DOIS,
  ZEBRA,
  BRITA,
  ALTURA,
  PONTE,
  CHAO,
  PERFIL,
  PERFIL_ANTIGO,
  VOLTAS,
  DTO,
  SESSOES,
  PARADAS,
  pista,
  circuito,
  planoDe,
  posicaoNoRelogio,
  mapa,
  get relogio() {
    return relogio;
  },
  set relogio(v: number) {
    relogio = v;
  },
  get Q() {
    return ultimoQuadro;
  },
  get marcha() {
    return marcha;
  },
  noPitLane,
  ondeNoPit3D,
  naVoltaRapida3D,
  alturaEm,
};
