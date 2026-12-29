// A carroceria sobre as rodas. O motor diz onde o carro está e para onde aponta (a raiz do
// modelo); aqui se diz só o quanto a carroceria mergulha, agacha e rola por cima disso. As rodas
// descem ou sobem o mesmo tanto no lugar delas: os pneus não saem do asfalto.
import * as THREE from 'three';
import type { Carro } from './carros';

/** Mergulho da freada, agachada da arrancada e rolagem da curva: o máximo de cada um (rad). */
export const MERGULHO_MAXIMO = 0.045;
export const AGACHADA_MAXIMA = 0.028;
export const ROLAGEM_MAXIMA = 0.058;
/** Quanto a carroceria inclina por g. */
const MERGULHO_POR_G = 0.0095;
const AGACHADA_POR_G = 0.02;
const ROLAGEM_POR_G = 0.0135;
/** A carroceria sobe um pouco ao inclinar: a ponta de baixo não entra no asfalto (m por rad). */
const SOBE_NO_MERGULHO = 1.25;
const SOBE_NA_ROLAGEM = 0.55;
/** A rapidez das molas (1/s de verdade). */
const MOLA_DO_MERGULHO = 5;
const MOLA_DA_ROLAGEM = 6;

export interface Inclinacao {
  /** Bico para cima (rad) e para que lado rola (rad, como rotation.x). */
  arfa: number;
  rola: number;
}

const entre = (x: number, de: number, ate: number) => Math.max(de, Math.min(ate, x));

/**
 * O próximo quadro da inclinação. `ritmo` é quantas vezes a corrida anda mais rápido que o
 * relógio: acelerada, as forças vão e voltam depressa demais, e a mola fica mais macia.
 */
export function inclinar(
  antes: Inclinacao,
  gLong: number,
  gLat: number,
  dt: number,
  ritmo = 1,
): Inclinacao {
  if (dt <= 0) return antes;
  const calma = 1 / Math.sqrt(Math.max(1, ritmo));
  const forca = 1 / (1 + 0.07 * Math.max(0, ritmo - 1));
  const alvoDaArfa =
    gLong < 0
      ? Math.max(-MERGULHO_MAXIMO, gLong * MERGULHO_POR_G)
      : Math.min(AGACHADA_MAXIMA, gLong * AGACHADA_POR_G);
  const alvoDaRola = entre(gLat * ROLAGEM_POR_G, -ROLAGEM_MAXIMA, ROLAGEM_MAXIMA);
  const passo = (x: number, alvo: number, mola: number, maximo: number) => {
    const novo = x + (alvo * forca - x) * (1 - Math.exp(-dt * mola * calma));
    return Number.isFinite(novo) ? entre(novo, -maximo, maximo) : 0;
  };
  return {
    arfa: passo(antes.arfa, alvoDaArfa, MOLA_DO_MERGULHO, MERGULHO_MAXIMO),
    rola: passo(antes.rola, alvoDaRola, MOLA_DA_ROLAGEM, ROLAGEM_MAXIMA),
  };
}

/** O que a carroceria mexe por cima da pose do motor. Fica fora de `position` e `rotation`. */
const porCima = new WeakMap<THREE.Object3D, THREE.Matrix4>();
/** A matriz do carro passa a ser a pose do motor vezes a da carroceria. */
export function matrizDaCarroceria(raiz: THREE.Object3D) {
  const feita = porCima.get(raiz);
  if (feita) return feita;
  const matriz = new THREE.Matrix4();
  porCima.set(raiz, matriz);
  raiz.updateMatrix = function comCarroceria(this: THREE.Object3D) {
    THREE.Object3D.prototype.updateMatrix.call(this);
    this.matrix.multiply(matriz);
  };
  return matriz;
}

interface Eixo {
  no: THREE.Object3D;
  /** A altura dele no modelo e o lugar na carroceria (m). */
  altura: number;
  x: number;
  z: number;
}
const eixos = new WeakMap<THREE.Object3D, Eixo[]>();
/** O pivô de cada roda, medido uma vez com a carroceria reta. */
function eixosDe(carro: Carro) {
  const prontos = eixos.get(carro.raiz);
  if (prontos) return prontos;
  carro.raiz.updateMatrixWorld(true);
  const p = new THREE.Vector3();
  const lista = carro.rodas.flatMap((roda) => {
    const no = roda.parent;
    if (!no || no === carro.raiz) return [];
    carro.raiz.worldToLocal(roda.getWorldPosition(p));
    return [{ no, altura: no.position.y, x: p.x, z: p.z }];
  });
  eixos.set(carro.raiz, lista);
  return lista;
}
/** A altura do pivô no modelo, mesmo com a carroceria inclinada agora. */
export const alturaDoEixo = (carro: Carro, no: THREE.Object3D) =>
  eixosDe(carro).find((eixo) => eixo.no === no)?.altura ?? no.position.y;

const giro = new THREE.Matrix4();
export function inclinarCarroceria(carro: Carro, { arfa, rola }: Inclinacao) {
  const lista = eixosDe(carro);
  const sobe = SOBE_NO_MERGULHO * Math.abs(arfa) + SOBE_NA_ROLAGEM * Math.abs(rola);
  matrizDaCarroceria(carro.raiz)
    .makeTranslation(0, sobe, 0)
    .multiply(giro.makeRotationZ(arfa))
    .multiply(giro.makeRotationX(rola));
  for (const { no, altura, x, z } of lista) no.position.y = altura - (sobe + x * arfa - z * rola);
}
