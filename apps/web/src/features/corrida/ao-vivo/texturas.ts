/**
 * As texturas da pista (asfalto com grão, grama com faixas de corte, brita com
 * pedrinhas), feitas uma vez de ruído e usadas como padrão de pintura. Ficam
 * dentro da imagem guardada do fundo: não custam nada a cada quadro.
 */

export type Textura = 'asfalto' | 'grama' | 'brita' | 'areia';

interface Receita {
  /** Lado do ladrilho (px). */
  lado: number;
  /** Força do grão (0 a 1). */
  forca: number;
  /** Faixas de corte da grama (largura em px), ou 0. */
  faixas: number;
  /** Quantos px do ladrilho cabem numa unidade do mundo. */
  densidade: number;
  /** Pedrinhas claras (brita). */
  pedras: boolean;
}

const RECEITAS: Record<Textura, Receita> = {
  asfalto: { lado: 96, forca: 0.16, faixas: 0, densidade: 4, pedras: false },
  grama: { lado: 128, forca: 0.07, faixas: 32, densidade: 2, pedras: false },
  brita: { lado: 64, forca: 0.3, faixas: 0, densidade: 3, pedras: true },
  areia: { lado: 96, forca: 0.12, faixas: 0, densidade: 3, pedras: false },
};

const GUARDADAS = new WeakMap<CanvasRenderingContext2D, Map<Textura, CanvasPattern | null>>();

function ladrilho(receita: Receita) {
  const tela = document.createElement('canvas');
  tela.width = receita.lado;
  tela.height = receita.lado;
  const pincel = tela.getContext('2d');
  if (!pincel) return null;
  const imagem = pincel.createImageData(receita.lado, receita.lado);
  let semente = 7;
  const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < receita.lado * receita.lado; i += 1) {
    const x = i % receita.lado;
    let v = sorte() - 0.5;
    if (receita.faixas) v += (Math.floor(x / receita.faixas) % 2 ? 0.5 : -0.5) * 0.35;
    if (receita.pedras && sorte() > 0.93) v = 0.9;
    const claro = v > 0;
    imagem.data[i * 4] = claro ? 255 : 0;
    imagem.data[i * 4 + 1] = claro ? 255 : 0;
    imagem.data[i * 4 + 2] = claro ? 255 : 0;
    imagem.data[i * 4 + 3] = Math.min(255, Math.abs(v) * 2 * receita.forca * 255);
  }
  pincel.putImageData(imagem, 0, 0);
  return tela;
}

/** O padrão da textura para este canvas (null fora do navegador). */
export function textura(contexto: CanvasRenderingContext2D, tipo: Textura) {
  if (typeof document === 'undefined' || typeof DOMMatrix === 'undefined') return null;
  let doContexto = GUARDADAS.get(contexto);
  if (!doContexto) {
    doContexto = new Map();
    GUARDADAS.set(contexto, doContexto);
  }
  if (doContexto.has(tipo)) return doContexto.get(tipo) ?? null;
  const receita = RECEITAS[tipo];
  const tela = ladrilho(receita);
  const padrao = tela ? contexto.createPattern(tela, 'repeat') : null;
  padrao?.setTransform(new DOMMatrix().scale(1 / receita.densidade));
  doContexto.set(tipo, padrao);
  return padrao;
}

/** Cobre o caminho com o grão da textura (por cima da cor que já está lá). */
export function texturizar(
  contexto: CanvasRenderingContext2D,
  tipo: Textura,
  pintar: (estilo: CanvasPattern) => void,
) {
  const padrao = textura(contexto, tipo);
  if (!padrao) return;
  pintar(padrao);
}
