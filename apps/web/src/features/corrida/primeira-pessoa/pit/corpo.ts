// Pit stop em 3D: o corpo dos mecânicos (malha, uniforme e materiais). O esqueleto e as poses
// ficam em esqueleto.ts e pessoas.ts; aqui só o que veste os ossos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NivelDaCorrida } from '../nivel-da-corrida';
import { NO_REPOUSO, osso, type Osso } from './esqueleto';
import type { Posto } from './tipos';

export interface Uniforme {
  /** A cor da equipe e a segunda cor. */
  cor: string;
  cor2: string;
  nivel: NivelDaCorrida;
}

export interface Corpo {
  /** Na pose de repouso (em pé, olhando para +x), com skinIndex e skinWeight na ordem de OSSOS. */
  geometria: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
}

/** Um pedaço rígido preso a um osso, no lugar dele na pose de repouso. */
function pedaco(geo: THREE.BufferGeometry, preso: Osso, cor: THREE.Color) {
  const i = osso(preso);
  const onde = NO_REPOUSO[i] ?? new THREE.Vector3();
  const g = geo.translate(onde.x, onde.y, onde.z);
  const n = g.getAttribute('position').count;
  const indices = new Uint16Array(n * 4);
  const pesos = new Float32Array(n * 4);
  const cores = new Float32Array(n * 3);
  for (let k = 0; k < n; k += 1) {
    indices[k * 4] = i;
    pesos[k * 4] = 1;
    cor.toArray(cores, k * 3);
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(pesos, 4));
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  return g;
}
/** Uma cápsula que desce do osso até `longe` metros abaixo. */
const membro = (raio: number, longe: number) =>
  new THREE.CapsuleGeometry(raio, longe - raio, 3, 10).translate(0, -longe / 2, 0);

/**
 * O corpo de cada posto. Quem tem o mesmo uniforme recebe o MESMO objeto: a malha é uma só na
 * placa de vídeo.
 */
export function vestirEquipe(u: Uniforme): (posto: Posto) => Corpo {
  const tecido = new THREE.Color(u.cor).multiplyScalar(0.82);
  const preto = new THREE.Color('#1b1c21');
  const capacete = new THREE.Color('#15161a');
  const partes = [
    pedaco(new THREE.CapsuleGeometry(0.15, 0.1, 3, 12).scale(0.85, 1, 1.1), 'quadril', preto),
    pedaco(new THREE.CapsuleGeometry(0.15, 0.14, 3, 12).scale(0.85, 1, 1.15), 'coluna', tecido),
    pedaco(
      new THREE.CapsuleGeometry(0.16, 0.12, 3, 12).scale(0.85, 1, 1.25).translate(0, 0.08, 0),
      'peito',
      tecido,
    ),
    pedaco(new THREE.CapsuleGeometry(0.06, 0.06, 2, 8), 'pescoco', preto),
    pedaco(
      new THREE.SphereGeometry(0.145, 16, 12).scale(1.08, 1.05, 0.95).translate(0.01, 0.12, 0),
      'cabeca',
      capacete,
    ),
  ];
  for (const s of ['E', 'D'] as const)
    partes.push(
      pedaco(membro(0.062, 0.3), `braco${s}`, tecido),
      pedaco(membro(0.05, 0.27), `antebraco${s}`, tecido),
      pedaco(new THREE.SphereGeometry(0.052, 8, 6).translate(0, -0.06, 0), `mao${s}`, preto),
      pedaco(membro(0.088, 0.45), `coxa${s}`, preto),
      pedaco(membro(0.065, 0.42), `canela${s}`, preto),
      pedaco(
        new THREE.CapsuleGeometry(0.048, 0.17, 2, 8).rotateZ(Math.PI / 2).translate(0.06, -0.03, 0),
        `pe${s}`,
        preto,
      ),
    );
  const geometria = mergeGeometries(partes);
  for (const p of partes) p.dispose();
  const corpo: Corpo = {
    geometria,
    material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
  };
  return () => corpo;
}
