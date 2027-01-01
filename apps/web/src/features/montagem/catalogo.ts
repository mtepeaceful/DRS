import {
  type AcertoDoCarro,
  acertoDoCarroSchema,
  type Atributo,
  atributosDoCarro,
  bloqueioDaPeca,
  type DecalquesDTO,
  cosmeticoPorId,
  decalquesDeTexto,
  decalquesParaTexto,
  ehSuaPintura,
  type IdDaCategoria,
  type Montagem,
  montagemPadrao,
  montagemLivre,
  montagemValida as montagemValidaNasRegras,
  pecasDeLinksAntigos,
  REGRAS_DAS_CATEGORIAS,
  REGRAS_DAS_EQUIPES,
  type RegraDaEquipe,
  type RegraDaPeca,
  regraDaPeca,
  type Ajustes,
  ajustesDe,
  ATRIBUTOS_DO_CARRO,
  PREFIXO_DO_AJUSTE,
  suaPinturaDeTexto,
  nomeDaPinturaLimpo,
} from '@drs/contracts';
import type { Composto, VariacaoDeAsa, VariacaoDeAssoalho } from '../garagem/cena';
import type { Idioma } from '../../shared/i18n/idioma';
import { PINTURAS } from '../garagem/pinturas';
import { FABRICANTES_EN, PECAS_EN } from './catalogo.en';
import { APELIDOS_DO_TRIBUTO, TINTA_TRIBUTO, tintaPorId } from '../garagem/tintas';

export {
  type Ajustes,
  AJUSTES_MAXIMOS,
  type Atributo,
  atributosCrus,
  type IdDaCategoria,
  type Montagem,
  montagemAleatoria,
  montagemLivre,
  montagemMaxima,
  montagemPadrao,
  type Nivel,
  notaGeral,
} from '@drs/contracts';

export interface EquipeDaGaragem extends RegraDaEquipe {
  nome: string;
  cor: string;
  corSecundaria: string;
}

export interface Peca extends RegraDaPeca {
  nome: string;
  descricao: string;
  visual?: VariacaoDeAsa | VariacaoDeAssoalho | Composto;
}

export interface Categoria {
  id: IdDaCategoria;
  nome: string;
  pecas: readonly Peca[];
}

export const ATRIBUTOS: readonly { id: Atributo; nome: string }[] = (
  [
    ['reta', 'Velocidade de reta'],
    ['curva', 'Curvas'],
    ['tracao', 'Tração'],
    ['frenagem', 'Frenagem'],
    ['energia', 'Energia'],
    ['confiabilidade', 'Confiabilidade'],
  ] as const
).map(([id, nome]) => ({ id, nome }));

const NOMES_DAS_EQUIPES: Record<string, string> = {
  mclaren: 'McLaren',
  mercedes: 'Mercedes',
  ferrari: 'Ferrari',
  'red-bull-racing': 'Red Bull Racing',
  williams: 'Williams',
  'aston-martin': 'Aston Martin',
  'racing-bulls': 'Racing Bulls',
  alpine: 'Alpine',
  haas: 'Haas F1 Team',
  audi: 'Audi',
  cadillac: 'Cadillac',
};

export const EQUIPES: readonly EquipeDaGaragem[] = REGRAS_DAS_EQUIPES.map((regra) => ({
  ...regra,
  nome: NOMES_DAS_EQUIPES[regra.id] ?? regra.id,
  ...((PINTURAS as Record<string, { cor: string; corSecundaria: string }>)[regra.id] ?? {
    cor: '#888888',
    corSecundaria: '#ffffff',
  }),
}));

type TextoDaPeca = Pick<Peca, 'nome' | 'descricao' | 'visual'>;

/** Nome, descrição e visual 3D de cada peça; números e regras vêm de @drs/contracts. */
const TEXTOS_DAS_CATEGORIAS: Record<
  IdDaCategoria,
  { nome: string; pecas: Record<string, TextoDaPeca> }
> = {
  'asa-dianteira': {
    nome: 'Asa dianteira',
    pecas: {
      padrao: {
        nome: 'Padrão',
        descricao: 'O desenho do início da temporada, equilibrado.',
        visual: 'padrao',
      },
      carga: {
        nome: 'Alta carga',
        descricao: 'Dois elementos que seguram a frente nas curvas lentas.',
        visual: 'carga',
      },
      arrasto: {
        nome: 'Baixo arrasto',
        descricao: 'Mais fina, para as pistas de reta longa.',
        visual: 'arrasto',
      },
      evolucao: {
        nome: 'Evolução de três elementos',
        descricao: 'Mais carga quase sem perder velocidade. Pede túnel de vento de ponta.',
        visual: 'evolucao',
      },
    },
  },
  'asa-traseira': {
    nome: 'Asa traseira',
    pecas: {
      padrao: {
        nome: 'Padrão',
        descricao: 'Carga média, serve para quase todas as pistas.',
        visual: 'padrao',
      },
      arrasto: {
        nome: 'Baixa carga',
        descricao: 'Perfil raso para circuitos de alta velocidade.',
        visual: 'arrasto',
      },
      carga: {
        nome: 'Alta carga',
        descricao: 'Perfil fundo para pistas travadas e de rua.',
        visual: 'carga',
      },
      evolucao: {
        nome: 'Perfil duplo',
        descricao: 'Um segundo plano mais baixo ajuda o difusor a puxar o ar.',
        visual: 'evolucao',
      },
    },
  },
  assoalho: {
    nome: 'Assoalho',
    pecas: {
      padrao: {
        nome: 'Padrão',
        descricao: 'Canais por baixo do carro no desenho original.',
        visual: 'padrao',
      },
      canais: {
        nome: 'Canais revisados',
        descricao: 'Mais efeito solo com aletas extras na entrada do assoalho.',
        visual: 'canais',
      },
      borda: {
        nome: 'Borda esculpida',
        descricao: 'Sela o ar por baixo do carro, mas é sensível a zebras.',
        visual: 'borda',
      },
    },
  },
  laterais: {
    nome: 'Laterais',
    pecas: {
      padrao: { nome: 'Desenho da equipe', descricao: 'As entradas de ar do começo do ano.' },
      refrigeracao: {
        nome: 'Entradas de ar maiores',
        descricao: 'Motor e bateria mais frios nas pistas quentes, com um pouco mais de arrasto.',
      },
      rebaixo: {
        nome: 'Rebaixo largo',
        descricao:
          'Um canal fundo em cima da lateral leva ar limpo até a traseira, mas esquenta mais.',
      },
    },
  },
  'suspensao-dianteira': {
    nome: 'Suspensão dianteira',
    pecas: {
      padrao: { nome: 'Push-rod padrão', descricao: 'Fácil de acertar e de consertar.' },
      macia: { nome: 'Acerto macio', descricao: 'Passa melhor pelas zebras e pelas ondulações.' },
      'pull-rod': {
        nome: 'Pull-rod na frente',
        descricao: 'Braços mais baixos limpam o ar que vai para as laterais.',
      },
      'anti-mergulho': {
        nome: 'Geometria anti-mergulho',
        descricao: 'O carro mantém a altura na frenagem e o assoalho trabalha melhor.',
      },
    },
  },
  'suspensao-traseira': {
    nome: 'Suspensão traseira',
    pecas: {
      padrao: { nome: 'Push-rod padrão', descricao: 'O desenho de quase todo o grid.' },
      dura: {
        nome: 'Acerto duro',
        descricao: 'A traseira mexe menos nas curvas rápidas, mas patina na saída.',
      },
      'pull-rod': {
        nome: 'Pull-rod na traseira',
        descricao: 'Peso mais baixo e mais espaço para o ar chegar ao difusor.',
      },
    },
  },
  freios: {
    nome: 'Freios',
    pecas: {
      padrao: {
        nome: 'Discos de carbono padrão',
        descricao: 'Os freios homologados para a temporada.',
      },
      ventilados: {
        nome: 'Discos com mais ventilação',
        descricao: 'Mais furos e dutos maiores esfriam os freios, com um pouco mais de arrasto.',
      },
      pincas: {
        nome: 'Pinças de seis pistões leves',
        descricao: 'Freiam mais forte e mais tarde, mas gastam mais rápido.',
      },
      'brake-by-wire': {
        nome: 'Freio traseiro eletrônico refinado',
        descricao: 'Recupera mais energia para a bateria em cada frenagem.',
      },
    },
  },
  cambio: {
    nome: 'Câmbio',
    pecas: {
      padrao: {
        nome: 'Relações da temporada',
        descricao: 'As oito marchas escolhidas no começo do ano.',
      },
      curtas: {
        nome: 'Relações curtas',
        descricao: 'Sai mais forte das curvas lentas e chega ao limite antes nas retas.',
      },
      longas: {
        nome: 'Relações longas',
        descricao: 'Mais velocidade final, saídas de curva mais lentas.',
      },
      carbono: {
        nome: 'Carcaça de carbono',
        descricao: 'Mais leve e rígida, segura melhor a suspensão traseira. Cara de consertar.',
      },
    },
  },
  pneus: {
    nome: 'Pneus',
    pecas: {
      medio: {
        nome: 'Médio',
        descricao:
          'Faixa amarela. Só a cor no carro: o composto da corrida você escolhe na largada e no box.',
        visual: 'medio',
      },
      macio: {
        nome: 'Macio',
        descricao:
          'Faixa vermelha. Só a cor no carro: o composto da corrida você escolhe na largada e no box.',
        visual: 'macio',
      },
      duro: {
        nome: 'Duro',
        descricao:
          'Faixa branca quadriculada. Só a cor no carro: o composto da corrida você escolhe na largada e no box.',
        visual: 'duro',
      },
      intermediario: {
        nome: 'Intermediário',
        descricao:
          'Faixa verde, Cinturato. Só a cor no carro: o composto da corrida você escolhe na largada e no box.',
        visual: 'intermediario',
      },
      chuva: {
        nome: 'Chuva',
        descricao:
          'Faixa azul, Cinturato. Só a cor no carro: o composto da corrida você escolhe na largada e no box.',
        visual: 'chuva',
      },
    },
  },
  motor: {
    nome: 'Motor',
    pecas: {
      padrao: { nome: 'Especificação base', descricao: 'O motor homologado no começo do ano.' },
      durabilidade: {
        nome: 'Pacote de durabilidade',
        descricao: 'Menos potência, menos chance de quebrar.',
      },
      evolucao: {
        nome: 'Atualização de fábrica',
        descricao: 'Peças novas no motor, entregues primeiro à equipe que o fabrica.',
      },
    },
  },
  bateria: {
    nome: 'Bateria',
    pecas: {
      padrao: { nome: 'Bateria homologada', descricao: 'A metade elétrica da potência de 2026.' },
      recarga: {
        nome: 'Recarga rápida',
        descricao: 'Enche de novo mais depressa nas frenagens, mas esquenta.',
      },
      carga: {
        nome: 'Mais carga útil',
        descricao: 'Mais energia para o modo de ultrapassagem, com um pouco mais de peso.',
      },
    },
  },
  ecu: {
    nome: 'Eletrônica',
    pecas: {
      padrao: { nome: 'Mapa equilibrado', descricao: 'O software do motor no meio-termo.' },
      economico: {
        nome: 'Mapa econômico',
        descricao: 'Poupa motor e bateria, e perde velocidade nas retas.',
      },
      agressivo: {
        nome: 'Mapa de energia agressivo',
        descricao: 'Usa mais a bateria nas retas, com mais desgaste.',
      },
    },
  },
  altura: {
    nome: 'Altura do carro',
    pecas: {
      media: { nome: 'Média', descricao: 'A altura que serve para quase todas as pistas.' },
      baixa: {
        nome: 'Baixa',
        descricao: 'Mais efeito solo, mas o assoalho raspa e gasta a prancha.',
      },
      alta: { nome: 'Alta', descricao: 'Aguenta zebras e ondulações, com menos aderência.' },
    },
  },
  'balanco-de-freio': {
    nome: 'Balanço de freio',
    pecas: {
      equilibrado: { nome: 'Equilibrado', descricao: 'A força dividida como a equipe acerta.' },
      frente: {
        nome: 'Mais na frente',
        descricao: 'Freia mais estável, mas o carro custa a virar na entrada da curva.',
      },
      tras: {
        nome: 'Mais atrás',
        descricao: 'Recupera mais energia, com risco de travar a traseira.',
      },
    },
  },
  diferencial: {
    nome: 'Diferencial',
    pecas: {
      medio: { nome: 'Médio', descricao: 'O acerto de base.' },
      aberto: {
        nome: 'Mais aberto',
        descricao: 'O carro vira melhor no meio da curva e patina mais na saída.',
      },
      travado: {
        nome: 'Mais travado',
        descricao: 'Mais tração na saída, e o carro fica preguiçoso para virar.',
      },
    },
  },
  rodas: {
    nome: 'Rodas',
    pecas: {
      padrao: { nome: 'Rodas de série', descricao: 'As rodas iguais para todo o grid.' },
      leves: {
        nome: 'Rodas leves',
        descricao: 'Giram com menos esforço e o carro sai mais rápido das curvas.',
      },
      aquecimento: {
        nome: 'Rodas de aquecimento rápido',
        descricao: 'O pneu chega antes na temperatura certa e o carro freia melhor.',
      },
      rigidas: {
        nome: 'Rodas rígidas',
        descricao: 'O pneu fica mais apoiado no chão nas curvas rápidas.',
      },
    },
  },
};

export type IdDoGrupo = 'base' | 'pintura' | 'aerodinamica' | 'mecanica' | 'potencia' | 'acerto';

/** As abas da garagem e as categorias de peças de cada uma. */
export const GRUPOS: readonly { id: IdDoGrupo; categorias: readonly IdDaCategoria[] }[] = [
  { id: 'base', categorias: [] },
  { id: 'pintura', categorias: [] },
  { id: 'aerodinamica', categorias: ['asa-dianteira', 'asa-traseira', 'assoalho', 'laterais'] },
  {
    id: 'mecanica',
    categorias: ['suspensao-dianteira', 'suspensao-traseira', 'freios', 'cambio', 'rodas', 'pneus'],
  },
  { id: 'potencia', categorias: ['motor', 'bateria', 'ecu'] },
  { id: 'acerto', categorias: ['altura', 'balanco-de-freio', 'diferencial'] },
];

export const CATEGORIAS: readonly Categoria[] = REGRAS_DAS_CATEGORIAS.map(({ id, pecas }) => {
  const textos = TEXTOS_DAS_CATEGORIAS[id];

  return {
    id,
    nome: textos.nome,
    pecas: pecas.map((regra) => ({
      ...regra,
      ...(textos.pecas[regra.id] ?? { nome: regra.id, descricao: '' }),
    })),
  };
});

const CATEGORIA_POR_ID = new Map(CATEGORIAS.map((categoria) => [categoria.id, categoria]));

export function categoria(id: IdDaCategoria) {
  const encontrada = CATEGORIA_POR_ID.get(id);

  if (!encontrada) {
    throw new Error(`Categoria desconhecida: ${id}`);
  }

  return encontrada;
}

/** A peça escolhida na categoria, com nome e descrição. */
export function pecaDaMontagem(montagem: Montagem, id: IdDaCategoria): Peca {
  const regra = regraDaPeca(montagem, id);

  return categoria(id).pecas.find((peca) => peca.id === regra.id) ?? (regra as Peca);
}

export function equipePorId(id: string | null) {
  return EQUIPES.find((equipe) => equipe.id === id) ?? null;
}

export type Disponibilidade = { liberada: true } | { liberada: false; motivo: string };

function motivos(idioma: Idioma, equipe: EquipeDaGaragem) {
  return idioma === 'en'
    ? {
        motorProprio: `Only for engine builders. ${equipe.nome} uses a ${FABRICANTES_EN[equipe.motor.fabricante] ?? equipe.motor.fabricante} engine.`,
        tecnologia: (nivel: number) => `Beyond ${equipe.nome}’s technology (needs level ${nivel}).`,
      }
    : {
        motorProprio: `Só para quem fabrica o motor. A ${equipe.nome} usa motor ${equipe.motor.fabricante}.`,
        tecnologia: (nivel: number) =>
          `Fora da tecnologia da ${equipe.nome} (pede nível ${nivel}).`,
      };
}

export function disponibilidade(
  equipe: EquipeDaGaragem,
  peca: RegraDaPeca,
  idioma: Idioma = 'pt',
): Disponibilidade {
  const bloqueio = bloqueioDaPeca(equipe, peca);

  if (!bloqueio) {
    return { liberada: true };
  }

  const motivo = motivos(idioma, equipe);

  switch (bloqueio.tipo) {
    case 'motor-proprio':
      return { liberada: false, motivo: motivo.motorProprio };
    case 'tecnologia':
      return { liberada: false, motivo: motivo.tecnologia(bloqueio.nivel) };
  }
}

/** Os seis números do carro. Com `livre` (god mode), a base é a de ponta. */
export function atributos(
  equipe: EquipeDaGaragem,
  montagem: Montagem,
  livre = false,
  ajustes: Ajustes = {},
) {
  return atributosDoCarro(equipe, montagem, livre, ajustes);
}

/**
 * Lê a montagem do endereço e devolve só o que a equipe pode usar:
 * peça desconhecida ou bloqueada volta para a padrão.
 */
export function montagemValida(
  equipe: EquipeDaGaragem,
  pedida: Partial<Record<string, string>>,
  livre = false,
): Montagem {
  return livre ? montagemLivre(pedida) : montagemValidaNasRegras(equipe, pedida);
}

export function paraParametros(
  equipe: EquipeDaGaragem,
  montagem: Montagem,
  tinta: string | null = null,
  volante: string | null = null,
  ajustes: Ajustes = {},
  acerto: AcertoDoCarro | null = null,
  decalques: DecalquesDTO | null = null,
  capacete: string | null = null,
  nomeDaPintura: string | null = null,
) {
  const padrao = montagemPadrao();
  const parametros = new URLSearchParams({ equipe: equipe.id });

  if (acerto) {
    parametros.set('acerto', textoDoAcerto(acerto));
  }

  if (volante && volante !== equipe.id && equipePorId(volante)) {
    parametros.set('volante', volante);
  }

  if (tintaQueExiste(tinta)) {
    parametros.set('pintura', tinta ?? '');
    if (nomeDaPintura && ehSuaPintura(tinta)) parametros.set('nome-da-pintura', nomeDaPintura);
  }

  const adesivos = decalquesParaTexto(decalques);
  if (adesivos) {
    parametros.set('adesivos', adesivos);
  }

  if (capacete) {
    parametros.set('capacete', capacete);
  }

  for (const { id } of CATEGORIAS) {
    if (montagem[id] !== padrao[id]) {
      parametros.set(id, montagem[id]);
    }
  }

  // Os números postos à mão no god mode (ajuste-reta=100).
  for (const id of ATRIBUTOS_DO_CARRO) {
    const valor = ajustes[id];
    if (valor !== undefined) {
      parametros.set(`${PREFIXO_DO_AJUSTE}${id}`, String(valor));
    }
  }

  return parametros;
}

/** @param livre god mode: qualquer peça entra, sem olhar o nível. */
export function deParametros(
  parametros: URLSearchParams,
  livre = false,
  /** Carro de baú: qualquer peça entra, sem o bloqueio da equipe. */
  semBloqueio = false,
) {
  // O carro do Senna (?pintura=senna) vem com o carro dela, a McLaren.
  const pedidaDoTributo = APELIDOS_DO_TRIBUTO.has(parametros.get('pintura') ?? '');
  const equipe = equipePorId(pedidaDoTributo ? TINTA_TRIBUTO.equipe : parametros.get('equipe'));

  if (!equipe) {
    return null;
  }

  const pedida: Partial<Record<string, string>> = {};

  for (const id of [...CATEGORIAS.map((item) => item.id), 'suspensao']) {
    const valor = parametros.get(id);

    if (valor) {
      pedida[id] = valor;
    }
  }

  const capacete = parametros.get('capacete');
  const tinta = pedidaDoTributo ? TINTA_TRIBUTO.id : parametros.get('pintura');

  return {
    equipe,
    montagem: montagemValida(equipe, pecasDeLinksAntigos(pedida), livre || semBloqueio),
    tinta: tintaQueExiste(tinta) ? tinta : null,
    /** O nome que a pessoa deu para a "sua pintura" (null: ainda sem nome). */
    nomeDaPintura: ehSuaPintura(tinta)
      ? nomeDaPinturaLimpo(parametros.get('nome-da-pintura'))
      : null,
    volante: volanteDaEquipe(equipe, parametros.get('volante')),
    ajustes: livre ? ajustesDe(Object.fromEntries(parametros)) : {},
    acerto: acertoDeTexto(parametros.get('acerto')),
    decalques: decalquesDeTexto(parametros.get('adesivos')),
    /** O capacete dos baús (null: o do piloto do carro). */
    capacete: cosmeticoPorId(`capacete:${capacete}`) ? capacete : null,
  };
}

/** O acerto para a corrida no link da garagem: acerto=4-2-3 (asa, altura, suspensão). */
export function textoDoAcerto(acerto: AcertoDoCarro) {
  return `${acerto.asa}-${acerto.altura}-${acerto.suspensao}`;
}

/** Lê o acerto=4-2-3 do link (null quando falta ou não vale: os engenheiros acertam). */
function acertoDeTexto(texto: string | null): AcertoDoCarro | null {
  const [asa, altura, suspensao] = (texto ?? '').split('-').map(Number);
  const lido = acertoDoCarroSchema.safeParse({ asa, altura, suspensao });
  return lido.success ? lido.data : null;
}

/**
 * O volante de outra equipe posto no carro (?volante=ferrari), ou null para o
 * da própria equipe. É só visual: não mexe no desempenho.
 */
export function volanteDaEquipe(equipe: EquipeDaGaragem, volante: string | null) {
  return volante && volante !== equipe.id && equipePorId(volante) ? volante : null;
}

/** A pintura existe: especial ou "sua pintura". As duas servem em qualquer carro. */
function tintaQueExiste(tinta: string | null) {
  return ehSuaPintura(tinta) ? suaPinturaDeTexto(tinta) !== null : Boolean(tintaPorId(tinta));
}

/** O nome e a descrição da peça no idioma da tela. */
export function textoDaPeca(categoria: IdDaCategoria, peca: Peca, idioma: 'pt' | 'en') {
  const traduzida = idioma === 'en' ? PECAS_EN[`${categoria}:${peca.id}`] : undefined;

  return traduzida ?? { nome: peca.nome, descricao: peca.descricao };
}
