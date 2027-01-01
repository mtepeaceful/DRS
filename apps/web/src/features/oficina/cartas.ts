import type {
  Atributo,
  Bau,
  IdDaCategoria,
  IdDoComponente,
  NivelDeGiro,
  OrigemDaAbertura,
  Raridade,
} from '@drs/contracts';
import type { Idioma } from '../../shared/i18n/idioma';
import { categoria } from '../montagem/catalogo';
import { CATEGORIAS_EN, PECAS_EN } from '../montagem/catalogo.en';
import { enderecoDoLado } from '../garagem/arquivos';
import type { ModeloDoSite } from '../garagem/modelos';
import FOTOS from './fotos-das-pecas.json';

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

/** O nome curto de cada atributo na tela do jogo. */
const NOMES_DOS_ATRIBUTOS: Record<Idioma, Record<Atributo, string>> = {
  pt: {
    reta: 'Velocidade',
    tracao: 'Aceleração',
    curva: 'Curvas',
    frenagem: 'Frenagem',
    energia: 'Energia',
    confiabilidade: 'Resistência',
  },
  en: {
    reta: 'Speed',
    tracao: 'Acceleration',
    curva: 'Cornering',
    frenagem: 'Braking',
    energia: 'Energy',
    confiabilidade: 'Durability',
  },
};

export function nomeDoAtributo(atributo: Atributo, idioma: Idioma) {
  return NOMES_DOS_ATRIBUTOS[idioma][atributo];
}

/** As 6 partes do carro (as abas da garagem de peças). */
export const NOMES_DOS_COMPONENTES: Record<Idioma, Record<IdDoComponente, string>> = {
  pt: {
    'asa-dianteira': 'Asas',
    motor: 'Motor',
    cambio: 'Câmbio',
    suspensao: 'Suspensão',
    freios: 'Freios',
    pneus: 'Pneus',
  },
  en: {
    'asa-dianteira': 'Wings',
    motor: 'Engine',
    cambio: 'Gearbox',
    suspensao: 'Suspension',
    freios: 'Brakes',
    pneus: 'Tyres',
  },
};

export const NOMES_DOS_BAUS: Record<Idioma, Record<OrigemDaAbertura, string>> = {
  pt: {
    diario: 'Baú grátis',
    comum: 'Baú comum',
    ouro: 'Baú de ouro',
    lendario: 'Baú lendário',
    diamante: 'Baú diamante',
    patrocinador: 'Baú do Patrocinador',
    guardado: 'Baú guardado',
    'giro-normal': 'Giro normal',
    'giro-ouro': 'Giro de ouro',
    'giro-diamante': 'Giro diamante',
  },
  en: {
    diario: 'Free crate',
    comum: 'Common crate',
    ouro: 'Gold crate',
    lendario: 'Legendary crate',
    diamante: 'Diamond crate',
    patrocinador: 'Sponsor crate',
    guardado: 'Stored crate',
    'giro-normal': 'Normal spin',
    'giro-ouro': 'Gold spin',
    'giro-diamante': 'Diamond spin',
  },
};

export const CORES_DOS_BAUS: Record<OrigemDaAbertura, string> = {
  diario: '#ff2a14',
  comum: '#9aa5b1',
  ouro: '#ffb01f',
  lendario: '#ff8a1f',
  diamante: '#6fe3ff',
  patrocinador: '#c5a35a',
  guardado: '#3d8bff',
  'giro-normal': '#8fb4d9',
  'giro-ouro': '#ffb01f',
  'giro-diamante': '#6fe3ff',
};

/** O desenho do baú de cada giro. */
export const BAU_DO_GIRO: Record<NivelDeGiro, Bau> = {
  normal: 'guardado',
  ouro: 'ouro',
  diamante: 'diamante',
};

export function desenhoDaOrigem(origem: OrigemDaAbertura): Bau {
  return origem.startsWith('giro-')
    ? BAU_DO_GIRO[origem.slice('giro-'.length) as NivelDeGiro]
    : (origem as Bau);
}

export function nomeDaCategoria(id: IdDaCategoria, idioma: Idioma) {
  return idioma === 'en' ? CATEGORIAS_EN[id] : categoria(id).nome;
}

export function nomeDaPeca(id: IdDaCategoria, peca: string, idioma: Idioma) {
  if (idioma === 'en') return PECAS_EN[`${id}:${peca}`]?.nome ?? peca;
  return categoria(id).pecas.find((item) => item.id === peca)?.nome ?? peca;
}

/** A foto da peça no carro (scripts/fotos-das-pecas.mjs); sem uma, o carro de lado. */
export function fotoDaPeca(modelo: ModeloDoSite, id: string) {
  const fotos: Partial<Record<string, Record<string, string>>> = FOTOS.carros;
  const foto = fotos[modelo]?.[id];
  return foto ? `/pecas/${foto}` : enderecoDoLado(modelo);
}

export const FUNDO_DA_GARAGEM = `/pecas/${FOTOS.fundo}`;
