import type { DecalqueDTO } from '@drs/contracts';
import {
  doOutroLado,
  type Linha,
  naCaixa,
  projetar as caixaDo,
  type Vetor,
} from '../garagem/projecao';

/**
 * A conta de pegar, girar e aumentar um adesivo com o dedo ou o ponteiro. Só
 * números: quem sabe onde o carro está na tela é o palco 3D.
 */

export interface NaTela {
  x: number;
  y: number;
}

/** Os limites do contrato (decalqueSchema). */
const TAMANHO = { menor: 0.08, maior: 2 };
/** Perto de um ângulo reto, o giro gruda nele. */
const IMA = 5;
/** O dedo é maior que o adesivo pequeno: a folga em volta dele, em partes do desenho. */
const FOLGA = 0.08;

export function limitarTamanho(tamanho: number) {
  return Math.round(Math.min(TAMANHO.maior, Math.max(TAMANHO.menor, tamanho)) * 1000) / 1000;
}

/** O giro em graus, de −180 a 180, grudando em 0, ±90 e 180. */
export function limitarGiro(giro: number) {
  const volta = ((((giro + 180) % 360) + 360) % 360) - 180;
  const reto = Math.round(volta / 90) * 90;
  const limpo = Math.abs(volta - reto) <= IMA ? reto : Math.round(volta);
  return limpo === 0 ? 0 : limpo;
}

/** O adesivo como a pessoa o vê: do lado em que está, ou repetido no outro. */
export interface Copia {
  indice: number;
  camada: DecalqueDTO;
}

function copiasDe(camada: DecalqueDTO) {
  return camada.espelhado ? [camada, doOutroLado(camada)] : [camada];
}

const ponto = (a: Vetor, b: Vetor) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** O adesivo de cima que está naquele ponto da carroceria, ou null. */
export function adesivoEm(
  camadas: readonly DecalqueDTO[],
  proporcaoDe: (arte: string) => number,
  toque: Pick<DecalqueDTO, 'ponto' | 'normal'>,
): Copia | null {
  for (let indice = camadas.length - 1; indice >= 0; indice -= 1) {
    const original = camadas[indice];
    if (!original) continue;
    for (const camada of copiasDe(original)) {
      if (ponto(camada.normal, toque.normal) < 0.3) continue;
      const [x, y, z] = naCaixa(caixaDo(camada, proporcaoDe(camada.arte)), toque.ponto);
      const limite = 0.5 + FOLGA;
      if (Math.abs(x) <= limite && Math.abs(y) <= limite && Math.abs(z) <= 0.5) {
        return { indice, camada };
      }
    }
  }
  return null;
}

/** O eixo com o comprimento da caixa (a linha guarda eixo ÷ medida). */
function lado(linha: Linha): Vetor {
  const quadrado = linha[0] ** 2 + linha[1] ** 2 + linha[2] ** 2;
  return [linha[0] / quadrado, linha[1] / quadrado, linha[2] / quadrado];
}

const CANTOS = [
  [-0.5, 0.5],
  [0.5, 0.5],
  [0.5, -0.5],
  [-0.5, -0.5],
] as const;

/** Os 4 cantos do adesivo no carro: alto à esquerda e segue no sentido do relógio. */
export function cantosDe(camada: DecalqueDTO, proporcao: number): Vetor[] {
  const { direita, cima } = caixaDo(camada, proporcao);
  const largura = lado(direita);
  const altura = lado(cima);
  const [x, y, z] = camada.ponto;
  return CANTOS.map(([a, b]) => [
    x + largura[0] * a + altura[0] * b,
    y + largura[1] * a + altura[1] * b,
    z + largura[2] * a + altura[2] * b,
  ]);
}

/** O tamanho do adesivo na tela: positivo de frente para a câmera, negativo de costas. */
export function areaNaTela(cantos: readonly NaTela[]) {
  // O y da tela cresce para baixo.
  return cantos.reduce((soma, atual, i) => {
    const proximo = cantos[(i + 1) % cantos.length] as NaTela;
    return soma + atual.x * proximo.y - proximo.x * atual.y;
  }, 0);
}

/** A cópia do adesivo mais virada para a câmera, com os cantos dela na tela. */
export function copiaNaTela(
  camada: DecalqueDTO,
  proporcao: number,
  projetar: (p: Vetor) => NaTela & { visivel: boolean },
) {
  let melhor: { camada: DecalqueDTO; cantos: NaTela[] } | null = null;
  let maior = 0;
  for (const copia of copiasDe(camada)) {
    const cantos = cantosDe(copia, proporcao).map(projetar);
    const area = areaNaTela(cantos);
    if (area > maior && cantos.every(({ visivel }) => visivel)) {
      melhor = { camada: copia, cantos };
      maior = area;
    }
  }
  return melhor;
}

const emGraus = (de: NaTela, ate: NaTela) =>
  (Math.atan2(ate.y - de.y, ate.x - de.x) * 180) / Math.PI;

/**
 * Tamanho e giro depois de levar um ponto da tela a outro em volta do centro
 * (o canto do adesivo, ou o segundo dedo em volta do primeiro).
 */
export function girarEAumentar(
  inicio: Pick<DecalqueDTO, 'tamanho' | 'giro'>,
  centro: { antes: NaTela; agora: NaTela },
  mao: { antes: NaTela; agora: NaTela },
) {
  const antes = Math.hypot(mao.antes.x - centro.antes.x, mao.antes.y - centro.antes.y);
  const agora = Math.hypot(mao.agora.x - centro.agora.x, mao.agora.y - centro.agora.y);
  const volta = emGraus(centro.agora, mao.agora) - emGraus(centro.antes, mao.antes);
  return {
    tamanho: limitarTamanho((inicio.tamanho * agora) / Math.max(1, antes)),
    // Na tela o ângulo cresce para o lado do relógio; no carro, para o outro.
    giro: limitarGiro(inicio.giro - volta),
  };
}
