import { decalquesSchema } from './decalques.js';
import { textoDoCapaceteSchema } from './capacete.js';
import { textoDoKitSchema } from './kit.js';
import { nomeDaPinturaLimpo, pinturaGuardavel } from './sua-pintura.js';
import { z } from 'zod';

/**
 * Regras da garagem com peças, sem textos: o que cada peça custa, que nível
 * de tecnologia pede e o que muda nos números do carro. O site usa estas
 * regras para montar o carro, e a API vai usar as mesmas para conferir um
 * carro salvo no perfil ou levado a uma corrida.
 */

export type Nivel = 1 | 2 | 3;

export const ATRIBUTOS_DO_CARRO = [
  'reta',
  'curva',
  'tracao',
  'frenagem',
  'energia',
  'confiabilidade',
] as const;

export type Atributo = (typeof ATRIBUTOS_DO_CARRO)[number];

/** Peso de cada atributo na nota geral do carro (somam 1). */
export const PESOS_DA_NOTA: Record<Atributo, number> = {
  reta: 0.2,
  curva: 0.25,
  tracao: 0.15,
  frenagem: 0.15,
  energia: 0.1,
  confiabilidade: 0.15,
};

export const IDS_DAS_CATEGORIAS = [
  'asa-dianteira',
  'asa-traseira',
  'assoalho',
  'laterais',
  'suspensao-dianteira',
  'suspensao-traseira',
  'freios',
  'cambio',
  'pneus',
  'motor',
  'bateria',
  'ecu',
  'altura',
  'balanco-de-freio',
  'diferencial',
  'rodas',
] as const;

export type IdDaCategoria = (typeof IDS_DAS_CATEGORIAS)[number];

export type Montagem = Record<IdDaCategoria, string>;

export interface RegraDaEquipe {
  id: string;
  tecnologia: Nivel;
  motor: { proprio: boolean; fabricante: string };
}

export interface RegraDaPeca {
  id: string;
  nivel: Nivel;
  custo: number;
  efeito: Partial<Record<Atributo, number>>;
  apenasMotorProprio?: boolean;
}

export interface RegraDaCategoria {
  id: IdDaCategoria;
  pecas: readonly RegraDaPeca[];
}

/** Os anos que servem de base para um carro. Cada ano novo pede um modelo 3D por equipe. */
export const ANOS_DE_BASE = [2026] as const;
export type AnoDeBase = (typeof ANOS_DE_BASE)[number];
export const ANO_PADRAO: AnoDeBase = 2026;

export const TETO_DE_GASTOS = 15;

export const BASE_POR_NIVEL: Record<Nivel, number> = { 1: 68, 2: 70, 3: 73 };

/** Quantos carros cada pessoa pode guardar na garagem dela. */
export const LIMITE_DE_CARROS = 36;

export const REGRAS_DAS_EQUIPES: readonly RegraDaEquipe[] = [
  { id: 'mclaren', tecnologia: 3, motor: { proprio: false, fabricante: 'Mercedes' } },
  { id: 'mercedes', tecnologia: 3, motor: { proprio: true, fabricante: 'Mercedes' } },
  { id: 'ferrari', tecnologia: 3, motor: { proprio: true, fabricante: 'Ferrari' } },
  { id: 'red-bull-racing', tecnologia: 3, motor: { proprio: true, fabricante: 'Red Bull Ford' } },
  { id: 'williams', tecnologia: 2, motor: { proprio: false, fabricante: 'Mercedes' } },
  {
    id: 'aston-martin',
    tecnologia: 2,
    motor: { proprio: true, fabricante: 'Honda, em parceria de fábrica' },
  },
  { id: 'racing-bulls', tecnologia: 2, motor: { proprio: false, fabricante: 'Red Bull Ford' } },
  { id: 'alpine', tecnologia: 2, motor: { proprio: false, fabricante: 'Mercedes' } },
  { id: 'haas', tecnologia: 2, motor: { proprio: false, fabricante: 'Ferrari' } },
  { id: 'audi', tecnologia: 2, motor: { proprio: true, fabricante: 'Audi' } },
  { id: 'cadillac', tecnologia: 1, motor: { proprio: false, fabricante: 'Ferrari' } },
];

export const REGRAS_DAS_CATEGORIAS: readonly RegraDaCategoria[] = [
  {
    id: 'asa-dianteira',
    pecas: [
      { id: 'padrao', nivel: 1, custo: 0, efeito: {} },
      { id: 'carga', nivel: 1, custo: 2, efeito: { curva: 6, reta: -7 } },
      { id: 'arrasto', nivel: 2, custo: 3, efeito: { reta: 5, curva: -2 } },
      { id: 'evolucao', nivel: 3, custo: 5, efeito: { curva: 7, reta: 1, confiabilidade: -4 } },
    ],
  },
  {
    id: 'asa-traseira',
    pecas: [
      { id: 'padrao', nivel: 1, custo: 0, efeito: {} },
      { id: 'arrasto', nivel: 1, custo: 2, efeito: { reta: 7, curva: -5 } },
      { id: 'carga', nivel: 1, custo: 2, efeito: { curva: 7, reta: -6 } },
      { id: 'evolucao', nivel: 3, custo: 5, efeito: { curva: 5, reta: 3, confiabilidade: -4 } },
    ],
  },
  {
    id: 'assoalho',
    pecas: [
      { id: 'padrao', nivel: 1, custo: 0, efeito: {} },
      { id: 'canais', nivel: 2, custo: 3, efeito: { curva: 6, tracao: 2, energia: -6 } },
      { id: 'borda', nivel: 3, custo: 5, efeito: { curva: 8, confiabilidade: -5 } },
    ],
  },
  {
    id: 'laterais',
    pecas: [
      { id: 'padrao', nivel: 1, custo: 0, efeito: {} },
      { id: 'refrigeracao', nivel: 1, custo: 1, efeito: { confiabilidade: 6, reta: -3 } },
      { id: 'rebaixo', nivel: 2, custo: 3, efeito: { reta: 4, curva: 2, confiabilidade: -4 } },
    ],
  },
  {
    id: 'suspensao-dianteira',
    pecas: [
      { id: 'padrao', nivel: 1, custo: 0, efeito: {} },
      { id: 'macia', nivel: 1, custo: 1, efeito: { tracao: 4, curva: -2 } },
      { id: 'pull-rod', nivel: 2, custo: 3, efeito: { curva: 4, tracao: 1, confiabilidade: -4 } },
      {
        id: 'anti-mergulho',
        nivel: 3,
        custo: 4,
        efeito: { curva: 3, frenagem: 4, confiabilidade: -4 },
      },
    ],
  },
  {
    id: 'suspensao-traseira',
    pecas: [
      { id: 'padrao', nivel: 1, custo: 0, efeito: {} },
      { id: 'dura', nivel: 1, custo: 1, efeito: { curva: 5, tracao: -5 } },
      { id: 'pull-rod', nivel: 2, custo: 3, efeito: { tracao: 6, curva: 2, confiabilidade: -4 } },
    ],
  },
  {
    id: 'freios',
    pecas: [
      { id: 'padrao', nivel: 1, custo: 0, efeito: {} },
      { id: 'ventilados', nivel: 1, custo: 2, efeito: { confiabilidade: 10, reta: -2 } },
      { id: 'pincas', nivel: 2, custo: 3, efeito: { frenagem: 7, confiabilidade: -4 } },
      {
        id: 'brake-by-wire',
        nivel: 3,
        custo: 4,
        efeito: { frenagem: 5, energia: 3, confiabilidade: -4 },
      },
    ],
  },
  {
    id: 'cambio',
    pecas: [
      { id: 'padrao', nivel: 1, custo: 0, efeito: {} },
      { id: 'curtas', nivel: 1, custo: 1, efeito: { tracao: 5, reta: -4 } },
      { id: 'longas', nivel: 1, custo: 1, efeito: { reta: 5, tracao: -4 } },
      { id: 'carbono', nivel: 3, custo: 4, efeito: { curva: 3, tracao: 3, confiabilidade: -4 } },
    ],
  },
  {
    // Só a cor da faixa no carro: o composto de verdade é escolhido na
    // largada e no box da corrida, então aqui não muda número nenhum.
    id: 'pneus',
    pecas: [
      { id: 'medio', nivel: 1, custo: 0, efeito: {} },
      { id: 'macio', nivel: 1, custo: 0, efeito: {} },
      { id: 'duro', nivel: 1, custo: 0, efeito: {} },
      { id: 'intermediario', nivel: 1, custo: 0, efeito: {} },
      { id: 'chuva', nivel: 1, custo: 0, efeito: {} },
    ],
  },
  {
    id: 'motor',
    pecas: [
      { id: 'padrao', nivel: 1, custo: 0, efeito: {} },
      { id: 'durabilidade', nivel: 1, custo: 2, efeito: { confiabilidade: 8, reta: -2 } },
      {
        id: 'evolucao',
        nivel: 2,
        custo: 5,
        efeito: { reta: 8, confiabilidade: -4 },
        apenasMotorProprio: true,
      },
    ],
  },
  {
    id: 'bateria',
    pecas: [
      { id: 'padrao', nivel: 1, custo: 0, efeito: {} },
      { id: 'recarga', nivel: 1, custo: 2, efeito: { energia: 6, confiabilidade: -5 } },
      { id: 'carga', nivel: 2, custo: 3, efeito: { energia: 7, curva: -2 } },
    ],
  },
  {
    id: 'ecu',
    pecas: [
      { id: 'padrao', nivel: 1, custo: 0, efeito: {} },
      { id: 'economico', nivel: 1, custo: 0, efeito: { confiabilidade: 6, energia: 6, reta: -4 } },
      { id: 'agressivo', nivel: 2, custo: 3, efeito: { reta: 8, confiabilidade: -5 } },
    ],
  },
  {
    id: 'altura',
    pecas: [
      { id: 'media', nivel: 1, custo: 0, efeito: {} },
      { id: 'baixa', nivel: 1, custo: 0, efeito: { curva: 4, confiabilidade: -4 } },
      { id: 'alta', nivel: 1, custo: 0, efeito: { confiabilidade: 4, curva: -3 } },
    ],
  },
  {
    id: 'balanco-de-freio',
    pecas: [
      { id: 'equilibrado', nivel: 1, custo: 0, efeito: {} },
      { id: 'frente', nivel: 1, custo: 0, efeito: { frenagem: 3, curva: -2 } },
      { id: 'tras', nivel: 1, custo: 0, efeito: { energia: 6, frenagem: -5 } },
    ],
  },
  {
    id: 'diferencial',
    pecas: [
      { id: 'medio', nivel: 1, custo: 0, efeito: {} },
      { id: 'aberto', nivel: 1, custo: 0, efeito: { curva: 5, tracao: -4 } },
      { id: 'travado', nivel: 1, custo: 0, efeito: { tracao: 6, reta: 3, curva: -5 } },
    ],
  },
  {
    // As rodas e o acerto dos pneus. O composto continua sendo escolhido na corrida.
    id: 'rodas',
    pecas: [
      { id: 'padrao', nivel: 1, custo: 0, efeito: {} },
      { id: 'leves', nivel: 1, custo: 2, efeito: { tracao: 5, confiabilidade: -3 } },
      { id: 'aquecimento', nivel: 2, custo: 3, efeito: { frenagem: 5, tracao: 2, energia: -4 } },
      { id: 'rigidas', nivel: 3, custo: 4, efeito: { curva: 5, frenagem: 2, confiabilidade: -4 } },
    ],
  },
];

const EQUIPE_POR_ID = new Map(REGRAS_DAS_EQUIPES.map((equipe) => [equipe.id, equipe]));
const CATEGORIA_POR_ID = new Map(REGRAS_DAS_CATEGORIAS.map((item) => [item.id, item]));

export function regraDaEquipe(id: string | null | undefined) {
  return (id && EQUIPE_POR_ID.get(id)) || null;
}

export function regraDaCategoria(id: IdDaCategoria) {
  const encontrada = CATEGORIA_POR_ID.get(id);

  if (!encontrada) {
    throw new Error(`Categoria desconhecida: ${id}`);
  }

  return encontrada;
}

function pecaPadrao({ id, pecas }: RegraDaCategoria) {
  const [primeira] = pecas;

  if (!primeira) {
    throw new Error(`Categoria sem peças: ${id}`);
  }

  return primeira;
}

export function montagemPadrao(): Montagem {
  return Object.fromEntries(
    REGRAS_DAS_CATEGORIAS.map((item) => [item.id, pecaPadrao(item).id]),
  ) as Montagem;
}

export function regraDaPeca(montagem: Montagem, id: IdDaCategoria) {
  const categoria = regraDaCategoria(id);

  return categoria.pecas.find((peca) => peca.id === montagem[id]) ?? pecaPadrao(categoria);
}

export function orcamento(montagem: Montagem) {
  let gasto = 0;

  for (const { id } of REGRAS_DAS_CATEGORIAS) {
    gasto += regraDaPeca(montagem, id).custo;
  }

  return { teto: TETO_DE_GASTOS, gasto, sobra: TETO_DE_GASTOS - gasto };
}

/** Por que uma peça não entra no carro. O texto fica com quem mostra o motivo. */
export type Bloqueio =
  | { tipo: 'motor-proprio' }
  | { tipo: 'tecnologia'; nivel: Nivel }
  | { tipo: 'teto'; excesso: number };

export function bloqueioDaPeca(
  equipe: RegraDaEquipe,
  montagem: Montagem,
  idDaCategoria: IdDaCategoria,
  peca: RegraDaPeca,
): Bloqueio | null {
  if (peca.apenasMotorProprio && !equipe.motor.proprio) {
    return { tipo: 'motor-proprio' };
  }

  if (peca.nivel > equipe.tecnologia) {
    return { tipo: 'tecnologia', nivel: peca.nivel };
  }

  const comEstaPeca = orcamento({ ...montagem, [idDaCategoria]: peca.id });

  if (comEstaPeca.sobra < 0) {
    return { tipo: 'teto', excesso: -comEstaPeca.sobra };
  }

  return null;
}

/**
 * Devolve só o que a equipe pode usar: peça desconhecida, bloqueada ou que
 * estoura o teto volta para a padrão.
 */
export function montagemValida(equipe: RegraDaEquipe, pedida: Partial<Record<string, string>>) {
  const montagem = montagemPadrao();

  for (const { id, pecas } of REGRAS_DAS_CATEGORIAS) {
    const peca = pecas.find((candidata) => candidata.id === pedida[id]);

    if (peca && !bloqueioDaPeca(equipe, montagem, id, peca)) {
      montagem[id] = peca.id;
    }
  }

  return montagem;
}

/**
 * O god mode: qualquer peça que existe entra, sem olhar motor, nível nem
 * teto. Peça desconhecida volta para a padrão.
 */
export function montagemLivre(pedida: Partial<Record<string, string>>) {
  const montagem = montagemPadrao();

  for (const { id, pecas } of REGRAS_DAS_CATEGORIAS) {
    if (pecas.some((peca) => peca.id === pedida[id])) {
      montagem[id] = pedida[id] as string;
    }
  }

  return montagem;
}

/** Os números que o god mode pode pôr à mão, de 0 a 100, por cima das peças. */
export type Ajustes = Partial<Record<Atributo, number>>;

/** Como o ajuste viaja no link e no carro guardado: ajuste-reta=100. */
export const PREFIXO_DO_AJUSTE = 'ajuste-';

/** O carro máximo do god mode: tudo em 100, nota 100. */
export const AJUSTES_MAXIMOS: Ajustes = Object.fromEntries(
  ATRIBUTOS_DO_CARRO.map((id) => [id, 100]),
) as Ajustes;

/** Lê os ajustes de um link ou das peças de um carro guardado. */
export function ajustesDe(pedida: Partial<Record<string, string>>): Ajustes {
  const ajustes: Ajustes = {};

  for (const id of ATRIBUTOS_DO_CARRO) {
    const texto = pedida[`${PREFIXO_DO_AJUSTE}${id}`];
    const valor = texto === undefined ? NaN : Number(texto);

    if (texto !== '' && Number.isInteger(valor)) {
      ajustes[id] = Math.min(100, Math.max(0, valor));
    }
  }

  return ajustes;
}

/**
 * A base do god mode: o chassi do nível mais alto e motor de fábrica, seja
 * qual for a equipe. Sem isso o "sem nível" valia só para as peças, e um
 * carro do god mode numa equipe de nível 2 empatava com um carro comum de
 * equipe de ponta.
 */
const EQUIPE_LIVRE: RegraDaEquipe = {
  id: 'god-mode',
  tecnologia: 3,
  motor: { proprio: true, fabricante: '' },
};

/**
 * O carro com a maior nota possível no god mode (sem teto nem nível). Conta a
 * nota de verdade, com os atributos presos entre 0 e 100: ponto que passa de
 * 100 não vale nada, então às vezes a melhor peça é a que reforça outro atributo.
 */
export function montagemMaxima() {
  const montagem = montagemPadrao();
  const nota = (candidata: Montagem) => notaExata(atributosDoCarro(EQUIPE_LIVRE, candidata, true));
  const pontos = (peca: RegraDaPeca) =>
    Object.entries(peca.efeito).reduce(
      (soma, [atributo, delta]) => soma + delta * PESOS_DA_NOTA[atributo as Atributo],
      0,
    );

  // Começa pela melhor peça de cada categoria e depois troca uma ou duas
  // peças de cada vez enquanto a nota subir (trocar uma só empaca quando um
  // atributo já passou de 100).
  for (const { id, pecas } of REGRAS_DAS_CATEGORIAS) {
    montagem[id] = pecas.reduce((a, b) => (pontos(b) > pontos(a) ? b : a)).id;
  }

  return subir(montagem, nota, () => true);
}

/**
 * Troca uma ou duas peças de cada vez enquanto a avaliação subir, só por
 * montagens que `aceita` deixa (trocar uma só empaca quando um atributo já
 * passou de 100 ou o teto aperta).
 */
function subir(
  inicial: Montagem,
  avaliar: (montagem: Montagem) => number,
  aceita: (montagem: Montagem) => boolean,
) {
  const montagem = { ...inicial };
  let atual = avaliar(montagem);
  let melhorou = true;

  while (melhorou) {
    melhorou = false;
    for (const [i, primeira] of REGRAS_DAS_CATEGORIAS.entries()) {
      for (const segunda of REGRAS_DAS_CATEGORIAS.slice(i)) {
        for (const a of primeira.pecas) {
          for (const b of segunda.pecas) {
            const candidata = { ...montagem, [primeira.id]: a.id, [segunda.id]: b.id };
            const valor = avaliar(candidata);
            if (valor > atual + 1e-9 && aceita(candidata)) {
              Object.assign(montagem, candidata);
              atual = valor;
              melhorou = true;
            }
          }
        }
      }
    }
  }

  return montagem;
}

/** Os atalhos de acerto da garagem. */
export const ESTILOS_DE_ACERTO = ['nota', 'equilibrado', 'reta', 'curvas', 'confiavel'] as const;
export type EstiloDeAcerto = (typeof ESTILOS_DE_ACERTO)[number];

const PESOS_DO_ESTILO: Record<Exclude<EstiloDeAcerto, 'equilibrado'>, Record<Atributo, number>> = {
  nota: PESOS_DA_NOTA,
  reta: { reta: 0.45, curva: 0.05, tracao: 0.1, frenagem: 0.1, energia: 0.2, confiabilidade: 0.1 },
  curvas: {
    reta: 0.02,
    curva: 0.4,
    tracao: 0.3,
    frenagem: 0.15,
    energia: 0.03,
    confiabilidade: 0.1,
  },
  confiavel: {
    reta: 0.1,
    curva: 0.15,
    tracao: 0.1,
    frenagem: 0.1,
    energia: 0.1,
    confiabilidade: 0.45,
  },
};

/**
 * O acerto pronto de um estilo, dentro das regras da equipe (ou sem regra, no
 * god mode): melhor nota, equilibrado (o atributo mais fraco o mais alto
 * possível), pista rápida, pista travada ou à prova de quebra.
 */
export function montagemDoEstilo(equipe: RegraDaEquipe, estilo: EstiloDeAcerto, livre = false) {
  const valores = (montagem: Montagem) => atributosDoCarro(equipe, montagem, livre);
  const avaliar =
    estilo === 'equilibrado'
      ? (montagem: Montagem) => {
          const lista = Object.values(valores(montagem));
          return Math.min(...lista) + lista.reduce((a, b) => a + b, 0) / 1000;
        }
      : (montagem: Montagem) => {
          const atributos = valores(montagem);
          const pesos = PESOS_DO_ESTILO[estilo];
          return ATRIBUTOS_DO_CARRO.reduce((soma, id) => soma + atributos[id] * pesos[id], 0);
        };
  const aceita = livre
    ? () => true
    : (montagem: Montagem) =>
        REGRAS_DAS_CATEGORIAS.every(({ id }) => {
          const peca = regraDaPeca(montagem, id);
          const semEsta = { ...montagem, [id]: pecaPadrao(regraDaCategoria(id)).id };
          return !bloqueioDaPeca(equipe, semEsta, id, peca);
        });

  return subir(montagemPadrao(), avaliar, aceita);
}

/** Uma peça qualquer em cada categoria (god mode). */
export function montagemAleatoria(sortear: () => number = Math.random) {
  const montagem = montagemPadrao();

  for (const { id, pecas } of REGRAS_DAS_CATEGORIAS) {
    montagem[id] = (pecas[Math.floor(sortear() * pecas.length)] ?? pecas[0])?.id ?? montagem[id];
  }

  return montagem;
}

/**
 * Os atributos sem o limite de 0 a 100: o que o god mode mostra nos números
 * crus. Com `livre` (god mode), a tecnologia e o motor da equipe não contam.
 */
export function atributosCrus(
  equipe: RegraDaEquipe,
  montagem: Montagem,
  livre = false,
  ajustes: Ajustes = {},
) {
  const regra = livre ? EQUIPE_LIVRE : equipe;
  const base = BASE_POR_NIVEL[regra.tecnologia];
  const valores = Object.fromEntries(ATRIBUTOS_DO_CARRO.map((id) => [id, base])) as Record<
    Atributo,
    number
  >;

  if (regra.motor.proprio) {
    valores.confiabilidade += 3;
  }

  for (const { id } of REGRAS_DAS_CATEGORIAS) {
    for (const [atributo, delta] of Object.entries(regraDaPeca(montagem, id).efeito)) {
      valores[atributo as Atributo] += delta;
    }
  }

  // No god mode, o número posto à mão vale mais que as peças.
  if (livre) {
    Object.assign(valores, ajustes);
  }

  return valores;
}

/**
 * Peças de links antigos que mudaram de categoria: a suspensão virou
 * dianteira e traseira, e o mapa de energia foi do motor para a ECU.
 */
export function pecasDeLinksAntigos(pedida: Partial<Record<string, string>>) {
  const convertida: Partial<Record<string, string>> = { ...pedida };
  const suspensao = pedida['suspensao'];

  if (suspensao === 'pull-rod' && !convertida['suspensao-traseira']) {
    convertida['suspensao-traseira'] = 'pull-rod';
  } else if (suspensao && !convertida['suspensao-dianteira']) {
    convertida['suspensao-dianteira'] = suspensao;
  }

  if (pedida['motor'] === 'mapa') {
    delete convertida['motor'];
    convertida['ecu'] ??= 'agressivo';
  }

  return convertida;
}

/**
 * Retorno decrescente: acima de 85, cada ponto a mais vale metade. Empilhar
 * peças no mesmo atributo rende cada vez menos (a montagem que chegava a
 * curva 98 fica em ~91). O god mode não passa por aqui.
 */
export const INICIO_DO_RETORNO_DECRESCENTE = 85;

export function comRetornoDecrescente(valor: number) {
  const inicio = INICIO_DO_RETORNO_DECRESCENTE;
  return valor <= inicio ? valor : inicio + (valor - inicio) / 2;
}

/** O contrário de `comRetornoDecrescente`: o valor cru que deu este número. */
export function semRetornoDecrescente(valor: number) {
  const inicio = INICIO_DO_RETORNO_DECRESCENTE;
  return valor <= inicio ? valor : inicio + (valor - inicio) * 2;
}

export function atributosDoCarro(
  equipe: RegraDaEquipe,
  montagem: Montagem,
  livre = false,
  ajustes: Ajustes = {},
) {
  const valores = atributosCrus(equipe, montagem, livre, ajustes);

  for (const id of ATRIBUTOS_DO_CARRO) {
    const valor = livre ? valores[id] : comRetornoDecrescente(valores[id]);
    valores[id] = Math.min(100, Math.max(0, valor));
  }

  return valores;
}

/** A nota geral do carro, de 0 a 100: a média dos atributos pelos pesos. */
export function notaGeral(valores: Record<Atributo, number>) {
  return Math.round(notaExata(valores));
}

function notaExata(valores: Record<Atributo, number>) {
  return ATRIBUTOS_DO_CARRO.reduce((soma, id) => soma + valores[id] * PESOS_DA_NOTA[id], 0);
}

/**
 * O carro montado guardado pela pessoa (no navegador hoje, na conta dela
 * depois). A versão muda quando o formato mudar, para os carros antigos
 * poderem ser convertidos.
 */
/** O acerto do carro antes da corrida, de 1 a 5. */
export const acertoDoCarroSchema = z.object({
  /** 1 = asa baixa (reta), 5 = asa alta (curva). */
  asa: z.number().int().min(1).max(5),
  /** 1 = carro baixo (pista lisa), 5 = alto (zebras e ondulações). */
  altura: z.number().int().min(1).max(5),
  /** 1 = macia (tração, gasta menos pneu), 5 = dura (resposta, gasta mais). */
  suspensao: z.number().int().min(1).max(5),
});

export type AcertoDoCarro = z.infer<typeof acertoDoCarroSchema>;

export const ACERTO_NEUTRO: AcertoDoCarro = { asa: 3, altura: 3, suspensao: 3 };

export const carroMontadoSchema = z.object({
  versao: z.literal(1),
  nome: z.string().trim().min(1, { error: 'Dê um nome ao carro.' }).max(30),
  base: z.object({
    ano: z.literal(ANOS_DE_BASE),
    equipe: z.string().min(1).max(40),
  }),
  /** O carro da coleção (`carro:…`, em carros.ts). Sem ele, é o F1 de 2026 da equipe da base. */
  carro: z.string().max(60).optional(),
  pecas: z
    .record(z.string().max(40), z.string().max(40))
    .refine((pecas) => Object.keys(pecas).length <= 40, { error: 'Peças demais.' }),
  /** Uma pintura especial (id) ou "sua pintura" (código; veja sua-pintura.ts). */
  pintura: z.string().max(60).nullable().refine(pinturaGuardavel, { error: 'Pintura inválida.' }),
  /** O nome que a pessoa deu para a "sua pintura" (sem ele: "Sua pintura"). */
  nomeDaPintura: z
    .string()
    .max(60)
    .refine((nome) => nome === nomeDaPinturaLimpo(nome), { error: 'Nome de pintura inválido.' })
    .optional(),
  volante: z.string().max(40).nullable(),
  /** Os adesivos colados no carro (sem: só as marcas de fábrica). */
  decalques: decalquesSchema.optional(),
  /** As peças trocadas do veículo da coleção (veja kit.ts); só visual. */
  kit: textoDoKitSchema.optional(),
  /** O capacete ganho nos baús (sem ele: o do piloto do carro); só visual. */
  capacete: textoDoCapaceteSchema.optional(),
  /** Montado no god mode: qualquer peça, sem teto nem nível. Só o dono do god mode grava. */
  godMode: z.literal(true).optional(),
  /** O acerto para a corrida (asa, altura e suspensão), feito na aba Acerto da garagem. */
  acerto: acertoDoCarroSchema.optional(),
});

export type CarroMontadoDTO = z.infer<typeof carroMontadoSchema>;

/**
 * Confere um carro montado com as regras: equipe que existe, só peças que ela
 * pode usar e dentro do teto. Devolve os números do carro, ou null quando a
 * base não existe.
 */
export function fichaDoCarro(carro: CarroMontadoDTO) {
  const equipe = regraDaEquipe(carro.base.equipe);

  if (!equipe) {
    return null;
  }

  const montagem = carro.godMode ? montagemLivre(carro.pecas) : montagemValida(equipe, carro.pecas);
  const livre = carro.godMode === true;
  const atributos = atributosDoCarro(equipe, montagem, livre, livre ? ajustesDe(carro.pecas) : {});

  return { equipe, montagem, atributos, nota: notaGeral(atributos) };
}

/**
 * O carro respeita as regras como foi pedido: a base existe e nenhuma peça
 * precisou ser trocada pela padrão (bloqueada, desconhecida ou fora do teto).
 */
export function carroDentroDaRegra(carro: CarroMontadoDTO) {
  if (carro.godMode) {
    return false;
  }

  const ficha = fichaDoCarro(carro);

  return (
    ficha !== null &&
    Object.entries(carro.pecas).every(
      ([categoria, peca]) => (ficha.montagem as Record<string, string>)[categoria] === peca,
    )
  );
}

/**
 * O carro que corre por você em cada liga (a vaga da garagem). É separado do
 * exposto: quem está no Kart e expõe um carro lendário continua sendo sorteado
 * com o carro de corrida. As ligas são as CATEGORIAS de categorias.ts.
 */
export const escaladosSchema = z.partialRecord(
  z.enum(['KART', 'F4', 'F3', 'F2', 'F1']),
  z
    .number()
    .int()
    .min(0)
    .max(LIMITE_DE_CARROS - 1),
);

export type EscaladosDTO = z.infer<typeof escaladosSchema>;

/** As vagas da pessoa, qual carro fica exposto no perfil e qual corre em cada liga. */
export const garagemDoUsuarioSchema = z
  .object({
    // Aceita menos vagas: garagens guardadas quando o limite era 2 ou 12 continuam
    // valendo e são completadas com vagas livres (completarVagas).
    vagas: z.array(carroMontadoSchema.nullable()).min(1).max(LIMITE_DE_CARROS),
    exposto: z
      .number()
      .int()
      .min(0)
      .max(LIMITE_DE_CARROS - 1)
      .nullable(),
    escalados: escaladosSchema.optional(),
  })
  .refine(({ vagas, exposto }) => exposto === null || (vagas[exposto] ?? null) !== null, {
    error: 'O carro exposto precisa estar numa vaga.',
    path: ['exposto'],
  });

export type GaragemDoUsuarioDTO = z.infer<typeof garagemDoUsuarioSchema>;

export function garagemVazia(): GaragemDoUsuarioDTO {
  return { vagas: Array.from({ length: LIMITE_DE_CARROS }, () => null), exposto: null };
}

/**
 * A garagem com todas as vagas: as que faltam (garagem antiga, de 2 ou de 12) entram
 * livres. Quem estava escalado numa vaga que ficou livre sai da escalação.
 */
export function completarVagas(garagem: GaragemDoUsuarioDTO): GaragemDoUsuarioDTO {
  const { escalados, ...resto } = garagem;
  const vagas = Array.from(
    { length: LIMITE_DE_CARROS },
    (_, indice) => garagem.vagas[indice] ?? null,
  );
  const validos = Object.entries(escalados ?? {}).filter(([, vaga]) => vagas[vaga]);

  return {
    ...resto,
    vagas,
    ...(validos.length > 0 ? { escalados: Object.fromEntries(validos) as EscaladosDTO } : {}),
  };
}
