// Os prédios dos boxes: uma garagem aberta por equipe, com o que se vê lá dentro. Só a forma:
// quem põe cada uma no lugar (e escolhe a cor e o nome) é arquibancadas.ts.
//
// O quadro da garagem: origem no chão, no meio da porta; x ao longo do pit lane, y para cima,
// z para FORA (o pit lane). O prédio ocupa z de -fundo a 0.
import type * as THREE from 'three';
import { Pecas } from './pecas';

export interface MedidaDaGaragem {
  largura: number;
  fundo: number;
  altura: number;
  /** Quantos carros (portas): a parede do meio só existe no fundo. */
  portas: number;
  /** Bancadas, telas, pneus e luzes de verdade; sem isto, só paredes, porta e luz. */
  cheia: boolean;
}

export interface FormaDaGaragem {
  /** O prédio, por fora. */
  fora: THREE.BufferGeometry;
  /** Paredes, piso e bancadas (claros: a luz da garagem é sempre acesa). */
  dentro: THREE.BufferGeometry;
  /** O que tem a cor da equipe (branco aqui; a cor vem de cada garagem). */
  equipe: THREE.BufferGeometry;
  /** Lâmpadas e telas. */
  luz: THREE.BufferGeometry;
}

/** Altura do vão da porta (m) e grossura das paredes. */
export const PORTA = 4;
const PAREDE = 0.3;
/** Mais rasa que isto é uma baia: sem bancada, para a equipe caber. */
const FUNDA = 6;
/** O piso fica este tanto acima do asfalto. */
export const PISO = 0.05;

export function formaDaGaragem(m: MedidaDaGaragem): FormaDaGaragem {
  const { largura: L, fundo: F, altura: A, portas, cheia } = m;
  const fora = new Pecas();
  const dentro = new Pecas();
  const equipe = new Pecas();
  const luz = new Pecas();
  const meia = L / 2;
  const atras = F > FUNDA ? PAREDE : 0.1;
  const vao = meia - PAREDE;
  const claro = '#c4c7cc';
  const escuro = '#24262b';

  // Por fora: duas paredes, o fundo, a testeira e a laje. O chão é o piso.
  for (const l of [1, -1])
    fora.caixa([PAREDE, A, F], [l * (meia - PAREDE / 2), A / 2, -F / 2], claro);
  fora.caixa([L, A, atras], [0, A / 2, -F + atras / 2], claro);
  fora.caixa([L, A - PORTA, PAREDE], [0, (A + PORTA) / 2, -PAREDE / 2], claro);
  fora.caixa([L, 0.25, F], [0, A - 0.12, -F / 2], '#8d9096');
  // A caixa da porta de enrolar e a moldura do vão.
  fora.caixa([vao * 2, 0.36, 0.3], [0, PORTA - 0.16, -0.42], '#5b5e66');
  for (const l of [1, -1]) fora.caixa([0.1, PORTA, 0.12], [l * vao, PORTA / 2, 0.03], escuro);
  // A cor da equipe: a faixa da testeira (onde vai o nome) e a linha da porta.
  const faixa = Math.min(1.3, (A - PORTA) * 0.55);
  equipe.caixa([L, faixa, 0.06], [0, PORTA + 0.35 + faixa / 2, 0.03], '#fff');

  // Por dentro.
  const f = F - atras;
  dentro.caixa([vao * 2, 0.04, f], [0, PISO - 0.02, -f / 2], '#74777d');
  dentro.caixa([vao * 2, 0.08, f - 0.4], [0, PORTA + 0.1, -f / 2 - 0.2], '#9a9da3');
  dentro.caixa([vao * 2, PORTA, 0.06], [0, PORTA / 2, -f + 0.03], '#8f939a');
  for (const l of [1, -1])
    dentro.caixa([0.05, PORTA, f - 0.4], [l * (vao - 0.03), PORTA / 2, -f / 2 - 0.2], '#a3a6ac');
  equipe.caixa([vao * 2, 0.7, 0.05], [0, PORTA - 0.62, -f + 0.08], '#fff');
  equipe.caixa([vao * 2, 0.012, 0.16], [0, PISO + 0.004, -0.5], '#fff');
  // As lâmpadas: duas réguas atravessadas por vaga funda, uma na rasa.
  const vaga = (vao * 2) / portas;
  const filas = F > FUNDA ? [-2.2, -5.4, -8.6] : [-F * 0.55];
  for (let p = 0; p < portas; p += 1) {
    const x = -vao + vaga * (p + 0.5);
    for (const z of filas) luz.caixa([vaga * 0.62, 0.04, 0.14], [x, PORTA + 0.03, z], '#fff');
  }
  if (!cheia) return juntar(fora, dentro, equipe, luz);

  for (let p = 0; p < portas; p += 1) {
    const x = -vao + vaga * (p + 0.5);
    // A bancada do fundo, com as gavetas na cor da equipe e as telas em cima.
    const banco = Math.min(vaga * 0.7, 5.4);
    if (F > FUNDA) {
      dentro.caixa([banco, 0.06, 0.62], [x, 1.02, -f + 0.4], escuro);
      equipe.caixa([banco - 0.1, 0.92, 0.5], [x, 0.53, -f + 0.36], '#e8e8e8');
    } else equipe.caixa([vaga, 0.9, 0.04], [x, 0.5, -f + 0.08], '#e8e8e8');
    const telas = Math.max(2, Math.floor(banco / 1.1));
    for (let k = 0; k < telas; k += 1) {
      const tx = x + (k - (telas - 1) / 2) * 1.02;
      dentro.caixa([0.94, 0.56, 0.05], [tx, 1.75, -f + 0.16], '#101114');
      luz.caixa([0.86, 0.48, 0.01], [tx, 1.75, -f + 0.19], k % 2 ? '#2f6f9f' : '#3c8f62');
      for (const [dy, larga] of [
        [0.12, 0.6],
        [0, 0.42],
        [-0.12, 0.52],
      ] as const)
        luz.caixa([larga, 0.025, 0.01], [tx - (0.7 - larga) / 2, 1.75 + dy, -f + 0.197], '#cfe6f2');
    }
    if (F <= FUNDA) continue;
    // No fundo: o carro reserva não aparece, só a marca dele no piso.
    equipe.caixa([2.2, 0.01, 0.08], [x, PISO + 0.004, -3], '#fff');
    for (const l of [1, -1])
      equipe.caixa([0.08, 0.01, 5.4], [x + l * 1.1, PISO + 0.004, -5.7], '#fff');
  }
  if (F > FUNDA) {
    // Encostados nas paredes: armários, e as pilhas de pneus nas capas de aquecer.
    for (const l of [1, -1]) {
      const x = l * (vao - 0.42);
      equipe.caixa([0.66, 1.05, 2.6], [x, 0.58, -8.4], '#f2f2f2');
      dentro.caixa([0.7, 0.05, 2.7], [x, 1.13, -8.4], escuro);
      dentro.caixa([0.5, 0.36, 0.5], [x, 1.33, -7.8], '#4a4d55');
      dentro.caixa([0.44, 0.24, 0.9], [x, 1.27, -8.9], '#7c808a');
      for (const z of [-2.6, -3.5, -4.4]) {
        for (let h = 0; h < 3; h += 1)
          dentro.tubo([x, 0.1 + h * 0.42, z], [x, 0.46 + h * 0.42, z], 0.37, '#17171a', 16);
        equipe.tubo([x, 0.5, z], [x, 0.94, z], 0.378, '#dcdcdc', 16);
        dentro.tubo([x, 1.3, z], [x, 1.31, z], 0.23, '#3b3d44', 14);
      }
    }
    if (portas > 1) dentro.caixa([0.12, PORTA, 3.4], [0, PORTA / 2, -f + 1.7], '#999ca3');
  } else {
    // A baia rasa dos boxes apertados: extintores e caixas nas pontas, o meio livre.
    for (const l of [1, -1]) {
      equipe.tubo(
        [l * (vao - 0.3), 0.06, -f + 0.3],
        [l * (vao - 0.3), 0.62, -f + 0.3],
        0.1,
        '#fff',
      );
      dentro.caixa([0.5, 0.5, 0.36], [l * (vao - 0.85), 0.3, -f + 0.3], '#4a4d55');
    }
  }
  return juntar(fora, dentro, equipe, luz);
}

const juntar = (fora: Pecas, dentro: Pecas, equipe: Pecas, luz: Pecas): FormaDaGaragem => ({
  fora: fora.juntar(),
  dentro: dentro.juntar(),
  equipe: equipe.juntar(),
  luz: luz.juntar(),
});

/** Preto ou branco: o nome da equipe tem de ser lido em cima da cor dela. */
export function corDoNome(c: THREE.Color) {
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b > 0.3 ? '#101114' : '#ffffff';
}
