// 1ª pessoa: o que o carro deixa para trás quando erra: fumaça de pneu, poeira da brita e da
// grama e a marca de borracha no asfalto.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- buffers fixos: os índices são sempre válidos */
import * as THREE from 'three';
import { cena, leve } from './cena';
import { NASCE, animarParticulas, nascer } from './particulas';
import { PERFIL_VISUAL } from './perfil-da-pista';

export type TipoDeNuvem = 'fumaca' | 'brita' | 'grama';
const { corDaPoeira } = PERFIL_VISUAL.superficie;
/** Cor (a da brita puxa para a da poeira do lugar) e força de cada nuvem. */
const NUVENS: Readonly<Record<TipoDeNuvem, { cor: THREE.Color; forca: number }>> = {
  fumaca: { cor: new THREE.Color('#eceef0'), forca: 0.85 },
  brita: {
    cor: new THREE.Color('#cbbd9f').lerp(new THREE.Color(corDaPoeira), 0.5),
    forca: 0.8 * PERFIL_VISUAL.efeitos.poeira,
  },
  grama: { cor: new THREE.Color('#a39577'), forca: 0.7 * PERFIL_VISUAL.efeitos.poeira },
};
/** Uma nuvem em (x, y, z), andando com um pouco da velocidade do carro. */
export function soltarNuvem(
  tipo: TipoDeNuvem,
  x: number,
  y: number,
  z: number,
  vx: number,
  vz: number,
  /** Tamanho dela (1 = a de um pneu travado). */
  tamanho = 1,
) {
  const { cor, forca } = NUVENS[tipo];
  NASCE.x = x + (Math.random() - 0.5) * 0.6 * tamanho;
  NASCE.y = y;
  NASCE.z = z + (Math.random() - 0.5) * 0.6 * tamanho;
  NASCE.vx = vx * 0.25 + (Math.random() - 0.5) * 2;
  NASCE.vy = 0.5 + Math.random() * 1.2;
  NASCE.vz = vz * 0.25 + (Math.random() - 0.5) * 2;
  NASCE.chao = y - 0.3;
  NASCE.ladeira = 0;
  NASCE.dura = tipo === 'fumaca' ? 1.6 + Math.random() * 0.8 : 1.3 + Math.random() * 0.9;
  NASCE.tamanho = 0.9 * tamanho;
  NASCE.tamanhoNoFim = 4.3 * tamanho;
  NASCE.freio = 1.4;
  NASCE.cor.copy(cor);
  NASCE.forca = Math.min(1, forca);
  nascer();
}

// ---------- marcas de borracha ----------
const TRECHOS = leve ? 300 : 1200;
const chaoPos = new Float32Array(TRECHOS * 12).fill(-1e3);
const indices = new Uint16Array(TRECHOS * 6);
for (let k = 0; k < TRECHOS; k += 1) {
  const b = k * 4;
  indices.set([b, b + 1, b + 2, b + 1, b + 3, b + 2], k * 6);
}
const chaoGeo = new THREE.BufferGeometry();
const posicoes = new THREE.BufferAttribute(chaoPos, 3).setUsage(THREE.DynamicDrawUsage);
chaoGeo.setAttribute('position', posicoes);
chaoGeo.setIndex(new THREE.BufferAttribute(indices, 1));
const marcas = new THREE.Mesh(
  chaoGeo,
  new THREE.MeshBasicMaterial({
    color: '#0b0b0c',
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -8,
    polygonOffsetUnits: -8,
  }),
);
marcas.frustumCulled = false;
marcas.renderOrder = 1;
cena.add(marcas);
let trecho = 0;
interface PontoDaMarca {
  x: number;
  y: number;
  z: number;
}
/** Onde cada roda riscou por último (x, y, z das quatro). */
interface UltimaMarca {
  pontos: Float64Array;
  quantas: number;
  valendo: boolean;
}
const ultimos = new WeakMap<object, UltimaMarca>();
/** Risca o asfalto do último ponto de cada roda até o de agora (`rodas` no mundo). */
export function riscar(dono: object, rodas: readonly PontoDaMarca[], ligado: boolean) {
  let antes = ultimos.get(dono);
  if (!ligado) {
    if (antes) antes.valendo = false;
    return;
  }
  if (!antes) {
    antes = { pontos: new Float64Array(12), quantas: 0, valendo: false };
    ultimos.set(dono, antes);
  }
  const { pontos } = antes;
  for (let i = 0; i < rodas.length; i += 1) {
    const b = rodas[i]!;
    if (antes.valendo && i < antes.quantas)
      marcar(pontos[i * 3]!, pontos[i * 3 + 1]!, pontos[i * 3 + 2]!, b);
    pontos[i * 3] = b.x;
    pontos[i * 3 + 1] = b.y;
    pontos[i * 3 + 2] = b.z;
  }
  antes.quantas = rodas.length;
  antes.valendo = true;
}
function marcar(ax: number, ay: number, az: number, b: PontoDaMarca) {
  const dx = b.x - ax;
  const dz = b.z - az;
  const d = Math.hypot(dx, dz);
  if (d < 0.02 || d > 25) return;
  const nx = (-dz / d) * 0.13;
  const nz = (dx / d) * 0.13;
  const k = trecho * 12;
  canto(k, ax + nx, ay, az + nz);
  canto(k + 3, ax - nx, ay, az - nz);
  canto(k + 6, b.x + nx, b.y, b.z + nz);
  canto(k + 9, b.x - nx, b.y, b.z - nz);
  trecho = (trecho + 1) % TRECHOS;
  // Só o trecho novo vai para a placa (o buffer inteiro tem 14 mil números).
  posicoes.addUpdateRange(k, 12);
  posicoes.needsUpdate = true;
}
function canto(k: number, x: number, y: number, z: number) {
  chaoPos[k] = x;
  chaoPos[k + 1] = y;
  chaoPos[k + 2] = z;
}

/** Uma vez por quadro. */
export const animarRastros = animarParticulas;
