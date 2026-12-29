import { DADOS_DAS_DIVISOES, type DivisaoDaCarreira } from './divisoes.js';

/**
 * As categorias de veículo, da entrada ao topo. É o único lugar em que elas são
 * declaradas: veículos, coleção e corridas importam daqui.
 */
export const CATEGORIAS = ['KART', 'F4', 'F3', 'F2', 'F1'] as const;
export type Categoria = (typeof CATEGORIAS)[number];

/** As divisões da carreira e do ranking são gravadas em minúsculas ('kart', 'f4'...). */
export function divisaoDaCategoria(categoria: Categoria): DivisaoDaCarreira {
  return categoria.toLowerCase() as Lowercase<Categoria>;
}

export function categoriaDaDivisao(divisao: DivisaoDaCarreira): Categoria {
  return divisao.toUpperCase() as Uppercase<DivisaoDaCarreira>;
}

export function nomeDaCategoria(categoria: Categoria, idioma: 'pt' | 'en' = 'pt') {
  const { nome, nomeEmIngles } = DADOS_DAS_DIVISOES[divisaoDaCategoria(categoria)];
  return idioma === 'en' ? nomeEmIngles : nome;
}
