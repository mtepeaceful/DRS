// 1ª pessoa: Boxes, sorteio do cenário e arquibancadas.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { lugarDoBox } from '../ao-vivo/pit-lane';
import { QUALIDADE } from './qualidade';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ID, MEIA, N, PASSO, dados, em } from './contexto';
import { cena, leve } from './cena';
import { paraTextura, tela } from './texturas';
import {
  A2,
  DOIS,
  LIVRE,
  PIT_L,
  LANE,
  RUA,
  TEM_MURO,
  anguloDa,
  ateLado,
  de2,
  foraDa,
  muroEm,
  ocupado,
  amostraDoPit,
  cabeGaragem,
  pitDist,
  ponto,
} from './tracado3d';
import { naAgua, std } from './chao';

// ---------- boxes (garagens) e muro dos boxes ----------
export const CORES_DOS_BOXES = [
  '#00d2be',
  '#e8002d',
  '#3671c6',
  '#ff8000',
  '#229971',
  '#ff87bc',
  '#64c4ff',
  '#b6babd',
  '#52e252',
  '#6692ff',
  '#c8c8c8',
];
{
  const garagem = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const corpo = std({ color: '#c4c7cc', roughness: 0.7 });
  const lista: THREE.Matrix4[] = [];
  const cores: THREE.Color[] = [];
  for (let k = 0; k < 22; k += 1) {
    const i = amostraDoPit(lugarDoBox(LANE, k / 21));
    const d = (pitDist(i) ?? MEIA + 15) + 6 + 10 + 6;
    if (!cabeGaragem(i)) continue;
    const p = ponto(i, PIT_L * d);
    lista.push(
      new THREE.Matrix4().compose(
        p,
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), anguloDa(i)),
        new THREE.Vector3(((LANE.ultimoBox - LANE.primeiroBox) / 21) * 0.97, 7, 12),
      ),
    );
    cores.push(new THREE.Color(CORES_DOS_BOXES[Math.floor(k / 2) % CORES_DOS_BOXES.length]!));
    ocupado.push({ x: p.x, z: p.z, r: 12 });
  }
  // Cada garagem: o prédio claro, a porta aberta (escura) e a faixa com a cor da equipe.
  const partes: {
    mat: THREE.Material;
    tamanho: [number, number, number];
    y: number;
    cor: boolean;
  }[] = [
    { mat: corpo, tamanho: [1, 1, 1], y: 0, cor: false },
    {
      mat: std({ color: '#15171c', roughness: 0.9 }),
      tamanho: [0.86, 0.6, 1.01],
      y: 0,
      cor: false,
    },
    {
      mat: std({ color: '#ffffff', roughness: 0.5 }),
      tamanho: [1, 0.16, 1.02],
      y: 0.68,
      cor: true,
    },
  ];
  for (const { mat, tamanho, y, cor } of partes) {
    const geo = garagem
      .clone()
      .scale(...tamanho)
      .translate(0, y, 0);
    const g = new THREE.InstancedMesh(geo, mat, lista.length);
    lista.forEach((m, k) => {
      g.setMatrixAt(k, m);
      if (cor) g.setColorAt(k, cores[k]!);
    });
    g.castShadow = g.receiveShadow = true;
    // Direto na cena: assentar.ts sobe cada garagem até o chão dela.
    cena.add(g);
  }
}

// ---------- árvores (quantas e onde, pela marca do 2D) ----------
export const QUANTAS: Record<string, { arvores: number; predios: number }> = {
  parque: { arvores: 2600, predios: 20 },
  floresta: { arvores: 4200, predios: 0 },
  campo: { arvores: 900, predios: 40 },
  cidade: { arvores: 260, predios: 700 },
  neon: { arvores: 40, predios: 800 },
  deserto: { arvores: 60, predios: 20 },
  dunas: { arvores: 320, predios: 15 },
  marina: { arvores: 260, predios: 240 },
};
export const sorteio = (() => {
  let s = 2166136261;
  for (const c of ID) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})();
/** Um ponto ao acaso perto da pista (até `longe` metros). */
export function pontoPerto(longe: number) {
  const i = Math.floor(sorteio() * N);
  const l = sorteio() < 0.5 ? 1 : -1;
  const d = MEIA + 6 + sorteio() * longe;
  const p = ponto(i, l * d);
  p.x += (sorteio() - 0.5) * 20;
  p.z += (sorteio() - 0.5) * 20;
  return p;
}
export const MURO_MAIS_LONGE = (x: number, z: number) => LIVRE(x, z);

/** Onde ficou cada módulo de arquibancada (14,5 × 11 × 14 m): o público 3D sobe nelas. */
export const ARQUIBANCADAS: THREE.Matrix4[] = [];
// ---------- arquibancadas: reta dos boxes (lado oposto) e por fora das curvas famosas, como no 2D ----------
{
  const degraus: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 10; k += 1)
    degraus.push(new THREE.BoxGeometry(1, 0.5, 1 / 10).translate(0, 0.25 + k * 0.5, -k / 10));
  const estrutura = mergeGeometries(degraus);
  const publico = (() => {
    const [c, g] = tela(256);
    g.fillStyle = '#3c3f46';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 12)
      for (let x = 0; x < 256; x += 5) {
        g.fillStyle = `hsl(${sorteio() * 360},${30 + sorteio() * 50}%,${30 + sorteio() * 45}%)`;
        g.fillRect(x, y + 2, 4, 6);
        g.fillStyle = '#d9b48f';
        g.fillRect(x + 1, y, 2, 2);
      }
    return paraTextura(c);
  })();
  const lugares = ARQUIBANCADAS;
  const arquibancada = (centro: number, l: 1 | -1, amostras: number) => {
    // Módulos de 14 m, de frente para a pista, atrás do muro.
    const passoMod = Math.max(1, Math.round(14 / PASSO));
    for (let k = -Math.floor(amostras / 2); k <= Math.floor(amostras / 2); k += passoMod) {
      const i = (((centro + k) % N) + N) % N;
      const base = muroEm(l, i) + (RUA ? 3 : 6);
      if (l === PIT_L && pitDist(i) !== null) continue;
      // Precisa caber: 14 m de fundo sem chegar perto de outro trecho.
      if (base + 15 > ateLado(l, i) || !em(TEM_MURO[l], i)) continue;
      const p = ponto(i, l * base);
      if (naAgua(p.x, p.z, 8)) continue;
      // A frente (z local +) olha para a pista: no lado esquerdo isso já é o -normal; no direito, gira meia volta.
      const q2 = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        anguloDa(i) + (l < 0 ? Math.PI : 0),
      );
      lugares.push(new THREE.Matrix4().compose(p, q2, new THREE.Vector3(14.5, 2.2, 14)));
      const fundo = ponto(i, l * (base + 7));
      ocupado.push({ x: fundo.x, z: fundo.z, r: 11 });
    }
  };
  arquibancada(0, 1, de2(40));
  for (const [, fracao] of dados.curvas) {
    const alvo = Math.round(fracao * A2);
    // O mesmo ápice do 2D (cenario.ts): a fração já é a da curva, só acerta o fundo dela.
    let melhor = alvo;
    for (let passo = 0; passo < 10; passo += 1) {
      const antes = DOIS.vel(melhor - 1),
        depois = DOIS.vel(melhor + 1);
      if (antes >= DOIS.vel(melhor) && depois >= DOIS.vel(melhor)) break;
      melhor += depois < antes ? 1 : -1;
    }
    arquibancada(de2(melhor), foraDa(melhor), de2(16));
  }
  const concreto = std({ color: '#8a8d92', roughness: 0.9 });
  const arq = new THREE.InstancedMesh(estrutura, concreto, lugares.length);
  const rampa = new THREE.PlaneGeometry(1, 1)
    .rotateX(-Math.PI / 2 + Math.atan2(5, 1))
    .translate(0, 2.6, -0.45);
  publico.repeat.set(8, 4);
  const pub = new THREE.InstancedMesh(rampa, std({ map: publico, roughness: 0.9 }), lugares.length);
  const teto = new THREE.InstancedMesh(
    mergeGeometries([
      new THREE.BoxGeometry(1.05, 0.06, 0.75).translate(0, 6.6, -0.5),
      new THREE.BoxGeometry(0.02, 6.6, 0.02).translate(-0.5, 3.3, -0.86),
      new THREE.BoxGeometry(0.02, 6.6, 0.02).translate(0.5, 3.3, -0.86),
      new THREE.BoxGeometry(1.0, 5.4, 0.02).translate(0, 2.7, -0.9),
    ])!,
    std({ color: '#d6d8db', roughness: 0.5, metalness: 0.3 }),
    lugares.length,
  );
  lugares.forEach((m, k) => {
    arq.setMatrixAt(k, m);
    pub.setMatrixAt(k, m.clone().multiply(new THREE.Matrix4().makeScale(1, 1.01, 1.1)));
    teto.setMatrixAt(k, m);
  });
  // Do médio para cima o público é de gente em 3D (ambientacao.ts): sai a foto da rampa.
  pub.visible = !QUALIDADE.publico3d;
  for (const x of [arq, pub, teto]) {
    x.castShadow = !leve;
    x.receiveShadow = true;
    x.userData.arquibancada = true;
    cena.add(x);
  }
}
