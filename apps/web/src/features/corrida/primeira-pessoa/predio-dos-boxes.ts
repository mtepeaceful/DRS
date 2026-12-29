// 1ª pessoa: o prédio por cima das garagens (visual novo). Um corte só, puxado ao longo do pit
// lane: testeira colorida, a varanda de vidro inclinada, a cobertura e a parede de trás.
import * as THREE from 'three';
import { ALTURA, N, NOVO, em } from './contexto';
import { cena, leve } from './cena';
import { NOITE } from './ceu';
import { paraTextura, tela } from './texturas';
import { LANE, PIT_L, amostraDoPit, cabeGaragem, metroDoPit, pitFora, ponto } from './tracado3d';
import { std } from './chao';

/** Um pedaço do corte: de `a` até `b`, em metros para dentro do prédio (x) e de altura (y). */
interface Pedaco {
  a: readonly [number, number];
  b: readonly [number, number];
  material: THREE.Material;
}

/** Os trechos seguidos de pista onde o prédio cabe. */
function trechos() {
  const lista: number[][] = [];
  const de = amostraDoPit(LANE.primeiroBox - 6);
  const total = Math.round((((amostraDoPit(LANE.ultimoBox + 6) - de) % N) + N) % N);
  let atual: number[] = [];
  for (let k = 0; k <= total; k += 1) {
    const i = (de + k) % N;
    if (cabeGaragem(i)) atual.push(i);
    else {
      if (atual.length > 4) lista.push(atual);
      atual = [];
    }
  }
  if (atual.length > 4) lista.push(atual);
  return lista;
}

function vidraca() {
  const [c, g] = tela(256);
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#7f95a6');
  grad.addColorStop(1, '#3d4f5e');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#e4e6e8';
  for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 5, 256);
  g.fillRect(0, 0, 256, 9);
  g.fillRect(0, 168, 256, 5);
  g.fillRect(0, 246, 256, 10);
  return paraTextura(c);
}

if (NOVO) {
  const dupla = { side: THREE.DoubleSide } as const;
  const branco = std({ color: '#b3b6b9', roughness: 0.6, ...dupla });
  const cobertura = std({ color: '#c6c9cb', roughness: 0.45, metalness: 0.15, ...dupla });
  const testeira = std({ color: NOVO.testeira, roughness: 0.5, ...dupla });
  const vidro = std({
    map: vidraca(),
    roughness: 0.18,
    metalness: 0.35,
    emissive: NOITE ? '#ffe9c4' : '#000000',
    emissiveIntensity: 0.35,
    ...dupla,
  });
  const corte: Pedaco[] = [
    { a: [-0.35, 6.9], b: [-1.5, 7.1], material: branco },
    { a: [-1.5, 7.1], b: [-1.5, 7.95], material: testeira },
    { a: [-1.5, 7.95], b: [0.7, 11.3], material: vidro },
    { a: [0.7, 11.3], b: [-3.2, 11.7], material: branco },
    { a: [-3.2, 11.7], b: [-3.2, 12.2], material: cobertura },
    { a: [-3.2, 12.2], b: [13.6, 13.1], material: cobertura },
    { a: [13.6, 13.1], b: [12.4, 12.4], material: branco },
    { a: [12.4, 12.4], b: [12.4, -1.5], material: branco },
  ];
  const mastros: THREE.Matrix4[] = [];
  for (const trecho of trechos()) {
    const inicio = metroDoPit(trecho[0] ?? 0);
    for (const { a, b, material } of corte) {
      const pos: number[] = [];
      const uv: number[] = [];
      const idx: number[] = [];
      trecho.forEach((i, k) => {
        const h = em(ALTURA, i);
        const u = (metroDoPit(i) - inicio) / 10;
        for (const [n, [x, y]] of [a, b].entries()) {
          const p = ponto(i, PIT_L * (pitFora(i) + x));
          pos.push(p.x, h + y, p.z);
          uv.push(u, n);
        }
        if (k) idx.push(k * 2 - 2, k * 2, k * 2 - 1, k * 2 - 1, k * 2, k * 2 + 1);
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      por(geo, material);
    }
    // As duas pontas fechadas.
    for (const i of [trecho[0] ?? 0, trecho[trecho.length - 1] ?? 0]) {
      const h = em(ALTURA, i);
      const contorno = [
        [-1.5, 7.1],
        [-1.5, 7.95],
        [0.7, 11.3],
        [0.7, 12.3],
        [12.4, 12.4],
        [12.4, 7],
      ] as const;
      const pos = contorno.flatMap(([x, y]) => {
        const p = ponto(i, PIT_L * (pitFora(i) + x));
        return [p.x, h + y, p.z];
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
      geo.computeVertexNormals();
      por(geo, branco);
    }
    trecho.forEach((i, k) => {
      if (k % 9 !== 4) return;
      const p = ponto(i, PIT_L * (pitFora(i) + 1.5));
      mastros.push(new THREE.Matrix4().makeTranslation(p.x, em(ALTURA, i) + 12.3, p.z));
    });
  }
  if (mastros.length && !leve) {
    const forma = new THREE.CylinderGeometry(0.05, 0.07, 6, 6).translate(0, 3, 0);
    const m = new THREE.InstancedMesh(forma, cobertura, mastros.length);
    mastros.forEach((x, k) => m.setMatrixAt(k, x));
    m.userData.porAmostra = true;
    cena.add(m);
  }
}

function por(geo: THREE.BufferGeometry, material: THREE.Material) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = !leve;
  m.receiveShadow = true;
  // Já nasce na altura do pit lane: assentar.ts não mexe.
  m.userData.porAmostra = true;
  cena.add(m);
}
