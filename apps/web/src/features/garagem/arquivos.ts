import lista from './arquivos-dos-modelos.json';
import type { ModeloDoSite } from './modelos';

/**
 * Os endereços dos arquivos de cada carro. Os nomes levam um pedaço do hash
 * do conteúdo (feitos por scripts/preparar-modelos.mjs): o navegador guarda
 * /modelos sem prazo e um arquivo novo sempre tem outro nome.
 *
 * Fica fora de modelo.ts para as páginas usarem sem carregar o three.js.
 */
const ARQUIVOS: Record<ModeloDoSite, { completo: string; leve: string; lado: string }> = lista;

export type Detalhe = 'leve' | 'completo';

export function enderecoDoModelo(modelo: ModeloDoSite, detalhe: Detalhe) {
  return `/modelos/${modelo}/${ARQUIVOS[modelo][detalhe]}`;
}

/** A foto de lado do carro, para quem não tem 3D. */
export function enderecoDoLado(modelo: ModeloDoSite) {
  return `/modelos/${modelo}/${ARQUIVOS[modelo].lado}`;
}
