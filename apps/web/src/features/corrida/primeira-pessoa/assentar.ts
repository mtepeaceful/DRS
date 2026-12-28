// 1ª pessoa: Tudo o que está em volta acompanha o relevo.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { CHAO } from './contexto';
import { cena } from './cena';
import { ceu } from './ceu';

// ---------- tudo o que está em volta acompanha o relevo ----------
// Quem já nasce na altura do terreno marca `userData.porAmostra` (senão sobe duas vezes e voa).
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
