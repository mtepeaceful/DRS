// 1ª pessoa: asa dianteira quebrada. Quem bate no muro (ou leva um toque forte) perde o lado
// de fora da asa até trocar no box. O modelo do carro é uma peça só: um corte em dois planos,
// presos ao carro, some com o pedaço.
import * as THREE from 'three';
import type { VoltaDaCorrida } from '@drs/contracts';
import { renderer } from './cena';

/** O pedaço que some (m, no carro): da frente das rodas até o bico, de um lado só. */
const DE_ONDE = 2.2;
const DO_MEIO = 0.28;
const PARA_TRAS = new THREE.Vector3(-1, 0, 0);
const PARA_O_LADO = new THREE.Vector3(0, 0, -1);

renderer.localClippingEnabled = true;

/** Está com a asa quebrada no relógio `t`? (A volta do acidente só conta depois da batida.) */
export function asaQuebradaEm(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  volta: number,
  t: number,
) {
  const daVolta = voltas[volta]?.carros[carro];
  const bateu = daVolta?.deslizes?.find((d) => d.tipo === 'muro' || d.tipo === 'batida');
  if (bateu) return t >= bateu.em + 0.3;
  return Boolean(daVolta?.dano);
}

interface AsaCortada {
  planos: THREE.Plane[];
  originais: Map<THREE.Mesh, THREE.Material | THREE.Material[]>;
  /** As cópias com o corte (são só deste carro). */
  novos: THREE.Material[];
}
const cortadas = new WeakMap<THREE.Object3D, AsaCortada>();

/** Uma vez por quadro e por carro, com o carro já no lugar. */
export function mostrarAsa(raiz: THREE.Object3D, quebrada: boolean) {
  let corte = cortadas.get(raiz);
  if (!quebrada) {
    if (!corte) return;
    for (const [malha, material] of corte.originais) malha.material = material;
    // Asa nova: os materiais do corte saem da placa de vídeo.
    for (const m of corte.novos) m.dispose();
    cortadas.delete(raiz);
    return;
  }
  if (!corte) {
    const planos = [new THREE.Plane(), new THREE.Plane()];
    const originais: AsaCortada['originais'] = new Map();
    const novos = new Map<THREE.Material, THREE.Material>();
    const cortar = (m: THREE.Material) => {
      // Pneu e pintura com shader próprio ficam como estão.
      if (Object.hasOwn(m, 'onBeforeCompile')) return m;
      const pronto = novos.get(m) ?? m.clone();
      pronto.clippingPlanes = planos;
      pronto.clipIntersection = true;
      pronto.clipShadows = false;
      novos.set(m, pronto);
      return pronto;
    };
    raiz.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const antes = o.material as THREE.Material | THREE.Material[];
      originais.set(o, antes);
      o.material = Array.isArray(antes) ? antes.map(cortar) : cortar(antes);
    });
    corte = { planos, originais, novos: [...novos.values()] };
    cortadas.set(raiz, corte);
  }
  raiz.updateMatrixWorld();
  corte.planos[0]?.set(PARA_TRAS, DE_ONDE).applyMatrix4(raiz.matrixWorld);
  corte.planos[1]?.set(PARA_O_LADO, DO_MEIO).applyMatrix4(raiz.matrixWorld);
}
