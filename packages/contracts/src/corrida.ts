import type { ModificadoresDoPiloto } from './modificadores.js';
import { z } from 'zod';
import { textoDosDecalquesSchema } from './decalques.js';
import { textoDoCapaceteSchema } from './capacete.js';
import { textoDoTrajeSchema } from './traje.js';
import { textoDoKitSchema } from './kit.js';
import { type Atributo, ATRIBUTOS_DO_CARRO, type Montagem } from './garagem.js';
import type { VeiculoId } from './veiculos.js';
import { pinturaGuardavel } from './sua-pintura.js';

/**
 * A corrida da garagem: uma simulação volta a volta, com semente. A mesma
 * semente, os mesmos carros e as mesmas escolhas dão sempre a mesma corrida,
 * então o replay se refaz a partir do que foi guardado e dá para auditar.
 * O mesmo código roda no navegador (treino sem conta) e no servidor
 * (corridas que valem créditos e pontos).
 */

export type Pesos = Record<Atributo, number>;

export interface CircuitoDaCorrida {
  /** O mesmo id de circuito da Jolpica, usado nas páginas de circuitos. */
  id: string;
  nome: string;
  /** Voltas da corrida simulada (uma parte da corrida de verdade). */
  voltas: number;
  /** Tempo de uma volta média, em segundos. */
  tempoDaVolta: number;
  /** Comprimento real da pista, em km (a velocidade média sai daqui e do tempo da volta). */
  comprimento?: number;
  /** A velocidade máxima de verdade na maior reta, em km/h (só para mostrar). */
  velocidadeMaxima?: number;
  /** O que mais conta nesta pista (somam 1). */
  pesos: Pesos;
  /** Chance de chover (0 a 1). */
  chanceDeChuva: number;
  /** O pit lane conta o tempo inteiro (corridas da versão 32 em diante; ver travessiaDoBox). */
  pitCompleto?: boolean;
  /** O acerto que combina com a pista. */
  acerto: { altura: 'baixa' | 'media' | 'alta'; asas: 'carga' | 'arrasto' | 'equilibrio' };
}

function pesos(
  reta: number,
  curva: number,
  tracao: number,
  frenagem: number,
  energia: number,
  confiabilidade: number,
): Pesos {
  return { reta, curva, tracao, frenagem, energia, confiabilidade };
}

/** As pistas do calendário de 2026. */
export const CIRCUITOS_DA_CORRIDA: readonly CircuitoDaCorrida[] = [
  {
    id: 'albert_park',
    nome: 'Albert Park',
    voltas: 19,
    tempoDaVolta: 80,
    comprimento: 5.278,
    velocidadeMaxima: 325,
    pesos: pesos(0.22, 0.24, 0.16, 0.16, 0.1, 0.12),
    chanceDeChuva: 0.15,
    acerto: { altura: 'media', asas: 'equilibrio' },
  },
  {
    id: 'shanghai',
    nome: 'Xangai',
    voltas: 19,
    tempoDaVolta: 94,
    comprimento: 5.451,
    velocidadeMaxima: 330,
    pesos: pesos(0.22, 0.24, 0.16, 0.14, 0.12, 0.12),
    chanceDeChuva: 0.2,
    acerto: { altura: 'media', asas: 'equilibrio' },
  },
  {
    id: 'suzuka',
    nome: 'Suzuka',
    voltas: 18,
    tempoDaVolta: 91,
    comprimento: 5.807,
    velocidadeMaxima: 320,
    pesos: pesos(0.16, 0.34, 0.14, 0.12, 0.1, 0.14),
    chanceDeChuva: 0.25,
    acerto: { altura: 'baixa', asas: 'carga' },
  },
  {
    id: 'bahrain',
    nome: 'Bahrein',
    voltas: 19,
    tempoDaVolta: 92,
    comprimento: 5.412,
    velocidadeMaxima: 330,
    pesos: pesos(0.2, 0.16, 0.22, 0.2, 0.12, 0.1),
    chanceDeChuva: 0.02,
    acerto: { altura: 'media', asas: 'equilibrio' },
  },
  {
    id: 'jeddah',
    nome: 'Jidá',
    voltas: 17,
    tempoDaVolta: 89,
    comprimento: 6.174,
    velocidadeMaxima: 340,
    pesos: pesos(0.3, 0.22, 0.1, 0.12, 0.14, 0.12),
    chanceDeChuva: 0.02,
    acerto: { altura: 'baixa', asas: 'arrasto' },
  },
  {
    id: 'miami',
    nome: 'Miami',
    voltas: 19,
    tempoDaVolta: 89,
    comprimento: 5.412,
    velocidadeMaxima: 330,
    pesos: pesos(0.24, 0.2, 0.18, 0.16, 0.12, 0.1),
    chanceDeChuva: 0.25,
    acerto: { altura: 'media', asas: 'equilibrio' },
  },
  {
    id: 'villeneuve',
    nome: 'Gilles-Villeneuve',
    voltas: 23,
    tempoDaVolta: 74,
    comprimento: 4.361,
    velocidadeMaxima: 330,
    pesos: pesos(0.24, 0.12, 0.2, 0.24, 0.1, 0.1),
    chanceDeChuva: 0.25,
    acerto: { altura: 'media', asas: 'arrasto' },
  },
  {
    id: 'monaco',
    nome: 'Mônaco',
    voltas: 26,
    tempoDaVolta: 72,
    comprimento: 3.337,
    velocidadeMaxima: 290,
    pesos: pesos(0.06, 0.34, 0.28, 0.14, 0.06, 0.12),
    chanceDeChuva: 0.15,
    acerto: { altura: 'alta', asas: 'carga' },
  },
  {
    id: 'catalunya',
    nome: 'Barcelona',
    voltas: 22,
    tempoDaVolta: 76,
    comprimento: 4.657,
    velocidadeMaxima: 320,
    pesos: pesos(0.16, 0.32, 0.16, 0.12, 0.1, 0.14),
    chanceDeChuva: 0.1,
    acerto: { altura: 'baixa', asas: 'carga' },
  },
  {
    id: 'red_bull_ring',
    nome: 'Red Bull Ring',
    voltas: 24,
    tempoDaVolta: 66,
    comprimento: 4.318,
    velocidadeMaxima: 325,
    pesos: pesos(0.26, 0.16, 0.2, 0.18, 0.1, 0.1),
    chanceDeChuva: 0.25,
    acerto: { altura: 'media', asas: 'arrasto' },
  },
  {
    id: 'silverstone',
    nome: 'Silverstone',
    voltas: 17,
    tempoDaVolta: 88,
    comprimento: 5.891,
    velocidadeMaxima: 320,
    pesos: pesos(0.2, 0.34, 0.1, 0.1, 0.12, 0.14),
    chanceDeChuva: 0.35,
    acerto: { altura: 'baixa', asas: 'carga' },
  },
  {
    id: 'spa',
    nome: 'Spa-Francorchamps',
    voltas: 15,
    tempoDaVolta: 106,
    comprimento: 7.004,
    velocidadeMaxima: 330,
    pesos: pesos(0.28, 0.22, 0.1, 0.12, 0.16, 0.12),
    chanceDeChuva: 0.4,
    acerto: { altura: 'media', asas: 'arrasto' },
  },
  {
    id: 'hungaroring',
    nome: 'Hungaroring',
    voltas: 23,
    tempoDaVolta: 78,
    comprimento: 4.381,
    velocidadeMaxima: 315,
    pesos: pesos(0.1, 0.32, 0.22, 0.14, 0.08, 0.14),
    chanceDeChuva: 0.2,
    acerto: { altura: 'baixa', asas: 'carga' },
  },
  {
    id: 'zandvoort',
    nome: 'Zandvoort',
    voltas: 24,
    tempoDaVolta: 72,
    comprimento: 4.259,
    velocidadeMaxima: 315,
    pesos: pesos(0.12, 0.34, 0.18, 0.12, 0.1, 0.14),
    chanceDeChuva: 0.3,
    acerto: { altura: 'baixa', asas: 'carga' },
  },
  {
    id: 'monza',
    nome: 'Monza',
    voltas: 18,
    tempoDaVolta: 81,
    comprimento: 5.793,
    velocidadeMaxima: 350,
    pesos: pesos(0.38, 0.1, 0.14, 0.18, 0.1, 0.1),
    chanceDeChuva: 0.15,
    acerto: { altura: 'baixa', asas: 'arrasto' },
  },
  {
    id: 'madring',
    nome: 'Madring',
    voltas: 19,
    tempoDaVolta: 88,
    comprimento: 5.474,
    velocidadeMaxima: 330,
    pesos: pesos(0.22, 0.22, 0.18, 0.16, 0.12, 0.1),
    chanceDeChuva: 0.1,
    acerto: { altura: 'media', asas: 'equilibrio' },
  },
  {
    id: 'baku',
    nome: 'Baku',
    voltas: 17,
    tempoDaVolta: 104,
    comprimento: 6.003,
    velocidadeMaxima: 345,
    pesos: pesos(0.32, 0.14, 0.16, 0.18, 0.1, 0.1),
    chanceDeChuva: 0.05,
    acerto: { altura: 'media', asas: 'arrasto' },
  },
  {
    id: 'marina_bay',
    nome: 'Marina Bay',
    voltas: 21,
    tempoDaVolta: 93,
    comprimento: 4.927,
    velocidadeMaxima: 310,
    pesos: pesos(0.08, 0.28, 0.26, 0.16, 0.08, 0.14),
    chanceDeChuva: 0.3,
    acerto: { altura: 'alta', asas: 'carga' },
  },
  {
    id: 'americas',
    nome: 'Circuito das Américas',
    voltas: 19,
    tempoDaVolta: 96,
    comprimento: 5.513,
    velocidadeMaxima: 325,
    pesos: pesos(0.2, 0.26, 0.18, 0.14, 0.1, 0.12),
    chanceDeChuva: 0.15,
    acerto: { altura: 'media', asas: 'equilibrio' },
  },
  {
    id: 'rodriguez',
    nome: 'Hermanos Rodríguez',
    voltas: 24,
    tempoDaVolta: 78,
    comprimento: 4.304,
    velocidadeMaxima: 345,
    pesos: pesos(0.3, 0.16, 0.16, 0.16, 0.08, 0.14),
    chanceDeChuva: 0.15,
    acerto: { altura: 'media', asas: 'carga' },
  },
  {
    id: 'interlagos',
    nome: 'Interlagos',
    voltas: 24,
    tempoDaVolta: 71,
    comprimento: 4.309,
    velocidadeMaxima: 330,
    pesos: pesos(0.18, 0.2, 0.2, 0.16, 0.12, 0.14),
    chanceDeChuva: 0.35,
    acerto: { altura: 'media', asas: 'equilibrio' },
  },
  {
    id: 'vegas',
    nome: 'Las Vegas',
    voltas: 17,
    tempoDaVolta: 94,
    comprimento: 6.201,
    velocidadeMaxima: 345,
    pesos: pesos(0.36, 0.1, 0.14, 0.2, 0.12, 0.08),
    chanceDeChuva: 0.02,
    acerto: { altura: 'baixa', asas: 'arrasto' },
  },
  {
    id: 'losail',
    nome: 'Lusail',
    voltas: 19,
    tempoDaVolta: 84,
    comprimento: 5.419,
    velocidadeMaxima: 325,
    pesos: pesos(0.2, 0.32, 0.1, 0.1, 0.12, 0.16),
    chanceDeChuva: 0.02,
    acerto: { altura: 'baixa', asas: 'carga' },
  },
  {
    id: 'yas_marina',
    nome: 'Yas Marina',
    voltas: 19,
    tempoDaVolta: 86,
    comprimento: 5.281,
    velocidadeMaxima: 330,
    pesos: pesos(0.22, 0.2, 0.2, 0.18, 0.1, 0.1),
    chanceDeChuva: 0.02,
    acerto: { altura: 'media', asas: 'equilibrio' },
  },
];

const CIRCUITO_POR_ID = new Map(CIRCUITOS_DA_CORRIDA.map((circuito) => [circuito.id, circuito]));

export function circuitoDaCorrida(id: string) {
  return CIRCUITO_POR_ID.get(id) ?? null;
}

const COM_PIT_COMPLETO = new Map(
  CIRCUITOS_DA_CORRIDA.map((circuito) => [circuito.id, { ...circuito, pitCompleto: true }]),
);

/** A pista com o pit lane daquela corrida: as antigas contavam só uma parte do tempo dele. */
export function circuitoDaProva(corrida: { circuito: string; pitCompleto?: boolean | undefined }) {
  return (corrida.pitCompleto ? COM_PIT_COMPLETO : CIRCUITO_POR_ID).get(corrida.circuito) ?? null;
}

export const IDS_DOS_CIRCUITOS = CIRCUITOS_DA_CORRIDA.map((circuito) => circuito.id);

/** Como os pneus são usados: compostos de cada parte da corrida. */
export const PLANOS_DE_PNEUS = {
  'macio-duro': ['macio', 'duro'],
  'medio-duro': ['medio', 'duro'],
  'duro-medio': ['duro', 'medio'],
  'macio-medio-macio': ['macio', 'medio', 'macio'],
} as const;

export type PlanoDePneus = keyof typeof PLANOS_DE_PNEUS;

export const MODOS_DO_MOTOR = ['economico', 'normal', 'ataque'] as const;

export type ModoDoMotor = (typeof MODOS_DO_MOTOR)[number];

export const estrategiaSchema = z.object({
  pneus: z.enum(Object.keys(PLANOS_DE_PNEUS) as [PlanoDePneus, ...PlanoDePneus[]]),
  motor: z.enum(MODOS_DO_MOTOR),
});

export type EstrategiaDTO = z.infer<typeof estrategiaSchema>;

export const ESTRATEGIA_PADRAO: EstrategiaDTO = { pneus: 'medio-duro', motor: 'normal' };

type Composto = 'macio' | 'medio' | 'duro';

/** Ritmo (s a menos por volta) e desgaste (s a mais por volta de uso) de cada composto. */
const COMPOSTOS: Record<Composto, { ritmo: number; desgaste: number }> = {
  macio: { ritmo: 0.9, desgaste: 0.16 },
  medio: { ritmo: 0.4, desgaste: 0.08 },
  duro: { ritmo: 0, desgaste: 0.04 },
};

/** Ritmo, gasto de energia e risco de quebra de cada modo do motor. */
const MODOS: Record<ModoDoMotor, { ritmo: number; gasto: number; risco: number }> = {
  economico: { ritmo: -0.15, gasto: 0.8, risco: 0.5 },
  normal: { ritmo: 0, gasto: 1, risco: 1 },
  ataque: { ritmo: 0.35, gasto: 1.3, risco: 1.8 },
};

/** Segundos por ponto de diferença no ritmo do carro (de 0 a 100). */
const SEGUNDOS_POR_PONTO = 0.09;
const TEMPO_DO_PIT = 12;
const PESOS_NA_CHUVA: Pesos = pesos(0.05, 0.2, 0.45, 0.15, 0.05, 0.1);

export interface CarroNaCorrida {
  id: string;
  nome: string;
  /** A equipe da base, para a cor no replay. */
  equipe: string;
  atributos: Record<Atributo, number>;
  /** As peças, para o acerto (altura e asas) contar na pista certa. */
  montagem?: Montagem;
  estrategia: EstrategiaDTO;
  /** O acerto feito na garagem (asa, altura e suspensão, de 1 a 5); sem ele, a equipe acerta. */
  acerto?: { asa: number; altura: number; suspensao: number } | undefined;
  /**
   * A pintura da garagem (id especial ou "sua pintura"), só para a tela: não
   * muda a simulação. Sem ela, o carro sai com a cor da equipe.
   */
  pintura?: string | undefined;
  /** O carro da coleção, só para a tela. Sem ele, é o F1 de 2026 da equipe. */
  veiculo?: VeiculoId | undefined;
  /** Os adesivos da garagem (texto de decalquesParaTexto), também só para a tela. */
  adesivos?: string | undefined;
  /** As peças trocadas do veículo (texto de kitParaTexto), também só para a tela. */
  kit?: string | undefined;
  /** O capacete do piloto (veja capacete.ts), também só para a tela. */
  capacete?: string | undefined;
  traje?: string | undefined;
  /** O piloto resolvido: atributos, pontos e tokens (modificadores.ts). */
  modificadores?: ModificadoresDoPiloto | undefined;
}

export type TipoDeEvento =
  'largada' | 'ultrapassagem' | 'parada' | 'bateria' | 'quebra' | 'chuva' | 'volta-mais-rapida';

export interface EventoDaCorrida {
  volta: number;
  tipo: TipoDeEvento;
  /** O carro do evento (índice em `carros`), quando há um. */
  carro?: number | undefined;
  /** O carro ultrapassado, na ultrapassagem. */
  alvo?: number | undefined;
  /** Composto novo, na parada. */
  composto?: Composto | undefined;
  /** Segundos, na volta mais rápida. */
  tempo?: number | undefined;
}

export interface ResultadoDaCorrida {
  circuito: string;
  voltas: number;
  semente: number;
  /** Volta em que começou a chover, ou null. */
  chuva: number | null;
  carros: { id: string; nome: string; equipe: string }[];
  /**
   * Tempo acumulado de cada carro ao fim de cada volta (índice 0 = largada).
   * Depois de uma quebra, o carro fica com null.
   */
  tempos: (number | null)[][];
  eventos: EventoDaCorrida[];
  /** Os índices dos carros na ordem de chegada (quem quebrou vem depois). */
  ordem: number[];
  /** Quem quebrou, pelo índice do carro. */
  abandonos: number[];
}

/** Um gerador de números de 0 a 1 a partir de uma semente (mulberry32). */
export function sorteador(semente: number) {
  let estado = semente >>> 0;

  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uma semente nova, de 1 a 2³¹. */
export function novaSemente(sortear: () => number = Math.random) {
  return 1 + Math.floor(sortear() * 2147483646);
}

/** Uma variação com média 0 e desvio de mais ou menos 1. */
function ruido(sortear: () => number) {
  return (sortear() + sortear() + sortear() - 1.5) * 2;
}

function ritmoDoCarro(atributos: Record<Atributo, number>, pesosDaPista: Pesos) {
  return ATRIBUTOS_DO_CARRO.reduce((soma, id) => soma + atributos[id] * pesosDaPista[id], 0);
}

function misturar(a: Pesos, b: Pesos, parteDeB: number): Pesos {
  return Object.fromEntries(
    ATRIBUTOS_DO_CARRO.map((id) => [id, a[id] * (1 - parteDeB) + b[id] * parteDeB]),
  ) as Pesos;
}

/** Quanto o acerto do carro combina com a pista (segundos ganhos por volta). */
function ganhoDoAcerto(montagem: Montagem | undefined, circuito: CircuitoDaCorrida) {
  if (!montagem) {
    return 0;
  }

  const altura = montagem.altura === circuito.acerto.altura ? 0.15 : 0;
  const asa = montagem['asa-traseira'];
  const asas =
    (circuito.acerto.asas === 'carga' && (asa === 'carga' || asa === 'evolucao')) ||
    (circuito.acerto.asas === 'arrasto' && asa === 'arrasto') ||
    (circuito.acerto.asas === 'equilibrio' && (asa === 'padrao' || asa === 'evolucao'))
      ? 0.2
      : 0;

  return altura + asas;
}

/** As voltas em que cada carro para nos boxes, para o plano de pneus. */
function voltasDeParada(voltas: number, plano: PlanoDePneus) {
  const partes = PLANOS_DE_PNEUS[plano].length;

  return Array.from({ length: partes - 1 }, (_, indice) =>
    Math.round((voltas * (indice + 1)) / partes),
  );
}

export interface PedidoDeCorrida {
  semente: number;
  circuito: CircuitoDaCorrida;
  carros: readonly CarroNaCorrida[];
}

/**
 * Simula a corrida volta a volta. Ritmo = atributos × pesos da pista (na
 * chuva, a tração pesa mais), mais acerto, pneus, modo do motor, energia e
 * um pouco de sorte; e a confiabilidade decide a chance de quebra.
 */
export function simularCorrida({ semente, circuito, carros }: PedidoDeCorrida): ResultadoDaCorrida {
  const sortear = sorteador(semente);
  const voltas = circuito.voltas;
  const chuva =
    sortear() < circuito.chanceDeChuva ? 2 + Math.floor(sortear() * (voltas - 4)) : null;

  // Forma do dia: cada carro anda um pouco melhor ou pior (±0,4%).
  const forma = carros.map(() => ruido(sortear) * 0.004 * circuito.tempoDaVolta);

  // Largada: quem tem mais ritmo larga na frente, com um pouco de sorte.
  const grid = carros
    .map((carro, indice) => ({
      indice,
      ritmo: ritmoDoCarro(carro.atributos, circuito.pesos) + ruido(sortear) * 1.5,
    }))
    .sort((a, b) => b.ritmo - a.ritmo)
    .map(({ indice }) => indice);

  const tempos: (number | null)[][] = carros.map(() => []);
  for (const [posicao, indice] of grid.entries()) {
    tempos[indice]?.push(posicao * 0.4);
  }

  const eventos: EventoDaCorrida[] = [{ volta: 0, tipo: 'largada', carro: grid[0] ?? 0 }];
  const abandonos: number[] = [];
  const paradas = carros.map((carro) => voltasDeParada(voltas, carro.estrategia.pneus));
  const parte = carros.map(() => 0);
  const voltasNoPneu = carros.map(() => 0);
  const energia = carros.map(
    (carro) => voltas * (0.85 + Math.min(100, Math.max(0, carro.atributos.energia)) / 400),
  );
  const semBateria = carros.map(() => false);
  let maisRapida: { carro: number; tempo: number; volta: number } | null = null;

  if (chuva !== null) {
    eventos.push({ volta: chuva, tipo: 'chuva' });
  }

  let ordemAnterior = [...grid];

  for (let volta = 1; volta <= voltas; volta += 1) {
    const choveu = chuva !== null && volta >= chuva;
    const pesosDaVolta = choveu ? misturar(circuito.pesos, PESOS_NA_CHUVA, 0.6) : circuito.pesos;

    for (const [indice, carro] of carros.entries()) {
      const linha = tempos[indice] ?? [];
      const anterior = linha[volta - 1];

      if (anterior === null || anterior === undefined) {
        linha.push(null);
        continue;
      }

      const modo = MODOS[carro.estrategia.motor];
      const plano = PLANOS_DE_PNEUS[carro.estrategia.pneus];
      const composto = plano[Math.min(parte[indice] ?? 0, plano.length - 1)] as Composto;
      const pneu = COMPOSTOS[composto];

      // Quebra: cai com a confiabilidade e sobe no modo de ataque.
      const fragilidade = Math.max(0, 100 - carro.atributos.confiabilidade) / 40;
      if (sortear() < 0.0035 * fragilidade * fragilidade * modo.risco) {
        linha.push(null);
        abandonos.push(indice);
        eventos.push({ volta, tipo: 'quebra', carro: indice });
        continue;
      }

      const ritmo = ritmoDoCarro(carro.atributos, pesosDaVolta);
      let tempo =
        circuito.tempoDaVolta +
        (70 - ritmo) * SEGUNDOS_POR_PONTO +
        (forma[indice] ?? 0) -
        ganhoDoAcerto(carro.montagem, circuito) -
        modo.ritmo -
        pneu.ritmo * (choveu ? 0.3 : 1) +
        pneu.desgaste * (voltasNoPneu[indice] ?? 0) * (choveu ? 1.5 : 1) +
        (choveu ? 7 : 0) +
        ruido(sortear) * 0.25;

      // Energia: acabou a bateria, o carro perde tempo até o fim.
      energia[indice] = (energia[indice] ?? 0) - modo.gasto;
      if ((energia[indice] ?? 0) < 0) {
        tempo += 1.2;
        if (!semBateria[indice]) {
          semBateria[indice] = true;
          eventos.push({ volta, tipo: 'bateria', carro: indice });
        }
      }

      voltasNoPneu[indice] = (voltasNoPneu[indice] ?? 0) + 1;

      if (!maisRapida || tempo < maisRapida.tempo) {
        maisRapida = { carro: indice, tempo, volta };
      }

      if (paradas[indice]?.includes(volta)) {
        parte[indice] = (parte[indice] ?? 0) + 1;
        voltasNoPneu[indice] = 0;
        tempo += TEMPO_DO_PIT + ruido(sortear) * 0.8;
        eventos.push({
          volta,
          tipo: 'parada',
          carro: indice,
          composto: plano[Math.min(parte[indice] ?? 0, plano.length - 1)] as Composto,
        });
      }

      linha.push(Math.round((anterior + tempo) * 1000) / 1000);
    }

    const ordem = ordemNaVolta(tempos, volta);
    for (const [posicao, indice] of ordem.entries()) {
      // Quem estava na frente antes e agora ficou atrás, ainda andando, foi ultrapassado.
      for (const alvo of ordemAnterior.slice(0, ordemAnterior.indexOf(indice))) {
        const naPista = (tempos[alvo]?.[volta] ?? null) !== null;

        if (ordem.indexOf(alvo) > posicao && naPista) {
          eventos.push({ volta, tipo: 'ultrapassagem', carro: indice, alvo });
        }
      }
    }
    ordemAnterior = ordem;
  }

  if (maisRapida) {
    eventos.push({
      volta: maisRapida.volta,
      tipo: 'volta-mais-rapida',
      carro: maisRapida.carro,
      tempo: Math.round(maisRapida.tempo * 1000) / 1000,
    });
  }

  eventos.sort((a, b) => a.volta - b.volta);

  return {
    circuito: circuito.id,
    voltas,
    semente,
    chuva,
    carros: carros.map(({ id, nome, equipe }) => ({ id, nome, equipe })),
    tempos,
    eventos,
    ordem: ordemNaVolta(tempos, voltas),
    abandonos,
  };
}

/**
 * A ordem dos carros ao fim de uma volta: quem andou mais voltas na frente
 * e, entre eles, quem levou menos tempo.
 */
export function ordemNaVolta(tempos: readonly (readonly (number | null)[])[], volta: number) {
  return tempos
    .map((linha, indice) => {
      let ultima = 0;
      for (let atual = Math.min(volta, linha.length - 1); atual >= 0; atual -= 1) {
        if (linha[atual] !== null && linha[atual] !== undefined) {
          ultima = atual;
          break;
        }
      }
      return { indice, ultima, tempo: linha[ultima] ?? 0 };
    })
    .sort((a, b) => b.ultima - a.ultima || a.tempo - b.tempo)
    .map(({ indice }) => indice);
}

/** O índice do vencedor. */
export function vencedorDaCorrida(resultado: ResultadoDaCorrida) {
  return resultado.ordem[0] ?? 0;
}

/** Diferença de tempo entre dois carros no fim (s), ou null se um quebrou. */
export function diferencaNaChegada(resultado: ResultadoDaCorrida, a: number, b: number) {
  const fimA = resultado.tempos[a]?.[resultado.voltas];
  const fimB = resultado.tempos[b]?.[resultado.voltas];

  return fimA === null || fimA === undefined || fimB === null || fimB === undefined
    ? null
    : Math.round(Math.abs(fimA - fimB) * 1000) / 1000;
}

/** O carro de uma corrida guardada: o necessário para refazer a simulação. */
export const carroDaCorridaSchema = z.object({
  id: z.string().max(60),
  nome: z.string().max(40),
  equipe: z.string().max(40),
  atributos: z.record(z.enum(ATRIBUTOS_DO_CARRO), z.number()),
  montagem: z.record(z.string(), z.string()).optional(),
  estrategia: estrategiaSchema,
  pintura: z.string().max(60).refine(pinturaGuardavel, { error: 'Pintura inválida.' }).optional(),
  adesivos: textoDosDecalquesSchema.optional(),
  kit: textoDoKitSchema.optional(),
  capacete: textoDoCapaceteSchema.optional(),
  traje: textoDoTrajeSchema.optional(),
});

export const eventoDaCorridaSchema = z.object({
  volta: z.number().int(),
  tipo: z.enum([
    'largada',
    'ultrapassagem',
    'parada',
    'bateria',
    'quebra',
    'chuva',
    'volta-mais-rapida',
  ]),
  carro: z.number().int().optional(),
  alvo: z.number().int().optional(),
  composto: z.enum(['macio', 'medio', 'duro']).optional(),
  tempo: z.number().optional(),
});

export const resultadoDaCorridaSchema = z.object({
  circuito: z.string(),
  voltas: z.number().int(),
  semente: z.number().int(),
  chuva: z.number().int().nullable(),
  carros: z.array(z.object({ id: z.string(), nome: z.string(), equipe: z.string() })),
  tempos: z.array(z.array(z.number().nullable())),
  eventos: z.array(eventoDaCorridaSchema),
  ordem: z.array(z.number().int()),
  abandonos: z.array(z.number().int()),
});
