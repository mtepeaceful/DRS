import { z } from 'zod';
import {
  type CarroNaCorrida,
  type CircuitoDaCorrida,
  MODOS_DO_MOTOR,
  type ModoDoMotor,
  type Pesos,
  type ResultadoDaCorrida,
  sorteador,
} from './corrida.js';
import { type Atributo, ATRIBUTOS_DO_CARRO, type Montagem } from './garagem.js';

/**
 * A corrida ao vivo: a mesma pista e os mesmos carros, mas volta a volta, com
 * decisões no meio (box, modo do motor e boost de ultrapassagem). A sorte de
 * cada volta sai da semente, da volta e do carro, então a mesma semente e as
 * mesmas decisões dão sempre a mesma corrida (o replay se refaz assim). O
 * servidor guarda a semente em segredo enquanto a corrida acontece, para
 * ninguém testar as decisões antes.
 */

export const COMPOSTOS_DA_CORRIDA = ['macio', 'medio', 'duro'] as const;

export type Composto = (typeof COMPOSTOS_DA_CORRIDA)[number];

/** Quantas voltas tem a corrida: cada volta dura uns 10 s na tela. */
export const TAMANHOS_DA_CORRIDA = { normal: 12, longa: 24 } as const;

export type TamanhoDaCorrida = keyof typeof TAMANHOS_DA_CORRIDA;

/** Boost de ultrapassagem: cargas por corrida, janela até o carro da frente e gasto. */
export const CARGAS_DE_BOOST = 3;
export const JANELA_DO_BOOST = 1;
export const GASTO_DO_BOOST = 5;

/** Tempo parado no box (s). */
export const TEMPO_DO_BOX = 14;

/** Pneus: ritmo (s a menos por volta) e vida (parte da corrida até gastar tudo). */
export const PNEUS: Record<Composto, { ritmo: number; vida: number }> = {
  macio: { ritmo: 0.9, vida: 0.38 },
  medio: { ritmo: 0.45, vida: 0.6 },
  duro: { ritmo: 0, vida: 0.85 },
};

/** Modos do motor: ritmo, bateria gasta por volta (numa corrida de 12) e risco de quebra. */
export const MOTOR: Record<ModoDoMotor, { ritmo: number; gasto: number; risco: number }> = {
  economico: { ritmo: -0.3, gasto: 4, risco: 0.5 },
  normal: { ritmo: 0, gasto: 7, risco: 1 },
  ataque: { ritmo: 0.4, gasto: 11, risco: 1.8 },
};

const SEGUNDOS_POR_PONTO = 0.09;
const PESOS_NA_CHUVA: Pesos = {
  reta: 0.05,
  curva: 0.2,
  tracao: 0.45,
  frenagem: 0.15,
  energia: 0.05,
  confiabilidade: 0.1,
};

/** Distância mínima que o carro de trás fica do da frente quando não consegue passar (s). */
const COLADO = 0.3;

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
}

export const carroNaLargadaSchema = z.object({
  id: z.string().max(60),
  nome: z.string().max(40),
  equipe: z.string().max(40),
  atributos: z.record(z.enum(ATRIBUTOS_DO_CARRO), z.number()),
  montagem: z.record(z.string(), z.string()).optional(),
  pneu: z.enum(COMPOSTOS_DA_CORRIDA),
  motor: z.enum(MODOS_DO_MOTOR),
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
  motor: z.enum(MODOS_DO_MOTOR),
  /** Segundos parado no box nesta volta (null se não parou). */
  box: z.number().nullable(),
  boost: z.boolean(),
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
] as const;

export const eventoAoVivoSchema = z.object({
  volta: z.number().int(),
  tipo: z.enum(TIPOS_DE_EVENTO_AO_VIVO),
  carro: z.number().int().optional(),
  alvo: z.number().int().optional(),
  composto: z.enum(COMPOSTOS_DA_CORRIDA).optional(),
  tempo: z.number().optional(),
});

export type EventoAoVivo = z.infer<typeof eventoAoVivoSchema>;

export const voltaDaCorridaSchema = z.object({
  volta: z.number().int(),
  chuva: z.boolean(),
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
});

export type CarroNaTela = z.infer<typeof carroNaTelaSchema>;

/** Tudo para ver uma corrida ao vivo do começo ao fim (e o replay). */
export const corridaAoVivoSchema = z.object({
  circuito: z.string(),
  voltas: z.number().int(),
  tempoDaVolta: z.number(),
  carros: z.array(carroNaTelaSchema),
  /** O seu carro e o do adversário (usuário ou amigo), pelo índice. */
  voce: z.number().int().nullable(),
  rival: z.number().int().nullable(),
  /** Volta 0 (largada) em diante. */
  voltasDaCorrida: z.array(voltaDaCorridaSchema),
});

export type CorridaAoVivoDTO = z.infer<typeof corridaAoVivoSchema>;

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

function ritmoDoCarro(atributos: Record<Atributo, number>, pesos: Pesos) {
  return ATRIBUTOS_DO_CARRO.reduce((soma, id) => soma + atributos[id] * pesos[id], 0);
}

function misturarPesos(a: Pesos, b: Pesos, parteDeB: number): Pesos {
  return Object.fromEntries(
    ATRIBUTOS_DO_CARRO.map((id) => [id, a[id] * (1 - parteDeB) + b[id] * parteDeB]),
  ) as Pesos;
}

function ganhoDoAcerto(montagem: Montagem | undefined, circuito: CircuitoDaCorrida) {
  if (!montagem) return 0;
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

/** Segundos perdidos por volta com o pneu gasto: pouco até 75%, muito depois. */
export function perdaDoDesgaste(desgaste: number) {
  return desgaste * 0.012 + Math.max(0, desgaste - 75) * 0.09;
}

/** A capacidade da bateria, que cresce com o atributo energia. */
function capacidadeDaBateria(energia: number) {
  return 80 + Math.min(100, Math.max(0, energia)) * 0.3;
}

interface Piloto {
  carro: CarroNaLargada;
  tempo: number | null;
  composto: Composto;
  desgaste: number;
  bateria: number;
  capacidade: number;
  boosts: number;
  motor: ModoDoMotor;
  semBateria: boolean;
}

export interface PedidoDaCorridaAoVivo {
  semente: number;
  circuito: CircuitoDaCorrida;
  voltas: number;
  carros: readonly CarroNaLargada[];
}

/**
 * O motor da corrida ao vivo. `largada()` dá a volta 0; cada `proximaVolta`
 * anda uma volta com as decisões de quem joga (os outros carros decidem
 * sozinhos, e quem não mandou decisão também).
 */
export class CorridaAoVivo {
  readonly voltas: number;
  readonly historico: VoltaDaCorrida[] = [];
  private readonly pilotos: Piloto[];
  private readonly chuva: number | null;
  private ordem: number[] = [];
  private maisRapida: { carro: number; tempo: number; volta: number } | null = null;

  constructor(private readonly pedido: PedidoDaCorridaAoVivo) {
    this.voltas = pedido.voltas;
    const sorte = this.sorte(0, 0, 1);
    this.chuva =
      sorte() < pedido.circuito.chanceDeChuva
        ? 2 + Math.floor(sorte() * Math.max(1, pedido.voltas - 4))
        : null;
    this.pilotos = pedido.carros.map((carro) => {
      const capacidade = capacidadeDaBateria(carro.atributos.energia);
      return {
        carro,
        tempo: 0,
        composto: carro.pneu,
        desgaste: 0,
        bateria: capacidade,
        capacidade,
        boosts: CARGAS_DE_BOOST,
        motor: carro.motor,
        semBateria: false,
      };
    });
  }

  get volta() {
    return this.historico.length - 1;
  }

  get terminou() {
    return this.volta >= this.voltas;
  }

  /** A sorte de uma volta, de um carro e de um canal. */
  private sorte(volta: number, carro: number, canal: number) {
    return sorteador(misturar(this.pedido.semente, volta, carro, canal));
  }

  private estado(indice: number, box: number | null, boost: boolean): EstadoDoCarro {
    const piloto = this.pilotos[indice] as Piloto;
    return {
      tempo: piloto.tempo === null ? null : Math.round(piloto.tempo * 1000) / 1000,
      composto: piloto.composto,
      desgaste: Math.round(piloto.desgaste),
      bateria: Math.max(0, Math.round((piloto.bateria / piloto.capacidade) * 100)),
      boosts: piloto.boosts,
      motor: piloto.motor,
      box,
      boost,
    };
  }

  /** A volta 0: o grid, por ritmo e um pouco de sorte. */
  largada(): VoltaDaCorrida {
    if (this.historico.length > 0) return this.historico[0] as VoltaDaCorrida;

    const { circuito } = this.pedido;
    const grid = this.pilotos
      .map((piloto, indice) => ({
        indice,
        ritmo:
          ritmoDoCarro(piloto.carro.atributos, circuito.pesos) +
          ruido(this.sorte(0, indice, 2)) * 1.5,
      }))
      .sort((a, b) => b.ritmo - a.ritmo)
      .map(({ indice }) => indice);

    for (const [posicao, indice] of grid.entries()) {
      (this.pilotos[indice] as Piloto).tempo = posicao * 0.4;
    }
    this.ordem = grid;

    const volta: VoltaDaCorrida = {
      volta: 0,
      chuva: false,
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

  /** O que a equipe decide sozinha (carros oficiais, adversários e piloto automático). */
  decisaoAutomatica(indice: number): DecisaoDaVolta {
    const piloto = this.pilotos[indice] as Piloto;
    const proxima = this.volta + 1;
    const faltam = this.voltas - this.volta;
    const sorte = this.sorte(proxima, indice, 3);
    const porVolta = 100 / (PNEUS[piloto.composto].vida * this.voltas);
    const limite = 62 + sorte() * 18;
    let box: Composto | null = null;

    if (faltam >= 2 && piloto.desgaste + porVolta * faltam > 105 && piloto.desgaste >= limite) {
      const partes = faltam / this.voltas;
      box =
        partes <= PNEUS.macio.vida * 0.9
          ? 'macio'
          : partes <= PNEUS.medio.vida * 0.9
            ? 'medio'
            : 'duro';
    }

    const sobra = piloto.bateria - this.gasto('normal') * faltam;
    const motor: ModoDoMotor =
      faltam <= 3 && sobra > (this.gasto('ataque') - this.gasto('normal')) * faltam
        ? 'ataque'
        : sobra < 0
          ? 'economico'
          : 'normal';

    return { box, motor, boost: this.podeUsarBoost(indice) && sorte() < 0.45 };
  }

  /** Anda uma volta. `decisoes` tem as escolhas de quem joga, pelo índice do carro. */
  proximaVolta(decisoes: ReadonlyMap<number, DecisaoDaVolta> = new Map()): VoltaDaCorrida {
    if (this.historico.length === 0) this.largada();
    if (this.terminou) return this.historico.at(-1) as VoltaDaCorrida;

    const { circuito } = this.pedido;
    const volta = this.volta + 1;
    const choveu = this.chuva !== null && volta >= this.chuva;
    const pesos = choveu ? misturarPesos(circuito.pesos, PESOS_NA_CHUVA, 0.6) : circuito.pesos;
    const fator = 12 / this.voltas;
    const eventos: EventoAoVivo[] = [];
    if (this.chuva === volta) eventos.push({ volta, tipo: 'chuva' });

    const escolhas = this.pilotos.map(
      (_, indice) => decisoes.get(indice) ?? this.decisaoAutomatica(indice),
    );
    const tempoDaVolta: (number | null)[] = [];
    const boxes: (number | null)[] = this.pilotos.map(() => null);
    const boosts: boolean[] = this.pilotos.map(() => false);
    const antes = this.pilotos.map((piloto) => piloto.tempo);
    const podeBoost = this.pilotos.map((_, indice) => this.podeUsarBoost(indice));

    for (const [indice, piloto] of this.pilotos.entries()) {
      if (piloto.tempo === null) {
        tempoDaVolta.push(null);
        continue;
      }

      const escolha = escolhas[indice] as DecisaoDaVolta;
      const sorte = this.sorte(volta, indice, 4);
      piloto.motor = escolha.motor;
      const motor = MOTOR[piloto.motor];

      // Quebra: cai com a confiabilidade e sobe no modo de ataque.
      const fragilidade = Math.max(0, 100 - piloto.carro.atributos.confiabilidade) / 40;
      if (sorte() < 0.0035 * fator * fragilidade * fragilidade * motor.risco) {
        piloto.tempo = null;
        tempoDaVolta.push(null);
        eventos.push({ volta, tipo: 'quebra', carro: indice });
        continue;
      }

      let tempo = 0;

      // Box no começo da volta: pneu novo.
      if (escolha.box) {
        const parado = Math.round((TEMPO_DO_BOX + ruido(sorte) * 0.8) * 1000) / 1000;
        boxes[indice] = parado;
        tempo += parado;
        piloto.composto = escolha.box;
        piloto.desgaste = 0;
        eventos.push({ volta, tipo: 'parada', carro: indice, composto: escolha.box });
      }

      if (escolha.boost && podeBoost[indice]) {
        boosts[indice] = true;
        piloto.boosts -= 1;
        piloto.bateria -= GASTO_DO_BOOST;
        eventos.push({ volta, tipo: 'boost', carro: indice });
      }

      const pneu = PNEUS[piloto.composto];
      tempo +=
        circuito.tempoDaVolta +
        (70 - ritmoDoCarro(piloto.carro.atributos, pesos)) * SEGUNDOS_POR_PONTO -
        ganhoDoAcerto(piloto.carro.montagem, circuito) -
        motor.ritmo -
        pneu.ritmo * (choveu ? 0.3 : 1) +
        perdaDoDesgaste(piloto.desgaste) +
        (choveu ? 7 : 0) -
        (boosts[indice] ? 0.5 : 0) +
        ruido(sorte) * 0.25;

      piloto.desgaste += (100 / (pneu.vida * this.voltas)) * (choveu ? 1.3 : 1);
      piloto.bateria -= this.gasto(piloto.motor);
      if (piloto.bateria <= 0) {
        piloto.bateria = 0;
        tempo += 1.2;
        if (!piloto.semBateria) {
          piloto.semBateria = true;
          eventos.push({ volta, tipo: 'bateria', carro: indice });
        }
      }

      tempoDaVolta.push(tempo);
      piloto.tempo = (antes[indice] ?? 0) + tempo;
    }

    this.resolverUltrapassagens(volta, antes, tempoDaVolta, boosts, boxes, eventos);

    for (const [indice, tempo] of tempoDaVolta.entries()) {
      const limpo = tempo === null || boxes[indice] !== null ? null : tempo;
      if (limpo !== null && (!this.maisRapida || limpo < this.maisRapida.tempo)) {
        this.maisRapida = { carro: indice, tempo: limpo, volta };
      }
    }

    this.ordem = this.ordemAtual();

    if (volta === this.voltas && this.maisRapida) {
      eventos.push({
        volta: this.maisRapida.volta,
        tipo: 'volta-mais-rapida',
        carro: this.maisRapida.carro,
        tempo: Math.round(this.maisRapida.tempo * 1000) / 1000,
      });
    }

    const resultado: VoltaDaCorrida = {
      volta,
      chuva: choveu,
      carros: this.pilotos.map((_, indice) =>
        this.estado(indice, boxes[indice] ?? null, boosts[indice] ?? false),
      ),
      ordem: [...this.ordem],
      eventos,
    };
    this.historico.push(resultado);
    return resultado;
  }

  /**
   * Na pista não dá para passar sem ser bem mais rápido: quem chega colado no
   * carro da frente sem ritmo (ou sem boost) para de ganhar tempo atrás dele.
   */
  private resolverUltrapassagens(
    volta: number,
    antes: readonly (number | null)[],
    tempoDaVolta: (number | null)[],
    boosts: readonly boolean[],
    boxes: readonly (number | null)[],
    eventos: EventoAoVivo[],
  ) {
    const resolvidos: number[] = [];

    for (const indice of this.ordem) {
      const piloto = this.pilotos[indice] as Piloto;
      if (piloto.tempo === null) continue;

      const sorte = this.sorte(volta, indice, 5);
      for (let posicao = resolvidos.length - 1; posicao >= 0; posicao -= 1) {
        const frente = resolvidos[posicao] as number;
        const tempoDaFrente = this.pilotos[frente]?.tempo ?? 0;
        if (piloto.tempo >= tempoDaFrente + COLADO) break;

        // Quem parou no box nesta volta não briga por posição.
        const ganho = (tempoDaVolta[frente] ?? 0) - (tempoDaVolta[indice] ?? 0);
        const precisa = (boosts[indice] ? 0.15 : 0.9) + (sorte() - 0.5) * 0.3;
        const passa = boxes[frente] !== null || (boxes[indice] === null && ganho > precisa);

        if (!passa) {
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

      resolvidos.push(indice);
      resolvidos.sort((a, b) => (this.pilotos[a]?.tempo ?? 0) - (this.pilotos[b]?.tempo ?? 0));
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
): CarroNaLargada {
  return {
    id: carro.id,
    nome: carro.nome,
    equipe: carro.equipe,
    atributos: carro.atributos,
    ...(carro.montagem ? { montagem: carro.montagem } : {}),
    pneu,
    motor,
  };
}

/** O pneu de largada de um carro automático: quase sempre médio. */
export function pneuDeLargada(semente: number, indice: number): Composto {
  const sorte = sorteador(misturar(semente, indice, 7))();
  return sorte < 0.25 ? 'macio' : sorte < 0.85 ? 'medio' : 'duro';
}

/**
 * Refaz uma corrida ao vivo do começo ao fim: a semente, os carros e as
 * decisões de quem jogou (uma por volta, a partir da volta 1).
 */
export function refazerCorridaAoVivo(
  pedido: PedidoDaCorridaAoVivo,
  jogador: number | null,
  decisoes: readonly (DecisaoDaVolta | null)[],
) {
  const corrida = new CorridaAoVivo(pedido);
  corrida.largada();
  for (let volta = 1; volta <= pedido.voltas; volta += 1) {
    const decisao = decisoes[volta - 1];
    corrida.proximaVolta(jogador !== null && decisao ? new Map([[jogador, decisao]]) : new Map());
  }
  return corrida;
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
