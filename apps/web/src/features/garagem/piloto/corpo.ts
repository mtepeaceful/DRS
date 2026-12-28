import type { Ponto3, VehicleSpec } from '@drs/contracts';
import {
  BufferGeometry,
  CapsuleGeometry,
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  TorusGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { montarCapacete } from './capacete';
import type { Capacete } from './capacetes';

/**
 * O piloto sentado no carro: capacete, macacão na cor da equipe, cintos e o
 * apoio do pescoço. O mesmo corpo vale para a garagem e a corrida. A ficha (ou
 * lugar.ts, nos carros de 2026) diz onde fica a cabeça; o resto sai dela.
 *
 * No grupo devolvido, em metros do carro (frente +x, alto +y, direita +z):
 * `cabeca` gira com o capacete; `ombroE` e `ombroD` são os pontos de onde saem
 * os braços; `bracos` são os braços parados; os materiais do macacão e da luva
 * ficam em `userData.macacao` e `userData.luva`.
 */
export interface Roupa {
  macacao: string;
  detalhe: string;
}

export interface QuemSenta {
  cabeca: Ponto3;
  categoria: VehicleSpec['categoria'];
  capacete: { chave: string; desenho: Capacete };
  roupa: Roupa;
  /** O centro do volante, para as mãos (e os joelhos, no kart). */
  volante?: Ponto3 | null | undefined;
  /** De longe: menos divisões na malha e pintura menor. */
  simples?: boolean | undefined;
}

const PARA_CIMA = new Vector3(0, 1, 0);
const ESCURO = new MeshStandardMaterial({ name: 'piloto_cinto', color: '#101114', roughness: 0.8 });
const LUVA = new MeshStandardMaterial({ name: 'piloto_luva', color: '#15161a', roughness: 0.8 });

const tecidos = new Map<string, MeshStandardMaterial>();
function tecido(cor: string) {
  let material = tecidos.get(cor);
  if (!material) {
    material = new MeshStandardMaterial({ name: 'piloto_macacao', color: cor, roughness: 0.82 });
    tecidos.set(cor, material);
  }
  return material;
}

type Tres = readonly [number, number, number];

/** Um membro: de um ponto a outro, com as pontas redondas. */
function membro(de: Tres | Vector3, ate: Tres | Vector3, raio: number, simples: boolean) {
  const [a, b] = [de, ate].map((p) => (p instanceof Vector3 ? p.clone() : new Vector3(...p))) as [
    Vector3,
    Vector3,
  ];
  const eixo = b.clone().sub(a);
  const g = new CapsuleGeometry(raio, eixo.length(), simples ? 2 : 5, simples ? 7 : 16);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(PARA_CIMA, eixo.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** Um tubo de cortes ovais, de baixo para cima: [x, y, meia frente, meio lado]. */
function tubo(cortes: readonly (readonly [number, number, number, number])[], colunas: number) {
  const posicoes: number[] = [];
  const uvs: number[] = [];
  const faces: number[] = [];
  const fechados = [
    [cortes[0]?.[0] ?? 0, cortes[0]?.[1] ?? 0, 0, 0] as const,
    ...cortes,
    [cortes.at(-1)?.[0] ?? 0, cortes.at(-1)?.[1] ?? 0, 0, 0] as const,
  ];
  fechados.forEach(([x, y, frente, lado], j) => {
    for (let i = 0; i <= colunas; i += 1) {
      const w = (i / colunas) * Math.PI * 2;
      posicoes.push(x + Math.cos(w) * frente, y, -Math.sin(w) * lado);
      uvs.push(i / colunas, j / (fechados.length - 1));
      if (i < colunas && j < fechados.length - 1) {
        const a = j * (colunas + 1) + i;
        const b = a + colunas + 1;
        faces.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(posicoes, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

function juntar(partes: BufferGeometry[]) {
  const inteira = mergeGeometries(partes);
  for (const parte of partes) parte.dispose();
  return inteira;
}

type Corte = readonly [k: number, frente: number, lado: number];

/** O tronco do quadril (k = 1) ao pescoço (k = 0): meia espessura e meia largura. */
const TRONCO: readonly Corte[] = [
  [1, 0.11, 0.17],
  [0.8, 0.12, 0.175],
  [0.55, 0.125, 0.175],
  [0.35, 0.125, 0.185],
  [0.2, 0.115, 0.195],
  [0.12, 0.095, 0.17],
  [0.05, 0.075, 0.11],
  [0, 0.066, 0.075],
];

function corteEm(k: number): readonly [number, number] {
  const j = Math.max(
    1,
    TRONCO.findIndex(([limite]) => limite <= k),
  );
  const [a, b] = [TRONCO[j - 1] as Corte, TRONCO[j] as Corte];
  const parte = (a[0] - k) / (a[0] - b[0]);
  return [a[1] + (b[1] - a[1]) * parte, a[2] + (b[2] - a[2]) * parte];
}

/** O ombro, a partir do centro da cabeça. */
const OMBRO: Tres = [-0.05, -0.245, 0.165];

interface FormasDoCorpo {
  macacao: BufferGeometry;
  escuro: BufferGeometry;
  fitas: BufferGeometry | null;
  mangas: BufferGeometry;
  luvas: BufferGeometry;
  botas: BufferGeometry | null;
}

/** Do pescoço para baixo, tudo medido a partir do centro da cabeça. */
function formasDoCorpo(altura: number, pega: Tres, kart: boolean, simples: boolean): FormasDoCorpo {
  // No monoposto ele vai deitado, com o quadril bem à frente; no kart, sentado.
  const quadril: Tres = kart ? [0.13, 0.2 - altura, 0] : [0.3, Math.max(0.2 - altura, -0.62), 0];
  const noX = (k: number) => quadril[0] * k ** 1.3 - 0.04 * (1 - k);
  const noY = (k: number) => -0.17 + (quadril[1] + 0.17) * k;
  const volta = simples ? 12 : 28;

  /** Uma tira chata deitada no peito, de `de` a `ate`, com `folga` de espessura. */
  const tira = (
    de: number,
    ate: number,
    meio: (k: number) => number,
    meia: number,
    folga: number,
  ) => {
    const passos = simples ? 4 : 12;
    const posicoes: number[] = [];
    const faces: number[] = [];
    for (let j = 0; j <= passos; j += 1) {
      const k = de + ((ate - de) * j) / passos;
      const [frente, lado] = corteEm(k);
      [-1, -1, 1, 1].forEach((borda, i) => {
        const z = meio(k) + borda * meia;
        const x = noX(k) + frente * Math.sqrt(Math.max(0, 1 - (z / lado) ** 2));
        posicoes.push(x + (i === 1 || i === 2 ? folga : -0.004), noY(k) + 0.004, z);
        if (i < 3 && j < passos) {
          const a = j * 4 + i;
          faces.push(a, a + 4, a + 1, a + 1, a + 4, a + 5);
        }
      });
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(posicoes, 3));
    g.setAttribute(
      'uv',
      new Float32BufferAttribute(new Array((posicoes.length / 3) * 2).fill(0), 2),
    );
    g.setIndex(faces);
    g.computeVertexNormals();
    return g;
  };

  const macacao = [
    tubo(
      TRONCO.map(([k, frente, lado]) => [noX(k), noY(k), frente, lado] as const),
      volta,
    ),
  ];
  // O pescoço, que some dentro do capacete.
  const escuro = [
    tubo(
      [
        [-0.04, -0.19, 0.072, 0.078],
        [-0.015, -0.1, 0.066, 0.068],
      ],
      volta,
    ),
  ];
  const fitas: BufferGeometry[] = [];
  const mangas: BufferGeometry[] = [];
  const luvas: BufferGeometry[] = [];
  const botas: BufferGeometry[] = [];

  if (!kart) {
    // O apoio do pescoço (HANS): a gola atrás da cabeça e as duas pontas no peito.
    escuro.push(
      new TorusGeometry(0.098, 0.02, simples ? 5 : 8, simples ? 10 : 24, Math.PI)
        .rotateZ(Math.PI / 2)
        .rotateX(Math.PI / 2)
        .scale(1, 1.7, 1)
        .translate(-0.035, -0.15, 0),
    );
    for (const lado of [1, -1]) {
      escuro.push(tira(0.07, 0.34, (k) => (0.088 - 0.04 * k) * lado, 0.027, 0.018));
      // Os cintos: dos ombros à fivela na barriga.
      fitas.push(tira(0.1, 0.74, (k) => (0.092 - 0.085 * k) * lado, 0.019, 0.012));
    }
    fitas.push(tira(0.7, 0.8, () => 0, 0.032, 0.018));
  }

  for (const lado of [1, -1]) {
    const ombro = new Vector3(OMBRO[0], OMBRO[1], OMBRO[2] * lado);
    const mao = new Vector3(pega[0] - 0.02, pega[1] + 0.02, 0.125 * lado);
    const cotovelo = ombro
      .clone()
      .lerp(mao, 0.5)
      .add(new Vector3(0, -0.08, 0.05 * lado));
    mangas.push(membro(ombro, cotovelo, 0.05, simples), membro(cotovelo, mao, 0.04, simples));
    luvas.push(membro(mao, mao.clone().add(new Vector3(0.03, 0.02, 0)), 0.042, simples));
    if (kart) {
      // Sem carroceria em volta, as pernas aparecem.
      const joelho = new Vector3(pega[0] + 0.02, pega[1] - 0.2, 0.2 * lado);
      const pe = new Vector3(pega[0] + 0.4, 0.13 - altura, 0.17 * lado);
      macacao.push(
        membro([quadril[0], quadril[1], 0.1 * lado], joelho, 0.07, simples),
        membro(joelho, pe, 0.05, simples),
      );
      botas.push(membro(pe, pe.clone().add(new Vector3(0.05, 0.08, 0)), 0.04, simples));
    }
  }

  return {
    macacao: juntar(macacao),
    escuro: juntar(escuro),
    fitas: fitas.length ? juntar(fitas) : null,
    mangas: juntar(mangas),
    luvas: juntar(luvas),
    botas: botas.length ? juntar(botas) : null,
  };
}

/** A forma muda só com o lugar da cabeça e do volante: os dois carros da equipe usam a mesma. */
const prontas = new Map<string, FormasDoCorpo>();

export function sentarPiloto({
  cabeca: [x, y, z],
  categoria,
  capacete,
  roupa,
  volante,
  simples = false,
}: QuemSenta): Group {
  const grupo = new Group();
  grupo.name = 'piloto';
  const macacao = tecido(roupa.macacao);
  Object.assign(grupo.userData, { macacao, luva: LUVA });

  const pega: Tres = volante ? [volante[0] - x, volante[1] - y, volante[2] - z] : [0.47, -0.27, 0];
  const kart = categoria === 'KART';
  const chave = [y, ...pega, kart, simples].map((n) => (typeof n === 'number' ? n.toFixed(3) : n));
  let formas = prontas.get(chave.join());
  if (!formas) {
    formas = formasDoCorpo(y, pega, kart, simples);
    prontas.set(chave.join(), formas);
  }

  const corpo = new Group();
  corpo.name = 'corpo';
  corpo.position.set(x, y, z);
  const vestir = (nome: string, forma: BufferGeometry | null, material: Material) => {
    if (!forma) return [];
    const malha = new Mesh(forma, material);
    malha.name = nome;
    return [malha];
  };
  corpo.add(
    ...vestir('tronco', formas.macacao, macacao),
    ...vestir('cintos', formas.escuro, ESCURO),
    ...vestir('fitas', formas.fitas, tecido(roupa.detalhe)),
    ...vestir('botas', formas.botas, LUVA),
  );
  for (const lado of [1, -1]) {
    const ombro = new Object3D();
    ombro.name = lado > 0 ? 'ombroD' : 'ombroE';
    ombro.position.set(OMBRO[0], OMBRO[1], OMBRO[2] * lado);
    corpo.add(ombro);
  }
  const bracos = new Group();
  bracos.name = 'bracos';
  bracos.add(...vestir('mangas', formas.mangas, macacao), ...vestir('luvas', formas.luvas, LUVA));
  corpo.add(bracos);

  const cabeca = montarCapacete(capacete.chave, capacete.desenho, simples);
  cabeca.name = 'cabeca';
  cabeca.position.set(x, y, z);
  grupo.add(corpo, cabeca);
  // Formas e materiais são os mesmos em todos os carros: não são liberados com um deles.
  grupo.traverse((objeto) => {
    objeto.userData.compartilhado = true;
  });
  return grupo;
}
