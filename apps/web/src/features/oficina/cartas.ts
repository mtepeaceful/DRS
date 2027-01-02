import {
  type Atributo,
  type Bau,
  type ClasseDasPecas,
  type IdDaCategoria,
  type NivelDeGiro,
  type OrigemDaAbertura,
  type Raridade,
  type RegraDaPeca,
  atributoPrincipal,
  bonusDaEvolucao,
  bonusDaRaridade,
  ehSecreto,
} from '@drs/contracts';
import type { Idioma } from '../../shared/i18n/idioma';
import { categoria } from '../montagem/catalogo';
import { CATEGORIAS_EN, PECAS_EN } from '../montagem/catalogo.en';
import { enderecoDoLado } from '../garagem/arquivos';
import type { ModeloDoSite } from '../garagem/modelos';
import ARTES from './artes-das-pecas.json';
import FOTOS from './fotos-das-pecas.json';

/** O selo da carta: a raridade, ou "secreta" nos itens secretos. */
export type Selo = Raridade | 'secreta';

export function seloDe(id: string, raridade: Raridade): Selo {
  return ehSecreto(id) ? 'secreta' : raridade;
}

/** Nome, cor e estrelas de cada selo (a cor é a moldura da carta). */
export const NOMES_DAS_RARIDADES: Record<Idioma, Record<Selo, string>> = {
  pt: {
    comum: 'Comum',
    rara: 'Rara',
    epica: 'Épica',
    lendaria: 'Mítica',
    mitica: 'Lendária',
    secreta: 'Secreta',
  },
  en: {
    comum: 'Common',
    rara: 'Rare',
    epica: 'Epic',
    lendaria: 'Mythic',
    mitica: 'Legendary',
    secreta: 'Secret',
  },
};

export const CORES_DAS_RARIDADES: Record<Selo, string> = {
  comum: '#9aa5b1',
  rara: '#3d8bff',
  epica: '#b45cff',
  lendaria: '#ff3b3b',
  mitica: '#ffc22e',
  secreta: '#5ff2ff',
};

/** Estrelas de cada selo (0: a secreta mostra ???). */
export const ESTRELAS_DAS_RARIDADES: Record<Selo, number> = {
  comum: 1,
  rara: 3,
  epica: 4,
  lendaria: 5,
  mitica: 5,
  secreta: 0,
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

export const NOMES_DAS_CLASSES: Record<Idioma, Record<ClasseDasPecas, string>> = {
  pt: {
    aerodinamica: 'Aerodinâmica',
    motor: 'Motor',
    suspensao: 'Suspensão',
    cambio: 'Câmbio',
    freios: 'Freios',
    rodas: 'Rodas',
  },
  en: {
    aerodinamica: 'Aero',
    motor: 'Engine',
    suspensao: 'Suspension',
    cambio: 'Gearbox',
    freios: 'Brakes',
    rodas: 'Wheels',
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

/** A ilustração da peça na carta (public/cartas); sem uma, a foto dela no carro. */
export function arteDaPeca(modelo: ModeloDoSite, id: IdDaCategoria) {
  return (ARTES as readonly string[]).includes(id) ? `/cartas/${id}.webp` : fotoDaPeca(modelo, id);
}

/**
 * Os até três atributos da carta, os que ela soma primeiro. A raridade aumenta o
 * lado bom e o nível soma no atributo forte.
 */
export function atributosDaCarta(
  peca: RegraDaPeca,
  idioma: Idioma,
  raridade: Raridade = 'comum',
  nivel = 1,
) {
  const principal = atributoPrincipal(peca);
  const bonus = bonusDaRaridade(peca.efeito, raridade);
  return (Object.entries(peca.efeito) as [Atributo, number][])
    .map(([id, base]) => ({
      nome: nomeDoAtributo(id, idioma),
      valor: Math.round(base + (bonus[id] ?? 0) + (id === principal ? bonusDaEvolucao(nivel) : 0)),
    }))
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 3);
}
