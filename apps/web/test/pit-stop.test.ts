import { erroDaEquipe, ORDEM_DAS_PORCAS } from '@drs/contracts';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CenaDoPitPop, type DadosDoPitPop } from '../src/features/corrida/ao-vivo/pitPop';
import {
  criarOssos,
  criarPose,
  aplicarPose,
  OSSOS,
} from '../src/features/corrida/primeira-pessoa/pit/esqueleto';
import { criarObjetos, moverObjetos } from '../src/features/corrida/primeira-pessoa/pit/objetos';
import { posar } from '../src/features/corrida/primeira-pessoa/pit/pessoas';
import {
  cabeNoBox,
  caminhoDo,
  lugarDoPosto,
  POSTOS,
} from '../src/features/corrida/primeira-pessoa/pit/postos';
import {
  criarQuadro,
  EQUIPE_ENTRA,
  EQUIPE_SUMIU,
  lerParada,
  rodaNoCarro,
} from '../src/features/corrida/primeira-pessoa/pit/tempo';
import { CANTOS, type RodaNoBox } from '../src/features/corrida/primeira-pessoa/pit/tipos';

/** As rodas de um carro de 2026 (medidas nos modelos), casadas com a cena abaixo. */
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

function cena(mais: Partial<DadosDoPitPop> = {}) {
  return new CenaDoPitPop({
    foto: {
      imagem: null,
      proporcao: 0.37,
      rodas: [
        [0.7, 0.84, 0.82, 1],
        [0.7, 0.84, 0, 0.18],
        [0.06, 0.2, 0.8, 1],
        [0.06, 0.2, 0, 0.2],
      ],
    },
    cor: '#ff8000',
    cor2: '#17171b',
    base: 2.4,
    parado: 2.4,
    lenta: false,
    antigo: 'medio',
    novo: 'duro',
    jogavel: true,
    hora: 'dia',
    leve: false,
    textos: {} as DadosDoPitPop['textos'],
    ...mais,
  });
}

const PARADAS: [string, () => CenaDoPitPop][] = [
  ['rápida', () => cena({ base: 2, parado: 2 })],
  ['normal', () => cena()],
  ['equipe lenta', () => cena({ base: 3.2, parado: 3.4 })],
  ['pneu preso', () => cena({ parado: 6.2, lenta: true })],
  [
    'jogada o mais cedo que dá e com uma porca espanada',
    () => {
      const c = cena({ base: 2, parado: 2 });
      ORDEM_DAS_PORCAS.forEach((_, k) => {
        const alvo = 0.18 + 0.64 + k * ((2 * 0.9 - 0.18 - 0.64 - 0.3) / 3);
        if (k === 2) c.atualizar(alvo + 0.23);
        else c.apertar(alvo - (k === 0 ? 0.215 : 0.05));
      });
      return c;
    },
  ],
];

const HZ = 60;
function em<T>(lista: readonly T[], i: number): T {
  const x = lista[i];
  if (x === undefined) throw new Error(`sem o item ${i}`);
  return x;
}
/** Roda a parada inteira como a corrida faz e chama `ver` a cada quadro. */
function rodar(
  c: CenaDoPitPop,
  garagem: 1 | -1,
  transito: number,
  ver: (quadro: {
    q: ReturnType<typeof criarQuadro>;
    objetos: ReturnType<typeof criarObjetos>;
    i: number;
    pose: ReturnType<typeof criarPose>;
    ossos: THREE.Bone[];
    falta: ReturnType<typeof aplicarPose>;
    andando: number;
  }) => void,
) {
  const q = criarQuadro();
  const objetos = criarObjetos();
  const pose = criarPose();
  const caminhos = POSTOS.map(() => ({ x: 0, z: 0, rumo: 0, andando: 0, andou: 0 }));
  const postos = POSTOS.map((p) => lugarDoPosto(p, RODAS, garagem, { x: 0, z: 0, rumo: 0 }));
  const ossos = POSTOS.map(() => criarOssos());
  for (let k = EQUIPE_ENTRA * HZ; k < (9.5 + EQUIPE_SUMIU) * HZ; k += 1) {
    const u = k / HZ;
    c.atualizar(u);
    if (q.saiu !== undefined && u > q.saiu + EQUIPE_SUMIU) break;
    lerParada(c, u, RODAS, q, c.liberado === undefined ? undefined : c.liberado + transito);
    postos.forEach((onde, i) => caminhoDo(i, onde, garagem, 12, u, q.saiu, em(caminhos, i)));
    moverObjetos(q, RODAS, garagem, caminhos, objetos);
    POSTOS.forEach((posto, i) => {
      posar(posto, em(postos, i), em(caminhos, i), { q, objetos, rodas: RODAS, garagem }, pose);
      const falta = aplicarPose(em(ossos, i), pose);
      ver({ q, objetos, i, pose, ossos: em(ossos, i), falta, andando: em(caminhos, i).andando });
    });
  }
}

describe('a linha do tempo do pit stop', () => {
  it.each(PARADAS)('%s: segue o minigame sem mudar a parada', (_nome, criar) => {
    const c = criar();
    const q = criarQuadro();
    let antes = 0;
    for (let k = -3 * HZ; k < 9 * HZ; k += 1) {
      const u = k / HZ;
      c.atualizar(u);
      lerParada(c, u, RODAS, q);
      expect(q.liberado).toBe(c.liberado);
      // O carro só está no alto parado, e sobe e desce sem degrau.
      if (!c.parado(u)) expect([q.frente, q.tras]).toEqual([0, 0]);
      expect(Math.abs(q.frente - antes)).toBeLessThan(0.017);
      antes = q.frente;
      q.rodas.forEach((t, i) => {
        // Nenhuma roda sai do carro no chão, e a nova está no cubo antes do aperto.
        if (!rodaNoCarro(t, u)) expect(Math.min(q.frente, q.tras)).toBeGreaterThan(0.055);
        const { encaixou, solta } = c.roda(i);
        if (encaixou !== undefined) expect(encaixou).toBeGreaterThan(t.assentou + 0.03);
        expect(t.solta).toBeLessThanOrEqual((solta ?? 0) + 1e-9);
        expect(t.solta < t.saiu && t.saiu < t.entrou && t.entrou < t.assentou).toBe(true);
      });
    }
  });

  it('o alvo de cada roda é o do minigame', () => {
    const c = cena();
    const q = criarQuadro();
    c.atualizar(3);
    lerParada(c, 3, RODAS, q);
    ORDEM_DAS_PORCAS.forEach((roda, k) =>
      expect(c.roda(roda).encaixou).toBeCloseTo(
        (q.rodas[roda]?.alvo ?? 0) + erroDaEquipe(2.4, k),
        6,
      ),
    );
  });

  it('é conta pura: voltar no relógio dá o mesmo quadro', () => {
    const c = cena();
    c.atualizar(5);
    const a = criarQuadro();
    const b = criarQuadro();
    lerParada(c, 0.7, RODAS, a);
    lerParada(c, 4, RODAS, b);
    lerParada(c, 0.7, RODAS, b);
    expect(b).toEqual(a);
  });
});

describe('a equipe do box', () => {
  it('tem 22 pessoas, cada uma com um lugar', () => {
    expect(POSTOS).toHaveLength(22);
    expect(new Set(POSTOS.map((p) => p.id)).size).toBe(22);
    for (const garagem of [1, -1] as const) {
      const lugares = POSTOS.map((p) => lugarDoPosto(p, RODAS, garagem, { x: 0, z: 0, rumo: 0 }));
      lugares.forEach((a, i) =>
        lugares.slice(i + 1).forEach((b, k) => {
          const quem = `${POSTOS[i]?.id} e ${POSTOS[i + 1 + k]?.id}`;
          expect(Math.hypot(a.x - b.x, a.z - b.z), quem).toBeGreaterThan(0.6);
        }),
      );
    }
    expect(POSTOS.filter((p) => cabeNoBox(p, 1.5))).toHaveLength(18);
  });

  it.each(PARADAS)('%s: mãos e pés chegam aonde devem, sem pulo', (_nome, criar) => {
    const piores = new Map<string, number>();
    const pior = (nome: string, v: number) => piores.set(nome, Math.max(piores.get(nome) ?? 0, v));
    // Com o pit lane livre, e com o carro liberado esperando 3 s o trânsito passar.
    for (const [garagem, transito] of [
      [1, 0],
      [-1, 3],
    ] as const) {
      const antes = new Map<string, THREE.Vector3>();
      const v = new THREE.Vector3();
      rodar(criar(), garagem, transito, ({ q, i, pose, ossos, falta, andando }) => {
        const quem = em(POSTOS, i);
        if (andando === 0)
          for (const [membro, m] of Object.entries(falta)) pior(`${quem.funcao} ${membro}`, m);
        em(ossos, 0).updateMatrixWorld(true);
        for (const nome of ['quadril', 'cabeca', 'maoE', 'maoD', 'peE', 'peD'] as const) {
          const osso = em(ossos, OSSOS.indexOf(nome));
          v.setFromMatrixPosition(osso.matrixWorld);
          expect(Number.isFinite(v.x + v.y + v.z)).toBe(true);
          const chave = `${i}${nome}`;
          const a = antes.get(chave);
          if (a) pior(`pulo ${quem.funcao} ${nome}`, a.distanceTo(v));
          antes.set(chave, (a ?? new THREE.Vector3()).copy(v));
        }
        // Ninguém atravessa o carro parado.
        if (q.u > 0 && !q.verde && Math.abs(pose.x) < 2.2)
          expect(Math.abs(pose.z), quem.id).toBeGreaterThan(0.9);
        // Ninguém na frente do carro que sai (o nariz a 3,3 m, até 1,1 m para cada lado).
        if (q.verde && q.saiu !== undefined && q.u > q.saiu + 0.35) {
          const w = q.u - q.saiu;
          const bico = 3.3 + (10.8 * w * w) / 2;
          if (w < 1.2 && pose.x > 3.3 && pose.x < bico)
            expect(Math.abs(pose.z), quem.id).toBeGreaterThan(1.1);
        }
      });
    }
    // A troca mais curta (a 1ª porca da equipe lenta) leva 0,22 s: o corpo corre junto da roda.
    const pulo = 0.24;
    const ruins = [...piores]
      .filter(([qual, m]) => m > (qual.startsWith('pulo') ? pulo : 0.04))
      .map(([nome, m]) => `${nome} ${m.toFixed(2)}`);
    expect(ruins).toEqual([]);
  });
});
