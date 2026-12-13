import { z } from 'zod';
import {
  type CarroNaCorrida,
  type CircuitoDaCorrida,
  MODOS_DO_MOTOR,
  type ModoDoMotor,
  type ResultadoDaCorrida,
  sorteador,
} from './corrida.js';
import { type Atributo, ATRIBUTOS_DO_CARRO, type Montagem } from './garagem.js';
import {
  ATRIBUTOS_DE_RITMO,
  NOTAS_NEUTRAS,
  type NotasDoPiloto,
  type PilotoNaCorrida,
  pilotoNaCorridaSchema,
} from './grid-oficial.js';

/**
 * A corrida ao vivo (motor da versão 3): o grid com os pilotos de verdade, 2
 * por equipe, volta a volta, com decisões no meio (box, modo do motor e boost).
 * A sorte de cada volta sai da semente, da volta, do carro e de um canal, então
 * a mesma semente e as mesmas decisões dão sempre a mesma corrida (o replay se
 * refaz assim). O servidor guarda a semente em segredo enquanto a corrida
 * acontece. O motor da versão 2 (1 carro por equipe) está congelado em
 * corrida-ao-vivo-v2.ts, só para os replays antigos.
 *
 * Canais de sorte: 1 clima, 2 grid, 3 decisão automática, 4 volta, 5
 * ultrapassagem, 6 incidente do piloto, 7 toque na ultrapassagem, 8
 * neutralização (VSC, safety car, vermelha), 9 intensidade da chuva, 10 box.
 *
 * Incidentes (versão 4; desligados, é o motor da versão 3): erro, toque com
 * dano na asa e batida, com chance que sobe com a consistência baixa, a chuva,
 * o pneu errado ou gasto, a briga colada, o modo ataque e o boost. Uma batida
 * ou uma quebra pode chamar o safety car virtual, o safety car ou a bandeira
 * vermelha; a volta do incidente tem bandeira amarela.
 *
 * Como cada número conta:
 * - Carro: reta, curva, tração e frenagem fazem o ritmo (pesos da pista);
 *   energia é o tamanho da bateria; confiabilidade é a chance de quebra.
 * - Piloto: ritmo soma no ritmo do carro; ataque muda quanto precisa ser mais
 *   rápido para passar (e para segurar quem vem atrás); largada ganha tempo na
 *   1ª volta; pneus gasta menos borracha; consistência pesa na chuva.
 * - Box: pit lane da pista + parada (mecânicos), com erro raro e fila quando
 *   os dois carros da equipe param na mesma volta.
 */

export const COMPOSTOS_DA_CORRIDA = ['macio', 'medio', 'duro', 'intermediario', 'chuva'] as const;

export type Composto = (typeof COMPOSTOS_DA_CORRIDA)[number];

/** Os pneus lisos (slick), para pista seca. */
export const COMPOSTOS_DE_PISTA_SECA = ['macio', 'medio', 'duro'] as const;

/** O tempo na pista em cada volta. */
export const CLIMAS = ['seco', 'leve', 'forte'] as const;

export type Clima = (typeof CLIMAS)[number];

/** O que se escolhe na largada: um clima fixo ou o da pista (sorteado pela chance real). */
export const ESCOLHAS_DE_CLIMA = ['pista', 'seco', 'leve', 'forte'] as const;

export type EscolhaDeClima = (typeof ESCOLHAS_DE_CLIMA)[number];

/** Quantas voltas tem a corrida: cada volta dura uns 10 s na tela. */
export const TAMANHOS_DA_CORRIDA = { normal: 12, longa: 24 } as const;

export type TamanhoDaCorrida = keyof typeof TAMANHOS_DA_CORRIDA;

/**
 * Boost de ultrapassagem: uma carga, que recarrega em algumas voltas depois de
 * usada; janela até o carro da frente e gasto. As corridas guardadas antes da
 * recarga (versões 3, 4 e 5) tinham 3 cargas, sem recarga.
 */
export const CARGAS_DE_BOOST = 1;
export const CARGAS_DE_BOOST_SEM_RECARGA = 3;
export const VOLTAS_PARA_RECARREGAR_O_BOOST = 4;
export const JANELA_DO_BOOST = 1;
export const GASTO_DO_BOOST = 5;

/**
 * Tempo perdido no pit lane em cada pista, numa corrida de verdade (s,
 * aproximado: entrar, andar a 80 km/h e sair, com a parada). Madring é pista
 * nova: valor estimado.
 */
export const PERDA_NO_BOX: Record<string, number> = {
  albert_park: 19.5,
  shanghai: 22.5,
  suzuka: 22.5,
  bahrain: 23,
  jeddah: 20,
  miami: 19.5,
  villeneuve: 18.5,
  monaco: 19.5,
  catalunya: 21.5,
  red_bull_ring: 20.5,
  silverstone: 20.5,
  spa: 19.5,
  hungaroring: 21,
  zandvoort: 21,
  monza: 24,
  madring: 21,
  baku: 20.5,
  marina_bay: 28.5,
  americas: 20.5,
  rodriguez: 22,
  interlagos: 21,
  vegas: 20.5,
  losail: 25,
  yas_marina: 21.5,
};

/**
 * A corrida do jogo é curta (12 ou 24 voltas, com o pneu gastando na mesma
 * proporção de uma corrida inteira), então o pit lane conta só uma parte,
 * para a parada continuar valendo a pena como numa corrida de verdade.
 */
export const PARTE_DO_PIT_LANE = 0.65;

/** Parada parado: de 2,0 s (mecânicos 100) a 3,2 s (mecânicos 0). */
export function tempoParado(mecanicos: number) {
  return 2 + ((100 - Math.min(100, Math.max(0, mecanicos))) / 100) * 1.2;
}

/** Chance de a parada dar errado (pneu preso): de 2% a 5%. */
export function chanceDeErroNoBox(mecanicos: number) {
  return 0.02 + ((100 - Math.min(100, Math.max(0, mecanicos))) / 100) * 0.03;
}

/** Espera do 2º carro da equipe quando os dois param na mesma volta (além da parada do 1º). */
export const ESPERA_DA_FILA = 1;

/** A perda no box desta pista no jogo (sem a parada parado), com um fator (SC/VSC). */
export function travessiaDoBox(circuito: string, fator = 1) {
  const perda = PERDA_NO_BOX[circuito] ?? 21;
  return (perda - 2.4) * PARTE_DO_PIT_LANE * fator;
}

/** Pneus: vida (parte da corrida até gastar tudo, na condição certa). */
export const PNEUS: Record<Composto, { vida: number; molhado: boolean }> = {
  macio: { vida: 0.38, molhado: false },
  medio: { vida: 0.6, molhado: false },
  duro: { vida: 0.85, molhado: false },
  intermediario: { vida: 0.7, molhado: true },
  chuva: { vida: 0.8, molhado: true },
};

/**
 * Segundos a mais por volta de cada pneu em cada clima (negativo = mais
 * rápido). Slick na chuva é muito lento; pneu de chuva no seco, também.
 */
export const RITMO_DO_PNEU: Record<Clima, Record<Composto, number>> = {
  seco: { macio: -0.9, medio: -0.45, duro: 0, intermediario: 3.5, chuva: 6.5 },
  leve: { macio: 6.5, medio: 6.8, duro: 7.1, intermediario: 2.5, chuva: 3.8 },
  forte: { macio: 13, medio: 13.3, duro: 13.6, intermediario: 7.5, chuva: 5.5 },
};

/** Quanto mais rápido o pneu gasta em cada clima (pneu de chuva no seco derrete). */
const DESGASTE_NO_CLIMA: Record<Clima, Record<Composto, number>> = {
  seco: { macio: 1, medio: 1, duro: 1, intermediario: 2.2, chuva: 3 },
  leve: { macio: 0.8, medio: 0.8, duro: 0.8, intermediario: 1, chuva: 1.6 },
  forte: { macio: 0.7, medio: 0.7, duro: 0.7, intermediario: 1.2, chuva: 1 },
};

/** O pneu certo para o clima (o slick depende de quantas voltas faltam). */
export function pneuDoClima(clima: Clima): Composto | null {
  return clima === 'leve' ? 'intermediario' : clima === 'forte' ? 'chuva' : null;
}

/**
 * Quanto o pneu aumenta o risco de erro (para os incidentes): slick na chuva
 * escorrega muito, intermediário na chuva forte um pouco.
 */
export function riscoDoPneu(composto: Composto, clima: Clima) {
  if (clima === 'seco') return 1;
  if (!PNEUS[composto].molhado) return clima === 'forte' ? 6 : 3;
  return composto === 'intermediario' && clima === 'forte' ? 2 : 1;
}

/** Modos do motor: ritmo, bateria gasta por volta (numa corrida de 12) e risco de quebra. */
export const MOTOR: Record<ModoDoMotor, { ritmo: number; gasto: number; risco: number }> = {
  economico: { ritmo: -0.3, gasto: 4, risco: 0.5 },
  normal: { ritmo: 0, gasto: 7, risco: 1 },
  ataque: { ritmo: 0.4, gasto: 11, risco: 1.8 },
};

type PesosDeRitmo = Record<(typeof ATRIBUTOS_DE_RITMO)[number], number>;

const SEGUNDOS_POR_PONTO = 0.09;
/** Pontos de ritmo por ponto da nota do piloto acima de 50 (±3 pontos ≈ ±0,27 s). */
const RITMO_POR_PONTO_DO_PILOTO = 0.06;
const PESOS_NA_CHUVA: PesosDeRitmo = { reta: 0.05, curva: 0.25, tracao: 0.5, frenagem: 0.2 };
const CHUVA_NOS_PESOS: Record<Clima, number> = { seco: 0, leve: 0.5, forte: 0.8 };

/** Distância mínima que o carro de trás fica do da frente quando não consegue passar (s). */
const COLADO = 0.3;

/** A bandeira de cada volta (a mais grave que valeu nela). */
export const BANDEIRAS_DA_CORRIDA = ['verde', 'amarela', 'vsc', 'sc', 'vermelha'] as const;

export type BandeiraDaCorrida = (typeof BANDEIRAS_DA_CORRIDA)[number];

type Neutralizacao = 'vsc' | 'sc';

/**
 * Como ficou o carro do incidente, para a direção de prova decidir a bandeira
 * (Regulamento Esportivo da F1, art. 55 e 56: o safety car entra quando há
 * perigo imediato na pista, como um carro parado em lugar perigoso ou destroços;
 * o VSC neutraliza quando os comissários precisam trabalhar sem perigo imediato).
 * - rodada: errou e seguiu (amarela no trecho);
 * - asa: perdeu a asa e seguiu (amarela);
 * - destrocos: deixou destroços na pista;
 * - box: quebrou e levou o carro até a garagem (sem bandeira);
 * - escape: parou numa área de escape, fora da pista;
 * - pista: parou na pista, num lugar perigoso;
 * - barreira: bateu forte na barreira (pode precisar de conserto).
 */
export const SITUACOES_DO_INCIDENTE = [
  'rodada',
  'asa',
  'destrocos',
  'box',
  'escape',
  'pista',
  'barreira',
] as const;

export type SituacaoDoIncidente = (typeof SITUACOES_DO_INCIDENTE)[number];

/** Voltas de cada neutralização, na corrida normal (12) e na longa (24). */
const DURACAO: Record<Neutralizacao, { normal: number; longa: number }> = {
  vsc: { normal: 1, longa: 2 },
  sc: { normal: 2, longa: 3 },
};

/** Quanto do pit lane conta com a pista neutralizada (o pelotão anda devagar). */
export const FATOR_DO_BOX_NEUTRALIZADO: Record<Neutralizacao, number> = { vsc: 0.65, sc: 0.5 };

/** O tempo da volta neutralizada, em vezes o tempo normal da pista. */
const LENTIDAO: Record<Neutralizacao, number> = { vsc: 1.35, sc: 1.4 };

/** Chance de incidente por carro e volta, numa corrida de 12, com tudo neutro. */
export const CHANCE_DE_INCIDENTE = 0.0045;

/** O que pesa na chance de um carro errar ou bater numa volta. */
export interface FatoresDeRisco {
  consistencia: number;
  clima: Clima;
  composto: Composto;
  desgaste: number;
  /** Distância até o carro da frente no começo da volta (null: líder). */
  distancia: number | null;
  /** Carros a menos de 1 s, na frente ou atrás. */
  perto: number;
  motor: ModoDoMotor;
  boost: boolean;
  /** Largada (e relargada parada), relargada lançada, pista neutralizada ou normal. */
  momento: 'largada' | 'relargada' | 'neutralizada' | 'normal';
  tracao: number;
  dano: boolean;
}

/** Quantas vezes a chance de incidente do carro está acima da de um carro neutro. */
export function multiplicadorDeRisco(f: FatoresDeRisco) {
  const nota = Math.min(100, Math.max(0, f.consistencia));
  const consistencia = 1.6 - (1.2 * nota) / 100;
  const chuva = f.clima === 'seco' ? 1 : f.clima === 'leve' ? 2 : 3;
  const briga =
    (f.distancia !== null && f.distancia < 0.5 ? 1.6 : 1) * Math.min(2, 1 + 0.15 * f.perto);
  const momento =
    f.momento === 'largada'
      ? 2
      : f.momento === 'relargada'
        ? 1.5
        : f.momento === 'neutralizada'
          ? 0.2
          : 1;
  const tracao =
    f.clima === 'seco' ? 1 : 1 + (Math.max(0, 50 - Math.min(100, f.tracao)) / 50) * 0.3;
  return (
    (f.clima === 'seco' ? consistencia : consistencia * consistencia) *
    chuva *
    riscoDoPneu(f.composto, f.clima) *
    (1 + Math.max(0, f.desgaste - 75) / 25) *
    briga *
    (f.motor === 'ataque' ? 1.3 : f.motor === 'economico' ? 0.85 : 1) *
    (f.boost ? 1.2 : 1) *
    momento *
    tracao *
    (f.dano ? 1.3 : 1)
  );
}

/** O risco para mostrar ao jogador: baixo, médio ou alto. */
export function nivelDeRisco(multiplicador: number): 'baixo' | 'medio' | 'alto' {
  return multiplicador < 1.6 ? 'baixo' : multiplicador < 3.5 ? 'medio' : 'alto';
}

export const decisaoDaVoltaSchema = z.object({
  /** Parar no box no começo da volta e pôr este composto. */
  box: z.enum(COMPOSTOS_DA_CORRIDA).nullable(),
  motor: z.enum(MODOS_DO_MOTOR),
  boost: z.boolean(),
});

export type DecisaoDaVolta = z.infer<typeof decisaoDaVoltaSchema>;

/** Um carro na largada da corrida ao vivo. */
export interface CarroNaLargada {
  id: string;
  nome: string;
  equipe: string;
  atributos: Record<Atributo, number>;
  montagem?: Montagem | undefined;
  pneu: Composto;
  motor: ModoDoMotor;
  /** O piloto (carros oficiais). Sem piloto, conta um piloto médio (50). */
  piloto?: PilotoNaCorrida | undefined;
  /** Nota dos mecânicos da equipe (50 se não vier). */
  mecanicos?: number | undefined;
}

export const carroNaLargadaSchema = z.object({
  id: z.string().max(60),
  nome: z.string().max(40),
  equipe: z.string().max(40),
  atributos: z.record(z.enum(ATRIBUTOS_DO_CARRO), z.number()),
  montagem: z.record(z.string(), z.string()).optional(),
  pneu: z.enum(COMPOSTOS_DA_CORRIDA),
  motor: z.enum(MODOS_DO_MOTOR),
  piloto: pilotoNaCorridaSchema.optional(),
  mecanicos: z.number().int().min(0).max(100).optional(),
});

/** Como cada carro termina uma volta. */
export const estadoDoCarroSchema = z.object({
  /** Tempo de corrida acumulado (null depois de quebrar). */
  tempo: z.number().nullable(),
  composto: z.enum(COMPOSTOS_DA_CORRIDA),
  /** Desgaste do pneu, em % (passa de 100 se ninguém parar). */
  desgaste: z.number().int(),
  /** Bateria, em %. */
  bateria: z.number().int(),
  boosts: z.number().int(),
  /** Quanto o boost já recarregou, em % (100 = pronto). Só nas corridas com recarga. */
  recargaDoBoost: z.number().int().min(0).max(100).optional(),
  motor: z.enum(MODOS_DO_MOTOR),
  /** Segundos perdidos no box nesta volta (null se não parou). */
  box: z.number().nullable(),
  boost: z.boolean(),
  /** Asa danificada (bandeira preta e laranja) até parar no box. */
  dano: z.boolean().optional(),
});

export type EstadoDoCarro = z.infer<typeof estadoDoCarroSchema>;

export const TIPOS_DE_EVENTO_AO_VIVO = [
  'largada',
  'ultrapassagem',
  'parada',
  'bateria',
  'quebra',
  'chuva',
  'volta-mais-rapida',
  'boost',
  'erro',
  'toque',
  'dano',
  'batida',
  'vsc',
  'vsc-fim',
  'safety-car',
  'safety-car-sai',
  'relargada',
  'bandeira-vermelha',
  'bandeira-azul',
  'largada-queimada',
  'punicao',
] as const;

export const eventoAoVivoSchema = z.object({
  volta: z.number().int(),
  tipo: z.enum(TIPOS_DE_EVENTO_AO_VIVO),
  carro: z.number().int().optional(),
  alvo: z.number().int().optional(),
  composto: z.enum(COMPOSTOS_DA_CORRIDA).optional(),
  tempo: z.number().optional(),
  /** Na parada: segundos parado, se deu errado e quanto esperou o colega. */
  parado: z.number().optional(),
  lenta: z.boolean().optional(),
  espera: z.number().optional(),
  /** Na chuva: a intensidade. */
  clima: z.enum(CLIMAS).optional(),
  /** Na batida: forte (pode parar a corrida). */
  forte: z.boolean().optional(),
  /**
   * No incidente e na bandeira que ele chamou: como ficou o carro e onde, de 0
   * a 1 na volta (corridas antigas não têm). Na bandeira, `carro` é a causa.
   */
  situacao: z.enum(SITUACOES_DO_INCIDENTE).optional(),
  onde: z.number().optional(),
});

export type EventoAoVivo = z.infer<typeof eventoAoVivoSchema>;

export const voltaDaCorridaSchema = z.object({
  volta: z.number().int(),
  chuva: z.boolean(),
  /** O clima da volta (corridas antigas não têm: seco, ou leve se `chuva`). */
  clima: z.enum(CLIMAS).optional(),
  /** A bandeira da volta (corridas antigas não têm: verde). */
  bandeira: z.enum(BANDEIRAS_DA_CORRIDA).optional(),
  /** Onde foi o incidente da amarela, de 0 a 1 na volta. */
  trecho: z.number().optional(),
  carros: z.array(estadoDoCarroSchema),
  /** Índices dos carros na ordem ao fim da volta. */
  ordem: z.array(z.number().int()),
  eventos: z.array(eventoAoVivoSchema),
});

export type VoltaDaCorrida = z.infer<typeof voltaDaCorridaSchema>;

export const carroNaTelaSchema = z.object({
  id: z.string(),
  nome: z.string(),
  equipe: z.string(),
  /** Apelido do dono, quando é o carro de um usuário. */
  dono: z.string().nullable(),
  /** O piloto de verdade, nos carros oficiais. */
  piloto: z
    .object({ id: z.string(), nome: z.string(), sigla: z.string(), numero: z.number().int() })
    .nullable()
    .optional(),
});

export type CarroNaTela = z.infer<typeof carroNaTelaSchema>;

/** Tudo para ver uma corrida ao vivo do começo ao fim (e o replay). */
export const corridaAoVivoSchema = z.object({
  circuito: z.string(),
  voltas: z.number().int(),
  tempoDaVolta: z.number(),
  /** O clima escolhido na largada (corridas antigas não têm). */
  clima: z.enum(ESCOLHAS_DE_CLIMA).optional(),
  carros: z.array(carroNaTelaSchema),
  /** O seu carro e o do adversário (usuário ou amigo), pelo índice. */
  voce: z.number().int().nullable(),
  rival: z.number().int().nullable(),
  /** Na sala ao vivo: os carros de todos os jogadores, pelo índice. */
  jogadores: z.array(z.number().int()).optional(),
  /** Volta 0 (largada) em diante. */
  voltasDaCorrida: z.array(voltaDaCorridaSchema),
  /** O que vem antes da 1ª volta: a classificação (o grid muda depois) e as luzes. */
  preparacao: z
    .object({
      classificacao: z.boolean(),
      luzes: z.boolean(),
      /** A sessão da classificação da vez (0 = Q1), para quem volta para a sala no meio. */
      sessao: z.number().int().optional(),
    })
    .optional(),
});

export type CorridaAoVivoDTO = z.infer<typeof corridaAoVivoSchema>;

/** O que aparece na tela de um carro da largada. */
export function carroNaTela(carro: CarroNaLargada, dono: string | null): CarroNaTela {
  return {
    id: carro.id,
    nome: carro.nome,
    equipe: carro.equipe,
    dono,
    piloto: carro.piloto
      ? {
          id: carro.piloto.id,
          nome: carro.piloto.nome,
          sigla: carro.piloto.sigla,
          numero: carro.piloto.numero,
        }
      : null,
  };
}

/** Mistura números numa semente (para a sorte de cada volta e carro). */
function misturar(...partes: number[]) {
  let estado = 0x9e3779b9;
  for (const parte of partes) {
    estado = Math.imul(estado ^ (parte >>> 0), 0x85ebca6b);
    estado = (estado ^ (estado >>> 13)) >>> 0;
    estado = Math.imul(estado, 0xc2b2ae35) >>> 0;
  }
  return (estado ^ (estado >>> 16)) >>> 0;
}

/** Uma variação com média 0 e desvio de mais ou menos 1. */
function ruido(sortear: () => number) {
  return (sortear() + sortear() + sortear() - 1.5) * 2;
}

/** Os pesos de ritmo da pista (só reta, curva, tração e frenagem, somando 1). */
export function pesosDeRitmo(circuito: CircuitoDaCorrida, clima: Clima = 'seco'): PesosDeRitmo {
  const soma = ATRIBUTOS_DE_RITMO.reduce((total, id) => total + circuito.pesos[id], 0) || 1;
  const parte = CHUVA_NOS_PESOS[clima];
  return Object.fromEntries(
    ATRIBUTOS_DE_RITMO.map((id) => [
      id,
      (circuito.pesos[id] / soma) * (1 - parte) + PESOS_NA_CHUVA[id] * parte,
    ]),
  ) as PesosDeRitmo;
}

/** O ritmo do carro (0 a 100) numa pista: atributos de ritmo × pesos. */
export function ritmoDoCarro(atributos: Record<Atributo, number>, pesos: PesosDeRitmo) {
  return ATRIBUTOS_DE_RITMO.reduce((soma, id) => soma + (atributos[id] ?? 0) * pesos[id], 0);
}

/** Quanto o acerto do carro combina com a pista (segundos ganhos por volta, até 0,5 s). */
export function ganhoDoAcerto(montagem: Montagem | undefined, circuito: CircuitoDaCorrida) {
  if (!montagem) return 0;
  const altura = montagem.altura === circuito.acerto.altura ? 0.2 : 0;
  const asa = montagem['asa-traseira'];
  const asas =
    (circuito.acerto.asas === 'carga' && (asa === 'carga' || asa === 'evolucao')) ||
    (circuito.acerto.asas === 'arrasto' && asa === 'arrasto') ||
    (circuito.acerto.asas === 'equilibrio' && (asa === 'padrao' || asa === 'evolucao'))
      ? 0.3
      : 0;
  return altura + asas;
}

/** Segundos perdidos por volta com o pneu gasto: pouco até 75%, muito depois. */
export function perdaDoDesgaste(desgaste: number) {
  return desgaste * 0.012 + Math.max(0, desgaste - 75) * 0.09;
}

/** A capacidade da bateria, que cresce com o atributo energia. */
function capacidadeDaBateria(energia: number) {
  return 80 + Math.min(100, Math.max(0, energia)) * 0.3;
}

/** O clima de cada volta (índice 0 = largada). */
export function climasDaCorrida(
  semente: number,
  circuito: CircuitoDaCorrida,
  voltas: number,
  escolha: EscolhaDeClima,
): Clima[] {
  if (escolha !== 'pista') return Array.from({ length: voltas + 1 }, () => escolha);
  const sorte = sorteador(misturar(semente, 0, 0, 1));
  const comeco =
    sorte() < circuito.chanceDeChuva ? 2 + Math.floor(sorte() * Math.max(1, voltas - 4)) : null;
  const forte = sorteador(misturar(semente, 0, 0, 9))() < 0.35;
  return Array.from({ length: voltas + 1 }, (_, volta) =>
    comeco !== null && volta >= comeco ? (forte ? 'forte' : 'leve') : 'seco',
  );
}

interface Piloto {
  carro: CarroNaLargada;
  notas: NotasDoPiloto;
  /** Quem divide o box: a equipe nos oficiais, o próprio carro nos de usuário. */
  box: string;
  tempo: number | null;
  composto: Composto;
  desgaste: number;
  bateria: number;
  capacidade: number;
  boosts: number;
  /** Voltas que faltam para o boost recarregar (0 = carregado). */
  recarga: number;
  motor: ModoDoMotor;
  semBateria: boolean;
  dano: boolean;
}

/** Um incidente da volta, para decidir a bandeira. */
interface Incidente {
  carro: number;
  tipo: 'erro' | 'dano' | 'batida' | 'quebra';
  forte?: boolean;
}

export interface PedidoDaCorridaAoVivo {
  semente: number;
  circuito: CircuitoDaCorrida;
  voltas: number;
  carros: readonly CarroNaLargada[];
  /** O clima escolhido (padrão: o da pista). */
  clima?: EscolhaDeClima | undefined;
  /** Erros, batidas, safety car e bandeiras (padrão: ligados; a versão 3 não tem). */
  incidentes?: boolean | undefined;
  /** Boost de uma carga que recarrega (padrão: sim; as versões 3 a 5 tinham 3 cargas). */
  boostQueRecarrega?: boolean | undefined;
  /**
   * Bandeiras pela gravidade e pelo lugar do incidente, como no regulamento
   * (padrão: sim; as versões 3 a 7 sorteavam só pelo tipo do incidente).
   */
  bandeirasPeloRegulamento?: boolean | undefined;
  /** O grid que saiu da classificação (índices dos carros, do 1º ao último). */
  grid?: readonly number[] | undefined;
  /**
   * As luzes da largada: o tempo de reação de quem joga, pelo índice do carro
   * (null = não apertou, conta como largada média; negativo = queimou). Os
   * outros carros reagem pela sorte. Sem isto (corridas antigas), não conta.
   */
  luzes?: { reacoes: Readonly<Record<string, number | null>> } | undefined;
}

/** Reação abaixo disto é antecipação: largada queimada. */
export const REACAO_MINIMA = 0.1;
/** A punição da largada queimada, somada ao tempo no fim da corrida. */
export const PUNICAO_DA_LARGADA = 5;

/**
 * O efeito da reação às luzes: até 0,3 s ganhos abaixo de 0,2 s, nada entre
 * 0,2 e 0,35 s, até 0,5 s perdidos depois disso; antes de 0,1 s, queimou.
 */
export function efeitoDaReacao(reacao: number | null): { ganho: number; queimou: boolean } {
  if (reacao === null) return { ganho: 0, queimou: false };
  if (reacao < REACAO_MINIMA) return { ganho: 0, queimou: true };
  if (reacao < 0.2)
    return { ganho: Math.round(((0.2 - reacao) / 0.1) * 0.3 * 1000) / 1000, queimou: false };
  if (reacao <= 0.35) return { ganho: 0, queimou: false };
  return { ganho: -Math.min(0.5, Math.round((reacao - 0.35) * 1000) / 1000), queimou: false };
}

/** A sorte da classificação e das luzes (mesma semente da corrida, outros canais). */
export function sorteDaSemente(semente: number, ...partes: number[]) {
  return sorteador(misturar(semente, ...partes));
}

/**
 * O motor da corrida ao vivo. `largada()` dá a volta 0; cada `proximaVolta`
 * anda uma volta com as decisões de quem joga (os outros carros decidem
 * sozinhos, e quem não mandou decisão também).
 */
export class CorridaAoVivo {
  readonly voltas: number;
  readonly historico: VoltaDaCorrida[] = [];
  readonly climas: Clima[];
  protected readonly pilotos: Piloto[];
  protected ordem: number[] = [];
  private maisRapida: { carro: number; tempo: number; volta: number } | null = null;
  private readonly incidentes: boolean;
  private readonly recarrega: boolean;
  private readonly regulamento: boolean;
  /** A neutralização marcada (VSC ou safety car) e as voltas em que vale. */
  private neutralizacao: { tipo: Neutralizacao; inicio: number; fim: number } | null = null;
  /** A volta da bandeira vermelha (a seguinte é a relargada parada, com troca livre). */
  private vermelha: number | null = null;
  private relargadaEm: number | null = null;
  private neutralizacoes = 0;
  private readonly azuis = new Set<number>();

  constructor(protected readonly pedido: PedidoDaCorridaAoVivo) {
    this.voltas = pedido.voltas;
    this.incidentes = pedido.incidentes ?? true;
    this.recarrega = pedido.boostQueRecarrega ?? true;
    this.regulamento = pedido.bandeirasPeloRegulamento ?? true;
    this.climas = climasDaCorrida(
      pedido.semente,
      pedido.circuito,
      pedido.voltas,
      pedido.clima ?? 'pista',
    );
    this.pilotos = pedido.carros.map((carro) => {
      const capacidade = capacidadeDaBateria(carro.atributos.energia);
      return {
        carro,
        notas: carro.piloto?.notas ?? NOTAS_NEUTRAS,
        box: carro.id.startsWith('oficial:') ? `equipe:${carro.equipe}` : `carro:${carro.id}`,
        tempo: 0,
        composto: carro.pneu,
        desgaste: 0,
        bateria: capacidade,
        capacidade,
        boosts: this.recarrega ? CARGAS_DE_BOOST : CARGAS_DE_BOOST_SEM_RECARGA,
        recarga: 0,
        motor: carro.motor,
        semBateria: false,
        dano: false,
      };
    });
  }

  get volta() {
    return this.historico.length - 1;
  }

  get terminou() {
    return this.volta >= this.voltas;
  }

  /** O clima de uma volta. */
  climaDaVolta(volta: number): Clima {
    return this.climas[Math.min(Math.max(0, volta), this.climas.length - 1)] ?? 'seco';
  }

  /** As notas do piloto de um carro (50 em tudo quando não há piloto). */
  notasDoPiloto(indice: number): NotasDoPiloto {
    return this.pilotos[indice]?.notas ?? NOTAS_NEUTRAS;
  }

  /** O pneu e o desgaste atuais de um carro. */
  pneuDoCarro(indice: number) {
    const piloto = this.pilotos[indice];
    return piloto ? { composto: piloto.composto, desgaste: piloto.desgaste } : null;
  }

  /** A sorte de uma volta, de um carro e de um canal. */
  protected sorte(volta: number, carro: number, canal: number) {
    return sorteador(misturar(this.pedido.semente, volta, carro, canal));
  }

  /**
   * Quanto do pit lane conta nesta volta (1 = normal). Os incidentes baixam
   * sob safety car (≈0,5) e safety car virtual (≈0,65).
   */
  protected fatorDoBox(volta: number) {
    const neutra = this.neutralizada(volta);
    return neutra ? FATOR_DO_BOX_NEUTRALIZADO[neutra] : 1;
  }

  /** VSC ou safety car numa volta (pelo que já aconteceu até agora). */
  neutralizada(volta: number): Neutralizacao | null {
    const marcada = this.neutralizacao;
    return marcada && volta >= marcada.inicio && volta <= marcada.fim ? marcada.tipo : null;
  }

  /** A volta da relargada parada depois da vermelha: troca de pneu e conserto de graça. */
  trocaLivre(volta: number) {
    return this.vermelha !== null && volta === this.vermelha + 1;
  }

  /** Quantas vezes a chance de incidente deste carro está acima da normal, na próxima volta. */
  riscoNaProximaVolta(indice: number, decisao?: Pick<DecisaoDaVolta, 'motor' | 'boost'>) {
    const piloto = this.pilotos[indice];
    if (!piloto || piloto.tempo === null) return null;
    const volta = this.volta + 1;
    const pneu = this.pneuDoCarro(indice);
    return multiplicadorDeRisco({
      consistencia: piloto.notas.consistencia,
      clima: this.climaDaVolta(volta),
      composto: pneu?.composto ?? piloto.composto,
      desgaste: pneu?.desgaste ?? 0,
      distancia: this.distanciaAteAFrente(indice),
      perto: this.carrosPerto(indice),
      motor: decisao?.motor ?? piloto.motor,
      boost: decisao?.boost ?? false,
      momento: this.momento(volta),
      tracao: piloto.carro.atributos.tracao,
      dano: piloto.dano,
    });
  }

  private momento(volta: number): FatoresDeRisco['momento'] {
    if (this.neutralizada(volta)) return 'neutralizada';
    if (volta === 1 || this.trocaLivre(volta)) return 'largada';
    return this.relargadaEm === volta ? 'relargada' : 'normal';
  }

  /** Carros a menos de 1 s deste, na frente ou atrás. */
  private carrosPerto(indice: number) {
    const eu = this.pilotos[indice]?.tempo;
    if (eu === null || eu === undefined) return 0;
    return this.pilotos.filter(
      (outro, outroIndice) =>
        outroIndice !== indice && outro.tempo !== null && Math.abs(outro.tempo - eu) < 1,
    ).length;
  }

  private estado(indice: number, box: number | null, boost: boolean): EstadoDoCarro {
    const piloto = this.pilotos[indice] as Piloto;
    return {
      tempo: piloto.tempo === null ? null : Math.round(piloto.tempo * 1000) / 1000,
      composto: piloto.composto,
      desgaste: Math.round(piloto.desgaste),
      bateria: Math.max(0, Math.round((piloto.bateria / piloto.capacidade) * 100)),
      boosts: piloto.boosts,
      ...(this.recarrega
        ? {
            recargaDoBoost: Math.round((1 - piloto.recarga / VOLTAS_PARA_RECARREGAR_O_BOOST) * 100),
          }
        : {}),
      motor: piloto.motor,
      box,
      boost,
      ...(piloto.dano ? { dano: true } : {}),
    };
  }

  /** O ritmo de um carro com o clima da largada (para a classificação). */
  ritmoNaLargada(indice: number) {
    const piloto = this.pilotos[indice];
    return piloto ? this.ritmo(piloto, this.climaDaVolta(0)) : 0;
  }

  /** A reação às luzes de um carro (só nas corridas com as luzes). */
  reacao(indice: number): number | null {
    const luzes = this.pedido.luzes;
    if (!luzes) return null;
    if (String(indice) in luzes.reacoes) return luzes.reacoes[String(indice)] ?? null;
    // Os pilotos de verdade quase sempre largam bem, com a nota de largada ajudando.
    const nota = this.pilotos[indice]?.notas.largada ?? 50;
    return (
      Math.round((0.16 + this.sorte(0, indice, 12)() * 0.2 - (nota - 50) * 0.001) * 1000) / 1000
    );
  }

  /** O ritmo do carro com o piloto, numa volta com este clima. */
  private ritmo(piloto: Piloto, clima: Clima) {
    const carro = ritmoDoCarro(piloto.carro.atributos, pesosDeRitmo(this.pedido.circuito, clima));
    const doPiloto = (piloto.notas.ritmo - 50) * RITMO_POR_PONTO_DO_PILOTO;
    // Na chuva, errar pouco vale ritmo.
    const naChuva = (piloto.notas.consistencia - 50) * 0.03 * CHUVA_NOS_PESOS[clima];
    return carro + doPiloto + naChuva;
  }

  /** A volta 0: o grid, por ritmo e um pouco de sorte (a classificação). */
  largada(): VoltaDaCorrida {
    if (this.historico.length > 0) return this.historico[0] as VoltaDaCorrida;

    const clima = this.climaDaVolta(0);
    const classificado = this.pedido.grid;
    const grid =
      classificado &&
      classificado.length === this.pilotos.length &&
      new Set(classificado).size === classificado.length &&
      classificado.every((indice) => indice >= 0 && indice < this.pilotos.length)
        ? [...classificado]
        : this.pilotos
            .map((piloto, indice) => ({
              indice,
              ritmo: this.ritmo(piloto, clima) + ruido(this.sorte(0, indice, 2)) * 1.5,
            }))
            .sort((a, b) => b.ritmo - a.ritmo)
            .map(({ indice }) => indice);

    for (const [posicao, indice] of grid.entries()) {
      (this.pilotos[indice] as Piloto).tempo = posicao * 0.4;
    }
    this.ordem = grid;

    const volta: VoltaDaCorrida = {
      volta: 0,
      chuva: clima !== 'seco',
      clima,
      carros: this.pilotos.map((_, indice) => this.estado(indice, null, false)),
      ordem: [...grid],
      eventos: [{ volta: 0, tipo: 'largada', carro: grid[0] ?? 0 }],
    };
    this.historico.push(volta);
    return volta;
  }

  /** Distância (s) até o carro da frente, ou null para o líder e quem quebrou. */
  distanciaAteAFrente(indice: number) {
    const posicao = this.ordem.indexOf(indice);
    const eu = this.pilotos[indice]?.tempo;
    const frente = posicao > 0 ? this.pilotos[this.ordem[posicao - 1] ?? -1]?.tempo : null;
    return eu === null || eu === undefined || frente === null || frente === undefined
      ? null
      : eu - frente;
  }

  /** Pode usar o boost na próxima volta: tem carga, bateria e está na janela. */
  podeUsarBoost(indice: number) {
    const piloto = this.pilotos[indice];
    const distancia = this.distanciaAteAFrente(indice);
    return Boolean(
      piloto &&
      piloto.boosts > 0 &&
      piloto.bateria >= GASTO_DO_BOOST &&
      distancia !== null &&
      distancia <= JANELA_DO_BOOST,
    );
  }

  /** Quanto a bateria gasta por volta neste modo, nesta corrida. */
  private gasto(motor: ModoDoMotor) {
    return MOTOR[motor].gasto * (12 / this.voltas);
  }

  /** O desgaste por volta de um pneu, neste clima, com este piloto. */
  private desgastePorVolta(piloto: Piloto, composto: Composto, clima: Clima) {
    const cuidado = 1 - (piloto.notas.pneus - 50) / 500;
    return (
      (100 / (PNEUS[composto].vida * this.voltas)) * DESGASTE_NO_CLIMA[clima][composto] * cuidado
    );
  }

  /** O slick para as voltas que faltam: o mais rápido que aguenta até o fim. */
  private slickPara(faltam: number): Composto {
    const parte = faltam / this.voltas;
    return parte <= PNEUS.macio.vida * 0.9
      ? 'macio'
      : parte <= PNEUS.medio.vida * 0.9
        ? 'medio'
        : 'duro';
  }

  /** O que a equipe decide sozinha (carros oficiais, adversários e piloto automático). */
  decisaoAutomatica(indice: number): DecisaoDaVolta {
    const piloto = this.pilotos[indice] as Piloto;
    const proxima = this.volta + 1;
    const faltam = this.voltas - this.volta;
    const sorte = this.sorte(proxima, indice, 3);
    // A equipe vê o clima da volta que acabou de andar (reage com uma volta de atraso).
    const clima = this.climaDaVolta(this.volta);
    const certo = pneuDoClima(clima);
    let box: Composto | null = null;

    if (certo !== null && piloto.composto !== certo && faltam >= 1) {
      // Choveu (ou mudou a chuva): troca já.
      box = certo;
    } else if (certo === null && PNEUS[piloto.composto].molhado && faltam >= 1) {
      box = this.slickPara(faltam);
    } else {
      const porVolta = this.desgastePorVolta(piloto, piloto.composto, clima);
      const limite = 62 + sorte() * 18;
      if (faltam >= 2 && piloto.desgaste + porVolta * faltam > 105 && piloto.desgaste >= limite) {
        box = certo ?? this.slickPara(faltam);
      }
    }

    const sobra = piloto.bateria - this.gasto('normal') * faltam;
    const motor: ModoDoMotor =
      faltam <= 3 && sobra > (this.gasto('ataque') - this.gasto('normal')) * faltam
        ? 'ataque'
        : sobra < 0
          ? 'economico'
          : 'normal';

    const boost = this.podeUsarBoost(indice) && sorte() < 0.45;
    if (!this.incidentes) return { box, motor, boost };

    const neutra = this.neutralizada(proxima);
    const pneuNovo = certo ?? this.slickPara(faltam);
    if (this.trocaLivre(proxima)) {
      // Bandeira vermelha: pneu novo de graça para quem ainda tem voltas.
      box = piloto.desgaste > 15 || piloto.composto !== pneuNovo ? pneuNovo : box;
    } else if (piloto.dano && faltam >= 1) {
      box = box ?? pneuNovo;
    } else if (neutra && !box && faltam >= 3 && piloto.desgaste >= (neutra === 'sc' ? 35 : 50)) {
      // Box barato: aproveita a neutralização.
      box = pneuNovo;
    }
    return { box, motor, boost: boost && !neutra };
  }

  /**
   * As equipes evitam parar os dois carros na mesma volta: o de trás espera
   * uma volta, a não ser na troca por chuva ou no fim da corrida.
   */
  private evitarFila(escolhas: DecisaoDaVolta[], automaticas: ReadonlySet<number>) {
    const faltam = this.voltas - this.volta;
    const parando = new Set<string>();
    for (const indice of this.ordem) {
      const escolha = escolhas[indice];
      const piloto = this.pilotos[indice];
      if (!escolha?.box || !piloto || piloto.tempo === null) continue;
      const porChuva =
        PNEUS[escolha.box].molhado || PNEUS[escolha.box].molhado !== PNEUS[piloto.composto].molhado;
      const sobSafetyCar = this.neutralizada(this.volta + 1) === 'sc';
      if (
        parando.has(piloto.box) &&
        automaticas.has(indice) &&
        !porChuva &&
        !sobSafetyCar &&
        faltam > 2
      ) {
        escolhas[indice] = { ...escolha, box: null };
        continue;
      }
      parando.add(piloto.box);
    }
  }

  /** Anda uma volta. `decisoes` tem as escolhas de quem joga, pelo índice do carro. */
  proximaVolta(decisoes: ReadonlyMap<number, DecisaoDaVolta> = new Map()): VoltaDaCorrida {
    if (this.historico.length === 0) this.largada();
    if (this.terminou) return this.historico.at(-1) as VoltaDaCorrida;

    const { circuito } = this.pedido;
    const volta = this.volta + 1;
    const clima = this.climaDaVolta(volta);
    const antes = this.climaDaVolta(volta - 1);
    const fator = 12 / this.voltas;
    const eventos: EventoAoVivo[] = [];
    if (clima !== 'seco' && clima !== antes) eventos.push({ volta, tipo: 'chuva', clima });

    const neutra = this.incidentes ? this.neutralizada(volta) : null;
    const livre = this.incidentes && this.trocaLivre(volta);
    const momento = this.incidentes ? this.momento(volta) : 'normal';
    if (livre) this.relargarParado(volta, eventos);
    else if (this.incidentes && this.relargadaEm === volta) {
      eventos.push({ volta, tipo: 'relargada' });
    }

    const automaticas = new Set<number>();
    const escolhas = this.pilotos.map((_, indice) => {
      const decisao = decisoes.get(indice);
      if (decisao) return decisao;
      automaticas.add(indice);
      return this.decisaoAutomatica(indice);
    });
    this.evitarFila(escolhas, automaticas);

    const tempoDaVolta: (number | null)[] = this.pilotos.map(() => null);
    const boxes: (number | null)[] = this.pilotos.map(() => null);
    const boosts: boolean[] = this.pilotos.map(() => false);
    const anteriores = this.pilotos.map((piloto) => piloto.tempo);
    const podeBoost = this.pilotos.map((_, indice) => !neutra && this.podeUsarBoost(indice));
    const distancias = this.pilotos.map((_, indice) => this.distanciaAteAFrente(indice));
    const perto = this.pilotos.map((_, indice) => this.carrosPerto(indice));
    const incidentes: Incidente[] = [];
    // A fila do box de cada equipe nesta volta: até quando o box está ocupado.
    const filaDoBox = new Map<string, number>();

    // Na ordem da pista: quem chega primeiro ao box é atendido primeiro.
    for (const indice of this.ordem) {
      const piloto = this.pilotos[indice] as Piloto;
      if (piloto.tempo === null) continue;

      const escolha = escolhas[indice] as DecisaoDaVolta;
      const sorte = this.sorte(volta, indice, 4);
      piloto.motor = escolha.motor;
      const motor = MOTOR[piloto.motor];

      // Quebra: cai com a confiabilidade e sobe no modo de ataque.
      const fragilidade = Math.max(0, 100 - piloto.carro.atributos.confiabilidade) / 40;
      if (sorte() < 0.0035 * fator * fragilidade * fragilidade * motor.risco) {
        piloto.tempo = null;
        eventos.push({
          volta,
          tipo: 'quebra',
          carro: indice,
          ...this.local(volta, indice, 'quebra'),
        });
        incidentes.push({ carro: indice, tipo: 'quebra' });
        continue;
      }

      let tempo = 0;

      // Box no começo da volta: pit lane + parada (+ fila e erro).
      if (escolha.box && livre) {
        // Bandeira vermelha: a troca é no pit lane, com a corrida parada.
        boxes[indice] = 0;
        piloto.composto = escolha.box;
        piloto.desgaste = 0;
        eventos.push({ volta, tipo: 'parada', carro: indice, composto: escolha.box, parado: 0 });
      } else if (escolha.box) {
        const sorteDoBox = this.sorte(volta, indice, 10);
        const mecanicos = piloto.carro.mecanicos ?? 50;
        const espera = filaDoBox.get(piloto.box) ?? 0;
        const lenta = sorteDoBox() < chanceDeErroNoBox(mecanicos);
        const parado =
          tempoParado(mecanicos) +
          Math.abs(ruido(sorteDoBox)) * 0.15 +
          (lenta ? 3 + sorteDoBox() * 7 : 0);
        const perdido =
          Math.round(
            (travessiaDoBox(circuito.id, this.fatorDoBox(volta)) + espera + parado) * 1000,
          ) / 1000;
        filaDoBox.set(piloto.box, espera + parado + ESPERA_DA_FILA);
        boxes[indice] = perdido;
        tempo += perdido;
        piloto.composto = escolha.box;
        piloto.desgaste = 0;
        piloto.dano = false;
        eventos.push({
          volta,
          tipo: 'parada',
          carro: indice,
          composto: escolha.box,
          parado: Math.round(parado * 10) / 10,
          ...(lenta ? { lenta: true } : {}),
          ...(espera > 0 ? { espera: Math.round(espera * 10) / 10 } : {}),
        });
      }

      if (escolha.boost && podeBoost[indice]) {
        boosts[indice] = true;
        piloto.boosts -= 1;
        if (this.recarrega) piloto.recarga = VOLTAS_PARA_RECARREGAR_O_BOOST;
        piloto.bateria -= GASTO_DO_BOOST;
        eventos.push({ volta, tipo: 'boost', carro: indice });
      }

      if (neutra) {
        // Todos no mesmo ritmo lento: o VSC mantém as distâncias, o safety car junta o pelotão.
        tempo += circuito.tempoDaVolta * LENTIDAO[neutra];
        piloto.desgaste +=
          this.desgastePorVolta(piloto, piloto.composto, clima) * (neutra === 'sc' ? 0.4 : 0.5);
        piloto.bateria = Math.min(
          piloto.capacidade,
          piloto.bateria + piloto.capacidade * (neutra === 'sc' ? 0.12 : 0.08),
        );
      } else {
        tempo +=
          circuito.tempoDaVolta +
          (70 - this.ritmo(piloto, clima)) * SEGUNDOS_POR_PONTO -
          ganhoDoAcerto(piloto.carro.montagem, circuito) -
          motor.ritmo +
          RITMO_DO_PNEU[clima][piloto.composto] +
          perdaDoDesgaste(piloto.desgaste) -
          (boosts[indice] ? 0.5 : 0) -
          (volta === 1 || livre ? (piloto.notas.largada - 50) * 0.012 : 0) -
          (volta === 1 ? efeitoDaReacao(this.reacao(indice)).ganho : 0) +
          (piloto.dano ? 0.6 : 0) +
          ruido(sorte) * 0.25;

        piloto.desgaste += this.desgastePorVolta(piloto, piloto.composto, clima);
        piloto.bateria -= this.gasto(piloto.motor);
        if (piloto.bateria <= 0) {
          piloto.bateria = 0;
          tempo += 1.2;
          if (!piloto.semBateria) {
            piloto.semBateria = true;
            eventos.push({ volta, tipo: 'bateria', carro: indice });
          }
        }
      }

      if (this.incidentes) {
        const risco =
          CHANCE_DE_INCIDENTE *
          fator *
          multiplicadorDeRisco({
            consistencia: piloto.notas.consistencia,
            clima,
            composto: piloto.composto,
            desgaste: piloto.desgaste,
            distancia: distancias[indice] ?? null,
            perto: perto[indice] ?? 0,
            motor: piloto.motor,
            boost: boosts[indice] ?? false,
            momento,
            tracao: piloto.carro.atributos.tracao,
            dano: piloto.dano,
          });
        const sorteDoIncidente = this.sorte(volta, indice, 6);
        if (sorteDoIncidente() < risco) {
          const tipo = sorteDoIncidente();
          if (tipo < 0.6) {
            tempo += 3 + sorteDoIncidente() * 5;
            eventos.push({
              volta,
              tipo: 'erro',
              carro: indice,
              ...this.local(volta, indice, 'erro'),
            });
            incidentes.push({ carro: indice, tipo: 'erro' });
          } else if (tipo < 0.82 && !piloto.dano) {
            tempo += 1 + sorteDoIncidente() * 2;
            piloto.dano = true;
            eventos.push({
              volta,
              tipo: 'dano',
              carro: indice,
              ...this.local(volta, indice, 'dano'),
            });
            incidentes.push({ carro: indice, tipo: 'dano' });
          } else {
            const forte = sorteDoIncidente() < 0.2;
            piloto.tempo = null;
            eventos.push({
              volta,
              tipo: 'batida',
              carro: indice,
              ...(forte ? { forte } : {}),
              ...this.local(volta, indice, 'batida', forte),
            });
            incidentes.push({ carro: indice, tipo: 'batida', forte });
            continue;
          }
        }
      }

      tempoDaVolta[indice] = tempo;
      piloto.tempo = (anteriores[indice] ?? 0) + tempo;
    }

    let amarela = false;
    let trecho: number | undefined;
    if (neutra === 'sc') {
      this.juntarOPelotao(volta, anteriores, tempoDaVolta);
    } else if (neutra === null) {
      this.resolverUltrapassagens(
        volta,
        anteriores,
        tempoDaVolta,
        boosts,
        boxes,
        eventos,
        incidentes.length > 0 ? 0.4 : 0,
        incidentes,
      );
      const naPista = this.regulamento
        ? incidentes.filter((item) => this.gravidade(volta, item).situacao !== 'box')
        : incidentes;
      if (this.incidentes && naPista.length > 0) {
        amarela = true;
        trecho = this.amarela(volta, naPista, anteriores, tempoDaVolta);
      }
      if (this.incidentes) this.bandeirasAzuis(volta, eventos);
    }

    for (const [indice, tempo] of tempoDaVolta.entries()) {
      const limpo = tempo === null || boxes[indice] !== null || neutra ? null : tempo;
      if (limpo !== null && (!this.maisRapida || limpo < this.maisRapida.tempo)) {
        this.maisRapida = { carro: indice, tempo: limpo, volta };
      }
    }

    this.ordem = this.ordemAtual();

    // Largada queimada: a punição entra no tempo no fim da corrida.
    if (volta === 1 || volta === this.voltas) {
      for (const [indice, piloto] of this.pilotos.entries()) {
        if (!efeitoDaReacao(this.reacao(indice)).queimou) continue;
        if (volta === 1) eventos.push({ volta, tipo: 'largada-queimada', carro: indice });
        if (volta === this.voltas && piloto.tempo !== null) {
          piloto.tempo += PUNICAO_DA_LARGADA;
          eventos.push({ volta, tipo: 'punicao', carro: indice, tempo: PUNICAO_DA_LARGADA });
        }
      }
      if (volta === this.voltas) this.ordem = this.ordemAtual();
    }

    if (this.incidentes) {
      const marcada = this.neutralizacao;
      if (marcada && marcada.fim === volta) {
        eventos.push({ volta, tipo: marcada.tipo === 'sc' ? 'safety-car-sai' : 'vsc-fim' });
      }
      if (!neutra && !livre && this.relargadaEm !== volta) {
        this.neutralizar(volta, incidentes, clima, eventos);
      }
    }

    if (volta === this.voltas && this.maisRapida) {
      eventos.push({
        volta: this.maisRapida.volta,
        tipo: 'volta-mais-rapida',
        carro: this.maisRapida.carro,
        tempo: Math.round(this.maisRapida.tempo * 1000) / 1000,
      });
    }

    // O boost recarrega uma parte a cada volta em que não foi usado.
    if (this.recarrega) {
      for (const [indice, piloto] of this.pilotos.entries()) {
        if (boosts[indice] || piloto.recarga === 0) continue;
        piloto.recarga -= 1;
        if (piloto.recarga === 0) piloto.boosts = CARGAS_DE_BOOST;
      }
    }

    const bandeira: BandeiraDaCorrida =
      this.vermelha === volta ? 'vermelha' : (neutra ?? (amarela ? 'amarela' : 'verde'));
    const resultado: VoltaDaCorrida = {
      volta,
      chuva: clima !== 'seco',
      clima,
      ...(this.incidentes ? { bandeira } : {}),
      ...(trecho === undefined ? {} : { trecho }),
      carros: this.pilotos.map((_, indice) =>
        this.estado(indice, boxes[indice] ?? null, boosts[indice] ?? false),
      ),
      ordem: [...this.ordem],
      eventos,
    };
    this.historico.push(resultado);
    return resultado;
  }

  /** Relargada parada depois da vermelha: os carros voltam ao grid na ordem e a asa é consertada. */
  private relargarParado(volta: number, eventos: EventoAoVivo[]) {
    const naPista = this.ordem.filter((indice) => this.pilotos[indice]?.tempo !== null);
    const base = this.pilotos[naPista[0] ?? -1]?.tempo ?? 0;
    for (const [posicao, indice] of naPista.entries()) {
      const piloto = this.pilotos[indice] as Piloto;
      piloto.tempo = base + posicao * 0.4;
      piloto.dano = false;
    }
    eventos.push({ volta, tipo: 'relargada' });
  }

  /** Safety car: o pelotão anda junto atrás dele, a menos de 1 s um do outro. */
  private juntarOPelotao(
    volta: number,
    anteriores: readonly (number | null)[],
    tempoDaVolta: (number | null)[],
  ) {
    const naPista = this.pilotos
      .map((piloto, indice) => ({ indice, tempo: piloto.tempo }))
      .filter((item): item is { indice: number; tempo: number } => item.tempo !== null)
      .sort((a, b) => a.tempo - b.tempo);
    let frente: number | null = null;
    for (const { indice, tempo } of naPista) {
      const piloto = this.pilotos[indice] as Piloto;
      const sorte = this.sorte(volta, indice + 1000, 8);
      piloto.tempo = frente === null ? tempo : frente + 0.6 + sorte() * 0.3;
      tempoDaVolta[indice] = piloto.tempo - (anteriores[indice] ?? 0);
      frente = piloto.tempo;
    }
  }

  /**
   * Bandeira amarela no trecho do incidente: quem vem atrás de quem errou ou
   * bateu tira o pé (mais na amarela dupla, com carro parado). Devolve o trecho.
   */
  private amarela(
    volta: number,
    incidentes: readonly Incidente[],
    anteriores: readonly (number | null)[],
    tempoDaVolta: (number | null)[],
  ) {
    const primeiro = incidentes[0] as Incidente;
    const parado = incidentes.some((item) => item.tipo === 'batida' || item.tipo === 'quebra');
    const posicao = this.ordem.indexOf(primeiro.carro);
    for (const indice of this.ordem.slice(posicao + 1)) {
      const piloto = this.pilotos[indice] as Piloto;
      if (piloto.tempo === null || incidentes.some((item) => item.carro === indice)) continue;
      piloto.tempo += parado ? 0.5 : 0.2;
      tempoDaVolta[indice] = piloto.tempo - (anteriores[indice] ?? 0);
    }
    return Math.round((0.1 + this.sorte(volta, primeiro.carro, 8)() * 0.8) * 100) / 100;
  }

  /** Bandeira azul: quem vai levar volta do líder deixa passar e perde um pouco. */
  private bandeirasAzuis(volta: number, eventos: EventoAoVivo[]) {
    const lider = Math.min(
      ...this.pilotos.map((piloto) => piloto.tempo ?? Number.POSITIVE_INFINITY),
    );
    const umaVolta = this.pedido.circuito.tempoDaVolta;
    for (const [indice, piloto] of this.pilotos.entries()) {
      if (piloto.tempo === null) continue;
      const atras = piloto.tempo - lider;
      if (atras >= umaVolta - 1.5 && atras < umaVolta + 1) {
        piloto.tempo += 0.4;
        if (!this.azuis.has(indice)) {
          this.azuis.add(indice);
          eventos.push({ volta, tipo: 'bandeira-azul', carro: indice });
        }
      }
    }
  }

  /** Versões 3 a 7: a bandeira saía só do tipo do incidente. */
  private pedidoAntigo(volta: number, incidente: Incidente, clima: Clima) {
    const sorte = this.sorte(volta, incidente.carro, 8);
    sorte();
    const valor = sorte();
    return incidente.tipo === 'erro'
      ? 'nada'
      : incidente.tipo === 'dano'
        ? valor < 0.2
          ? 'vsc'
          : 'nada'
        : incidente.tipo === 'quebra'
          ? valor < 0.6
            ? 'nada'
            : valor < 0.85
              ? 'vsc'
              : 'sc'
          : incidente.forte
            ? (clima === 'forte' && valor < 0.5) || valor < 0.25
              ? 'vermelha'
              : 'sc'
            : valor < 0.3
              ? 'vsc'
              : 'sc';
  }

  /**
   * Onde foi e como ficou o carro, e a bandeira que isso pede (art. 55 e 56):
   * rodada e asa perdida só amarela; quebra que chega à garagem, nada; carro
   * parado fora da pista, amarela ou VSC; destroços, VSC (pouco) ou safety car
   * (batida); carro parado na pista, safety car; barreira destruída, vermelha.
   */
  private gravidade(
    volta: number,
    incidente: Incidente,
    clima: Clima = 'seco',
  ): { situacao: SituacaoDoIncidente; onde: number; pede: 'nada' | 'vsc' | 'sc' | 'vermelha' } {
    const sorte = this.sorte(volta, incidente.carro, 8);
    const onde = Math.round((0.1 + sorte() * 0.8) * 100) / 100;
    const valor = sorte();
    const outro = sorte();
    switch (incidente.tipo) {
      case 'erro':
        return { situacao: 'rodada', onde, pede: 'nada' };
      case 'dano':
        return valor < 0.25
          ? { situacao: 'destrocos', onde, pede: 'vsc' }
          : { situacao: 'asa', onde, pede: 'nada' };
      case 'quebra':
        return valor < 0.5
          ? { situacao: 'box', onde, pede: 'nada' }
          : valor < 0.88
            ? { situacao: 'escape', onde, pede: outro < 0.45 ? 'vsc' : 'nada' }
            : { situacao: 'pista', onde, pede: 'sc' };
      case 'batida':
        if (incidente.forte) {
          const barreira = valor < (clima === 'forte' ? 0.5 : 0.3);
          return { situacao: 'barreira', onde, pede: barreira ? 'vermelha' : 'sc' };
        }
        return valor < 0.4
          ? { situacao: 'escape', onde, pede: 'vsc' }
          : { situacao: 'destrocos', onde, pede: 'sc' };
    }
  }

  /** O que vai no evento do incidente: como ficou o carro e onde (só nas bandeiras novas). */
  private local(volta: number, carro: number, tipo: Incidente['tipo'], forte?: boolean) {
    if (!this.incidentes || !this.regulamento) return {};
    const { situacao, onde } = this.gravidade(volta, {
      carro,
      tipo,
      ...(forte ? { forte } : {}),
    });
    return { situacao, onde };
  }

  /**
   * Depois dos incidentes da volta: VSC, safety car ou vermelha (o mais grave).
   * Nas 2 últimas voltas o safety car vira VSC e o VSC só amarela.
   */
  private neutralizar(
    volta: number,
    incidentes: readonly Incidente[],
    clima: Clima,
    eventos: EventoAoVivo[],
  ) {
    const ordem = { nada: 0, vsc: 1, sc: 2, vermelha: 3 } as const;
    let pior: keyof typeof ordem = 'nada';
    let causa: Incidente | null = null;
    for (const incidente of incidentes) {
      const pede = this.regulamento
        ? this.gravidade(volta, incidente, clima).pede
        : this.pedidoAntigo(volta, incidente, clima);
      if (ordem[pede] > ordem[pior]) {
        pior = pede;
        causa = incidente;
      }
    }
    if (pior === 'nada' || volta >= this.voltas) return;

    const limite = this.voltas >= TAMANHOS_DA_CORRIDA.longa ? 3 : 2;
    if (this.neutralizacoes >= limite) return;
    if (volta >= this.voltas - 2) {
      pior = pior === 'vsc' ? 'nada' : 'vsc';
      if (pior === 'nada') return;
    }
    this.neutralizacoes += 1;

    const motivo =
      this.regulamento && causa
        ? { carro: causa.carro, ...this.local(volta, causa.carro, causa.tipo, causa.forte) }
        : {};
    if (pior === 'vermelha') {
      this.vermelha = volta;
      eventos.push({ volta, tipo: 'bandeira-vermelha', ...motivo });
      return;
    }
    const tamanho = this.voltas >= TAMANHOS_DA_CORRIDA.longa ? 'longa' : 'normal';
    const fim = Math.min(this.voltas, volta + DURACAO[pior][tamanho]);
    this.neutralizacao = { tipo: pior, inicio: volta + 1, fim };
    this.relargadaEm = fim < this.voltas ? fim + 1 : null;
    eventos.push({ volta, tipo: pior === 'sc' ? 'safety-car' : 'vsc', ...motivo });
  }

  /**
   * Na pista não dá para passar sem ser bem mais rápido: quem chega colado no
   * carro da frente sem ritmo (ou sem boost) para de ganhar tempo atrás dele.
   * O ataque de quem vem atrás diminui a diferença que precisa; o de quem
   * está na frente (a defesa) aumenta. Com incidentes, a tentativa que fica
   * por pouco pode acabar em toque.
   */
  private resolverUltrapassagens(
    volta: number,
    antes: readonly (number | null)[],
    tempoDaVolta: (number | null)[],
    boosts: readonly boolean[],
    boxes: readonly (number | null)[],
    eventos: EventoAoVivo[],
    margem = 0,
    incidentes: Incidente[] = [],
  ) {
    const resolvidos: number[] = [];

    for (const indice of this.ordem) {
      const piloto = this.pilotos[indice] as Piloto;
      if (piloto.tempo === null) continue;

      const sorte = this.sorte(volta, indice, 5);
      for (let posicao = resolvidos.length - 1; posicao >= 0; posicao -= 1) {
        const frente = resolvidos[posicao] as number;
        const daFrente = this.pilotos[frente] as Piloto;
        const tempoDaFrente = daFrente.tempo ?? 0;
        if (piloto.tempo >= tempoDaFrente + COLADO) break;

        // Quem parou no box nesta volta não briga por posição.
        const ganho = (tempoDaVolta[frente] ?? 0) - (tempoDaVolta[indice] ?? 0);
        const habilidade =
          (1 - (piloto.notas.ataque - 50) / 150) * (1 + (daFrente.notas.ataque - 50) / 250);
        const precisa = (boosts[indice] ? 0.15 : 0.9) * habilidade + (sorte() - 0.5) * 0.3 + margem;
        const passa = boxes[frente] !== null || (boxes[indice] === null && ganho > precisa);

        if (!passa) {
          if (this.incidentes && boxes[indice] === null && ganho > precisa - 0.3) {
            this.toque(volta, indice, frente, antes, tempoDaVolta, eventos, incidentes);
            if (piloto.tempo === null) break;
            if (daFrente.tempo === null) {
              // O da frente abandonou no toque: sai da briga.
              resolvidos.splice(posicao, 1);
              continue;
            }
          }
          piloto.tempo = tempoDaFrente + COLADO + sorte() * 0.2;
          tempoDaVolta[indice] = piloto.tempo - (antes[indice] ?? 0);
          break;
        }

        if (piloto.tempo > tempoDaFrente - 0.1) {
          piloto.tempo = tempoDaFrente - 0.1;
          tempoDaVolta[indice] = piloto.tempo - (antes[indice] ?? 0);
        }
        if (boxes[frente] === null) {
          eventos.push({ volta, tipo: 'ultrapassagem', carro: indice, alvo: frente });
        }
      }

      if (piloto.tempo === null) continue;
      resolvidos.push(indice);
      resolvidos.sort((a, b) => (this.pilotos[a]?.tempo ?? 0) - (this.pilotos[b]?.tempo ?? 0));
    }
  }

  /**
   * A tentativa de ultrapassagem que ficou por pouco: às vezes vira toque. Na
   * maioria os dois só perdem tempo; às vezes um fica com a asa danificada; e
   * raramente um abandona.
   */
  private toque(
    volta: number,
    atras: number,
    frente: number,
    antes: readonly (number | null)[],
    tempoDaVolta: (number | null)[],
    eventos: EventoAoVivo[],
    incidentes: Incidente[],
  ) {
    const deTras = this.pilotos[atras] as Piloto;
    const daFrente = this.pilotos[frente] as Piloto;
    const sorte = this.sorte(volta, atras, 7);
    const consistencia = (deTras.notas.consistencia + daFrente.notas.consistencia) / 2;
    const agressivo = 1 + (deTras.notas.ataque - daFrente.notas.ataque) / 200;
    const chance = 0.012 * (12 / this.voltas) * (1.6 - (1.2 * consistencia) / 100) * agressivo;
    if (sorte() >= chance) return;

    const resultado = sorte();
    const vitima = sorte() < 0.5 ? atras : frente;
    const alvo = this.pilotos[vitima] as Piloto;
    eventos.push({ volta, tipo: 'toque', carro: atras, alvo: frente });

    if (resultado < 0.6) {
      for (const indice of [atras, frente]) {
        const piloto = this.pilotos[indice] as Piloto;
        if (piloto.tempo === null) continue;
        piloto.tempo += 0.5 + sorte();
        tempoDaVolta[indice] = piloto.tempo - (antes[indice] ?? 0);
      }
    } else if (resultado < 0.9 && !alvo.dano) {
      alvo.dano = true;
      alvo.tempo = (alvo.tempo ?? 0) + 1 + sorte();
      tempoDaVolta[vitima] = alvo.tempo - (antes[vitima] ?? 0);
      eventos.push({ volta, tipo: 'dano', carro: vitima, ...this.local(volta, vitima, 'dano') });
      incidentes.push({ carro: vitima, tipo: 'dano' });
    } else {
      alvo.tempo = null;
      tempoDaVolta[vitima] = null;
      eventos.push({
        volta,
        tipo: 'batida',
        carro: vitima,
        ...this.local(volta, vitima, 'batida'),
      });
      incidentes.push({ carro: vitima, tipo: 'batida' });
    }
  }

  private ordemAtual() {
    const naPista = this.pilotos
      .map((piloto, indice) => ({ indice, tempo: piloto.tempo }))
      .filter((item): item is { indice: number; tempo: number } => item.tempo !== null)
      .sort((a, b) => a.tempo - b.tempo)
      .map(({ indice }) => indice);
    // Quem quebrou vai para o fim, na ordem em que estava.
    const fora = this.ordem.filter((indice) => !naPista.includes(indice));
    return [...naPista, ...fora.reverse()];
  }

  /** Anda até o fim com as decisões automáticas (e as fixas, se houver). */
  terminar(decisoes: ReadonlyMap<number, DecisaoDaVolta> = new Map()) {
    const novas: VoltaDaCorrida[] = [];
    while (!this.terminou) novas.push(this.proximaVolta(decisoes));
    return novas;
  }

  /** A ordem de chegada. */
  get chegada() {
    return [...this.ordem];
  }
}

/** Um carro de corrida (da garagem ou oficial) pronto para a largada ao vivo. */
export function paraLargada(
  carro: CarroNaCorrida,
  pneu: Composto,
  motor: ModoDoMotor,
  extras: { piloto?: PilotoNaCorrida | undefined; mecanicos?: number | undefined } = {},
): CarroNaLargada {
  return {
    id: carro.id,
    nome: carro.nome,
    equipe: carro.equipe,
    atributos: carro.atributos,
    ...(carro.montagem ? { montagem: carro.montagem } : {}),
    pneu,
    motor,
    ...(extras.piloto ? { piloto: extras.piloto } : {}),
    ...(extras.mecanicos === undefined ? {} : { mecanicos: extras.mecanicos }),
  };
}

/** O pneu de largada de um carro automático: no seco, quase sempre médio; na chuva, o certo. */
export function pneuDeLargada(semente: number, indice: number, clima: Clima = 'seco'): Composto {
  const certo = pneuDoClima(clima);
  if (certo) return certo;
  const sorte = sorteador(misturar(semente, indice, 7))();
  return sorte < 0.25 ? 'macio' : sorte < 0.85 ? 'medio' : 'duro';
}

/**
 * Refaz uma corrida ao vivo do começo ao fim (ou até a volta `ate`): a
 * semente, os carros e as decisões de quem jogou (uma por volta, a partir da
 * volta 1). Também serve para mudar a decisão de uma volta que já andou (o
 * boost na hora): refaz com a decisão nova e a corrida segue dali.
 */
export function refazerCorridaAoVivo(
  pedido: PedidoDaCorridaAoVivo,
  jogador: number | null,
  decisoes: readonly (DecisaoDaVolta | null)[],
  ate = pedido.voltas,
) {
  const corrida = new CorridaAoVivo(pedido);
  corrida.largada();
  for (let volta = 1; volta <= ate; volta += 1) {
    const decisao = decisoes[volta - 1];
    corrida.proximaVolta(jogador !== null && decisao ? new Map([[jogador, decisao]]) : new Map());
  }
  return corrida;
}

/**
 * Refaz uma corrida da sala ao vivo (até a volta `ate`): as decisões de todos
 * os jogadores, pelo índice do carro, uma por volta a partir da volta 1.
 */
export function refazerCorridaDaSala(
  pedido: PedidoDaCorridaAoVivo,
  porCarro: readonly (readonly (DecisaoDaVolta | null)[])[],
  ate = pedido.voltas,
) {
  const corrida = new CorridaAoVivo(pedido);
  corrida.largada();
  for (let volta = 1; volta <= ate; volta += 1) {
    const decisoes = new Map<number, DecisaoDaVolta>();
    porCarro.forEach((doCarro, indice) => {
      const decisao = doCarro[volta - 1];
      if (decisao) decisoes.set(indice, decisao);
    });
    corrida.proximaVolta(decisoes);
  }
  return corrida;
}

/** Pontos da corrida de verdade, do 1º ao 10º. */
export const PONTOS_POR_POSICAO = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1] as const;

export interface LinhaDosConstrutores {
  /** O id da equipe (oficiais) ou do carro (usuário). */
  chave: string;
  equipe: string;
  /** Os carros da equipe, pelo índice. */
  carros: number[];
  pontos: number;
}

/**
 * A classificação de construtores da corrida: os pontos dos dois pilotos de
 * cada equipe somados. O carro de um usuário conta como equipe própria.
 */
export function construtoresDaCorrida(
  carros: readonly Pick<CarroNaTela, 'id' | 'equipe'>[],
  chegada: readonly number[],
  abandonos: ReadonlySet<number> = new Set(),
): LinhaDosConstrutores[] {
  const linhas = new Map<string, LinhaDosConstrutores>();
  for (const [indice, carro] of carros.entries()) {
    const chave = carro.id.startsWith('oficial:') ? `equipe:${carro.equipe}` : `carro:${carro.id}`;
    const linha = linhas.get(chave) ?? { chave, equipe: carro.equipe, carros: [], pontos: 0 };
    linha.carros.push(indice);
    linhas.set(chave, linha);
  }
  for (const [posicao, indice] of chegada.entries()) {
    if (abandonos.has(indice)) continue;
    const carro = carros[indice];
    if (!carro) continue;
    const chave = carro.id.startsWith('oficial:') ? `equipe:${carro.equipe}` : `carro:${carro.id}`;
    const linha = linhas.get(chave);
    if (linha) linha.pontos += PONTOS_POR_POSICAO[posicao] ?? 0;
  }
  return [...linhas.values()].sort(
    (a, b) =>
      b.pontos - a.pontos ||
      Math.min(...a.carros.map((i) => chegada.indexOf(i))) -
        Math.min(...b.carros.map((i) => chegada.indexOf(i))),
  );
}

/** Converte uma corrida antiga (simulação de uma vez) para a tela nova. */
export function voltasDaCorridaAntiga(resultado: ResultadoDaCorrida): VoltaDaCorrida[] {
  return Array.from({ length: resultado.voltas + 1 }, (_, volta) => {
    const ordem = resultado.tempos
      .map((linha, indice) => ({ indice, tempo: linha[volta] ?? null }))
      .sort((a, b) => (a.tempo === null ? 1 : b.tempo === null ? -1 : a.tempo - b.tempo))
      .map(({ indice }) => indice);
    return {
      volta,
      chuva: resultado.chuva !== null && volta >= resultado.chuva,
      carros: resultado.tempos.map((linha) => ({
        tempo: linha[volta] ?? null,
        composto: 'medio' as const,
        desgaste: 0,
        bateria: 100,
        boosts: 0,
        motor: 'normal' as const,
        box: null,
        boost: false,
      })),
      ordem,
      eventos: resultado.eventos
        .filter((evento) => evento.volta === volta)
        .map((evento) => ({ ...evento })) as EventoAoVivo[],
    };
  });
}
