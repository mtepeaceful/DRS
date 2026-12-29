import {
  type DesenhoDaSuaPintura,
  ehSuaPintura,
  type SuaPintura,
  suaPinturaDeTexto,
} from '@drs/contracts';
import type { ModeloDaEquipe, ModeloDoSite } from './modelos';
import { type Camada, type Tinta, tintaPorId } from './tintas';

/**
 * Transforma a "sua pintura" (as cores do editor) numa pintura que o shader
 * de tinta.ts sabe aplicar, carro a carro. Cada modelo tem a pintura em
 * cores diferentes na textura: a tabela abaixo diz quais são a principal, a
 * secundária e a dos detalhes. Fica fora de tinta.ts para as páginas
 * usarem sem carregar o three.js.
 */

/** Uma parte da pintura no modelo: as cores exatas da textura, ou os cinzas. */
type Fonte = { cores: readonly string[] } | { cinza: 'claro' | 'escuro' };

interface PartesDoModelo {
  principal: Fonte;
  secundaria: Fonte;
  detalhes?: Fonte;
}

// Cores medidas nas texturas de pintura de cada carro (as mesmas usadas nas
// pinturas especiais). Haas e Cadillac têm a pintura desenhada em preto e
// branco fino: lá a troca é pelos cinzas, como nas especiais delas.
// Os carros de coleção têm dezenas de tons na textura e ficam fora da tabela.
const PARTES: Record<ModeloDaEquipe, PartesDoModelo> &
  Partial<Record<ModeloDoSite, PartesDoModelo>> = {
  r26: {
    principal: { cores: ['#c4c6ca'] },
    secundaria: { cores: ['#ec1d1f'] },
    detalhes: { cores: ['#181818'] },
  },
  w17: {
    // O preto cobre quase todo o carro; a prata fica só no bico e na lateral.
    principal: { cores: ['#000000'] },
    secundaria: { cores: ['#00a29b'] },
    detalhes: { cores: ['#849294'] },
  },
  mcl40: {
    principal: { cores: ['#ff6400'] },
    secundaria: { cores: ['#095164', '#222053'] },
    detalhes: { cores: ['#000000'] },
  },
  amr26: {
    principal: { cores: ['#016563'] },
    secundaria: { cores: ['#cde35a', '#6cc4e4'] },
    detalhes: { cores: ['#181818'] },
  },
  sf26: {
    principal: { cores: ['#ad0404'] },
    secundaria: { cores: ['#f8faf7'] },
    detalhes: { cores: ['#181818'] },
  },
  fw48: {
    principal: { cores: ['#2342e0'] },
    secundaria: { cores: ['#41b6e7'] },
    detalhes: { cores: ['#0c0d16'] },
  },
  a526: {
    principal: { cores: ['#0e4fa9'] },
    secundaria: { cores: ['#ff87bb'] },
    detalhes: { cores: ['#0a0c10'] },
  },
  vcarb03: {
    principal: { cores: ['#f3f5f9'] },
    secundaria: { cores: ['#1634cc'] },
    detalhes: { cores: ['#131215'] },
  },
  rb22: {
    principal: { cores: ['#010030'] },
    secundaria: { cores: ['#e61820'] },
    detalhes: { cores: ['#e6a600'] },
  },
  vf26: {
    principal: { cinza: 'escuro' },
    secundaria: { cores: ['#a90005'] },
    detalhes: { cinza: 'claro' },
  },
  mac26: {
    principal: { cinza: 'escuro' },
    secundaria: { cinza: 'claro' },
  },
  kart: {
    principal: { cores: ['#e6e8eb'] },
    secundaria: { cores: ['#3a3f47'] },
  },
  lotus98t: {
    principal: { cores: ['#101010', '#232622'] },
    secundaria: { cores: ['#ae9048'] },
  },
  mp45: {
    principal: { cores: ['#e1e1e1'] },
    secundaria: { cores: ['#e42709'] },
    detalhes: { cores: ['#0d0d0d'] },
  },
  fw16: {
    principal: { cores: ['#001992'] },
    secundaria: { cores: ['#ffffff'] },
    detalhes: { cores: ['#9c8843'] },
  },
};

/** Quais partes cada carro deixa trocar (Cadillac, kart e Lotus não têm a dos detalhes). */
export function partesDoModelo(modelo: ModeloDoSite) {
  return { detalhes: Boolean(PARTES[modelo]?.detalhes ?? CORES_DA_COLECAO[modelo]) };
}

/** A cor principal e a segunda dos carros de coleção: o desenho deles no 2D. */
const CORES_DA_COLECAO: Partial<Record<ModeloDoSite, readonly [string, string]>> = {
  mp44: ['#e9e9e9', '#d3202f'],
  a523: ['#2440d8', '#ea5fae'],
  amr23: ['#00594f', '#cedc00'],
  rb19: ['#1b2145', '#d8233a'],
  mcl39: ['#ff8000', '#121212'],
  mcl35m: ['#ff8000', '#2f5fc4'],
  sf90: ['#dc1414', '#151515'],
  rb9: ['#1d1c48', '#c81f35'],
  f138: ['#cc1420', '#f4f4f4'],
  w04: ['#9da1a4', '#00a19b'],
  'mp4-28': ['#a4a7ab', '#e3202a'],
  e21: ['#141414', '#b8955a'],
  fw35: ['#1a2142', '#f2f2f2'],
  vjm06: ['#f3f3f3', '#f0682a'],
  c32: ['#3b3b3f', '#d9302c'],
  str8: ['#1a2038', '#c9232d'],
  ct03: ['#0d4a27', '#f0c62c'],
  mr02: ['#e2262e', '#151515'],
};

/** As cores de fábrica do modelo, para o desenho do 2D (null se a pintura é por cinzas). */
export function coresDeFabrica(modelo: ModeloDoSite) {
  const daColecao = CORES_DA_COLECAO[modelo];
  if (daColecao) return { primaria: daColecao[0], secundaria: daColecao[1] };
  const partes = PARTES[modelo];
  if (!partes) return null;
  const { principal, secundaria } = partes;
  const [primaria] = 'cores' in principal ? principal.cores : [];
  const [segunda] = 'cores' in secundaria ? secundaria.cores : [];
  return primaria && segunda ? { primaria, secundaria: segunda } : null;
}

/** O desenho escolhido, espalhado pelo carro todo na cor pedida. */
function camadasDo(desenho: DesenhoDaSuaPintura | null, cor: string): Camada[] {
  const transparente = '#00000000';
  switch (desenho) {
    case null:
      return [];
    case 'listras':
      return [
        {
          tipo: 'listras',
          cores: [cor, transparente, transparente],
          largura: 0.06,
          angulo: -22,
          area: { x: [-2.3, 1.9] },
        },
      ];
    case 'faixa':
      return [
        { tipo: 'faixa', cor, vista: 'lado', area: { x: [-2.4, 2.2], y: [0.24, 0.44] } },
        { tipo: 'faixa', cor, vista: 'cima', area: { x: [-2.6, 2.6], z: [-0.12, 0.12] } },
      ];
    case 'xadrez':
      return [
        { tipo: 'xadrez', cores: [cor, transparente], tamanho: 0.1, area: { x: [-2.4, -0.4] } },
      ];
    case 'estrelas':
      return [{ tipo: 'estrelas', cor, quantidade: 34, tamanho: 0.07, area: { x: [-2.3, 2.0] } }];
    case 'ondas':
      return [
        {
          tipo: 'ondas',
          cores: [cor],
          quantidade: 16,
          grossura: 0.016,
          area: { x: [-2.2, 1.6], y: [0.12, 0.95] },
        },
      ];
    case 'hexagonos':
      return [
        {
          tipo: 'hexagonos',
          cores: [cor],
          tamanho: 0.1,
          preenchidos: 0.35,
          area: { x: [-2.3, 0.6] },
        },
      ];
    case 'estilhacos':
      return [
        {
          tipo: 'estilhacos',
          cores: [cor],
          densidade: 24,
          tamanho: [0.04, 0.12],
          area: { x: [-2.3, 1.8] },
        },
      ];
    case 'circuito':
      return [{ tipo: 'circuito', cores: [cor], densidade: 220 }];
  }
}

/** A "sua pintura" pronta para o carro de um modelo. */
export function tintaDaSuaPintura(
  codigo: string,
  modelo: ModeloDoSite,
  pintura: SuaPintura | null = suaPinturaDeTexto(codigo),
): Tinta | undefined {
  if (!pintura) {
    return undefined;
  }

  // Os carros de coleção não têm as cores exatas na tabela: vão pelo tom.
  const partes = PARTES[modelo];
  const daColecao = CORES_DA_COLECAO[modelo];
  const escolhidas: [Fonte | undefined, string][] = [
    [partes?.principal, pintura.principal],
    [partes?.secundaria, pintura.secundaria],
    [partes?.detalhes, pintura.detalhes],
  ];
  const cores: [string, string][] = [];
  let claro: string | undefined;
  let escuro: string | undefined;

  for (const [fonte, cor] of escolhidas) {
    if (!fonte) continue;
    if ('cores' in fonte) {
      cores.push(...fonte.cores.map((de): [string, string] => [de, cor]));
    } else if (fonte.cinza === 'claro') {
      claro = cor;
    } else {
      escuro = cor;
    }
  }

  return {
    // O id leva o código e o modelo: os materiais pintados ficam guardados
    // por id, e o mesmo código pinta cada carro de um jeito.
    id: `${codigo}@${modelo}`,
    equipe: '*',
    modelo,
    nome: { pt: 'Sua pintura', en: 'Your livery' },
    corrida: { pt: 'Garagem DRS', en: 'DRS garage' },
    data: '2026-12-10',
    historia: {
      pt: 'Pintura montada no editor da garagem.',
      en: 'Livery built in the garage editor.',
    },
    cores,
    ...(daColecao
      ? {
          guardaEscuro: true,
          tons: { de: daColecao, para: [pintura.principal, pintura.secundaria, pintura.detalhes] },
        }
      : {}),
    carbono: partes?.detalhes ? pintura.detalhes : pintura.principal,
    ...(claro || escuro ? { cinzas: [escuro ?? '#050505', claro ?? '#f6f6f6'] as const } : {}),
    ...(pintura.logos ? { logos: pintura.logos } : {}),
    ...(pintura.acabamento === 'padrao' ? {} : { acabamento: pintura.acabamento }),
    desenho: camadasDo(pintura.desenho, pintura.corDoDesenho),
    acento: pintura.principal,
    amostra: [pintura.principal, pintura.secundaria],
  };
}

/**
 * A mesma pintura num carro que não é o dela: a cor principal no carro todo,
 * com o desenho, as asas, as rodas e o brilho da original. Não depende da
 * textura do modelo, então o prêmio serve em qualquer carro.
 */
function tintaEmOutroCarro(tinta: Tinta, modelo: ModeloDoSite): Tinta {
  const { id, equipe, nome, corrida, data, historia, acento, amostra } = tinta;
  const lisa = tinta.lisa ?? amostra[0] ?? acento;
  return {
    id: `${id}@${modelo}`,
    equipe,
    modelo,
    nome,
    corrida,
    data,
    historia,
    cores: [],
    lisa,
    carbono: lisa,
    adaptada: true,
    ...(CORES_DA_COLECAO[modelo] ? { guardaEscuro: true } : {}),
    ...(tinta.asas ? { asas: tinta.asas } : {}),
    ...(tinta.rodas ? { rodas: tinta.rodas } : {}),
    ...(tinta.acabamento ? { acabamento: tinta.acabamento } : {}),
    ...(tinta.desenho ? { desenho: tinta.desenho } : {}),
    acento,
    amostra,
  };
}

/** A pintura que vai num carro: especial (deste carro ou não) ou "sua pintura". */
export function tintaDoCarro(id: string | null | undefined, modelo: ModeloDoSite) {
  if (ehSuaPintura(id)) {
    return tintaDaSuaPintura(id, modelo);
  }
  const tinta = tintaPorId(id);
  return tinta && tinta.modelo !== modelo ? tintaEmOutroCarro(tinta, modelo) : tinta;
}

/** O ponto de partida do editor: as cores da equipe, sem desenho. */
export function suaPinturaInicial(cor: string, corSecundaria: string): SuaPintura {
  return {
    principal: cor,
    secundaria: corSecundaria,
    detalhes: '#111114',
    logos: null,
    acabamento: 'padrao',
    desenho: null,
    corDoDesenho: '#ffffff',
  };
}
