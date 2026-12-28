import type { DecalqueDTO } from '@drs/contracts';

/**
 * A conta que cola um adesivo na carroceria sem usar a textura do modelo. O
 * adesivo é uma caixa encostada no carro: quem está dentro dela recebe o
 * desenho, visto de frente. Assim ele sai igual nos 11 carros, mesmo nos que
 * têm a textura espelhada ou reduzida a uma paleta. Só números, sem three.js.
 */

export type Vetor = readonly [number, number, number];
/** Uma linha da matriz: o eixo (x, y, z) e o deslocamento. */
export type Linha = readonly [number, number, number, number];

export interface Projecao {
  /** Levam um ponto do carro para a caixa, de −0,5 a 0,5 em cada eixo. */
  direita: Linha;
  cima: Linha;
  fora: Linha;
}

const ponto = (a: Vetor, b: Vetor) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const cruz = (a: Vetor, b: Vetor): Vetor => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

function unitario(v: Vetor): Vetor {
  const tamanho = Math.hypot(...v) || 1;
  return [v[0] / tamanho, v[1] / tamanho, v[2] / tamanho];
}

/** Acima disto a carroceria é "de cima", e o adesivo se lê da frente do carro. */
const DEITADO = 0.85;

/**
 * Até onde o adesivo entra na carroceria, em metros. Precisa acompanhar a
 * curva do sidepod sem atravessar o carro e aparecer na peça de trás.
 */
export function profundidade(tamanho: number) {
  return Math.min(0.5, 0.16 + tamanho * 0.3);
}

/** A caixa de um adesivo. `proporcao` é largura ÷ altura do desenho. */
export function projetar(
  decalque: Pick<DecalqueDTO, 'ponto' | 'normal' | 'tamanho' | 'giro'>,
  proporcao: number,
): Projecao {
  const fora = unitario(decalque.normal);
  const referencia: Vetor = Math.abs(fora[1]) > DEITADO ? [-1, 0, 0] : [0, 1, 0];
  const direita = unitario(cruz(referencia, fora));
  const cima = cruz(fora, direita);

  const angulo = (decalque.giro * Math.PI) / 180;
  const c = Math.cos(angulo);
  const s = Math.sin(angulo);
  const girada = direita.map((v, i) => v * c + (cima[i] ?? 0) * s) as unknown as Vetor;
  const paraCima = cima.map((v, i) => v * c - (direita[i] ?? 0) * s) as unknown as Vetor;

  const largura = proporcao >= 1 ? decalque.tamanho : decalque.tamanho * proporcao;
  const altura = proporcao >= 1 ? decalque.tamanho / proporcao : decalque.tamanho;
  const linha = (eixo: Vetor, medida: number): Linha => [
    eixo[0] / medida,
    eixo[1] / medida,
    eixo[2] / medida,
    -ponto(eixo, decalque.ponto) / medida,
  ];

  return {
    direita: linha(girada, largura),
    cima: linha(paraCima, altura),
    fora: linha(fora, profundidade(decalque.tamanho) * 2),
  };
}

/** O mesmo adesivo do outro lado do carro: inclina ao contrário, mas o texto se lê direito. */
export function doOutroLado<T extends Pick<DecalqueDTO, 'ponto' | 'normal' | 'tamanho' | 'giro'>>(
  decalque: T,
): T {
  const [x, y, z] = decalque.ponto;
  const [nx, ny, nz] = decalque.normal;
  return { ...decalque, ponto: [x, y, -z], normal: [nx, ny, -nz], giro: -decalque.giro };
}

/** Onde um ponto do carro cai na caixa. */
export function naCaixa({ direita, cima, fora }: Projecao, p: Vetor): Vetor {
  const em = (l: Linha) => l[0] * p[0] + l[1] * p[1] + l[2] * p[2] + l[3];
  return [em(direita), em(cima), em(fora)];
}
