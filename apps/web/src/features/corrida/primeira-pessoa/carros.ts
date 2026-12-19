// 1ª pessoa: Carregar e montar os carros (rodas, volante, sombra).
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { materialRealista } from '../../garagem/materiais';
import { ARQ2, cena, leve } from './cena';
import { NOITE } from './ceu';
import { tela } from './texturas';

// ---------- carros ----------
export const carregador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export interface Carro {
  raiz: THREE.Group;
  rodas: THREE.Object3D[];
  dianteiras: THREE.Object3D[];
  volante?: THREE.Object3D | undefined;
  tela?: { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; ultimo: string } | undefined;
  sombra: THREE.Mesh;
  s: number;
  ritmo: number;
  lado: number;
  raioRoda: number;
  altura: number;
  esterco: number;
  rumoAnterior?: number;
  /** Piloto: velocidade de lado (m/s), deriva (rad), rolagem e arfagem do chassi, ângulo da roda. */
  vl?: number;
  deriva?: number;
  inclinaChassi?: number;
  arfaChassi?: number;
  kmhAntes?: number;
  angRoda?: number;
}
/**
 * O eixo de verdade da roda: os pontos da banda de rodagem (os mais longe do
 * meio) formam um cilindro; o centro é a média deles e o eixo é a direção em
 * que eles menos se espalham (a largura do pneu, menor que o diâmetro).
 */
export function eixoDaRoda(pivo: THREE.Object3D) {
  pivo.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(pivo.matrixWorld).invert();
  const pts: THREE.Vector3[] = [];
  pivo.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const p = o.geometry.attributes.position!;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const passo = Math.max(1, Math.floor(p.count / 6000));
    for (let i = 0; i < p.count; i += passo)
      pts.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m));
  });
  const padrao = { centro: new THREE.Vector3(), eixo: new THREE.Vector3(0, 0, 1) };
  if (pts.length < 30) return padrao;
  // Banda: distância do eixo z do pivô acima de 85% da maior.
  const raio = (v: THREE.Vector3) => Math.hypot(v.x, v.y);
  const maior = Math.max(...pts.map(raio));
  let banda = pts.filter((v) => raio(v) > maior * 0.85);
  let centro = new THREE.Vector3();
  let eixo = new THREE.Vector3(0, 0, 1);
  for (let volta = 0; volta < 3; volta += 1) {
    centro = banda.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(banda.length);
    const C = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (const v of banda) {
      const d = [v.x - centro.x, v.y - centro.y, v.z - centro.z];
      for (let a = 0; a < 3; a += 1)
        for (let b = 0; b < 3; b += 1) C[a * 3 + b] = C[a * 3 + b]! + d[a]! * d[b]!;
    }
    // Menor autovetor: potência em (traço·I − C).
    const tr = C[0]! + C[4]! + C[8]!;
    let w = [eixo.x, eixo.y, eixo.z];
    for (let k = 0; k < 100; k += 1) {
      const n = [0, 1, 2].map(
        (a) => tr * w[a]! - (C[a * 3]! * w[0]! + C[a * 3 + 1]! * w[1]! + C[a * 3 + 2]! * w[2]!),
      );
      const len = Math.hypot(...n) || 1;
      w = n.map((x) => x / len);
    }
    eixo = new THREE.Vector3(...(w as [number, number, number]));
    if (eixo.z < 0) eixo.negate();
    // Refaz a banda medindo a distância do eixo achado.
    const r2 = (v: THREE.Vector3) => v.clone().sub(centro).projectOnPlane(eixo).length();
    const m2 = Math.max(...pts.map(r2));
    banda = pts.filter((v) => r2(v) > m2 * 0.85);
    if (banda.length < 20) return padrao;
  }
  // Escolhe o eixo que menos "balança": gira os pontos em volta de cada candidato e mede
  // quanto a caixa deles muda (roda redonda no eixo certo: a caixa não muda).
  const balanco = (c: THREE.Vector3, e: THREE.Vector3) => {
    const amostra = pts.filter((_, i) => i % 3 === 0);
    const ext: number[][] = [];
    for (let k = 0; k < 8; k += 1) {
      const q = new THREE.Quaternion().setFromAxisAngle(e, (k / 8) * Math.PI);
      const b = new THREE.Box3();
      for (const v of amostra) b.expandByPoint(v.clone().sub(c).applyQuaternion(q));
      ext.push([b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z]);
    }
    let soma = 0;
    for (let d = 0; d < 6; d += 1)
      soma += Math.max(...ext.map((x) => x[d]!)) - Math.min(...ext.map((x) => x[d]!));
    // Deriva: quanto o MEIO da caixa anda girando (roda fora do centro ou torta). A malha
    // leve tem poucos lados e a caixa muda de tamanho girando, mas o meio fica parado.
    let deriva = 0;
    for (const x of ext)
      for (const y of ext)
        deriva = Math.max(
          deriva,
          Math.hypot(
            (x[0]! + x[3]! - y[0]! - y[3]!) / 2,
            (x[1]! + x[4]! - y[1]! - y[4]!) / 2,
            (x[2]! + x[5]! - y[2]! - y[5]!) / 2,
          ),
        );
    derivas.set(e, deriva);
    return soma;
  };
  const derivas = new Map<THREE.Vector3, number>();
  const centroZ = new THREE.Vector3(centro.x, centro.y, 0);
  const candidatos = [
    { centro: new THREE.Vector3(), eixo: new THREE.Vector3(0, 0, 1) },
    { centro: centroZ, eixo: new THREE.Vector3(0, 0, 1) },
    { centro, eixo },
  ].filter((x) => x.eixo.z > Math.cos(THREE.MathUtils.degToRad(40)));
  let melhor = candidatos[0]!,
    nota = Infinity;
  for (const x of candidatos) {
    const n = balanco(x.centro, x.eixo);
    if (n < nota - 1e-4) {
      nota = n;
      melhor = x;
    }
  }
  (pivo.userData as { balanco?: number }).balanco = Number.isFinite(nota) ? nota : 1;
  (pivo.userData as { deriva?: number }).deriva = derivas.get(melhor.eixo) ?? 1;
  return melhor;
}
export const cache = new Map<string, Promise<THREE.Group>>();
export function baixar(modelo: string, detalhe: 'leve' | 'completo') {
  const chave = modelo + detalhe;
  let p = cache.get(chave);
  if (!p) {
    p = carregador.loadAsync(`/modelos/${modelo}/${ARQ2[modelo]![detalhe]}`).then(({ scene }) => {
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.material = Array.isArray(o.material)
            ? o.material.map(materialRealista)
            : materialRealista(o.material);
          for (const m of Array.isArray(o.material) ? o.material : [o.material])
            if (/_number|^numbers/.test(m.name) && m.alphaTest === 0) m.alphaTest = 0.35;
        }
      });
      return scene;
    });
    cache.set(chave, p);
  }
  return p;
}
// Sombra de contato: escurece o asfalto bem embaixo do carro (o sol sozinho deixava o carro "flutuando").
export const sombraTex = (() => {
  const [c, g] = tela(128);
  const gr = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.75)');
  gr.addColorStop(0.6, 'rgba(0,0,0,0.45)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
export const sombraMat = new THREE.MeshBasicMaterial({
  map: sombraTex,
  transparent: true,
  depthWrite: false,
  opacity: NOITE ? 0.85 : 0.7,
  polygonOffset: true,
  polygonOffsetFactor: -4,
  polygonOffsetUnits: -12,
});
export async function montarCarro(
  modelo: string,
  s: number,
  ritmo: number,
  meu: boolean,
  detalhe: 'leve' | 'completo' = meu && !leve ? 'completo' : 'leve',
): Promise<Carro> {
  const raiz = (await baixar(modelo, detalhe)).clone(true);
  raiz.updateMatrixWorld(true);
  const rodas: THREE.Object3D[] = [];
  const dianteiras: THREE.Object3D[] = [];
  const comEixo: THREE.Object3D[] = [];
  raiz.traverse((o) => {
    if (o.userData.eixo && /^roda/.test(o.name)) comEixo.push(o);
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  // Raio de verdade do pneu (o modelo diz) e a altura para o pneu tocar o asfalto.
  let raioRoda = 0.36;
  let baixo = Infinity;
  for (const peca of comEixo) {
    const caixa = new THREE.Box3().setFromObject(peca);
    raioRoda = (caixa.max.y - caixa.min.y) / 2;
    baixo = Math.min(baixo, caixa.min.y);
  }
  const altura = 0.02 - (Number.isFinite(baixo) ? baixo : 0) - 0.008; // 8 mm de pneu amassado
  for (const peca of comEixo) {
    const pivo = new THREE.Group();
    pivo.rotation.order = 'YXZ';
    pivo.position.set(...(peca.userData.eixo as [number, number, number]));
    raiz.add(pivo);
    pivo.updateMatrixWorld(true);
    pivo.attach(peca);
    // A roda gira no eixo DELA, não no eixo lateral do carro: no modelo as rodas têm
    // cambagem (frente ~5°) e algumas malhas leves vêm tortas (até ~35°). Girar em z
    // fazia a roda "balançar" como se estivesse empenada.
    const { centro, eixo } = eixoDaRoda(pivo);
    // Gira quando o meio da roda anda menos de 4 cm numa volta (a malha leve, de poucos
    // lados, anda 1–3 cm: de longe não se vê). Antes o teste era o tamanho da caixa, que na
    // malha leve sempre falhava e deixava as rodas dos rivais paradas.
    const redonda = ((pivo.userData as { deriva?: number }).deriva ?? 1) < 0.04;
    // O pivô vai para o centro de verdade da roda: a dianteira esterça em volta de si mesma
    // (no ponto do modelo ela girava em volta de um ponto fora do centro e "andava").
    pivo.position.add(centro);
    peca.position.sub(centro);
    pivo.updateMatrixWorld(true);
    const giro = new THREE.Group();
    giro.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), eixo);
    giro.userData.base = giro.quaternion.clone();
    giro.userData.redonda = redonda;
    pivo.add(giro);
    pivo.updateMatrixWorld(true);
    giro.attach(peca);
    rodas.push(giro);
    if (/^rodaF/.test(peca.name)) dianteiras.push(pivo);
  }
  let volante: THREE.Object3D | undefined;
  let telaV: Carro['tela'];
  if (meu) {
    const original = raiz.getObjectByName('volante');
    const detalhado = (await carregador.loadAsync(`/modelos/${modelo}/${ARQ2[modelo]!.volante}`))
      .scene;
    detalhado.traverse((o) => {
      if (o instanceof THREE.Mesh)
        o.material = Array.isArray(o.material)
          ? o.material.map(materialRealista)
          : materialRealista(o.material);
    });
    if (original) {
      const centro = new THREE.Box3().setFromObject(original).getCenter(new THREE.Vector3());
      raiz.worldToLocal(centro);
      original.visible = false;
      const pivo = new THREE.Group();
      pivo.position.copy(centro);
      pivo.add(detalhado);
      raiz.add(pivo);
      volante = pivo;
      // A tela do volante (LCD) mostra a marcha e o km/h, como no carro de verdade.
      pivo.updateMatrixWorld(true);
      let lcd: THREE.Mesh | undefined;
      detalhado.traverse((o) => {
        if (o instanceof THREE.Mesh && /lcd/i.test((o.material as THREE.Material).name ?? ''))
          lcd = o;
      });
      if (lcd) {
        const caixa = new THREE.Box3();
        lcd.geometry.computeBoundingBox();
        caixa
          .copy(lcd.geometry.boundingBox!)
          .applyMatrix4(
            new THREE.Matrix4().copy(pivo.matrixWorld).invert().multiply(lcd.matrixWorld),
          );
        const tam = caixa.getSize(new THREE.Vector3());
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 128;
        const ctx = c.getContext('2d')!;
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        const plano = new THREE.Mesh(
          new THREE.PlaneGeometry(Math.max(tam.z, 0.05), Math.max(tam.y, 0.03)),
          new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
        );
        plano.rotation.y = -Math.PI / 2; // de frente para o piloto (olhando para +x)
        plano.position.copy(caixa.getCenter(new THREE.Vector3())).setX(caixa.min.x - 0.002);
        pivo.add(plano);
        telaV = { ctx, tex, ultimo: '' };
      }
    }
  }
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 2.6).rotateX(-Math.PI / 2), sombraMat);
  sombra.renderOrder = -2;
  cena.add(sombra);
  cena.add(raiz);
  return {
    raiz,
    rodas,
    dianteiras,
    volante,
    tela: telaV,
    sombra,
    s,
    ritmo,
    lado: 0,
    raioRoda,
    altura,
    esterco: 0,
  };
}
