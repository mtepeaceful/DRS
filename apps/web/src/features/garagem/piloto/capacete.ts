import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  SRGBColorSpace,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Capacete } from './capacetes';
import { FIM_DO_CASCO } from './desenho-do-capacete';
import { suave } from './escultura';

/**
 * O capacete em 3D, em metros, com o centro da cabeça na origem e a frente para
 * +x. A forma sai de uma conta só: o casco, a viseira e a borda usam a mesma
 * superfície, então nada atravessa nada.
 */
const [FRENTE, ALTO, LADO] = [0.142, 0.138, 0.126];
/** Onde o casco é cortado embaixo. */
const BASE = -0.118;

const sino = (x: number, largura: number) => Math.exp(-((x / largura) ** 2));

/** O ponto do casco: `teta` desce do alto da cabeça, `fi` gira da frente para a direita. */
function noCasco(teta: number, fi: number, folga = 0): [number, number, number] {
  const seno = Math.sin(teta);
  const [x, y, z] = [seno * Math.cos(fi), Math.cos(teta), seno * Math.sin(fi)];
  // Um pouco mais quadrado que um ovo, como um capacete de verdade.
  const n = 2.25;
  const r =
    ((Math.abs(x) / FRENTE) ** n + (Math.abs(y) / ALTO) ** n + (Math.abs(z) / LADO) ** n) **
    (-1 / n);
  const queixo = 0.034 * sino(fi, 0.75) * sino(teta - 2.02, 0.42);
  const nuca = 0.012 * sino(Math.abs(fi) - Math.PI, 0.9) * sino(teta - 1.5, 0.5);
  // O aerofólio de trás: sobe devagar pelo casco e termina seco.
  const atras = Math.abs(fi) - Math.PI;
  const aerofolio =
    0.013 * sino(atras, 0.62) * suave(0.55, 1.12, teta) * (1 - suave(1.12, 1.24, teta));
  // O lábio do queixo, que assenta o ar no carro.
  const labio = 0.006 * sino(fi, 0.9) * suave(2.1, 2.24, teta);
  const total = r + queixo + nuca + aerofolio + labio + folga;
  const altura = y * total;
  // A base é reta: o que passaria dela encosta nela.
  return [x * total, Math.max(BASE - folga, altura), z * total];
}

function juntar(partes: BufferGeometry[]) {
  const inteira = mergeGeometries(partes);
  for (const parte of partes) parte.dispose();
  return inteira;
}

function malha(
  colunas: number,
  linhas: number,
  ponto: (u: number, v: number) => [number, number, number],
) {
  const posicoes: number[] = [];
  const uvs: number[] = [];
  const faces: number[] = [];
  for (let j = 0; j <= linhas; j += 1)
    for (let i = 0; i <= colunas; i += 1) {
      posicoes.push(...ponto(i / colunas, j / linhas));
      uvs.push(i / colunas, 1 - j / linhas);
      if (i < colunas && j < linhas) {
        const a = j * (colunas + 1) + i;
        const b = a + colunas + 1;
        faces.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(posicoes, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

const MEIA_VISEIRA = 1.3;
/** A viseira entre o alto e a base dela; nas pontas ela afina e sobe um pouco. */
function naViseira(u: number, v: number, folga: number) {
  const fi = (1 - 2 * u) * MEIA_VISEIRA;
  const ponta = 1 - Math.sqrt(Math.max(0, 1 - Math.abs(1 - 2 * u) ** 5));
  const alto = 1.24 + 0.2 * ponta;
  const baixo = 1.8 - 0.22 * ponta;
  return noCasco(alto + (baixo - alto) * v, fi, folga);
}

function formas(simples: boolean) {
  const [colunas, linhas] = simples ? [28, 14] : [72, 40];
  const casco = malha(colunas, linhas, (u, v) =>
    noCasco(Math.max(1e-4, v * FIM_DO_CASCO), (0.5 - u) * Math.PI * 2),
  );
  // A emenda da nuca é um lugar só: a luz não pode marcar.
  const n = casco.getAttribute('normal');
  for (let j = 0; j <= linhas; j += 1) {
    const [a, b] = [j * (colunas + 1), j * (colunas + 1) + colunas];
    const [x, y] = [n.getX(a) + n.getX(b), n.getY(a) + n.getY(b)];
    const t = Math.hypot(x, y) || 1;
    n.setXYZ(a, x / t, y / t, 0);
    n.setXYZ(b, x / t, y / t, 0);
  }
  // No alto todos os cantos se encontram: a luz é a de um ponto só.
  for (let i = 0; i <= colunas; i += 1) n.setXYZ(i, 0, 1, 0);
  const [voltas, passos] = simples ? [6, 3] : [20, 10];
  /** Uma peça arredondada em cima do casco: some na borda e tem `alto` no meio. */
  const calombo = (teta: number, fi: number, meiaTeta: number, meiaFi: number, alto: number) =>
    malha(voltas, passos, (u, v) => {
      const [s, t] = [u * 2 - 1, v * 2 - 1];
      const cheio = Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 3)) * Math.sqrt(1 - Math.abs(t) ** 3);
      return noCasco(teta + t * meiaTeta, fi - s * meiaFi, -0.002 + (alto + 0.002) * cheio);
    });
  const lados = [1, -1];
  return {
    detalhes: juntar([
      // A borracha da borda de baixo.
      malha(simples ? 20 : 64, simples ? 2 : 6, (u, v) => {
        const a = v * Math.PI;
        const [x, y, z] = noCasco(FIM_DO_CASCO, (0.5 - u) * Math.PI * 2, 0);
        const fora = 1 + 0.035 * Math.sin(a);
        return [x * fora, y + 0.006 * Math.cos(a), z * fora];
      }),
      // As tomadas de ar do alto e do queixo.
      ...lados.map((lado) => calombo(0.62, 0.42 * lado, 0.13, 0.13, 0.005)),
      ...lados.map((lado) => calombo(2.02, 0.2 * lado, 0.055, 0.13, 0.0022)),
    ]),
    // Os parafusos da viseira.
    parafusos: juntar(lados.map((lado) => calombo(1.5, 1.36 * lado, 0.085, 0.085, 0.0075))),
    tarja: malha(simples ? 16 : 40, 2, (u, v) => naViseira(u, v * 0.27, 0.0048)),
    casco,
    viseira: malha(simples ? 16 : 40, simples ? 4 : 8, (u, v) => naViseira(u, v, 0.004)),
    // A moldura preta de borracha: a mesma forma, maior e por baixo.
    moldura: malha(simples ? 16 : 40, simples ? 2 : 4, (u, v) =>
      naViseira(0.5 + (u - 0.5) * 1.03, -0.09 + v * 1.18, 0.002),
    ),
  };
}

let deLonge: ReturnType<typeof formas> | null = null;
let dePerto: ReturnType<typeof formas> | null = null;

const BORRACHA = new MeshStandardMaterial({
  name: 'piloto_borracha',
  color: '#0c0d0f',
  roughness: 0.7,
});

const PARAFUSO = new MeshStandardMaterial({
  name: 'piloto_parafuso',
  color: '#8d9097',
  roughness: 0.35,
  metalness: 0.85,
});
const TARJA = new MeshStandardMaterial({ name: 'piloto_tarja', color: '#08090b', roughness: 0.4 });

const cascos = new Map<string, MeshStandardMaterial>();
const viseiras = new Map<string, MeshPhysicalMaterial>();

/** A pintura do casco numa tela, ou null sem canvas (testes). */
export function telaDoCapacete(capacete: Capacete, largura: number) {
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = largura / 2;
  const g = tela.getContext('2d');
  if (!g) return null;
  const folha = { g, l: tela.width, a: tela.height };
  capacete.desenhar(folha);
  // As duas entradas de ar do queixo e a borracha da borda.
  g.fillStyle = '#0c0d0f';
  for (const lado of [-1, 1])
    g.fillRect(
      (0.5 + lado * 0.028) * folha.l - folha.l * 0.016,
      folha.a * 0.835,
      folha.l * 0.032,
      folha.a * 0.022,
    );
  g.fillRect(0, folha.a * 0.978, folha.l, folha.a * 0.022);
  return tela;
}

function materialDoCasco(chave: string, capacete: Capacete, largura: number) {
  const id = `${chave}:${largura}`;
  let material = cascos.get(id);
  if (!material) {
    const tela = telaDoCapacete(capacete, largura);
    const mapa = tela && new CanvasTexture(tela);
    if (mapa) {
      mapa.colorSpace = SRGBColorSpace;
      mapa.anisotropy = 4;
    }
    material = new MeshPhysicalMaterial({
      name: 'piloto_casco',
      ...(mapa ? { map: mapa } : { color: capacete.cor }),
      roughness: capacete.metal ? 0.16 : 0.34,
      metalness: capacete.metal ? 0.95 : 0,
      clearcoat: largura > 512 ? 1 : 0,
      clearcoatRoughness: 0.08,
    });
    cascos.set(id, material);
  }
  return material;
}

function materialDaViseira(cor: string) {
  let material = viseiras.get(cor);
  if (!material) {
    material = new MeshPhysicalMaterial({
      name: 'piloto_viseira',
      color: cor,
      roughness: 0.05,
      metalness: 0.7,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      iridescence: 0.55,
      iridescenceIOR: 1.6,
    });
    viseiras.set(cor, material);
  }
  return material;
}

export function montarCapacete(chave: string, capacete: Capacete, simples = false) {
  const { casco, viseira, moldura, detalhes, parafusos, tarja } = simples
    ? (deLonge ??= formas(true))
    : (dePerto ??= formas(false));
  const grupo = new Group();
  grupo.name = 'capacete';
  grupo.add(
    new Mesh(casco, materialDoCasco(chave, capacete, simples ? 256 : 1024)),
    new Mesh(moldura, BORRACHA),
    new Mesh(detalhes, BORRACHA),
    new Mesh(parafusos, PARAFUSO),
    new Mesh(tarja, TARJA),
    new Mesh(viseira, materialDaViseira(capacete.viseira ?? '#0b0d12')),
  );
  return grupo;
}
