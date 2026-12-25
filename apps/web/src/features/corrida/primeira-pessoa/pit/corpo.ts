// Pit stop em 3D: o corpo dos mecânicos. Junta a forma (malha-do-corpo.ts) com a roupa
// (uniforme.ts). O esqueleto e as poses ficam em esqueleto.ts e pessoas.ts.
import type * as THREE from 'three';
import { type Mao, type Maos, modelarCorpo } from './malha-do-corpo';
import type { Funcao, Posto } from './tipos';
import { materialDoUniforme, type Uniforme } from './uniforme';

export type { Uniforme } from './uniforme';

export interface Corpo {
  /** Na pose de repouso (em pé, olhando para +x), com skinIndex e skinWeight na ordem de OSSOS. */
  geometria: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
}

const DUAS = (forma: Mao): Maos => ({ E: forma, D: forma });
const PISTOLA: Maos = { D: 'punho', E: 'apoio' };
const BARRA = DUAS('barra');
const PNEU = DUAS('pneu');
const SOLTA = DUAS('solta');
/** O que cada função faz com as mãos na maior parte da parada. */
export const MAOS: Record<Funcao, Maos> = {
  pistola: PISTOLA,
  tira: PNEU,
  poe: PNEU,
  'macaco-frente': BARRA,
  'macaco-tras': BARRA,
  reserva: BARRA,
  estabiliza: PNEU,
  asa: SOLTA,
  chefe: SOLTA,
  vigia: SOLTA,
};

/**
 * O corpo de cada posto. Um material só para a equipe, e uma malha por jeito de segurar: quem
 * tem as mãos iguais recebe o MESMO objeto.
 */
export function vestirEquipe(u: Uniforme): (posto: Posto) => Corpo {
  const material = materialDoUniforme(u);
  const prontos = new Map<Maos, Corpo>();
  return ({ funcao }) => {
    const maos = MAOS[funcao];
    const corpo = prontos.get(maos) ?? { geometria: modelarCorpo(u.nivel, maos), material };
    prontos.set(maos, corpo);
    return corpo;
  };
}
