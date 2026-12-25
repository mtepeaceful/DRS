// Pit stop em 3D: o carro na parada. Mede as rodas, levanta cada eixo e esconde a roda que
// está fora. A posição e o rumo na pista são do motor da corrida: aqui só se SOMA à altura e à
// inclinação do quadro, e fora da parada a soma é zero.
import * as THREE from 'three';
import type { CenaDoPitPop } from '../../ao-vivo/pitPop';
import type { Carro } from '../carros';
import { rodaNoCarro } from './tempo';
import { CANTOS, type QuadroDoPit, type RodaNoBox } from './tipos';

/** As 4 rodas do carro no quadro do box, na ordem de CANTOS. Chamar uma vez: lê a malha. */
export function medirRodas(carro: Carro): RodaNoBox[] {
  carro.raiz.updateMatrixWorld(true);
  const inversa = carro.raiz.matrixWorld.clone().invert();
  const para = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const medidas = carro.rodas.slice(0, 4).map((roda, noCarro) => {
    const p = carro.raiz.worldToLocal(roda.getWorldPosition(new THREE.Vector3()));
    let face = 0;
    roda.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const pontos = (o.geometry as THREE.BufferGeometry).getAttribute('position');
      para.multiplyMatrices(inversa, o.matrixWorld);
      for (let k = 0; k < pontos.count; k += 3)
        face = Math.max(face, Math.abs(v.fromBufferAttribute(pontos, k).applyMatrix4(para).z));
    });
    return {
      x: p.x,
      y: p.y + carro.altura,
      z: p.z,
      raio: carro.raioRoda,
      face: face || Math.abs(p.z) + 0.19,
      noCarro,
      daCena: noCarro,
    };
  });
  return CANTOS.map((canto) => {
    const frente = canto.startsWith('F');
    const lado = canto.endsWith('D') ? 1 : -1;
    const r = medidas.find((m) => m.x > 0 === frente && (Math.sign(m.z) || 1) === lado);
    if (!r) throw new Error(`O carro não tem a roda ${canto}.`);
    return { canto, ...r };
  });
}

/** Casa cada roda do carro com a da cena do minigame (a ordem muda de modelo para modelo). */
export function casarComACena(rodas: readonly RodaNoBox[], cena: CenaDoPitPop) {
  for (const r of rodas)
    for (let j = 0; j < 4; j += 1) {
      const c = cena.roda(j);
      if (c.frente === r.x > 0 && c.lado === Math.sign(r.z)) r.daCena = j;
    }
}

/** Depois de o motor pôr o carro no lugar: a altura e a inclinação do macaco e as rodas. */
export function porNoMacaco(carro: Carro, q: QuadroDoPit, rodas: readonly RodaNoBox[]) {
  const frente = rodas[0]?.x ?? 1.85;
  const tras = rodas[2]?.x ?? -1.65;
  const inclina = (q.frente - q.tras) / (frente - tras);
  carro.raiz.position.y += q.tras - tras * inclina;
  carro.raiz.rotation.z += inclina;
  rodas.forEach((r, i) => {
    const t = q.rodas[i];
    const roda = carro.rodas[r.noCarro];
    if (t && roda) roda.visible = rodaNoCarro(t, q.u);
  });
}
