// Pit stop em 3D: o que fica no lugar do seu box com ou sem carro (marcas no chão, garagem,
// equipamentos, sinal). Montado uma vez, no quadro do box; `animar` só durante a parada.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { LugarDoBox, QuadroDoPit, RodaNoBox } from './tipos';

export interface CenarioDoBox {
  grupo: THREE.Group;
  animar?: (q: QuadroDoPit) => void;
}

export interface PedidoDoCenario {
  lugar: LugarDoBox;
  rodas: readonly RodaNoBox[];
  cor: string;
}

/** Uma faixa deitada no chão (y = 0 é o asfalto, também na subida). */
const faixa = (x: number, z: number, dx: number, dz: number) =>
  new THREE.PlaneGeometry(dx, dz).rotateX(-Math.PI / 2).translate(x, 0.03, z);

export function criarCenarioDoBox(p: PedidoDoCenario): CenarioDoBox {
  const grupo = new THREE.Group();
  // Onde cada roda para, e a linha do bico.
  const partes = p.rodas.flatMap((r) => {
    const z = Math.sign(r.z) * (r.face + 0.12);
    return [
      faixa(r.x + r.raio + 0.12, r.z, 0.08, 0.6),
      faixa(r.x - r.raio - 0.12, r.z, 0.08, 0.6),
      faixa(r.x, z, r.raio * 2 + 0.32, 0.08),
    ];
  });
  partes.push(faixa(3.35, 0, 0.1, 1.6));
  const marcas = new THREE.Mesh(
    mergeGeometries(partes),
    new THREE.MeshStandardMaterial({
      color: '#e8e8e8',
      roughness: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    }),
  );
  for (const g of partes) g.dispose();
  marcas.receiveShadow = true;
  grupo.add(marcas);
  return { grupo };
}
