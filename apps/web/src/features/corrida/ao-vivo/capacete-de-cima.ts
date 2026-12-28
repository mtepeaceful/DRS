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
  /** No kart, sem carroceria, o piloto inteiro aparece embaixo do capacete. */
  corpo: HTMLImageElement | null;
}

/** O quadrado da foto do piloto de kart, em metros. */
const LADO_DO_CORPO = 1.2;

const baixadas = new Map<string, HTMLImageElement>();

/** Uma imagem só para todos os carros (scripts/fotos-dos-itens.mjs), que baixa uma vez. */
function baixar(nome: string) {
  let imagem = baixadas.get(nome);
  if (!imagem) {
    imagem = new Image();
    imagem.decoding = 'async';
    imagem.src = `/itens/${nome}.webp`;
    baixadas.set(nome, imagem);
  }
  return imagem;
}
const pronta = (imagem: HTMLImageElement | null | undefined) =>
  Boolean(imagem?.complete && imagem.naturalWidth);

/** O mesmo capacete do 3D. A foto não diz os metros: as rodas dela, comparadas com a ficha, dizem. */
export function capaceteDeCima(
  quem: NoCarro,
  rodas: readonly CaixaDaRoda[],
): CapaceteDeCima | null {
  const k = folha.nomes.indexOf(capaceteNoCarro(quem).chave);
  const [frente, , tras] = rodas;
  if (typeof Image === 'undefined' || k < 0 || !frente || !tras) return null;
  const { categoria, rodas: eixos } = veiculoDoModelo(quem.modelo);
  const { dianteira, traseira } = eixos;
  const eixoDeTras = (tras[0] + tras[1]) / 2;
  const porMetro = ((frente[0] + frente[1]) / 2 - eixoDeTras) / (dianteira.x - traseira.x);
  return {
    folha: baixar('capacetes-de-cima'),
    x: (k % folha.colunas) * folha.lado,
    y: Math.floor(k / folha.colunas) * folha.lado,
    cabeca: eixoDeTras + (lugarDaCabeca(quem.modelo)[0] - traseira.x) * porMetro,
    tamanho: folha.metros * porMetro,
    corpo: categoria === 'KART' ? baixar('piloto-de-kart-de-cima') : null,
  };
}

/** Desenha o capacete com o carro centrado na origem e a frente para +x. */
export function desenharCapacete(
  contexto: CanvasRenderingContext2D,
  capacete: CapaceteDeCima | null | undefined,
  comprimento: number,
) {
  if (!capacete) return;
  const cabeca = (capacete.cabeca - 0.5) * comprimento;
  if (capacete.corpo && pronta(capacete.corpo)) {
    // O quadrado dele começa atrás das costas, com a cabeça a um quinto do começo.
    const inteiro = (capacete.tamanho / folha.metros) * comprimento * LADO_DO_CORPO;
    contexto.drawImage(capacete.corpo, cabeca - inteiro / 5, -inteiro / 2, inteiro, inteiro);
  }
  if (!pronta(capacete.folha)) return;
  const lado = capacete.tamanho * comprimento;
  contexto.drawImage(
    capacete.folha,
    capacete.x,
    capacete.y,
    folha.lado,
    folha.lado,
    cabeca - lado / 2,
    -lado / 2,
    lado,
    lado,
  );
}
