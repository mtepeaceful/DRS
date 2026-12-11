import { z } from 'zod';
import { CIRCUITOS_DA_CORRIDA, circuitoDaCorrida } from './corrida.js';
import { type Atributo, ATRIBUTOS_DO_CARRO, PESOS_DA_NOTA, REGRAS_DAS_EQUIPES } from './garagem.js';

/**
 * O grid oficial da corrida da garagem: os 22 pilotos de verdade, cada um com
 * as notas dele, e o carro de cada equipe. As notas saem dos resultados da
 * temporada (Jolpica), calculados pela API; se os dados não vierem, vale a
 * reserva, que só sabe o nível de tecnologia de cada equipe.
 */

/** As notas de um piloto, de 0 a 100 (50 = um piloto médio do grid). */
export const notasDoPilotoSchema = z.object({
  /** Ritmo de volta: soma no ritmo do carro. */
  ritmo: z.number().int().min(0).max(100),
  /** Ultrapassar e defender: muda a diferença que precisa para passar. */
  ataque: z.number().int().min(0).max(100),
  /** Errar pouco (as batidas e rodadas usam esta nota). */
  consistencia: z.number().int().min(0).max(100),
  /** Ganhar posições na largada. */
  largada: z.number().int().min(0).max(100),
  /** Gastar menos pneu. */
  pneus: z.number().int().min(0).max(100),
});

export type NotasDoPiloto = z.infer<typeof notasDoPilotoSchema>;

export const NOTAS_NEUTRAS: NotasDoPiloto = {
  ritmo: 50,
  ataque: 50,
  consistencia: 50,
  largada: 50,
  pneus: 50,
};

/** O piloto que vai num carro da corrida. */
export const pilotoNaCorridaSchema = z.object({
  id: z.string().max(60),
  nome: z.string().max(60),
  sigla: z.string().max(3),
  numero: z.number().int().min(0).max(99),
  notas: notasDoPilotoSchema,
});

export type PilotoNaCorrida = z.infer<typeof pilotoNaCorridaSchema>;

export const pilotoDoGridSchema = pilotoNaCorridaSchema.extend({
  /** O id da equipe na garagem (ex.: red-bull-racing). */
  equipe: z.string(),
  /** Corridas que entraram na conta das notas. */
  corridas: z.number().int(),
});

export type PilotoDoGrid = z.infer<typeof pilotoDoGridSchema>;

export const equipeDoGridSchema = z.object({
  id: z.string(),
  /** Os atributos do carro oficial. */
  atributos: z.record(z.enum(ATRIBUTOS_DO_CARRO), z.number()),
  nota: z.number().int(),
  /** Nota dos mecânicos (0 a 100): tempo parado e chance de erro no box. */
  mecanicos: z.number().int().min(0).max(100),
  /** De onde saiu cada parte, para a página das notas. */
  origem: z.object({
    pontos: z.number().nullable(),
    abandonos: z.number().nullable(),
    /** Segundos a mais (ou a menos) que a média do grid no pit lane. */
    box: z.number().nullable(),
  }),
});

export type EquipeDoGrid = z.infer<typeof equipeDoGridSchema>;

export const gridOficialSchema = z.object({
  temporada: z.number().int(),
  /** `dados`: calculado dos resultados; `reserva`: só pelo nível das equipes. */
  fonte: z.enum(['dados', 'reserva']),
  rodadas: z.number().int(),
  equipes: z.array(equipeDoGridSchema),
  pilotos: z.array(pilotoDoGridSchema),
});

export type GridOficialDTO = z.infer<typeof gridOficialSchema>;

/** O `constructorId` da Jolpica para o id da equipe na garagem. */
const EQUIPE_DA_JOLPICA: Record<string, string> = {
  mclaren: 'mclaren',
  mercedes: 'mercedes',
  ferrari: 'ferrari',
  red_bull: 'red-bull-racing',
  williams: 'williams',
  aston_martin: 'aston-martin',
  rb: 'racing-bulls',
  racing_bulls: 'racing-bulls',
  alpine: 'alpine',
  haas: 'haas',
  sauber: 'audi',
  audi: 'audi',
  cadillac: 'cadillac',
};

/** O id da equipe na garagem a partir do id da Jolpica (ou null se não for do grid). */
export function equipeDaJolpica(constructorId: string) {
  return EQUIPE_DA_JOLPICA[constructorId] ?? null;
}

/** O grid de 2026 para a reserva: quem corre em cada equipe. */
const GRID_DE_2026: readonly Omit<PilotoDoGrid, 'notas' | 'corridas'>[] = [
  { id: 'norris', nome: 'Lando Norris', sigla: 'NOR', numero: 1, equipe: 'mclaren' },
  { id: 'piastri', nome: 'Oscar Piastri', sigla: 'PIA', numero: 81, equipe: 'mclaren' },
  { id: 'russell', nome: 'George Russell', sigla: 'RUS', numero: 63, equipe: 'mercedes' },
  {
    id: 'antonelli',
    nome: 'Andrea Kimi Antonelli',
    sigla: 'ANT',
    numero: 12,
    equipe: 'mercedes',
  },
  { id: 'leclerc', nome: 'Charles Leclerc', sigla: 'LEC', numero: 16, equipe: 'ferrari' },
  { id: 'hamilton', nome: 'Lewis Hamilton', sigla: 'HAM', numero: 44, equipe: 'ferrari' },
  {
    id: 'max_verstappen',
    nome: 'Max Verstappen',
    sigla: 'VER',
    numero: 3,
    equipe: 'red-bull-racing',
  },
  { id: 'hadjar', nome: 'Isack Hadjar', sigla: 'HAD', numero: 6, equipe: 'red-bull-racing' },
  { id: 'albon', nome: 'Alexander Albon', sigla: 'ALB', numero: 23, equipe: 'williams' },
  { id: 'sainz', nome: 'Carlos Sainz', sigla: 'SAI', numero: 55, equipe: 'williams' },
  { id: 'alonso', nome: 'Fernando Alonso', sigla: 'ALO', numero: 14, equipe: 'aston-martin' },
  { id: 'stroll', nome: 'Lance Stroll', sigla: 'STR', numero: 18, equipe: 'aston-martin' },
  { id: 'lawson', nome: 'Liam Lawson', sigla: 'LAW', numero: 30, equipe: 'racing-bulls' },
  { id: 'lindblad', nome: 'Arvid Lindblad', sigla: 'LIN', numero: 41, equipe: 'racing-bulls' },
  { id: 'gasly', nome: 'Pierre Gasly', sigla: 'GAS', numero: 10, equipe: 'alpine' },
  { id: 'colapinto', nome: 'Franco Colapinto', sigla: 'COL', numero: 43, equipe: 'alpine' },
  { id: 'ocon', nome: 'Esteban Ocon', sigla: 'OCO', numero: 31, equipe: 'haas' },
  { id: 'bearman', nome: 'Oliver Bearman', sigla: 'BEA', numero: 87, equipe: 'haas' },
  { id: 'hulkenberg', nome: 'Nico Hülkenberg', sigla: 'HUL', numero: 27, equipe: 'audi' },
  { id: 'bortoleto', nome: 'Gabriel Bortoleto', sigla: 'BOR', numero: 5, equipe: 'audi' },
  { id: 'perez', nome: 'Sergio Pérez', sigla: 'PER', numero: 11, equipe: 'cadillac' },
  { id: 'bottas', nome: 'Valtteri Bottas', sigla: 'BOT', numero: 77, equipe: 'cadillac' },
];

/** A faixa de nota dos carros oficiais: do último ao campeão de construtores. */
export const NOTA_DO_ULTIMO = 61;
export const NOTA_DO_PRIMEIRO = 77;

/** Os atributos que fazem o ritmo (energia e confiabilidade têm outro papel). */
export const ATRIBUTOS_DE_RITMO = ['reta', 'curva', 'tracao', 'frenagem'] as const;

function limitar(valor: number, minimo: number, maximo: number) {
  return Math.min(maximo, Math.max(minimo, valor));
}

function media(valores: readonly number[]) {
  return valores.length === 0 ? 0 : valores.reduce((a, b) => a + b, 0) / valores.length;
}

function mediana(valores: readonly number[]) {
  const ordem = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordem.length / 2);
  return ordem.length === 0
    ? 0
    : ordem.length % 2
      ? (ordem[meio] ?? 0)
      : ((ordem[meio - 1] ?? 0) + (ordem[meio] ?? 0)) / 2;
}

function notaDosAtributos(atributos: Record<Atributo, number>) {
  return Math.round(ATRIBUTOS_DO_CARRO.reduce((s, id) => s + atributos[id] * PESOS_DA_NOTA[id], 0));
}

function iguais(valor: number) {
  return Object.fromEntries(ATRIBUTOS_DO_CARRO.map((id) => [id, valor])) as Record<
    Atributo,
    number
  >;
}

/** A reserva: carro pelo nível de tecnologia, todos os pilotos e mecânicos na média. */
export function gridDeReserva(): GridOficialDTO {
  const porNivel = { 1: 63, 2: 70, 3: 76 } as const;

  return {
    temporada: 2026,
    fonte: 'reserva',
    rodadas: 0,
    equipes: REGRAS_DAS_EQUIPES.map((regra) => {
      const atributos = iguais(porNivel[regra.tecnologia]);
      if (regra.motor.proprio) atributos.confiabilidade += 3;
      return {
        id: regra.id,
        atributos,
        nota: notaDosAtributos(atributos),
        mecanicos: 50,
        origem: { pontos: null, abandonos: null, box: null },
      };
    }),
    pilotos: GRID_DE_2026.map((piloto) => ({ ...piloto, notas: NOTAS_NEUTRAS, corridas: 0 })),
  };
}

/** O que a API junta da temporada para calcular as notas. */
export interface DadosDaTemporada {
  temporada: number;
  /** Pontos de cada equipe (id da garagem) no campeonato de construtores. */
  construtores: { equipe: string; pontos: number }[];
  etapas: {
    rodada: number;
    /** Id do circuito (o mesmo de CIRCUITOS_DA_CORRIDA). */
    circuito: string;
    resultado: {
      piloto: string;
      nome: string;
      sigla: string;
      numero: number;
      equipe: string;
      /** Posição de largada (0 = saiu dos boxes). */
      largada: number;
      posicao: number;
      classificado: boolean;
    }[];
    qualificacao: { piloto: string; posicao: number }[];
    /** Tempo total no pit lane de cada parada (s). */
    paradas: { piloto: string; duracao: number }[];
  }[];
}

/** Puxa uma nota para 50 quando há poucas corridas na conta. */
function encolher(desvio: number, corridas: number, limite: number) {
  return Math.round(50 + (corridas / (corridas + 4)) * limitar(desvio, -limite, limite));
}

/**
 * Calcula o grid oficial dos resultados da temporada:
 * - nota do carro: pontos do construtor (raiz, de 61 ao último a 77 ao primeiro);
 * - perfil (reta, curva, tração, frenagem): onde a equipe classifica melhor
 *   ou pior que a média dela, cruzado com os pesos de cada pista;
 * - confiabilidade: abandonos da equipe; energia: a nota do carro;
 * - mecânicos: tempo no pit lane comparado à mediana de cada corrida;
 * - pilotos: comparados ao companheiro de equipe (o carro é o mesmo), na
 *   classificação, na chegada, nas posições ganhas e nos abandonos.
 */
export function calcularGridOficial(dados: DadosDaTemporada): GridOficialDTO {
  const reserva = gridDeReserva();
  const etapas = dados.etapas.filter((etapa) => etapa.resultado.length > 0);
  if (etapas.length === 0) return reserva;

  const pontosMaximos = Math.max(0, ...dados.construtores.map((c) => c.pontos));
  const pontosDe = (equipe: string) =>
    dados.construtores.find((c) => c.equipe === equipe)?.pontos ?? 0;

  // Mecânicos: diferença para a mediana do pit lane em cada corrida.
  const difBox = new Map<string, number[]>();
  for (const etapa of etapas) {
    const validas = etapa.paradas.filter((p) => p.duracao > 10 && p.duracao < 60);
    const meio = mediana(validas.map((p) => p.duracao));
    for (const parada of validas) {
      const equipe = etapa.resultado.find((r) => r.piloto === parada.piloto)?.equipe;
      if (!equipe) continue;
      difBox.set(equipe, [...(difBox.get(equipe) ?? []), parada.duracao - meio]);
    }
  }

  const equipes = REGRAS_DAS_EQUIPES.map((regra): EquipeDoGrid => {
    const linhas = etapas.flatMap((etapa) => etapa.resultado.filter((r) => r.equipe === regra.id));
    const base = reserva.equipes.find((e) => e.id === regra.id) as EquipeDoGrid;
    if (linhas.length === 0) return base;

    const pontos = pontosDe(regra.id);
    const nivel =
      pontosMaximos > 0
        ? NOTA_DO_ULTIMO + (NOTA_DO_PRIMEIRO - NOTA_DO_ULTIMO) * Math.sqrt(pontos / pontosMaximos)
        : (base.atributos.reta ?? NOTA_DO_ULTIMO);

    // Perfil: desvio da classificação em cada pista × perfil da pista.
    const amostras = etapas.flatMap((etapa) => {
      const circuito = circuitoDaCorrida(etapa.circuito);
      const posicoes = etapa.qualificacao
        .filter((q) => etapa.resultado.find((r) => r.piloto === q.piloto)?.equipe === regra.id)
        .map((q) => q.posicao);
      return circuito && posicoes.length > 0
        ? [{ circuito, valor: -(media(posicoes) - 11.5) / 10.5 }]
        : [];
    });
    const valorMedio = media(amostras.map((a) => a.valor));
    const pesoMedio = Object.fromEntries(
      ATRIBUTOS_DE_RITMO.map((id) => [id, media(CIRCUITOS_DA_CORRIDA.map((c) => c.pesos[id]))]),
    ) as Record<(typeof ATRIBUTOS_DE_RITMO)[number], number>;
    const desvios = ATRIBUTOS_DE_RITMO.map((id) => {
      if (amostras.length < 4) return 0;
      let cima = 0;
      let baixo = 0.02;
      for (const { circuito, valor } of amostras) {
        const x = circuito.pesos[id] - pesoMedio[id];
        cima += (valor - valorMedio) * x;
        baixo += x * x;
      }
      return limitar((cima / baixo) * 4, -6, 6);
    });
    const centro = media(desvios);

    const largadas = linhas.length;
    const abandonos = linhas.filter((l) => !l.classificado).length / largadas;
    const atributos = iguais(nivel);
    for (const [i, id] of ATRIBUTOS_DE_RITMO.entries()) {
      atributos[id] = nivel + (desvios[i] ?? 0) - centro;
    }
    atributos.confiabilidade = limitar(92 - abandonos * 180, 50, 92);
    for (const id of ATRIBUTOS_DO_CARRO) atributos[id] = Math.round(atributos[id] * 10) / 10;

    const box = difBox.get(regra.id);
    const atrasoNoBox = box && box.length >= 3 ? media(box) : null;

    return {
      id: regra.id,
      atributos,
      nota: notaDosAtributos(atributos),
      mecanicos: atrasoNoBox === null ? 50 : Math.round(limitar(50 - atrasoNoBox * 40, 15, 90)),
      origem: {
        pontos,
        abandonos: Math.round(abandonos * 1000) / 1000,
        box: atrasoNoBox === null ? null : Math.round(atrasoNoBox * 100) / 100,
      },
    };
  });

  // A dupla de cada equipe: os pilotos da corrida mais recente.
  const ultima = etapas.reduce((a, b) => (b.rodada > a.rodada ? b : a));
  const pilotos = REGRAS_DAS_EQUIPES.flatMap((regra) => {
    const dupla = ultima.resultado.filter((r) => r.equipe === regra.id).slice(0, 2);
    if (dupla.length < 2) return reserva.pilotos.filter((p) => p.equipe === regra.id);

    return dupla.map((linha): PilotoDoGrid => {
      const colega = dupla.find((outro) => outro.piloto !== linha.piloto)?.piloto ?? '';
      const juntos = etapas.flatMap((etapa) => {
        const eu = etapa.resultado.find((r) => r.piloto === linha.piloto && r.equipe === regra.id);
        const ele = etapa.resultado.find((r) => r.piloto === colega && r.equipe === regra.id);
        if (!eu || !ele) return [];
        const q = (id: string) => etapa.qualificacao.find((x) => x.piloto === id)?.posicao ?? null;
        return [{ eu, ele, qEu: q(linha.piloto), qEle: q(colega) }];
      });
      const minhas = etapas.flatMap((etapa) =>
        etapa.resultado.filter((r) => r.piloto === linha.piloto),
      );
      const n = juntos.length;
      const quali = media(juntos.flatMap((j) => (j.qEu && j.qEle ? [j.qEle - j.qEu] : [])));
      const chegada = media(
        juntos.flatMap((j) =>
          j.eu.classificado && j.ele.classificado ? [j.ele.posicao - j.eu.posicao] : [],
        ),
      );
      const ganhos = (r: { largada: number; posicao: number; classificado: boolean }) =>
        r.classificado && r.largada > 0 ? [r.largada - r.posicao] : [];
      const meuGanho = media(juntos.flatMap((j) => ganhos(j.eu)));
      const ganhoDele = media(juntos.flatMap((j) => ganhos(j.ele)));
      const fora = (lado: 'eu' | 'ele') =>
        n === 0 ? 0 : juntos.filter((j) => !j[lado].classificado).length / n;

      return {
        id: linha.piloto,
        nome: linha.nome,
        sigla: linha.sigla,
        numero: linha.numero,
        equipe: regra.id,
        corridas: minhas.length,
        notas: {
          ritmo: encolher((0.7 * quali + 0.3 * chegada) * 5, n, 40),
          ataque: encolher((meuGanho - ganhoDele) * 5, n, 35),
          consistencia: encolher((fora('ele') - fora('eu')) * 120, n, 35),
          largada: encolher(media(minhas.flatMap(ganhos)) * 3, minhas.length, 30),
          pneus: 50,
        },
      };
    });
  });

  return {
    temporada: dados.temporada,
    fonte: 'dados',
    rodadas: etapas.length,
    equipes,
    pilotos,
  };
}
