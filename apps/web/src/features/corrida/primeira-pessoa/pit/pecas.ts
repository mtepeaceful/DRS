// Pit stop em 3D: junta caixas, tubos e cilindros numa malha só, com a cor em cada ponto.
// Serve às ferramentas, ao cenário do box e às garagens: muitas peças, um desenho.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Tres = readonly [number, number, number];

export class Pecas {
  private readonly lista: THREE.BufferGeometry[] = [];
  private readonly tom = new THREE.Color();

  /** Uma geometria qualquer, já no lugar. Fica com a cor dada. */
  por(geo: THREE.BufferGeometry, cor: THREE.ColorRepresentation) {
    const n = geo.getAttribute('position').count;
    const cores = new Float32Array(n * 3);
    this.tom.set(cor);
    for (let k = 0; k < n; k += 1) this.tom.toArray(cores, k * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    geo.deleteAttribute('uv');
    this.lista.push(geo);
    return this;
  }

  /** Uma caixa: tamanho e meio dela. */
  caixa(tamanho: Tres, meio: Tres, cor: THREE.ColorRepresentation, giroZ = 0) {
    return this.por(new THREE.BoxGeometry(...tamanho).rotateZ(giroZ).translate(...meio), cor);
  }

  /** Um tubo reto de `a` até `b` (raio `r2` na ponta `b`). */
  tubo(a: Tres, b: Tres, r: number, cor: THREE.ColorRepresentation, lados = 8, r2 = r) {
    const de = new THREE.Vector3(...a);
    const eixo = new THREE.Vector3(...b).sub(de);
    const longe = eixo.length();
    const giro = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      eixo.normalize(),
    );
    const geo = new THREE.CylinderGeometry(r2, r, longe, lados)
      .translate(0, longe / 2, 0)
      .applyQuaternion(giro)
      .translate(...a);
    return this.por(geo, cor);
  }

  /** Um pneu de eixo em z, com o aro e a faixa. */
  pneu(meio: Tres, raio: number, largura: number, faixa: THREE.ColorRepresentation, lados = 20) {
    const [x, y, z] = meio;
    const m = largura / 2;
    this.tubo([x, y, z - m], [x, y, z + m], raio, '#151517', lados);
    this.tubo([x, y, z - m - 0.004], [x, y, z + m + 0.004], raio * 0.62, '#2a2b30', lados);
    for (const lado of [-1, 1])
      this.por(
        new THREE.TorusGeometry(raio * 0.8, raio * 0.03, 4, lados).translate(x, y, z + lado * m),
        faixa,
      );
    return this;
  }

  get vazia() {
    return this.lista.length === 0;
  }

  /** A malha única. As partes são soltas da memória. */
  juntar(): THREE.BufferGeometry {
    const geo = mergeGeometries(this.lista);
    for (const g of this.lista) g.dispose();
    this.lista.length = 0;
    return geo;
  }
}

/** O material das peças juntas: a cor vem de cada ponto. */
export const materialDasPecas = (o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, ...o });
