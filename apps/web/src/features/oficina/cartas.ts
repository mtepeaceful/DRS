import {
  type Atributo,
  bonusDaRaridade,
  type IdDaCategoria,
  type Raridade,
  type RegraDaPeca,
  regraDaPecaPorId,
} from '@drs/contracts';
import type { Idioma } from '../../shared/i18n/idioma';
import { ATRIBUTOS, categoria } from '../montagem/catalogo';
import { ATRIBUTOS_EN, CATEGORIAS_EN, PECAS_EN } from '../montagem/catalogo.en';

/** Nome e cor de cada raridade (a cor é a moldura da carta). */
export const NOMES_DAS_RARIDADES: Record<Idioma, Record<Raridade, string>> = {
  pt: { comum: 'Comum', rara: 'Rara', epica: 'Épica', lendaria: 'Lendária', mitica: 'Mítica' },
  en: { comum: 'Common', rara: 'Rare', epica: 'Epic', lendaria: 'Legendary', mitica: 'Mythic' },
};

export const CORES_DAS_RARIDADES: Record<Raridade, string> = {
  comum: '#9aa5b1',
  rara: '#3d8bff',
  epica: '#b45cff',
  lendaria: '#ff9f1c',
  mitica: '#ff2e63',
};

/** O grupo da peça, para o símbolo da carta. */
const SIMBOLOS: Partial<Record<IdDaCategoria, string>> = {
  'asa-dianteira': '◢',
  'asa-traseira': '◣',
  assoalho: '▭',
  laterais: '◫',
  'suspensao-dianteira': '⌇',
  'suspensao-traseira': '⌇',
  freios: '◎',
  cambio: '⚙',
  motor: '✦',
  bateria: 'ϟ',
  ecu: '⌬',
};

export function simboloDaCategoria(id: IdDaCategoria) {
  return SIMBOLOS[id] ?? '◆';
}

export function nomeDaCategoria(id: IdDaCategoria, idioma: Idioma) {
  return idioma === 'en' ? CATEGORIAS_EN[id] : categoria(id).nome;
}

export function nomeDaPeca(id: IdDaCategoria, peca: string, idioma: Idioma) {
  if (idioma === 'en') return PECAS_EN[`${id}:${peca}`]?.nome ?? peca;
  return categoria(id).pecas.find((item) => item.id === peca)?.nome ?? peca;
}

export function nomeDoAtributo(atributo: Atributo, idioma: Idioma) {
  return idioma === 'en'
    ? ATRIBUTOS_EN[atributo]
    : (ATRIBUTOS.find((item) => item.id === atributo)?.nome ?? atributo);
}

/** As linhas de efeito da carta: o valor da peça e o que a raridade soma. */
export function linhasDoEfeito(peca: RegraDaPeca, raridade: Raridade) {
  const bonus = bonusDaRaridade(peca.efeito, raridade);

  return (Object.entries(peca.efeito) as [Atributo, number][])
    .sort((a, b) => b[1] - a[1])
    .map(([atributo, valor]) => ({ atributo, valor, bonus: bonus[atributo] ?? 0 }));
}

/** A regra da peça pela chave `categoria:peça` do inventário. */
export function pecaDaChave(chave: string) {
  const [id, peca] = chave.split(':');
  return id && peca ? regraDaPecaPorId(id, peca) : null;
}
