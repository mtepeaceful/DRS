import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  type CameraDoBox,
  filmarParada,
} from '../src/features/corrida/primeira-pessoa/pit/camera-do-box';
import { criarFaiscasDoBox } from '../src/features/corrida/primeira-pessoa/pit/faiscas-do-box';
import { BRACO_DO_PORTICO } from '../src/features/corrida/primeira-pessoa/pit/mangueira';
import {
  criarObjetos,
  instantesDoSoco,
  moverObjetos,
  soco,
} from '../src/features/corrida/primeira-pessoa/pit/objetos';
import { criarPose } from '../src/features/corrida/primeira-pessoa/pit/esqueleto';
import { criarGinga, gingar } from '../src/features/corrida/primeira-pessoa/pit/ginga-do-carro';
import { comemorar } from '../src/features/corrida/primeira-pessoa/pit/pessoas';
import { POSTOS } from '../src/features/corrida/primeira-pessoa/pit/postos';
import { criarQuadro } from '../src/features/corrida/primeira-pessoa/pit/tempo';
import { CANTOS, type RodaNoBox } from '../src/features/corrida/primeira-pessoa/pit/tipos';

const RODAS: RodaNoBox[] = CANTOS.map((canto, i) => ({
  canto,
  x: canto.startsWith('F') ? 1.85 : -1.65,
  y: 0.37,
  z: (canto.endsWith('D') ? 1 : -1) * (canto.startsWith('F') ? 0.82 : 0.78),
  raio: 0.37,
  face: canto.startsWith('F') ? 1.02 : 1,
  noCarro: i,
  daCena: i,
}));
const vista = (): CameraDoBox => ({
  onde: { x: 0, y: 0, z: 0 },
  olha: { x: 0, y: 0, z: 0 },
  fov: 0,
  segue: 0,
});
function lente(u: number, garagem: 1 | -1, aspecto: number, saiu?: number, calmo = false) {
  const q = criarQuadro();
  q.u = u;
  q.saiu = saiu;
  const v = filmarParada(q, garagem, vista(), aspecto, calmo);
  const c = new THREE.PerspectiveCamera(v.fov, aspecto, 0.1, 100);
  c.position.set(v.onde.x, v.onde.y, v.onde.z);
  c.lookAt(v.olha.x, v.olha.y, v.olha.z);
  c.updateMatrixWorld(true);
  return c;
}
const naTela = (c: THREE.Camera, x: number, y: number, z: number) =>
  new THREE.Vector3(x, y, z).project(c);
const TELAS = [21 / 9, 16 / 9, 4 / 3, 1, 3 / 4, 390 / 844];

describe('a câmera do box', () => {
  it('mostra as quatro porcas em qualquer tela, com folga para o anel', () => {
    for (const aspecto of TELAS)
      for (const garagem of [1, -1] as const)
        for (let u = -0.5; u <= 12; u += 0.5) {
          const c = lente(u, garagem, aspecto);
          for (const r of RODAS) {
            const p = naTela(c, r.x, r.y, r.z);
            const onde = `aspecto ${aspecto.toFixed(2)} u ${u} ${r.canto}`;
            expect(Math.abs(p.x), onde).toBeLessThan(0.85);
            expect(Math.abs(p.y), onde).toBeLessThan(0.85);
          }
        }
  });

  it('nenhum braço do pórtico cruza na frente do carro', () => {
    // Do lado do pit lane até a garagem, os dois braços ficam acima do carro na tela.
    for (const aspecto of TELAS)
      for (const garagem of [1, -1] as const)
        for (const u of [-1.5, 0, 1, 3, 8]) {
          const c = lente(u, garagem, aspecto);
          let topo = -Infinity;
          for (const x of [-2.4, -1, 0, 1, 3.2])
            for (const z of [-0.9, 0.9])
              topo = Math.max(topo, naTela(c, x, x > 2 ? 0.3 : 0.95, z).y);
          for (const x of [BRACO_DO_PORTICO.frente, BRACO_DO_PORTICO.tras])
            for (let z = -1.5; z <= 4.9; z += 0.4)
              expect(
                naTela(c, x, BRACO_DO_PORTICO.y, garagem * z).y,
                `aspecto ${aspecto.toFixed(2)} u ${u} braço ${x} z ${z.toFixed(1)}`,
              ).toBeGreaterThan(topo);
        }
  });

  it('desliza sem salto e fica parada com movimento reduzido', () => {
    let antes = lente(-3, 1, 16 / 9, 2.6).position.clone();
    for (let u = -3; u <= 5; u += 1 / 60) {
      const agora = lente(u, 1, 16 / 9, 2.6).position.clone();
      // Sobe do chão até o alto em 1,5 s: rápido, mas sem nenhum pulo.
      expect(agora.distanceTo(antes)).toBeLessThan(0.11);
      antes = agora;
    }
    const a = lente(-1, 1, 16 / 9, undefined, true).position;
    expect(lente(9, 1, 16 / 9, undefined, true).position.distanceTo(a)).toBe(0);
  });
});

describe('a ginga do carro', () => {
  const em = (u: number, garagem: 1 | -1 = 1, calmo = false) => {
    const q = criarQuadro();
    q.u = u;
    q.desce = 2.4;
    q.liberado = q.saiu = 2.7;
    return gingar(q, garagem, criarGinga(), calmo);
  };

  it('some na troca e depois que o carro foi embora: ele volta a ser só o do motor', () => {
    for (const u of [-4, -2, 0.7, 1.5, 2.3, 5.5, 9]) {
      const { arfa, rola, sobe, guina, esterco } = em(u);
      for (const v of [arfa, rola, sobe, guina, esterco])
        expect(Math.abs(v), `u ${u}`).toBeLessThan(1e-9);
    }
  });

  it('mergulha na freada, senta na arrancada e vira a roda para o lado certo', () => {
    expect(em(-0.1).arfa).toBeLessThan(-0.01);
    expect(em(3.2).arfa).toBeGreaterThan(0.01);
    for (const garagem of [1, -1] as const) {
      // Entra virando para a garagem (z do lado dela) e sai virando para o pit lane.
      expect(em(-1.57, garagem).esterco * garagem).toBeLessThan(-0.1);
      expect(em(3.7, garagem).esterco * garagem).toBeGreaterThan(0.05);
    }
    // Chega e fica com a roda reta enquanto a equipe trabalha nela.
    expect(Math.abs(em(-0.1).esterco)).toBeLessThan(0.001);
  });

  it('não dá salto e, com movimento reduzido, não treme antes de sair', () => {
    let antes = em(-3);
    for (let u = -3; u <= 6; u += 1 / 60) {
      const g = em(u);
      for (const k of ['arfa', 'rola', 'sobe', 'guina', 'esterco'] as const)
        expect(Math.abs(g[k] - antes[k]), `${k} em ${u.toFixed(2)}`).toBeLessThan(0.05);
      antes = g;
    }
    expect(Math.abs(em(2.65).sobe)).toBeGreaterThan(0);
    for (let u = 2.6; u < 2.7; u += 0.01) expect(em(u, 1, true).sobe).toBeCloseTo(0, 12);
  });
});

describe('a comemoração', () => {
  it('só com as quatro porcas perfeitas, e só depois de o carro sair', () => {
    const posto = POSTOS.find((p) => p.funcao === 'poe');
    if (!posto) throw new Error('sem posto');
    const altura = (u: number, perfeita: boolean) => {
      const q = criarQuadro();
      Object.assign(q, { u, saiu: 3, perfeita });
      const p = criarPose();
      p.y = 0.9;
      comemorar(p, posto, q, 0);
      return p.maoD.y;
    };
    const parada = criarPose().maoD.y;
    expect(altura(4, true)).toBeGreaterThan(1.65);
    expect(altura(4, false)).toBe(parada);
    expect(altura(2.9, true)).toBe(parada);
    expect(altura(6, true)).toBe(parada);
  });
});

describe('as faíscas das pistolas', () => {
  it('só vão para a placa durante a troca', () => {
    const f = criarFaiscasDoBox(RODAS, 10);
    const q = criarQuadro();
    const visivel = (u: number) => {
      q.u = u;
      f.animar(q);
      return f.malha.visible;
    };
    q.rodas.forEach((t) => (t.apertou = t.livre = 2));
    expect(visivel(-2)).toBe(false);
    expect(visivel(0.3)).toBe(true);
    expect(visivel(2.1)).toBe(true);
    expect(visivel(3)).toBe(false);
    // Voltar no relógio acende de novo.
    expect(visivel(0.3)).toBe(true);
  });

  it('no pneu preso, saem na hora em que a pistola volta para a porca', () => {
    const q = criarQuadro();
    const [t] = q.rodas;
    if (!t) throw new Error('sem roda');
    Object.assign(t, { solta: 0.2, saiu: 0.3, entrou: 0.5, assentou: 0.7, presa: true });
    t.apertou = 1.5;
    t.livre = 4.4;
    const s = { x: 0, y: 0, z: 0 };
    instantesDoSoco(t, s);
    expect(s.z).toBeGreaterThan(1);
    const o = criarObjetos();
    for (let k = 0; k < s.z; k += 1) {
      const quando = s.x + k * s.y;
      expect(quando).toBeLessThan(t.livre);
      expect(soco(quando - 0.12, t)).toBeGreaterThan(0.5);
      expect(soco(quando, t)).toBeLessThan(0.05);
      q.u = quando;
      moverObjetos(q, RODAS, 1, [], o);
      expect(o.pistolas[0]?.acao).toBe(1);
    }
    t.presa = false;
    instantesDoSoco(t, s);
    expect(s.z).toBe(0);
  });
});
