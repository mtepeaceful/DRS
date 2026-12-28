import { NodeIO, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

function copiar(no: Node): THREE.Object3D {
  const o = new THREE.Group();
  o.name = no.getName();
  o.userData = no.getExtras();
  o.position.fromArray(no.getTranslation());
  o.quaternion.fromArray(no.getRotation());
  o.scale.fromArray(no.getScale());
  for (const parte of no.getMesh()?.listPrimitives() ?? []) {
    const posicao = parte.getAttribute('POSITION');
    if (!posicao) continue;
    const pontos = Array.from({ length: posicao.getCount() }, (_, i) =>
      posicao.getElement(i, [0, 0, 0]),
    );
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pontos.flat(), 3));
    const indices = parte.getIndices()?.getArray();
    if (indices) g.setIndex(Array.from(indices));
    const material = new THREE.MeshStandardMaterial();
    material.name = parte.getMaterial()?.getName() ?? '';
    o.add(new THREE.Mesh(g, material));
  }
  for (const filho of no.listChildren()) o.add(copiar(filho));
  return o;
}

/** Um modelo de public/modelos com a forma e os nomes dos materiais, sem texturas. */
export async function lerModelo(caminho: string) {
  await MeshoptDecoder.ready;
  const raiz = new THREE.Group();
  const doc = await io.read(caminho);
  for (const no of doc.getRoot().listScenes()[0]?.listChildren() ?? []) raiz.add(copiar(no));
  raiz.updateMatrixWorld(true);
  return raiz;
}
