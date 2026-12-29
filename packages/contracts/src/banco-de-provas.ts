import { TIPOS_DE_PISTA, type TipoDePista } from './ficha-da-peca.js';
import { CorridaAoVivo } from './corrida-ao-vivo.js';
import { paraLargada } from './corrida-largada.js';
import { type TamanhoDaCorrida, voltasDaCorrida } from './corrida-regras.js';
import { CIRCUITOS_DA_CORRIDA, type CircuitoDaCorrida } from './corrida.js';
import { carrosOficiais } from './corrida-da-garagem.js';
import {
  type AcertoDoCarro,
  type Atributo,
  atributosDoCarro,
  type IdDaCategoria,
  type Montagem,
  montagemPadrao,
  REGRAS_DAS_CATEGORIAS,
  regraDaEquipe,
} from './garagem.js';
import { gridDeReserva } from './grid-oficial.js';

/**
 * Banco de provas: roda muitas corridas (o mesmo motor do jogo, contra o grid
 * de reserva) para medir o que cada peça faz de verdade na pista: segundos por
 * volta em cada tipo de pista, quebra, desgaste do pneu e bateria. As
 * corridas de cada peça usam as mesmas sementes do carro padrão, então a
 * diferença é da peça, não da sorte.
 */

/** Pista de reta (Monza, Spa, Baku...), travada (Mônaco, Singapura...) ou mista. */
export function tipoDaPista(circuito: CircuitoDaCorrida): TipoDePista {
  if (circuito.pesos.reta >= 0.26) return 'reta';
  if (circuito.pesos.reta <= 0.16) return 'travada';
  return 'mista';
}

export interface CarroDeProva {
  /** A equipe da base (define o nível de tecnologia e o motor). */
  equipe: string;
  montagem: Montagem;
  /** Sem acerto, a equipe acerta sozinha (como no automático). */
  acerto?: AcertoDoCarro | undefined;
  /** Os atributos prontos (com as evoluções do inventário ou do god mode); sem eles, os da montagem. */
  atributos?: Record<Atributo, number> | undefined;
}

export interface OpcoesDaProva {
  circuitos: readonly CircuitoDaCorrida[];
  sementes: readonly number[];
  tamanho: TamanhoDaCorrida;
}

/** O que uma corrida do banco de provas mede do carro testado. */
export interface CorridaDeProva {
  circuito: string;
  tipo: TipoDePista;
  semente: number;
  voltas: number;
  /** Posição de chegada (1 = venceu). */
  posicao: number;
  abandonou: boolean;
  /** Integridade média das peças no fim, em % (motor v18; 100 nos antigos). */
  pecas?: number;
  /** Tempo total ao fim da corrida (null se abandonou). */
  tempo: number | null;
  /**
   * Ritmo: a mediana das voltas limpas (bandeira verde, sem box, depois da 1ª),
   * em s. Tira a sorte do tráfego, do box e dos incidentes. Null sem voltas limpas.
   */
  ritmo: number | null;
  /** Desgaste médio do pneu por volta (pontos de %). */
  desgaste: number;
  /** Bateria média na corrida (%). */
  bateria: number;
  /** Parte das voltas em clipping (bateria sem carga), de 0 a 1. */
  clipping: number;
}

/** A prova rápida dos testes: 6 pistas (2 de cada tipo), 6 sementes, corrida curta. */
export const PROVA_RAPIDA: OpcoesDaProva = {
  circuitos: ['monza', 'baku', 'interlagos', 'bahrain', 'monaco', 'hungaroring'].map(
    (id) => CIRCUITOS_DA_CORRIDA.find((c) => c.id === id) as CircuitoDaCorrida,
  ),
  sementes: [11, 23, 37, 41, 53, 67],
  tamanho: 'curta',
};

/** A prova completa do script: as 24 pistas, 8 sementes, corrida normal. */
export const PROVA_COMPLETA: OpcoesDaProva = {
  circuitos: CIRCUITOS_DA_CORRIDA,
  sementes: [11, 23, 37, 41, 53, 67, 79, 97],
  tamanho: 'normal',
};

/** Roda uma corrida com o carro testado (índice 0, piloto neutro) contra o grid de reserva. */
export function correrNaProva(
  carro: CarroDeProva,
  circuito: CircuitoDaCorrida,
  semente: number,
  tamanho: TamanhoDaCorrida,
): CorridaDeProva {
  const equipe = regraDaEquipe(carro.equipe);
  if (!equipe) throw new Error(`Equipe desconhecida: ${carro.equipe}`);
  const voltas = voltasDaCorrida(circuito.id, tamanho);
  const testado = paraLargada(
    {
      id: 'prova',
      nome: 'Prova',
      equipe: carro.equipe,
      atributos: carro.atributos ?? atributosDoCarro(equipe, carro.montagem),
      montagem: carro.montagem,
      estrategia: { pneus: 'medio-duro', motor: 'normal' },
      ...(carro.acerto ? { acerto: carro.acerto } : {}),
    },
    'medio',
    'normal',
  );
  const oficiais = carrosOficiais(gridDeReserva(), circuito, semente, 'seco', 1);
  const corrida = new CorridaAoVivo({
    semente,
    circuito,
    voltas,
    carros: [testado, ...oficiais],
    clima: 'seco',
    // O banco mede o ritmo do carro (motor por setores): o passo a passo de 0,1 s
    // da corrida em tempo real só muda o tráfego e custa ~12× mais (o banco não cabe no CI).
    tempoReal: false,
  });
  const historico = [corrida.largada(), ...corrida.terminar()];

  let gasto = 0;
  let andadas = 0;
  let bateria = 0;
  let clipping = 0;
  const limpas: number[] = [];
  for (let volta = 1; volta < historico.length; volta += 1) {
    const antes = historico[volta - 1]?.carros[0];
    const agora = historico[volta]?.carros[0];
    if (!antes || !agora || agora.tempo === null) continue;
    andadas += 1;
    if (agora.box === null) gasto += Math.max(0, agora.desgaste - antes.desgaste);
    bateria += agora.bateria;
    if (agora.clipping) clipping += 1;
    const verde = (historico[volta]?.bandeira ?? 'verde') === 'verde';
    // Volta limpa: sem box, sem bandeira e sem Overtake (mede a peça, não o boost).
    if (volta > 1 && verde && agora.box === null && !agora.boost && antes.tempo !== null) {
      limpas.push(agora.tempo - antes.tempo);
    }
  }
  limpas.sort((a, b) => a - b);
  const meio = Math.floor(limpas.length / 2);
  const ritmo = limpas.length
    ? limpas.length % 2
      ? (limpas[meio] as number)
      : ((limpas[meio - 1] as number) + (limpas[meio] as number)) / 2
    : null;
  const fim = historico.at(-1)?.carros[0]?.tempo ?? null;

  return {
    circuito: circuito.id,
    tipo: tipoDaPista(circuito),
    semente,
    voltas,
    posicao: corrida.chegada.indexOf(0) + 1,
    abandonou: fim === null,
    pecas: integridadeMedia(historico.at(-1)?.carros[0]?.pecas),
    tempo: fim,
    ritmo,
    desgaste: andadas ? gasto / andadas : 0,
    bateria: andadas ? bateria / andadas : 0,
    clipping: andadas ? clipping / andadas : 0,
  };
}

function integridadeMedia(pecas: Record<string, number> | undefined) {
  if (!pecas) return 100;
  const valores = Object.values(pecas);
  return valores.reduce((a, b) => a + b, 0) / (valores.length || 1);
}

export function provarCarro(carro: CarroDeProva, opcoes: OpcoesDaProva) {
  return opcoes.circuitos.flatMap((circuito) =>
    opcoes.sementes.map((semente) => correrNaProva(carro, circuito, semente, opcoes.tamanho)),
  );
}

/** A diferença de uma peça para o carro padrão (negativo em `segundos` = mais rápido). */
export interface EfeitoMedido {
  /** s/volta no ritmo de voltas limpas, por tipo de pista (média das corridas pareadas). */
  segundos: Record<TipoDePista, number>;
  /** Posições ganhas na média (positivo = chega mais na frente). */
  posicoes: number;
  /** Pontos de % de abandono (positivo = quebra mais). */
  quebra: number;
  /** Pontos de % de integridade das peças no fim (negativo = gasta mais peça). */
  pecas: number;
  /** Pontos de % de desgaste por volta (positivo = gasta mais pneu). */
  desgaste: number;
  /** Pontos de % de bateria média (positivo = sobra mais). */
  bateria: number;
  /** Pontos de % de voltas em clipping (positivo = mais clipping). */
  clipping: number;
}

const media = (valores: readonly number[]) =>
  valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : 0;

/** Compara duas listas de corridas feitas com as mesmas pistas e sementes. */
export function compararProvas(
  base: readonly CorridaDeProva[],
  peca: readonly CorridaDeProva[],
): EfeitoMedido {
  const pares = base.map((corrida, indice) => [corrida, peca[indice] as CorridaDeProva] as const);
  const segundos = Object.fromEntries(
    TIPOS_DE_PISTA.map((tipo) => [
      tipo,
      media(
        pares
          .filter(([a, b]) => a.tipo === tipo && a.ritmo !== null && b.ritmo !== null)
          .map(([a, b]) => (b.ritmo as number) - (a.ritmo as number)),
      ),
    ]),
  ) as Record<TipoDePista, number>;
  const diferenca = (campo: (c: CorridaDeProva) => number) =>
    media(pares.map(([a, b]) => campo(b) - campo(a)));

  return {
    segundos,
    posicoes: -diferenca((c) => c.posicao),
    quebra: diferenca((c) => (c.abandonou ? 100 : 0)),
    pecas: diferenca((c) => c.pecas ?? 100),
    desgaste: diferenca((c) => c.desgaste),
    bateria: diferenca((c) => c.bateria),
    clipping: diferenca((c) => c.clipping * 100),
  };
}

/**
 * Abaixo destes valores, a diferença não conta (ruído). Pneu e bateria têm
 * folga maior porque o carro mais rápido briga mais (DRS, modos do motor) e
 * gasta um pouco mais sem ser culpa da peça.
 */
export const LIMIARES_DA_PROVA = {
  segundos: 0.03,
  quebra: 1,
  pecas: 1,
  desgaste: 0.2,
  bateria: 3,
  clipping: 1,
} as const;

export type VeredictoDaPeca = 'ok' | 'dominante' | 'inutil';

/**
 * Inútil: não muda nada que dê para medir. Dominante: mais rápida em todo
 * tipo de pista sem piorar quebra, pneu nem bateria (não há por que não usar).
 */
export function veredicto(efeito: EfeitoMedido): VeredictoDaPeca {
  const l = LIMIARES_DA_PROVA;
  const tempos = TIPOS_DE_PISTA.map((tipo) => efeito.segundos[tipo]);
  const piora =
    efeito.quebra >= l.quebra ||
    efeito.pecas <= -l.pecas ||
    efeito.desgaste >= l.desgaste ||
    efeito.bateria <= -l.bateria ||
    efeito.clipping >= l.clipping;
  const mexe =
    tempos.some((s) => Math.abs(s) >= l.segundos) ||
    Math.abs(efeito.quebra) >= l.quebra ||
    Math.abs(efeito.pecas) >= l.pecas ||
    Math.abs(efeito.desgaste) >= l.desgaste ||
    Math.abs(efeito.bateria) >= l.bateria ||
    Math.abs(efeito.clipping) >= l.clipping;

  if (!mexe) return 'inutil';
  if (!piora && tempos.every((s) => s <= -l.segundos)) return 'dominante';
  return 'ok';
}

export interface LinhaDoBanco {
  categoria: IdDaCategoria;
  peca: string;
  efeito: EfeitoMedido;
  veredicto: VeredictoDaPeca;
}

/** Categorias que só mudam a aparência (o composto conta na corrida, não na garagem). */
const SO_ESTETICA: readonly IdDaCategoria[] = ['pneus'];

/**
 * Prova cada peça trocada sozinha no carro padrão da equipe (que pode usar
 * todas: Mercedes, nível 3 com motor próprio) e diz o veredicto de cada uma.
 */
export function bancoDeProvas(opcoes: OpcoesDaProva, equipe = 'mercedes'): LinhaDoBanco[] {
  const padrao = montagemPadrao();
  const base = provarCarro({ equipe, montagem: padrao }, opcoes);

  return REGRAS_DAS_CATEGORIAS.filter(({ id }) => !SO_ESTETICA.includes(id)).flatMap(
    ({ id: categoria, pecas }) =>
      pecas
        .filter((peca) => peca.id !== padrao[categoria])
        .map((peca) => {
          const montagem = { ...padrao, [categoria]: peca.id };
          const efeito = compararProvas(base, provarCarro({ equipe, montagem }, opcoes));
          return { categoria, peca: peca.id, efeito, veredicto: veredicto(efeito) };
        }),
  );
}

const sinal = (valor: number, casas = 2) =>
  `${valor > 0 ? '+' : valor < 0 ? '−' : ''}${Math.abs(valor).toFixed(casas)}`;

/** A tabela do banco de provas em Markdown (para o relatório do script). */
export function tabelaDoBanco(linhas: readonly LinhaDoBanco[]) {
  const cabecalho = [
    '| Peça | Reta s/v | Mista s/v | Travada s/v | Posições | Quebra pp | Pneu pp/v | Bateria pp | Clipping pp | Veredicto |',
    '|---|---|---|---|---|---|---|---|---|---|',
  ];
  return [
    ...cabecalho,
    ...linhas
      .map(({ categoria, peca, efeito: e, veredicto: v }) =>
        [
          `${categoria}/${peca}`,
          sinal(e.segundos.reta),
          sinal(e.segundos.mista),
          sinal(e.segundos.travada),
          sinal(e.posicoes, 1),
          sinal(e.quebra, 1),
          sinal(e.desgaste),
          sinal(e.bateria, 1),
          sinal(e.clipping, 1),
          v,
        ].join(' | '),
      )
      .map((linha) => `| ${linha} |`),
  ].join('\n');
}

/** Como um carro se sai contra o grid: posição média, vitórias, top 10 e abandonos (%). */
export interface Competitividade {
  equipe: string;
  posicao: number;
  vitoria: number;
  top10: number;
  abandono: number;
}

/** O carro padrão (sem peças) de cada equipe contra o grid de reserva. */
export function medirCompetitividade(
  equipes: readonly string[],
  opcoes: OpcoesDaProva,
): Competitividade[] {
  return equipes.map((equipe) => {
    const corridas = provarCarro({ equipe, montagem: montagemPadrao() }, opcoes);
    const parte = (filtro: (c: CorridaDeProva) => boolean) =>
      (corridas.filter(filtro).length / Math.max(1, corridas.length)) * 100;
    return {
      equipe,
      posicao: media(corridas.map((c) => c.posicao)),
      vitoria: parte((c) => c.posicao === 1 && !c.abandonou),
      top10: parte((c) => c.posicao <= 10 && !c.abandonou),
      abandono: parte((c) => c.abandonou),
    };
  });
}

/** A tabela da competitividade em Markdown. */
export function tabelaDaCompetitividade(linhas: readonly Competitividade[]) {
  return [
    '| Carro padrão | Posição média | Vitória % | Top 10 % | Abandono % |',
    '|---|---|---|---|---|',
    ...linhas.map(
      (l) =>
        `| ${l.equipe} | ${l.posicao.toFixed(1)} | ${l.vitoria.toFixed(0)} | ${l.top10.toFixed(0)} | ${l.abandono.toFixed(0)} |`,
    ),
  ].join('\n');
}
