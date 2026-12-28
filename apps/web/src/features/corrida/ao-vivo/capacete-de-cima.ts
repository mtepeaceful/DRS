import folha from '../../garagem/piloto/capacetes-de-cima.json';
import { lugarDaCabeca } from '../../garagem/piloto/lugar';
import { capaceteNoCarro, type NoCarro } from '../../garagem/piloto/quem-pilota';
import { veiculoDoModelo } from '../../garagem/veiculos-do-site';
import type { CaixaDaRoda } from './veiculo2d';

/** O capacete de um carro no 2D: o quadrado dele na folha e o lugar no carro. */
export interface CapaceteDeCima {
  folha: HTMLImageElement;
  /** Canto do quadrado dele na folha, em pixels. */
  x: number;
  y: number;
  /** Onde fica a cabeça, de 0 (traseira) a 1 (bico). */
  cabeca: number;
  /** O lado do quadrado ÷ o comprimento do carro. */
  tamanho: number;
}

let imagem: HTMLImageElement | null = null;

/** A folha é uma só para todos os carros (scripts/fotos-dos-itens.mjs) e baixa uma vez. */
function aFolha() {
  if (!imagem) {
    imagem = new Image();
    imagem.decoding = 'async';
    imagem.src = '/itens/capacetes-de-cima.webp';
  }
  return imagem;
}

/** O mesmo capacete do 3D. A foto não diz os metros: as rodas dela, comparadas com a ficha, dizem. */
export function capaceteDeCima(
  quem: NoCarro,
  rodas: readonly CaixaDaRoda[],
): CapaceteDeCima | null {
  const k = folha.nomes.indexOf(capaceteNoCarro(quem).chave);
  const [frente, , tras] = rodas;
  if (typeof Image === 'undefined' || k < 0 || !frente || !tras) return null;
  const { dianteira, traseira } = veiculoDoModelo(quem.modelo).rodas;
  const eixoDeTras = (tras[0] + tras[1]) / 2;
  const porMetro = ((frente[0] + frente[1]) / 2 - eixoDeTras) / (dianteira.x - traseira.x);
  return {
    folha: aFolha(),
    x: (k % folha.colunas) * folha.lado,
    y: Math.floor(k / folha.colunas) * folha.lado,
    cabeca: eixoDeTras + (lugarDaCabeca(quem.modelo)[0] - traseira.x) * porMetro,
    tamanho: folha.metros * porMetro,
  };
}

/** Desenha o capacete com o carro centrado na origem e a frente para +x. */
export function desenharCapacete(
  contexto: CanvasRenderingContext2D,
  capacete: CapaceteDeCima | null | undefined,
  comprimento: number,
) {
  if (!capacete?.folha.complete || !capacete.folha.naturalWidth) return;
  const lado = capacete.tamanho * comprimento;
  contexto.drawImage(
    capacete.folha,
    capacete.x,
    capacete.y,
    folha.lado,
    folha.lado,
    (capacete.cabeca - 0.5) * comprimento - lado / 2,
    -lado / 2,
    lado,
    lado,
  );
}
