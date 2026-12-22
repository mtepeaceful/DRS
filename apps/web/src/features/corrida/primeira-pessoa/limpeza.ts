// 1ª pessoa: solta da placa de vídeo tudo o que está pendurado num objeto da cena.
import * as THREE from 'three';

function texturasDe(material: THREE.Material, texturas: Set<THREE.Texture>) {
  const ver = (v: unknown) => {
    if (v instanceof THREE.Texture) texturas.add(v);
  };
  for (const v of Object.values(material)) ver(v);
  if (material instanceof THREE.ShaderMaterial)
    for (const u of Object.values(material.uniforms)) ver(u.value);
}

/** Malhas, materiais, texturas, instâncias e mapas de sombra: cada um uma vez só. */
export function descartar(raiz: THREE.Object3D) {
  const geometrias = new Set<THREE.BufferGeometry>();
  const materiais = new Set<THREE.Material>();
  const texturas = new Set<THREE.Texture>();
  const outros = new Set<{ dispose: () => void }>();
  raiz.traverse((o) => {
    const { geometry, material, customDepthMaterial } = o as Partial<THREE.Mesh>;
    if (geometry) geometrias.add(geometry);
    for (const m of [material ?? [], customDepthMaterial ?? []].flat()) materiais.add(m);
    if (o instanceof THREE.InstancedMesh || o instanceof THREE.Light) outros.add(o);
  });
  for (const m of materiais) texturasDe(m, texturas);
  if (raiz instanceof THREE.Scene) {
    if (raiz.background instanceof THREE.Texture) texturas.add(raiz.background);
    if (raiz.environment) texturas.add(raiz.environment);
  }
  for (const grupo of [geometrias, materiais, texturas, outros])
    for (const recurso of grupo) recurso.dispose();
  raiz.clear();
  return { geometrias: geometrias.size, materiais: materiais.size, texturas: texturas.size };
}
