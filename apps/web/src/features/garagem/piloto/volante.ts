import type { Ponto3 } from '@drs/contracts';
import * as THREE from 'three';

/**
 * O volante pronto para girar, em qualquer carro: solto da carroceria, no eixo da coluna de
 * direção e com o lugar das duas mãos medido no próprio modelo.
 */
export interface Pega {
  /** O meio do pedaço do aro (ou do punho) que a mão segura, no quadro de `giro`. */
  centro: THREE.Vector3;
  /** A grossura do que a mão segura (m). */
  raio: number;
}
export interface Volante {
  /** No cubo, com +x na direção da coluna. Parado. */
  pivo: THREE.Group;
  /** Só gira em volta de x (negativo = para a esquerda). O volante está dentro dele. */
  giro: THREE.Group;
  /** Esquerda (z negativo) e direita. */
  pegas: readonly [Pega, Pega];
}

/** Abaixo disso o volante é em pé: os punhos dos carros atuais são tortos, a coluna não. */
const INCLINACAO_MINIMA = 0.26;
/** Uma peça que chega mais longe que isso do cockpit não é parte do volante. */
const EM_VOLTA = { frente: [0.1, 1], altura: [-0.6, 0.1], lado: 0.26 } as const;
const FOLGA = new THREE.Vector3(0.04, 0.02, 0.02);

interface Peca {
  malha: THREE.Mesh;
  caixa: THREE.Box3;
  /** O começo de cada triângulo no índice. */
  triangulos: number[];
}

const indiceDe = (g: THREE.BufferGeometry): ArrayLike<number> =>
  g.index?.array ?? Array.from({ length: g.getAttribute('position').count }, (_, i) => i);

/** As peças soltas de uma malha (triângulos que se tocam) que cabem inteiras em volta do cockpit. */
function pecasSoltas(malha: THREE.Mesh, paraORaiz: THREE.Matrix4, regiao: THREE.Box3): Peca[] {
  const posicao = malha.geometry.getAttribute('position');
  const indice = indiceDe(malha.geometry);
  const pontos = new Map<number, THREE.Vector3>();
  const p = new THREE.Vector3();
  for (let i = 0; i < posicao.count; i += 1) {
    p.fromBufferAttribute(posicao, i).applyMatrix4(paraORaiz);
    if (regiao.containsPoint(p)) pontos.set(i, p.clone());
  }
  if (pontos.size === 0) return [];

  const pai = new Map<number, number>();
  const chefe = (i: number): number => {
    let k = i;
    for (let acima = pai.get(k); acima !== undefined; acima = pai.get(k)) k = acima;
    if (k !== i) pai.set(i, k);
    return k;
  };
  const juntar = (a: number, b: number) => {
    const [x, y] = [chefe(a), chefe(b)];
    if (x !== y) pai.set(x, y);
  };
  // Vértices repetidos no mesmo lugar (costura de textura) são o mesmo ponto.
  const noLugar = new Map<string, number>();
  for (const [i, ponto] of pontos) {
    const chave = ponto
      .toArray()
      .map((v) => Math.round(v * 2000))
      .join();
    const igual = noLugar.get(chave);
    if (igual === undefined) noLugar.set(chave, i);
    else juntar(i, igual);
  }
  const dentro: number[] = [];
  const atravessam: number[] = [];
  for (let t = 0; t + 2 < indice.length; t += 3) {
    const cantos = [indice[t], indice[t + 1], indice[t + 2]].map((v) => v ?? 0);
    const daRegiao = cantos.filter((v) => pontos.has(v));
    const [a, b, c] = daRegiao;
    if (a === undefined) continue;
    if (b !== undefined) juntar(a, b);
    if (c !== undefined) juntar(a, c);
    if (daRegiao.length === 3) dentro.push(t);
    else atravessam.push(a);
  }
  const saemDaqui = new Set(atravessam.map(chefe));
  const pecas = new Map<number, Peca>();
  for (const t of dentro) {
    const k = chefe(indice[t] ?? 0);
    if (saemDaqui.has(k)) continue;
    const peca = pecas.get(k) ?? { malha, caixa: new THREE.Box3(), triangulos: [] };
    pecas.set(k, peca);
    peca.triangulos.push(t);
    for (let v = 0; v < 3; v += 1) {
      const ponto = pontos.get(indice[t + v] ?? 0);
      if (ponto) peca.caixa.expandByPoint(ponto);
    }
  }
  return [...pecas.values()];
}

/** O corpo de um volante de F1: 17 a 36 cm de largura, no meio do carro e mais fino que fundo. */
function pareceVolante({ caixa, triangulos }: Peca) {
  const t = caixa.getSize(new THREE.Vector3());
  const meio = (caixa.min.z + caixa.max.z) / 2;
  return (
    triangulos.length >= 60 &&
    Math.abs(meio) < 0.04 &&
    t.z > 0.17 &&
    t.z < 0.36 &&
    t.y > 0.09 &&
    t.y < 0.3 &&
    t.x < 0.19
  );
}

function comTriangulos(g: THREE.BufferGeometry, ficam: (t: number) => boolean) {
  const indice = indiceDe(g);
  const novo: number[] = [];
  for (let t = 0; t + 2 < indice.length; t += 3)
    if (ficam(t)) novo.push(indice[t] ?? 0, indice[t + 1] ?? 0, indice[t + 2] ?? 0);
  const saida = new THREE.BufferGeometry();
  for (const [nome, atributo] of Object.entries(g.attributes)) saida.setAttribute(nome, atributo);
  saida.setIndex(novo);
  return saida;
}

/** Tira o que o modelo tem na frente da tela do volante: um pino solto tapava a marcha no W17. */
export function limparATela(no: THREE.Object3D, tela: THREE.Box3, paraATela: THREE.Matrix4) {
  no.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    const matriz = paraATela.clone().multiply(o.matrixWorld);
    const posicao = g.getAttribute('position');
    const indice = indiceDe(g);
    const p = new THREE.Vector3();
    const naFrente = (t: number) =>
      [0, 1, 2].every((v) => {
        p.fromBufferAttribute(posicao, indice[t + v] ?? 0).applyMatrix4(matriz);
        return (
          p.x < tela.min.x - 0.002 &&
          p.y > tela.min.y &&
          p.y < tela.max.y &&
          p.z > tela.min.z &&
          p.z < tela.max.z
        );
      });
    const quantos = indice.length - 2;
    for (let t = 0; t < quantos; t += 3)
      if (naFrente(t)) {
        o.geometry = comTriangulos(g, (k) => !naFrente(k));
        return;
      }
  });
}

interface Corte {
  resto: THREE.BufferGeometry;
  volante: THREE.BufferGeometry;
}
/** Por geometria: os 22 carros dividem as malhas, então cada modelo é cortado uma vez só. */
const cortes = new WeakMap<THREE.BufferGeometry, Corte | null>();

/** Alguns carros vêm com o volante na mesma malha do cockpit: separa os triângulos dele. */
function soltarDaCarroceria(raiz: THREE.Object3D, cabeca: Ponto3): THREE.Object3D | null {
  const malhas: THREE.Mesh[] = [];
  const procurar = (o: THREE.Object3D) => {
    if (/^(roda|piloto|bracos)/.test(o.name)) return;
    if (o instanceof THREE.Mesh) malhas.push(o);
    o.children.forEach(procurar);
  };
  procurar(raiz);

  if (malhas.some(({ geometry }) => !cortes.has(geometry))) {
    const [x, y] = cabeca;
    const regiao = new THREE.Box3(
      new THREE.Vector3(x + EM_VOLTA.frente[0], y + EM_VOLTA.altura[0], -EM_VOLTA.lado),
      new THREE.Vector3(x + EM_VOLTA.frente[1], y + EM_VOLTA.altura[1], EM_VOLTA.lado),
    );
    const daRaiz = raiz.matrixWorld.clone().invert();
    const pecas = malhas.flatMap((malha) =>
      pecasSoltas(malha, daRaiz.clone().multiply(malha.matrixWorld), regiao),
    );
    const corpo = pecas
      .filter(pareceVolante)
      .sort((a, b) => b.triangulos.length - a.triangulos.length)[0];
    const caixa = corpo?.caixa.clone().expandByVector(FOLGA);
    const doVolante = new Map<THREE.BufferGeometry, Set<number>>();
    // Punhos, tela e botões são peças soltas, todas na caixa do corpo.
    for (const peca of pecas) {
      if (!caixa?.containsBox(peca.caixa)) continue;
      const lista = doVolante.get(peca.malha.geometry) ?? new Set();
      doVolante.set(peca.malha.geometry, lista);
      for (const t of peca.triangulos) lista.add(t);
    }
    for (const { geometry } of malhas) {
      const lista = doVolante.get(geometry);
      cortes.set(
        geometry,
        lista
          ? {
              resto: comTriangulos(geometry, (t) => !lista.has(t)),
              volante: comTriangulos(geometry, (t) => lista.has(t)),
            }
          : null,
      );
    }
  }

  const no = new THREE.Group();
  no.name = 'volante';
  raiz.add(no);
  no.updateMatrixWorld(true);
  for (const malha of malhas) {
    const corte = cortes.get(malha.geometry);
    if (!corte) continue;
    const parte = new THREE.Mesh(corte.volante, malha.material);
    Object.assign(parte.userData, malha.userData);
    parte.castShadow = malha.castShadow;
    parte.receiveShadow = malha.receiveShadow;
    malha.matrixWorld.decompose(parte.position, parte.quaternion, parte.scale);
    parte.updateMatrixWorld(true);
    no.attach(parte);
    malha.geometry = corte.resto;
  }
  if (no.children.length) return no;
  no.removeFromParent();
  return null;
}

const ARO = new THREE.MeshStandardMaterial({ color: '#15161a', roughness: 0.85 });
const CENTRO = new THREE.MeshStandardMaterial({ color: '#3a3d44', roughness: 0.4, metalness: 0.5 });
ARO.name = 'steer_aro';
CENTRO.name = 'steer_centro';

/** Para o modelo que veio sem volante nenhum: redondo nos carros antigos, de punhos nos atuais. */
function volanteSimples([x, y]: Ponto3, antigo: boolean): THREE.Object3D {
  const no = new THREE.Group();
  no.name = 'volante';
  const por = (g: THREE.BufferGeometry, m: THREE.Material, p: Ponto3 = [0, 0, 0]) => {
    const malha = new THREE.Mesh(g, m);
    malha.position.set(...p);
    no.add(malha);
    return malha;
  };
  if (antigo) {
    no.position.set(x + 0.38, y - 0.24, 0);
    por(new THREE.TorusGeometry(0.122, 0.0135, 10, 36).rotateY(Math.PI / 2), ARO);
    por(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 20).rotateZ(Math.PI / 2), CENTRO);
    for (const a of [0, Math.PI, Math.PI * 1.5])
      por(new THREE.BoxGeometry(0.006, 0.024, 0.1), CENTRO, [
        0.002,
        Math.sin(a) * 0.07,
        Math.cos(a) * 0.07,
      ]).rotation.x = -a;
    return no;
  }
  no.position.set(x + 0.46, y - 0.23, 0);
  por(new THREE.BoxGeometry(0.03, 0.12, 0.19), CENTRO);
  por(new THREE.BoxGeometry(0.004, 0.052, 0.09), ARO, [-0.016, 0.022, 0]);
  for (const lado of [1, -1])
    por(new THREE.CapsuleGeometry(0.017, 0.1, 6, 12), ARO, [-0.008, -0.004, 0.124 * lado]);
  return no;
}

/** Pontos dos triângulos à vista do volante (com os do meio das arestas), no quadro de `raiz`. */
function pontosDe(no: THREE.Object3D, daRaiz: THREE.Matrix4) {
  const pontos: THREE.Vector3[] = [];
  no.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const matriz = daRaiz.clone().multiply(o.matrixWorld);
    const geometria = o.geometry as THREE.BufferGeometry;
    const posicao = geometria.getAttribute('position');
    const indice = indiceDe(geometria);
    const canto = (i: number) =>
      new THREE.Vector3().fromBufferAttribute(posicao, indice[i] ?? 0).applyMatrix4(matriz);
    for (let t = 0; t + 2 < indice.length; t += 3) {
      const [a, b, c] = [canto(t), canto(t + 1), canto(t + 2)];
      pontos.push(a, b, c, a.clone().lerp(b, 0.5), b.clone().lerp(c, 0.5), c.clone().lerp(a, 0.5));
    }
  });
  return pontos;
}

/** Quanto o topo do volante vai para a frente (rad), pelos punhos: a parte de trás engana. */
function inclinacaoDe(pontos: readonly THREE.Vector3[], centro: THREE.Vector3, meia: number) {
  const pontas = pontos.filter((p) => Math.abs(p.z - centro.z) > 0.75 * meia);
  const soma = new THREE.Vector3();
  for (const p of pontas) soma.add(p);
  const meio = soma.divideScalar(Math.max(1, pontas.length));
  let xy = 0;
  let yy = 0;
  for (const p of pontas) {
    xy += (p.x - meio.x) * (p.y - meio.y);
    yy += (p.y - meio.y) ** 2;
  }
  const angulo = yy > 0 ? Math.atan(xy / yy) : 0;
  return Math.abs(angulo) < INCLINACAO_MINIMA ? 0 : angulo;
}

/** O punho de um lado, na altura do cubo. */
function pegaDe(pontos: readonly THREE.Vector3[], lado: 1 | -1): Pega {
  const naAltura = pontos.filter((p) => Math.abs(p.y) < 0.03 && p.z * lado > 0);
  const fora = Math.max(0.09, ...naAltura.map((p) => p.z * lado));
  const caixa = new THREE.Box3().setFromPoints(naAltura.filter((p) => p.z * lado > fora - 0.03));
  if (caixa.isEmpty()) caixa.expandByPoint(new THREE.Vector3(0, 0, fora * lado));
  const { x: funda } = caixa.getSize(new THREE.Vector3());
  const raio = THREE.MathUtils.clamp(funda / 2, 0.012, 0.02);
  const x = THREE.MathUtils.clamp((caixa.min.x + caixa.max.x) / 2, caixa.min.x, caixa.min.x + 0.02);
  return { centro: new THREE.Vector3(x, 0, (fora - raio) * lado), raio };
}

/**
 * Prepara o volante do carro para girar. `raiz` já está no padrão do site (metros, frente em
 * +x) e com o kit montado. `antigo` = de aro redondo, para o modelo que veio sem volante.
 */
export function montarVolante(raiz: THREE.Object3D, cabeca: Ponto3, antigo = false): Volante {
  raiz.updateMatrixWorld(true);
  let no = raiz.getObjectByName('volante') ?? soltarDaCarroceria(raiz, cabeca);
  if (!no) {
    no = volanteSimples(cabeca, antigo);
    raiz.add(no);
    no.updateMatrixWorld(true);
  }
  const pontos = pontosDe(no, raiz.matrixWorld.clone().invert());
  const caixa = new THREE.Box3().setFromPoints(pontos);
  const centro = caixa.getCenter(new THREE.Vector3());
  const inclina = inclinacaoDe(pontos, centro, (caixa.max.z - caixa.min.z) / 2);

  const pivo = new THREE.Group();
  pivo.name = 'coluna';
  pivo.position.copy(centro);
  pivo.rotation.z = -inclina;
  const giro = new THREE.Group();
  giro.name = 'giro-do-volante';
  pivo.add(giro);
  raiz.add(pivo);
  pivo.updateMatrixWorld(true);
  giro.attach(no);

  pivo.updateMatrix();
  const paraOPivo = pivo.matrix.clone().invert();
  for (const p of pontos) p.applyMatrix4(paraOPivo);
  return { pivo, giro, pegas: [pegaDe(pontos, -1), pegaDe(pontos, 1)] };
}
