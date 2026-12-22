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
) {
  const { cor, forca } = NUVENS[tipo];
  NASCE.x = x + (Math.random() - 0.5) * 0.6;
  NASCE.y = y;
  NASCE.z = z + (Math.random() - 0.5) * 0.6;
  NASCE.vx = vx * 0.25 + (Math.random() - 0.5) * 2;
  NASCE.vy = 0.5 + Math.random() * 1.2;
  NASCE.vz = vz * 0.25 + (Math.random() - 0.5) * 2;
  NASCE.chao = y - 0.3;
  NASCE.ladeira = 0;
  NASCE.dura = tipo === 'fumaca' ? 1.6 + Math.random() * 0.8 : 1.3 + Math.random() * 0.9;
  NASCE.tamanho = 0.9;
  NASCE.tamanhoNoFim = 4.3;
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
chaoGeo.setAttribute('position', new THREE.BufferAttribute(chaoPos, 3));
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
const ultimos = new WeakMap<object, PontoDaMarca[]>();
/** Risca o asfalto do último ponto de cada roda até o de agora (`rodas` no mundo). */
export function riscar(dono: object, rodas: readonly PontoDaMarca[], ligado: boolean) {
  const antes = ultimos.get(dono);
  if (!ligado) {
    if (antes) ultimos.delete(dono);
    return;
  }
  ultimos.set(dono, [...rodas]);
  if (!antes) return;
  rodas.forEach((b, i) => {
    const a = antes[i];
    if (!a) return;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.02 || d > 25) return;
    const nx = (-dz / d) * 0.13;
    const nz = (dx / d) * 0.13;
    chaoPos.set(
      [
        ...[a.x + nx, a.y, a.z + nz, a.x - nx, a.y, a.z - nz],
        ...[b.x + nx, b.y, b.z + nz, b.x - nx, b.y, b.z - nz],
      ],
      trecho * 12,
    );
    trecho = (trecho + 1) % TRECHOS;
    chaoGeo.attributes.position!.needsUpdate = true;
  });
}

/** Uma vez por quadro. */
export const animarRastros = animarParticulas;
