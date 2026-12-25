import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CenaDoPitPop, type DadosDoPitPop } from '../src/features/corrida/ao-vivo/pitPop';
import {
  aplicarPose,
  criarOssos,
  criarPose,
  osso,
  type Osso,
  TORNOZELO,
} from '../src/features/corrida/primeira-pessoa/pit/esqueleto';
import { criarObjetos, moverObjetos } from '../src/features/corrida/primeira-pessoa/pit/objetos';
import { posar } from '../src/features/corrida/primeira-pessoa/pit/pessoas';
import {
  type Caminho,
  caminhoDo,
  entraEm,
  lugarDoPosto,
  POSTOS,
  voltaEm,
} from '../src/features/corrida/primeira-pessoa/pit/postos';
import {
  criarQuadro,
  EQUIPE_SUMIU,
  lerParada,
} from '../src/features/corrida/primeira-pessoa/pit/tempo';
import {
  CANTOS,
  type ColegaNoBox,
  type RodaNoBox,
} from '../src/features/corrida/primeira-pessoa/pit/tipos';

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
const cena = (mais: Partial<DadosDoPitPop>) =>
  new CenaDoPitPop({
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

interface Caso {
  dados: Partial<DadosDoPitPop>;
  colega?: ColegaNoBox;
  transito?: number;
}
const CASOS: [string, Caso][] = [
  ['rápida', { dados: { base: 2, parado: 2 } }],
  ['normal, esperando o trânsito', { dados: {}, transito: 2.5 }],
  ['equipe lenta', { dados: { base: 3.2, parado: 3.4 } }],
  ['pneu preso', { dados: { parado: 6.2, lenta: true } }],
  ['colega saindo do box', { dados: {}, colega: { chega: -6, saiu: -3 } }],
  ['colega na fila', { dados: {}, colega: { chega: 5, saiu: 8.5 } }],
];
const OLHADOS = ['quadril', 'peito', 'cabeca', 'maoE', 'maoD', 'canelaD', 'peE', 'peD'] as const;
const HZ = 120;

function em<T>(lista: readonly T[], i: number): T {
  const x = lista[i];
  if (x === undefined) throw new Error(`sem o item ${i}`);
  return x;
}
interface Pessoa {
  nome: string;
  andando: number;
  ossos: THREE.Bone[];
  onde: Record<(typeof OLHADOS)[number], THREE.Vector3>;
}
type Visto = { u: number; saiu: number | undefined; pessoas: Pessoa[] };

function filmar({ dados, colega, transito = 0 }: Caso, garagem: 1 | -1, ver: (v: Visto) => void) {
  const c = cena(dados);
  const q = criarQuadro();
  q.colega = colega;
  const objetos = criarObjetos();
  const pose = criarPose();
  const caminhos: Caminho[] = POSTOS.map(() => ({ x: 0, z: 0, rumo: 0, andando: 0, andou: 0 }));
  const postos = POSTOS.map((p) => lugarDoPosto(p, RODAS, garagem, { x: 0, z: 0, rumo: 0 }));
  const pessoas: Pessoa[] = POSTOS.map((p) => ({
    nome: p.id,
    andando: 0,
    ossos: criarOssos(),
    onde: Object.fromEntries(
      OLHADOS.map((n) => [n, new THREE.Vector3()]),
    ) as unknown as Pessoa['onde'],
  }));
  for (let k = Math.ceil(entraEm(colega) * HZ); k < 40 * HZ; k += 1) {
    const u = k / HZ;
    c.atualizar(u);
    lerParada(c, u, RODAS, q, c.liberado === undefined ? undefined : c.liberado + transito);
    if (q.saiu !== undefined && u > voltaEm(q.saiu, colega) + EQUIPE_SUMIU) break;
    postos.forEach((onde, i) =>
      caminhoDo(i, onde, garagem, 12, u, q.saiu, em(caminhos, i), colega),
    );
    moverObjetos(q, RODAS, garagem, caminhos, objetos);
    POSTOS.forEach((posto, i) => {
      const p = em(pessoas, i);
      const contexto = { q, objetos, rodas: RODAS, garagem };
      aplicarPose(p.ossos, posar(posto, em(postos, i), em(caminhos, i), contexto, pose));
      em(p.ossos, 0).updateMatrixWorld(true);
      p.andando = em(caminhos, i).andando;
      for (const nome of OLHADOS)
        p.onde[nome].setFromMatrixPosition(em(p.ossos, osso(nome as Osso)).matrixWorld);
    });
    ver({ u, saiu: q.saiu, pessoas });
  }
}

/** Junta o pior de cada coisa, para a falha dizer quem, quanto e quando. */
function piores() {
  const mapa = new Map<string, [number, number]>();
  return {
    ver(nome: string, valor: number, u: number) {
      if (valor > (mapa.get(nome)?.[0] ?? 0)) mapa.set(nome, [valor, u]);
    },
    acima: (teto: number) =>
      [...mapa]
        .filter(([, [v]]) => v > teto)
        .map(([n, [v, u]]) => `${n}: ${v.toFixed(3)} em ${u.toFixed(2)}`),
  };
}

describe('a animação da troca de pneus', () => {
  it.each(CASOS)('%s: pés cravados, ninguém dentro do chão nem do colega', (_nome, caso) => {
    for (const garagem of [1, -1] as const) {
      const desliza = piores();
      const afunda = piores();
      const aperta = piores();
      const antes = new Map<string, THREE.Vector3>();
      const ponta = new THREE.Vector3();
      filmar(caso, garagem, ({ u, pessoas }) => {
        pessoas.forEach((p, i) => {
          for (const nome of ['peE', 'peD'] as const) {
            const pe = p.onde[nome];
            const a = antes.get(`${i}${nome}`);
            // Pé inteiro no chão nos dois quadros: não pode ter andado (m/s).
            const noChao = TORNOZELO + 0.0004;
            if (a && a.y < noChao && pe.y < noChao)
              desliza.ver(`${p.nome} ${nome}`, Math.hypot(a.x - pe.x, a.z - pe.z) * HZ, u);
            antes.set(`${i}${nome}`, (a ?? new THREE.Vector3()).copy(pe));
            // A sola: a ponta da bota 17 cm à frente do tornozelo e o calcanhar 9 cm atrás.
            for (const x of [0.17, -0.09]) {
              ponta.set(x, -TORNOZELO, 0).applyMatrix4(em(p.ossos, osso(nome)).matrixWorld);
              afunda.ver(`${p.nome} ${nome}`, -ponta.y, u);
            }
          }
          pessoas.slice(i + 1).forEach((o) => {
            const cabecas = p.onde.cabeca.distanceTo(o.onde.cabeca);
            aperta.ver(`cabeças ${p.nome} e ${o.nome}`, 0.31 - cabecas, u);
            const corpos = Math.hypot(
              p.onde.quadril.x - o.onde.quadril.x,
              p.onde.quadril.z - o.onde.quadril.z,
            );
            aperta.ver(`corpos ${p.nome} e ${o.nome}`, 0.36 - corpos, u);
          });
        });
      });
      expect({
        desliza: desliza.acima(0.3),
        afunda: afunda.acima(0.02),
        aperta: aperta.acima(0),
      }).toEqual({ desliza: [], afunda: [], aperta: [] });
    }
  });

  it('com o colega no box ninguém fica no caminho dele', () => {
    const ruins = new Set<string>();
    // O carro dele: 3,3 m para a frente e 2,5 para trás do meio, saindo com 10,8 m/s².
    const livre = (p: Pessoa, u: number, meio: number) => {
      const { quadril, cabeca } = p.onde;
      for (const v of [quadril, cabeca])
        if (Math.abs(v.z) < 1.05 && v.x > meio - 2.5 && v.x < meio + 3.3)
          ruins.add(`${p.nome} em ${u.toFixed(2)}`);
    };
    const saindo = (w: number) => (w > 0 ? 5.4 * w * w : 0);
    filmar({ dados: {}, colega: { chega: -6, saiu: -3 } }, 1, ({ u, pessoas }) => {
      if (u > -7 && u < -1) pessoas.forEach((p) => livre(p, u, saindo(u + 3)));
    });
    // O colega entra na vaga 1,2 s depois da saída e fica até 8,5.
    filmar({ dados: {}, colega: { chega: 5, saiu: 8.5 } }, 1, ({ u, saiu, pessoas }) => {
      if (saiu !== undefined && u > saiu + 1.2 && u < 9.5)
        pessoas.forEach((p) => livre(p, u, saindo(u - 8.5)));
    });
    expect([...ruins]).toEqual([]);
  });

  it('a mão acompanha o que segura e o pulso não passa do limite', () => {
    const giro = piores();
    const antes = new Map<string, THREE.Quaternion>();
    const a = new THREE.Quaternion();
    filmar({ dados: { parado: 6.2, lenta: true } }, 1, ({ u, pessoas }) => {
      pessoas.forEach((p, i) => {
        for (const nome of ['maoE', 'maoD'] as const) {
          em(p.ossos, osso(nome)).getWorldQuaternion(a);
          const b = antes.get(`${i}${nome}`);
          // Mais que isto num quadro a mão deu um estalo (rad por quadro de 1/120 s).
          if (b) giro.ver(`${p.nome} ${nome}`, a.angleTo(b), u);
          antes.set(`${i}${nome}`, (b ?? new THREE.Quaternion()).copy(a));
        }
      });
    });
    expect(giro.acima(0.55)).toEqual([]);
  });

  it('é conta pura: voltar no relógio dá a mesma pose', () => {
    const fotos = [new Map<string, string>(), new Map<string, string>()];
    fotos.forEach((foto) =>
      filmar({ dados: {} }, 1, ({ u, pessoas }) => {
        if (Math.abs(u - 0.6) > 1e-9) return;
        for (const p of pessoas)
          foto.set(p.nome, p.ossos.map((o) => o.quaternion.toArray().join()).join('|'));
      }),
    );
    expect(fotos[0]?.size).toBe(22);
    expect(fotos[1]).toEqual(fotos[0]);
  });
});
