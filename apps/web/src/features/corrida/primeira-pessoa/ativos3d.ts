// 1ª pessoa: arquivos de foto da corrida (céu HDR, texturas KTX2 e árvores em placas).
// Todos CC0 (Poly Haven), em /corrida3d/ (créditos em public/corrida3d/CREDITOS.md).
// Carregam junto com os carros; a corrida só aparece quando elas chegam (ou depois de um
// limite, e aí a cena fica com o que é gerado no navegador até a foto chegar).
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { renderer } from './cena';
import { QUALIDADE } from './qualidade';
import { AMBIENTE } from './ambiente';

const BASE = '/corrida3d';
let ktx2: KTX2Loader | null = null;
function carregadorKtx2() {
  if (!ktx2) {
    // Os decodificadores rodam em workers: param junto com a pista.
    ktx2 = AMBIENTE.guardar(
      new KTX2Loader().setTranscoderPath(`${BASE}/basis/`).detectSupport(renderer),
    );
  }
  return ktx2;
}

const cache = new Map<string, Promise<THREE.Texture | null>>();
const pendentes: Promise<unknown>[] = [];

/**
 * Espera as fotos pedidas até agora (com limite): a corrida só aparece com elas no lugar,
 * sem árvore, grama ou céu surgindo do nada depois da largada.
 */
export function fotosChegaram(limite = 10000) {
  return Promise.race([Promise.all(pendentes), new Promise((ok) => setTimeout(ok, limite))]).then(
    () => undefined,
  );
}

/** Uma textura KTX2 de /corrida3d/texturas (null se falhar: fica a gerada no navegador). */
export function texturaDeFoto(nome: string, cor: boolean, repete = true) {
  const chave = `${nome}:${cor}:${repete}`;
  let p = cache.get(chave);
  if (!p) {
    p = carregadorKtx2()
      .loadAsync(`${BASE}/texturas/${nome}.ktx2`)
      .then((t) => {
        t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        if (repete) t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = QUALIDADE.anisotropia;
        t.needsUpdate = true;
        return AMBIENTE.guardar(t as THREE.Texture);
      })
      .catch(() => null);
    cache.set(chave, p);
    pendentes.push(p);
  }
  return p;
}

/** Céu de foto: o fundo (JPEG) e a luz (HDR pequeno, para os reflexos). */
export function ceuDeFoto(nome: string) {
  const fundo = new THREE.TextureLoader()
    .loadAsync(`${BASE}/ceu/${nome}.jpg`)
    .then((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.mapping = THREE.EquirectangularReflectionMapping;
      return AMBIENTE.guardar(t as THREE.Texture);
    })
    .catch(() => null);
  const luz = new HDRLoader()
    .loadAsync(`${BASE}/ceu/${nome}.hdr`)
    .then((t) => {
      t.mapping = THREE.EquirectangularReflectionMapping;
      return t as THREE.Texture;
    })
    .catch(() => null);
  const par = Promise.all([fundo, luz]);
  pendentes.push(par);
  return par;
}

/** Troca o mapa de um material quando a foto chega (mantém o resto do material). */
export function trocarQuandoChegar(
  material: THREE.MeshStandardMaterial,
  campo: 'map' | 'normalMap' | 'roughnessMap',
  nome: string,
  ajuste?: (t: THREE.Texture) => void,
) {
  if (!QUALIDADE.fotos) return;
  void texturaDeFoto(nome, campo === 'map').then((t) => {
    if (!t) return;
    const antiga = material[campo];
    const nova = t.clone();
    if (antiga) {
      nova.repeat.copy(antiga.repeat);
      nova.offset.copy(antiga.offset);
    }
    ajuste?.(nova);
    nova.needsUpdate = true;
    material[campo] = nova;
    material.needsUpdate = true;
  });
}
