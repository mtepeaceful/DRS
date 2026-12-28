/* eslint-disable @typescript-eslint/no-non-null-assertion -- malhas e tabelas do próprio teste: os índices são sempre válidos */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  montarRoda,
  PNEU,
  rolar,
  type RodaMontada,
} from '../src/features/corrida/primeira-pessoa/rodas';

const PASTA = join(import.meta.dirname, '../public/modelos');
const arquivos = readdirSync(PASTA).flatMap((carro) =>
  readdirSync(join(PASTA, carro))
    .filter((f) => f.startsWith(carro) && /\.(gltf|glb)$/.test(f))
    .map((f) => ({ nome: f.replace(/\.[0-9a-f]{8}\./, '.'), caminho: join(PASTA, carro, f) })),
);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
beforeAll(() => MeshoptDecoder.ready);

/** Só a forma do modelo, sem texturas. */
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
    const material = new THREE.MeshBasicMaterial();
    material.name = parte.getMaterial()?.getName() ?? '';
    o.add(new THREE.Mesh(g, material));
  }
  for (const filho of no.listChildren()) o.add(copiar(filho));
  return o;
}
async function rodasDe(caminho: string) {
  const raiz = new THREE.Group();
  const doc = await io.read(caminho);
  for (const no of doc.getRoot().listScenes()[0]?.listChildren() ?? []) raiz.add(copiar(no));
  raiz.updateMatrixWorld(true);
  const pecas = ['rodaFE', 'rodaFD', 'rodaTE', 'rodaTD'].map((n) => raiz.getObjectByName(n)!);
  return pecas.map((peca) => ({ nome: peca.name, ...montarRoda(raiz, peca) }));
}

const TURNO = Math.PI * 2;
/**
 * Quanto o pneu balança visto de fora (m): em cada direção parada em volta do cubo, o quanto a
 * face de fora e a borda vão e voltam enquanto a roda dá uma volta.
 */
function balanco({ pivo, giro }: RodaMontada) {
  const pontos: THREE.Vector3[] = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  rolar(giro, 0);
  pivo.updateMatrixWorld(true);
  const inversa = giro.matrixWorld.clone().invert();
  giro.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !PNEU.test((o.material as THREE.Material).name)) return;
    const g = o.geometry as THREE.BufferGeometry;
    const para = inversa.clone().multiply(o.matrixWorld);
    for (let i = 0; i < (g.index?.count ?? 0); i += 3) {
      v.forEach((p, k) =>
        p.fromBufferAttribute(g.getAttribute('position'), g.index!.getX(i + k)).applyMatrix4(para),
      );
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [0.5, 0],
        [0, 0.5],
        [0.5, 0.5],
      ] as const)
        pontos.push(
          v[0]
            .clone()
            .multiplyScalar(1 - a - b)
            .addScaledVector(v[1], a)
            .addScaledVector(v[2], b),
        );
    }
  });
  const DIRECOES = 16;
  const PASSOS = 16;
  const faces = Array.from({ length: DIRECOES }, () => new Array<number>(PASSOS).fill(-Infinity));
  const p = new THREE.Vector3();
  for (let k = 0; k < PASSOS; k += 1) {
    rolar(giro, (k / PASSOS) * TURNO);
    for (const ponto of pontos) {
      p.copy(ponto).applyQuaternion(giro.quaternion);
      const d = Math.floor((Math.atan2(p.y, p.x) / TURNO + 1) * DIRECOES) % DIRECOES;
      const f = faces[d]!;
      f[k] = Math.max(f[k]!, p.z);
    }
  }
  rolar(giro, 0);
  return Math.max(...faces.map((f) => Math.max(...f) - Math.min(...f)));
}

describe.each(arquivos)('as rodas do $nome na corrida', ({ nome, caminho }) => {
  const leve = nome.includes('leve');
  it('rolam no próprio eixo, sem bambear', async () => {
    for (const roda of await rodasDe(caminho))
      // A malha leve tem poucos lados: a borda dela sozinha já anda alguns milímetros.
      expect(balanco(roda), roda.nome).toBeLessThan(leve ? 0.016 : 0.0025);
  });

  it('só o que é redondo rola: os dutos do freio ficam no pivô', async () => {
    for (const { nome: qual, pivo, giro, raio } of await rodasDe(caminho)) {
      pivo.updateMatrixWorld(true);
      const inversa = giro.matrixWorld.clone().invert();
      giro.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const g = o.geometry as THREE.BufferGeometry;
        const para = inversa.clone().multiply(o.matrixWorld);
        const p = new THREE.Vector3();
        for (let i = 0; i < (g.index?.count ?? 0); i += 1) {
          p.fromBufferAttribute(g.getAttribute('position'), g.index!.getX(i)).applyMatrix4(para);
          expect(Math.hypot(p.x, p.y), qual).toBeLessThan(raio * 1.031);
        }
      });
    }
  });
});

describe('a hierarquia da roda', () => {
  const sf26 = arquivos.find((a) => a.nome === 'sf26.gltf')!;

  it('esterçar gira o pivô e não muda o rolamento nem o lugar do cubo', async () => {
    const [frente] = await rodasDe(sf26.caminho);
    const { pivo, giro } = frente!;
    const cubo = giro.getWorldPosition(new THREE.Vector3());
    rolar(giro, 1.234);
    const antes = giro.quaternion.clone();
    pivo.rotation.y = 0.38;
    pivo.updateMatrixWorld(true);
    expect(giro.quaternion.equals(antes)).toBe(true);
    expect(giro.getWorldPosition(new THREE.Vector3()).distanceTo(cubo)).toBeLessThan(1e-9);
    expect([pivo.rotation.x, pivo.rotation.z]).toEqual([0, 0]);
  });

  it('não acumula erro: um milhão de quadros depois, a mesma pose', async () => {
    const [frente] = await rodasDe(sf26.caminho);
    const { giro } = frente!;
    const eixo = () => new THREE.Vector3(0, 0, 1).applyQuaternion(giro.quaternion);
    rolar(giro, 0);
    const inicio = eixo();
    let angulo = 0;
    for (let k = 0; k < 1_000_000; k += 1) {
      angulo = (angulo - 1.37) % TURNO;
      rolar(giro, angulo);
    }
    expect(eixo().distanceTo(inicio)).toBeLessThan(1e-9);
    expect(giro.quaternion.length()).toBeCloseTo(1, 9);
  });
});
