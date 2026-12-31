import { z } from 'zod';
import { textoDoCapaceteSchema } from './capacete.js';
import { textoDoTrajeSchema } from './traje.js';
import { CLIMAS, type EscolhaDeClima, ESCOLHAS_DE_CLIMA } from './corrida-clima.js';
import {
  BANDEIRAS_DA_CORRIDA,
  type Composto,
  COMPOSTOS_DA_CORRIDA,
  LADOS_DO_DUELO,
  SITUACOES_DO_INCIDENTE,
} from './corrida-regras.js';
import { type CircuitoDaCorrida, type ModoDoMotor, MODOS_DO_MOTOR } from './corrida.js';
import { TAMANHO_DO_TEXTO_DOS_DECALQUES, textoDosDecalquesSchema } from './decalques.js';
import { deslizeSchema } from './erros-na-pista.js';
import {
  type AcertoDoCarro,
  acertoDoCarroSchema,
  type Atributo,
  ATRIBUTOS_DO_CARRO,
  type Montagem,
} from './garagem.js';
import { type PilotoNaCorrida, pilotoNaCorridaSchema } from './grid-oficial.js';
import { textoDoKitSchema } from './kit.js';
import { type ModificadoresDoPiloto, modificadoresSchema } from './modificadores.js';
import { integridadeDasPecasSchema, PECAS_DO_CARRO } from './pecas-na-corrida.js';
import { paradaJogadaSchema } from './pit-pop.js';
import { pinturaGuardavel } from './sua-pintura.js';
import { type VeiculoId, VEICULOS, VEICULOS_IDS } from './veiculos.js';

/**
 * Os formatos da corrida ao vivo: o que vai para a tela, para a API e para o
 * banco (decisão, carro, volta, evento e o pedido da corrida).
 */

export const decisaoDaVoltaSchema = z.object({
  /** Parar no box no começo da volta e pôr este composto. */
  box: z.enum(COMPOSTOS_DA_CORRIDA).nullable(),
  motor: z.enum(MODOS_DO_MOTOR),
  boost: z.boolean(),
  /**
   * Duelo de DRS (regras da temporada): a qualidade do apertar na zona, de 0
   * a 1 (null ou sem: não abriu), o lado do ataque e o lado da defesa.
   */
  drs: z.number().min(0).max(1).nullable().optional(),
  ataque: z.enum(LADOS_DO_DUELO).optional(),
  defesa: z.enum(LADOS_DO_DUELO).optional(),
  /**
   * Pit Pop: o erro de cada aperto de porca na parada desta volta (sem: a
   * equipe fez sozinha). O tempo parado sai das notas, não da sorte.
   */
  parada: paradaJogadaSchema.optional(),
  /**
   * Integridade das peças (versões 18 e 19): consertar as peças no box nesta
   * parada (sem: a equipe conserta o que estiver abaixo de 70%).
   */
  conserto: z.boolean().optional(),
  /**
   * Overtake de 11 s (versões 20 e 21): a hora em que apertou, em segundos
   * desde o começo da volta do carro (sem o box). Sem: no começo da volta.
   */
  overtakeEm: z.number().min(0).max(600).optional(),
  /**
   * Motor em tempo real (versões 24 e 25): a hora em que apertou Defender, em
   * segundos desde o começo da volta do carro (sem o box). O lado é `defesa`.
   */
  defesaEm: z.number().min(0).max(600).optional(),
  /** O box veio do plano da equipe, e não de um toque de quem joga (versões 28 e 29). */
  doPlano: z.boolean().optional(),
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
  /** O acerto escolhido antes da corrida (regras da temporada; sem: vale a montagem). */
  acerto?: AcertoDoCarro | undefined;
  /** A pintura da garagem (só para a tela; não muda a simulação). */
  pintura?: string | undefined;
  /** Os adesivos da garagem (texto de decalquesParaTexto), também só para a tela. */
  adesivos?: string | undefined;
  /** As peças trocadas do veículo (texto de kitParaTexto), também só para a tela. */
  kit?: string | undefined;
  /** O capacete do piloto (veja capacete.ts), também só para a tela. */
  capacete?: string | undefined;
  traje?: string | undefined;
  /** O veículo especial (kart, carro histórico). Sem ele: o F1 de 2026 da equipe. Só para a tela. */
  veiculo?: VeiculoId | undefined;
  /**
   * O piloto resolvido (atributos, tokens e o nível da IA). Sem ele (corridas
   * antigas), valem só as notas do piloto, como antes.
   */
  modificadores?: ModificadoresDoPiloto | undefined;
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
  acerto: acertoDoCarroSchema.optional(),
  pintura: z.string().max(60).refine(pinturaGuardavel, { error: 'Pintura inválida.' }).optional(),
  adesivos: textoDosDecalquesSchema.optional(),
  kit: textoDoKitSchema.optional(),
  capacete: textoDoCapaceteSchema.optional(),
  traje: textoDoTrajeSchema.optional(),
  modificadores: modificadoresSchema.optional(),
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
  /**
   * O que resta no tanque, em % (versões 34 e 35). Quem tem este campo e corre de
   * kart não tem bateria: ela fica em 100.
   */
  combustivel: z.number().int().min(0).max(100).optional(),
  boosts: z.number().int(),
  /** Quanto o boost já recarregou, em % (100 = pronto). Só nas corridas com recarga. */
  recargaDoBoost: z.number().int().min(0).max(100).optional(),
  motor: z.enum(MODOS_DO_MOTOR),
  /** Segundos perdidos no box nesta volta (null se não parou). */
  box: z.number().nullable(),
  boost: z.boolean(),
  /** Asa danificada (bandeira preta e laranja) até parar no box. */
  dano: z.boolean().optional(),
  /** Carro de jogador há voltas sem ordens: perde ritmo até a próxima (versões 28 e 29). */
  semOrdens: z.boolean().optional(),
  /** Regras da temporada: o DRS está liberado para este carro na próxima volta. */
  drs: z.boolean().optional(),
  /** Regras da temporada: a asa abriu nesta volta, com esta qualidade (0 a 1). */
  asaAberta: z.number().optional(),
  /** Regras da temporada: bateria sem carga nesta volta (clipping). */
  clipping: z.boolean().optional(),
  /** Motor realista: tempo de corrida ao fim do 1º e do 2º setor. */
  parciais: z.array(z.number()).length(2).optional(),
  /** Motor realista: velocidade média da volta (km/h), do comprimento real da pista. */
  kmh: z.number().int().optional(),
  /** Integridade das peças, em % (versões 18 e 19). */
  pecas: integridadeDasPecasSchema.optional(),
  /** Overtake de 11 s: quando liga e desliga, no tempo de corrida (versões 20 e 21). */
  overtake: z.tuple([z.number(), z.number()]).optional(),
  /**
   * Motor em tempo real (versões 24 e 25): o tempo de corrida em cada marco
   * da volta (de 1/24 a 23/24) e o lado na pista (−1 a 1) em cada marco, da
   * linha de saída à de chegada (25 valores).
   */
  marcos: z.array(z.number()).optional(),
  lados: z.array(z.number()).optional(),
  /** Os erros de pilotagem da volta, com lugar e hora (versões 26 e 27). */
  deslizes: z.array(deslizeSchema).optional(),
});

export type EstadoDoCarro = z.infer<typeof estadoDoCarroSchema>;

export const TIPOS_DE_EVENTO_AO_VIVO = [
  'largada',
  'ultrapassagem',
  'parada',
  'bateria',
  'combustivel',
  'quebra',
  'chuva',
  'chuva-vem',
  'chuva-para',
  'pista-seca',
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
  'drs',
  'drs-habilitado',
  'drs-desabilitado',
  'furo',
  'tentativa',
  'overtake',
  'peca',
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
  /** Pit Pop: foi você que apertou as porcas. */
  jogada: z.boolean().optional(),
  /** Na chuva: a intensidade. */
  clima: z.enum(CLIMAS).optional(),
  /** No aviso da chuva: em quantas voltas ela chega. */
  faltam: z.number().int().optional(),
  /** Na batida: forte (pode parar a corrida). */
  forte: z.boolean().optional(),
  /**
   * No incidente e na bandeira que ele chamou: como ficou o carro e onde, de 0
   * a 1 na volta (corridas antigas não têm). Na bandeira, `carro` é a causa.
   */
  situacao: z.enum(SITUACOES_DO_INCIDENTE).optional(),
  onde: z.number().optional(),
  /** No duelo de DRS: a qualidade da abertura e os lados de ataque e defesa. */
  qualidade: z.number().optional(),
  ataque: z.enum(LADOS_DO_DUELO).optional(),
  defesa: z.enum(LADOS_DO_DUELO).optional(),
  /** Motor realista: o setor da tentativa e da ultrapassagem (1 = reta principal). */
  setor: z.number().int().min(1).max(3).optional(),
  /** Tempo real com a volta de 2026: a disputa foi na freada (aí `setor` é o setor da volta). */
  freada: z.boolean().optional(),
  /**
   * Integridade das peças: a peça do aviso (ou da quebra), como ficou, se foi
   * um defeito de repente; na parada, se consertou as peças.
   */
  peca: z.enum(PECAS_DO_CARRO).optional(),
  integridade: z.number().int().optional(),
  defeito: z.boolean().optional(),
  conserto: z.boolean().optional(),
});

export type EventoAoVivo = z.infer<typeof eventoAoVivoSchema>;

export const voltaDaCorridaSchema = z.object({
  volta: z.number().int(),
  chuva: z.boolean(),
  /**
   * O clima da volta (corridas antigas não têm: seco, ou leve se `chuva`).
   * Com a pista secando, é o da pista: 'leve' até a metade, depois 'seco'.
   */
  clima: z.enum(CLIMAS).optional(),
  /** Parou de chover e a pista está secando: o quanto ainda está molhada (versões 30 e 31). */
  molhada: z.number().min(0).max(1).optional(),
  /** A bandeira da volta (corridas antigas não têm: verde). */
  bandeira: z.enum(BANDEIRAS_DA_CORRIDA).optional(),
  /** Onde foi o incidente da amarela, de 0 a 1 na volta. */
  trecho: z.number().optional(),
  /** Só na largada (volta 0): corrida com a asa ativa de 2026, sem DRS (versões 14 e 15). */
  asaAtiva: z.literal(true).optional(),
  /** Só na largada (volta 0): o Overtake liga na hora e dura 11 s (versões 20 e 21). */
  overtakeNaHora: z.literal(true).optional(),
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
  /** Nas divisões de base da carreira: o nome de verdade da equipe (`equipe` dá o carro). */
  nomeDaEquipe: z.string().max(60).optional(),
  /** Apelido do dono, quando é o carro de um usuário. */
  dono: z.string().nullable(),
  /** O piloto de verdade, nos carros oficiais. */
  piloto: z
    .object({ id: z.string(), nome: z.string(), sigla: z.string(), numero: z.number().int() })
    .nullable()
    .optional(),
  /** A pintura da garagem do dono (sem: a cor da equipe). */
  pintura: z.string().max(60).optional(),
  /** Os adesivos da garagem do dono (texto de decalquesParaTexto). */
  adesivos: z.string().max(TAMANHO_DO_TEXTO_DOS_DECALQUES).optional(),
  /** As peças trocadas do veículo (texto de kitParaTexto). */
  kit: textoDoKitSchema.optional(),
  capacete: textoDoCapaceteSchema.optional(),
  traje: textoDoTrajeSchema.optional(),
  /** O veículo especial (sem: o F1 de 2026 da equipe). */
  veiculo: z.enum(VEICULOS_IDS).optional(),
  /** A nota dos mecânicos (o ritmo do Pit Pop). */
  mecanicos: z.number().int().min(0).max(100).optional(),
  /** A ficha resumida do carro (0 a 100), para o painel da corrida. */
  ficha: z
    .object({
      reta: z.number().int(),
      curva: z.number().int(),
      tracao: z.number().int(),
      energia: z.number().int(),
      confiabilidade: z.number().int(),
    })
    .optional(),
  /**
   * As peças que aparecem no desenho do carro (proposta 4): asas, laterais e a
   * asa do acerto (1 a 5). Corridas antigas não têm: o carro sai padrão.
   */
  aparencia: z
    .object({
      'asa-traseira': z.string().max(40),
      'asa-dianteira': z.string().max(40),
      laterais: z.string().max(40),
      asa: z.number().int().min(1).max(5).optional(),
    })
    .optional(),
  /** O piloto resolvido, que a física do Worker usa. Corridas antigas não têm. */
  modificadores: modificadoresSchema.optional(),
});

export type CarroNaTela = z.infer<typeof carroNaTelaSchema>;

/** Tudo para ver uma corrida ao vivo do começo ao fim (e o replay). */
export const corridaAoVivoSchema = z.object({
  circuito: z.string(),
  voltas: z.number().int(),
  tempoDaVolta: z.number(),
  /** O pit lane com o tempo inteiro (sem isto, corrida de antes da versão 32). */
  pitCompleto: z.boolean().optional(),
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
      /** O passo da classificação da vez (0 = Q1), para quem volta para a sala no meio. */
      passo: z.number().int().optional(),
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
    // O carro da coleção não é da equipe que empresta as regras a ele.
    ...(carro.veiculo && !carro.piloto ? { nomeDaEquipe: VEICULOS[carro.veiculo].nome.pt } : {}),
    piloto: carro.piloto
      ? {
          id: carro.piloto.id,
          nome: carro.piloto.nome,
          sigla: carro.piloto.sigla,
          numero: carro.piloto.numero,
        }
      : null,
    ...(carro.pintura ? { pintura: carro.pintura } : {}),
    ...(carro.adesivos ? { adesivos: carro.adesivos } : {}),
    ...(carro.kit ? { kit: carro.kit } : {}),
    ...(carro.capacete ? { capacete: carro.capacete } : {}),
    ...(carro.traje ? { traje: carro.traje } : {}),
    ...(carro.veiculo ? { veiculo: carro.veiculo } : {}),
    ...(carro.mecanicos === undefined ? {} : { mecanicos: Math.round(carro.mecanicos) }),
    ficha: {
      reta: Math.round(carro.atributos.reta ?? 0),
      curva: Math.round(carro.atributos.curva ?? 0),
      tracao: Math.round(carro.atributos.tracao ?? 0),
      energia: Math.round(carro.atributos.energia ?? 0),
      confiabilidade: Math.round(carro.atributos.confiabilidade ?? 0),
    },
    ...(carro.montagem
      ? {
          aparencia: {
            'asa-traseira': carro.montagem['asa-traseira'] ?? 'padrao',
            'asa-dianteira': carro.montagem['asa-dianteira'] ?? 'padrao',
            laterais: carro.montagem.laterais ?? 'padrao',
            ...(carro.acerto ? { asa: carro.acerto.asa } : {}),
          },
        }
      : {}),
    ...(carro.modificadores ? { modificadores: carro.modificadores } : {}),
  };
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
  /**
   * Regras da temporada: Duelo de DRS no lugar do boost, bateria por volta,
   * pneu que fura e acerto do carro (padrão: sim; as versões 3 a 9 não têm).
   */
  regras2026?: boolean | undefined;
  /**
   * Motor realista (com as regras da temporada): bateria como orçamento por
   * volta, Overtake Mode, velocidade pelo tamanho real da pista e
   * ultrapassagem por setores (padrão: sim; as versões até 11 não têm).
   */
  realista?: boolean | undefined;
  /**
   * Asa ativa de 2026 (com o motor realista): sem DRS. Todo carro abre a asa
   * sozinho nas retas e fecha nas curvas; para passar, só o Overtake Mode
   * (padrão: sim; as versões 12 e 13 ainda têm o DRS).
   */
  asaAtiva?: boolean | undefined;
  /**
   * Peças com custo (com a asa ativa): a quebra pesa mais com pouca
   * confiabilidade e o Overtake ajuda mais (padrão: sim; as versões até 15 não têm).
   */
  pecasComCusto?: boolean | undefined;
  /**
   * Integridade das peças (com as peças com custo): 7 peças que se gastam,
   * têm defeito, se machucam em incidentes e se consertam no box; a quebra
   * vem delas (padrão: sim; as versões até 17 não têm).
   */
  desgasteDasPecas?: boolean | undefined;
  /**
   * Overtake de 11 s (com a integridade das peças): liga na hora em que aperta
   * e dura 11 s, com o motor elétrico em 100% (padrão: sim; as versões até 19
   * ligam a volta inteira).
   */
  overtakeNaHora?: boolean | undefined;
  /**
   * Overtake pela distância na pista (como na F1 de 2026): libera a menos de
   * 1 s de QUALQUER carro à frente na linha, retardatário incluído (padrão:
   * sim; as versões até 21 olham só o carro da frente na classificação).
   */
  overtakeNaPista?: boolean | undefined;
  /**
   * Motor em tempo real (com o Overtake pela distância na pista): a volta anda
   * em passos de 0,1 s, a ultrapassagem acontece na hora em que há abertura e
   * o da frente pode defender (padrão: sim; as versões até 23 decidem por setor).
   */
  tempoReal?: boolean | undefined;
  /**
   * Erros com lugar e disputa em etapas (com o motor em tempo real): zebra,
   * travada, saída larga, rodada e muro acontecem num ponto da volta, e quem
   * vem atrás aproveita (padrão: sim; as versões até 25 só somam o tempo).
   */
  errosNaPista?: boolean | undefined;
  /**
   * Overtake sem mexer no que já passou (com os erros na pista): o erro que ele
   * provoca só acontece depois do aperto, e quem ainda gastava o da volta passada
   * pode ligar outro quando ele acaba (padrão: sim; as versões até 27, não).
   */
  overtakeDaquiParaFrente?: boolean | undefined;
  /**
   * Defesa automática (com os erros na pista): sai o botão Defender, e a
   * ultrapassagem depende só da diferença de velocidade (padrão: sim; as
   * versões até 27 têm a defesa manual).
   */
  defesaAutomatica?: boolean | undefined;
  /**
   * Chuva que para (com a defesa automática): avisa antes de chegar, pode parar
   * no meio da corrida e a pista seca aos poucos (padrão: sim; nas versões até
   * 29, quando chove, chove até o fim).
   */
  chuvaQuePara?: boolean | undefined;
  /**
   * Pit lane completo (com a chuva que para): a parada custa uns 20 s no total, e o
   * pneu furado leva a uma volta lenta e depois a uma parada de verdade, que também
   * conserta o carro (padrão: sim; as versões até 31 contavam 65% do pit lane e
   * trocavam o pneu furado na mesma volta).
   */
  pitCompleto?: boolean | undefined;
  /**
   * Tanque único, sem reabastecer (com o pit lane completo): o modo do motor gasta
   * mais ou menos combustível, e quem fica sem perde ritmo. O kart não tem bateria nem
   * Overtake: só o tanque (padrão: sim; as versões até 33 não têm combustível).
   */
  combustivel?: boolean | undefined;
  /**
   * Os carros de quem joga, pelo índice: sem ordens por algumas voltas, eles
   * caem para o fundo (sem isto, como nas versões até 27, ninguém cai).
   */
  jogadores?: readonly number[] | undefined;
  /** O grid que saiu da classificação (índices dos carros, do 1º ao último). */
  grid?: readonly number[] | undefined;
  /**
   * Os jogos de pneu novo que sobraram da classificação, pelo índice do carro:
   * sem nenhum, larga com pneu gasto; com dois ou mais, o primeiro pneu dura
   * mais. Sem isto (corridas antigas ou sem classificação), todos iguais.
   */
  jogosGuardados?: readonly number[] | undefined;
  /**
   * As luzes da largada: o tempo de reação de quem joga, pelo índice do carro
   * (null = não apertou, conta como largada média; negativo = queimou). Os
   * outros carros reagem pela sorte. Sem isto (corridas antigas), não conta.
   * `facil`: quem joga tem até 0,6 s para acertar (sem isto, a regra antiga).
   */
  luzes?:
    { reacoes: Readonly<Record<string, number | null>>; facil?: boolean | undefined } | undefined;
}
