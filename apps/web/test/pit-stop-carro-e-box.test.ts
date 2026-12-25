import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  corDoNome,
  formaDaGaragem,
  PORTA,
} from '../src/features/corrida/primeira-pessoa/pit/garagens';
import {
  BRACO_DO_PORTICO,
  criarMangueira,
} from '../src/features/corrida/primeira-pessoa/pit/mangueira';
import type { ObjetoNoBox } from '../src/features/corrida/primeira-pessoa/pit/tipos';

const caixaDe = (g: THREE.BufferGeometry) => {
  g.computeBoundingBox();
  return g.boundingBox ?? new THREE.Box3();
};

describe('as garagens', () => {
  it.each([
    ['funda, dois carros', { largura: 17, fundo: 12, altura: 7, portas: 2, cheia: true }],
    ['estreita (Mônaco)', { largura: 5.6, fundo: 1.5, altura: 5.6, portas: 1, cheia: true }],
    ['leve', { largura: 24, fundo: 12, altura: 7, portas: 2, cheia: false }],
  ])('%s: tudo fica dentro do prédio', (_nome, m) => {
    for (const geo of Object.values(formaDaGaragem(m)) as THREE.BufferGeometry[]) {
      const { min, max } = caixaDe(geo);
      expect(max.x).toBeLessThanOrEqual(m.largura / 2 + 0.05);
      expect(min.x).toBeGreaterThanOrEqual(-m.largura / 2 - 0.05);
      expect(min.z).toBeGreaterThanOrEqual(-m.fundo - 0.01);
      expect(max.z).toBeLessThan(0.12);
      expect(max.y).toBeLessThanOrEqual(m.altura + 0.01);
      expect(min.y).toBeGreaterThanOrEqual(0);
    }
  });

  it('a porta fica livre: nada entre as paredes até 1,1 m para dentro', () => {
    for (const [fundo, portas] of [
      [12, 2],
      [1.5, 1],
    ] as const) {
      const formas = formaDaGaragem({ largura: 11, fundo, altura: 6, portas, cheia: true });
      for (const geo of [formas.fora, formas.dentro, formas.equipe]) {
        const p = geo.getAttribute('position');
        for (let k = 0; k < p.count; k += 1) {
          const [x, y, z] = [p.getX(k), p.getY(k), p.getZ(k)];
          if (z > -1.1 && y > 0.1 && y < PORTA - 0.4) expect(Math.abs(x)).toBeGreaterThan(4);
        }
      }
    }
  });

  it('o nome da equipe contrasta com a cor dela', () => {
    expect(corDoNome(new THREE.Color('#ffffff'))).toBe('#101114');
    expect(corDoNome(new THREE.Color('#1e3a8a'))).toBe('#ffffff');
  });
});

describe('a mangueira da pistola', () => {
  const pistola = (mais: Partial<ObjetoNoBox>): ObjetoNoBox => ({
    x: 1.85,
    y: 0.4,
    z: 0.94,
    rumo: Math.PI / 2,
    arfa: 0,
    acao: 1,
    visivel: true,
    ...mais,
  });

  it.each([
    ['na porca', pistola({})],
    ['na mão, voltando para a garagem', pistola({ x: 0.9, y: 0.95, z: 12, rumo: -1.4 })],
    ['levantada', pistola({ y: 1.04, z: 1.6, arfa: 0.5 })],
  ])('%s: vai do pórtico ao punho sem entrar no chão', (_nome, o) => {
    const { malha, animar } = criarMangueira(0, new THREE.MeshBasicMaterial());
    animar(o);
    malha.position.set(o.x, o.y, o.z);
    malha.rotation.set(0, o.rumo, o.arfa, 'YXZ');
    malha.updateMatrixWorld(true);
    const p = malha.geometry.getAttribute('position');
    const v = new THREE.Vector3();
    const ponta = (de: number) => {
      const soma = new THREE.Vector3();
      for (let k = 0; k < 5; k += 1) soma.add(v.fromBufferAttribute(p, de + k));
      return soma.divideScalar(5);
    };
    const punho = ponta(p.count - 5);
    expect(punho.x).toBeCloseTo(-0.32, 2);
    expect(punho.y).toBeCloseTo(-0.2, 2);
    const alto = ponta(0).applyMatrix4(malha.matrixWorld);
    expect(alto.x).toBeCloseTo(BRACO_DO_PORTICO.frente, 2);
    expect(alto.y).toBeCloseTo(BRACO_DO_PORTICO.y, 2);
    for (let k = 0; k < p.count; k += 1)
      expect(v.fromBufferAttribute(p, k).applyMatrix4(malha.matrixWorld).y).toBeGreaterThan(0.01);
  });
});
