import {
  type BandeiraDaCorrida,
  circuitoDaProva,
  type EventoAoVivo,
  type ModificadoresDoPiloto,
  type ModoDoMotor,
  noPico,
  type VoltaDaCorrida,
} from '@drs/contracts';
import { type Acontecimento, acontecimentosAte } from '../../ao-vivo/acontecimentos';
import { type DeslizeNaTela, encenar } from '../../ao-vivo/deslize';
import {
  dentroDaProxima,
  foraNoDeslize,
  ladoDoMotor,
  pesoDoLado,
} from '../../ao-vivo/lado-da-curva';
import {
  type CorridaNoPit,
  corridaNoPit,
  dentroDoPit,
  NA_BORDA,
  naBordaDoPit,
  noPlano,
  type ParadaNoPit,
  paradasDaCorrida,
  type PlanoDoPit,
} from '../../ao-vivo/pit-lane';
import { gridDaPista } from '../../ao-vivo/relogio';
import { type Pista, pistaDoCircuito } from '../../pista';
import type { ProvaDaSimulacao } from '../contrato/comandos';
import type { EventoDaSimulacao } from '../contrato/eventos';
import {
  CAMPO,
  escreverCabecalho,
  lugarDoCarro,
  SINAL,
  tamanhoDoSnapshot,
} from '../contrato/snapshot';
import { type EstadoDoCambio, giroDoMotor, trocarMarcha } from '../fisica/cambio';
import {
  escaparTraseira,
  HAIRPIN_LINE_PULL,
  type Escorregada,
  SLIDE_ENDS,
  SLIDE_STARTS,
  SLIP_EXIT_REACH,
  SLIP_INTENSITY,
  SLIP_RATIO,
  vontadeDeEscapar,
} from '../fisica/curva-fechada';
import { type CarroNoEspaco, disputarEspaco, distanciaEntre, separar } from '../fisica/espaco';
import {
  acompanharAlvo,
  dentroDoLimite,
  type DesvioDoErro,
  escorregarPeloErro,
  type EstadoLateral,
  estercar,
  jeitoDoPiloto,
  ladoNoErro,
} from '../fisica/lateral';
import { acelerar, freadaMaxima, OUSADIA, type Pedais } from '../fisica/longitudinal';
import { aFrente, type MapaDaPista, mapaDaPista, trechoDe, valorEm } from '../fisica/mapa-da-pista';
import { aderencia, esquentar, type EstadoDoPneu, TEMPERATURA } from '../fisica/pneu';
import { type Referencia, ReferenciaDaCorrida } from './referencia';

/** O passo da física (s de corrida). Igual em 1x e em 8x: acelerada, a tela só dá mais passos. */
export const FIXED_DT = 1 / 60;

/** Mais longe que isto do lugar certo (m), o carro volta direto para ele. */
const PERDIDO = 350;
/** A largada dura isto (s). */
const LARGANDO = 14;
/** Entrando no plano da parada, o carro chega ao lugar marcado neste tempo (s). */
const ACERTA_NO_PIT = 0.8;
/** Uma ultrapassagem só conta com esta vantagem (m): lado a lado não fica trocando. */
const PASSOU = 3;
/** O meio da vaga do grid, a partir do meio da pista (m). */
const LADO_DA_VAGA = 2.9;
/** Quanto a roda escorrega (0 a 1) em cada erro. */
const ESCORREGA = { travada: 0.75, larga: 0.3, rodada: 0.85, zebra: 0.1, muro: 0.3 } as const;
/** O quanto a roda em cima da zebra segura menos: de leve, só para o carro sair mais devagar. */
const ZEBRA_ESCORREGA = 0.025;
/** Perto de quem entra ou sai do box, os outros se afastam da borda da pista. */
const ABRE_PARA_A_RAMPA = { metros: 40, folga: 0.4, porSegundo: 3.4 } as const;
/** Antes de aparecer depois de um pulo, a física roda isto (s) para se acomodar. */
const ACOMODA = 1.5;

/** A bandeira que cada evento põe na pista. */
const BANDEIRA_DO_EVENTO: Partial<Record<EventoAoVivo['tipo'], BandeiraDaCorrida>> = {
  erro: 'amarela',
  dano: 'amarela',
  vsc: 'vsc',
  'safety-car': 'sc',
  'bandeira-vermelha': 'vermelha',
  relargada: 'verde',
};

type Piloto = Pick<
  ModificadoresDoPiloto['vezes'],
  | 'aquecimento'
  | 'curva'
  | 'desvio'
  | 'desvioNoPico'
  | 'foraDaLinha'
  | 'foraNaDisputa'
  | 'freada'
  | 'perdaNaChuva'
  | 'saida'
>;

/** Sem piloto (corridas antigas), nada muda. */
const SEM_PILOTO: Piloto = {
  aquecimento: 1,
  curva: 1,
  desvio: 1,
  desvioNoPico: 1,
  foraDaLinha: 1,
  foraNaDisputa: 1,
  freada: 1,
  perdaNaChuva: 1,
  saida: 1,
};

interface Carro extends CarroNoEspaco {
  aceleracao: number;
  aceleracaoLateral: number;
  velocidadeLateral: number;
  volante: EstadoLateral;
  /** O quanto o erro ainda o tira do lugar. */
  erro: DesvioDoErro;
  pedais: Pedais;
  cambio: EstadoDoCambio;
  pneu: EstadoDoPneu;
  ritmo: number;
  giro: number;
  slipRatio: number;
  traseira: Escorregada;
  /** O jeito do piloto na curva fechada de agora (0 a 1). */
  sorte: number;
  bateria: number;
  ers: boolean;
  /** Ligado ou desligado pela tela antes de o motor da corrida responder. */
  ersPedido: { ligado: boolean; ate: number } | null;
  modoPedido: ModoDoMotor | null;
  ativo: boolean;
  noPit: boolean;
  /** Ainda (ou já) em cima da pista, entrando ou saindo do pit lane: os outros desviam dele. */
  naRampa: boolean;
  /** Um pouco antes disso: já dá para ver que ele vem, e quem passa abre espaço. */
  chegandoNaPista: boolean;
  paradoNoBox: boolean;
  limitador: boolean;
  noBoxAntes: boolean;
  /** Metros que ainda faltam para o carro estar onde o plano da parada manda. */
  recuo: number;
  erroAvisado: number;
  /** O erro que começou com o carro ainda no pit lane (onde): saindo do box, não entra nele no meio. */
  erroNoPit: number | null;
  naZebra: boolean;
  /** Quanto a zebra já tira da aderência (0 a 1): entra e sai aos poucos. */
  zebra: number;
}

/**
 * A corrida em movimento, a 60 passos por segundo de corrida. Não toca na tela nem no
 * relógio do navegador: roda igual no worker, na página e nos testes.
 */
export class SimulacaoDaCorrida {
  private readonly pista: Pista;
  private readonly mapa: MapaDaPista;
  private readonly referencia: ReferenciaDaCorrida;
  private readonly tracado: { N: number; curvaLisa: Float64Array };
  private carros: Carro[] = [];
  private naPista: Carro[] = [];
  private ordem: number[] = [];
  private pit: CorridaNoPit | null = null;
  private paradas: ParadaNoPit[][] = [];
  private readonly planosPedidos = new Map<string, PlanoDoPit>();
  private eventos: EventoDaSimulacao[] = [];
  private calado = false;
  /** O que o motor já decidiu e ainda não chegou a hora de contar. */
  private fatos: Acontecimento[] = [];
  private foco = 0;
  /** Conta os passos desde o último pulo: somar 1/60 milhares de vezes perderia o relógio. */
  private inicio = 0;
  private passos = 0;

  constructor(private readonly prova: ProvaDaSimulacao) {
    const pista = pistaDoCircuito(prova.circuito);
    const mapa = pista && mapaDaPista(pista);
    if (!pista?.tracado || !mapa) throw new Error(`Sem traçado para ${prova.circuito}.`);
    this.pista = pista;
    this.mapa = mapa;
    this.tracado = pista.tracado;
    this.referencia = new ReferenciaDaCorrida(
      mapa.comprimento,
      prova.tempoDaVolta,
      pista.distanciaNoTempo,
      gridDaPista(pista),
    );
  }

  get relogio() {
    return this.inicio + this.passos * FIXED_DT;
  }

  get totalDeCarros() {
    return this.carros.length;
  }

  receberVoltas(de: number, voltas: readonly VoltaDaCorrida[], total: number) {
    this.referencia.receber(de, voltas, total);
    this.guardarFatos();
    const circuito = circuitoDaProva(this.prova);
    if (!circuito) return;
    this.pit = corridaNoPit(this.pista, circuito, this.referencia.todas);
    this.paradas = paradasDaCorrida(this.pit, this.prova.vagas, this.paradas);
  }

  private guardarFatos() {
    const { tempoDaVolta } = this.prova;
    const corrida = {
      voltas: this.referencia.todas,
      tempoDaVolta,
      mapa: this.pista.distanciaNoTempo,
    };
    this.fatos = acontecimentosAte(corrida, Infinity).filter(({ em }) => em > this.relogio);
  }

  limitar(ate: number) {
    this.referencia.limitar(ate);
  }

  focar(carro: number) {
    this.foco = carro;
  }

  pedirModo(carro: number, modo: ModoDoMotor) {
    const c = this.carros[carro];
    if (c) c.modoPedido = modo;
  }

  /** Vale até o motor da corrida responder (ou por 2 s, se ele não aceitar). */
  pedirOvertake(carro: number, ligado: boolean) {
    const c = this.carros[carro];
    if (c) c.ersPedido = { ligado, ate: this.relogio + 2 };
  }

  trocarPlanoDoPit(carro: number, volta: number, plano: PlanoDoPit) {
    this.planosPedidos.set(`${carro}/${volta}`, plano);
  }

  /** Põe todos no lugar certo em `t`, já rodando. */
  pular(t: number) {
    const total = this.referencia.carros;
    if (!total) return;
    this.calado = true;
    this.inicio = t - ACOMODA;
    this.passos = 0;
    this.carros = Array.from({ length: total }, (_, carro) => this.novoCarro(carro, this.inicio));
    this.ordem = this.carros
      .map((c) => c.carro)
      .sort((a, b) => this.distanciaDe(b) - this.distanciaDe(a) || a - b);
    const passos = Math.round(ACOMODA / FIXED_DT);
    for (let k = 0; k < passos; k += 1) this.passo();
    this.inicio = t;
    this.passos = 0;
    this.calado = false;
    this.eventos = [];
    this.guardarFatos();
  }

  private piloto(carro: number): Piloto {
    return this.prova.pilotos?.[carro]?.vezes ?? SEM_PILOTO;
  }

  private distanciaDe(carro: number) {
    return this.carros[carro]?.distancia ?? 0;
  }

  private novoCarro(carro: number, t: number): Carro {
    const r = this.referencia.em(carro, t);
    const lado = this.ladoPedido(carro, r.distancia, r);
    const kmh = r.velocidade * 3.6;
    const cambio = { marcha: 1, espera: 0, unica: this.prova.marchaUnica ?? false };
    for (let k = 0; k < 8; k += 1) {
      cambio.espera = 0;
      if (!trocarMarcha(cambio, kmh, 0)) break;
    }
    return {
      carro,
      distancia: r.distancia,
      distanciaPedida: r.distancia,
      velocidade: this.naLinha(r.distancia, r.velocidade),
      aceleracao: 0,
      aceleracaoLateral: 0,
      velocidadeLateral: 0,
      lado,
      ladoPedido: lado,
      volante: {
        desvio: lado - valorEm(this.mapa, this.mapa.ideal, r.distancia),
        velocidade: 0,
        alvo: lado - valorEm(this.mapa, this.mapa.ideal, r.distancia),
        ideal: valorEm(this.mapa, this.mapa.ideal, r.distancia),
        leva: 0,
      },
      erro: { metros: 0, velocidade: 0 },
      teto: Infinity,
      ladoALado: false,
      noVacuo: false,
      passando: null,
      errando: false,
      pedais: { throttle: 0, brake: 0 },
      cambio,
      pneu: { composto: r.composto, desgaste: r.desgaste, temperatura: TEMPERATURA.inicial },
      ritmo: this.ritmoDe(r),
      giro: 0,
      slipRatio: 0,
      traseira: { slipAngle: 0, velocidade: 0, avisou: false },
      sorte: 0.5,
      bateria: r.bateria,
      ers: false,
      ersPedido: null,
      modoPedido: null,
      ativo: r.posicao.ativo,
      noPit: false,
      naRampa: false,
      chegandoNaPista: false,
      paradoNoBox: false,
      limitador: false,
      noBoxAntes: false,
      recuo: 0,
      erroAvisado: r.posicao.deslize ? t - r.posicao.deslize.desde : -Infinity,
      erroNoPit: null,
      naZebra: false,
      zebra: 0,
    };
  }

  /** m/s na volta (metros do meio da pista) → m/s que o carro anda na linha. */
  private naLinha(s: number, velocidade: number) {
    return velocidade / valorEm(this.mapa, this.mapa.avanco, s);
  }

  private ritmoDe(r: Referencia) {
    const base = valorEm(this.mapa, this.mapa.velocidade, r.distancia);
    return Math.max(0, Math.min(1.6, this.naLinha(r.distancia, r.velocidade) / Math.max(1, base)));
  }

  /** Onde o piloto quer andar (m do meio da pista): ideal + tática. */
  private ladoPedido(carro: number, s: number, r: Referencia) {
    const { mapa } = this;
    const { posicao, clima } = r;
    const piloto = this.piloto(carro);
    const desvio = piloto.desvio * (noPico(r.desgaste, r.bateria) ? piloto.desvioNoPico : 1);
    const ideal = valorEm(mapa, mapa.ideal, s);
    const limite = mapa.limite[trechoDe(mapa, s)] ?? 0;
    // Ataque, defesa e troco: o motor da corrida diz por dentro ou por fora.
    const quer = ladoDoMotor(this.tracado, posicao);
    const peso = pesoDoLado(quer);
    // No meio da pista a curva fechada é uma quina: quem ataca ou defende também segue o arco.
    const solta = 1 - HAIRPIN_LINE_PULL * valorEm(mapa, mapa.pertoDaFechada, s);
    const tactical =
      solta *
      (peso * (quer * limite - ideal) +
        (1 - peso) * jeitoDoPiloto(carro, s, ideal, clima !== 'seco') * desvio);
    const normal = Math.max(-limite, Math.min(limite, ideal + tactical));
    // No grid cada um sai da sua vaga e entra aos poucos no traçado.
    const g = posicao.noGrid ?? 0;
    return g ? normal + Math.abs(g) * (-Math.sign(g) * LADO_DA_VAGA - normal) : normal;
  }

  /** Um passo de 1/60 s. */
  passo() {
    this.passos += 1;
    const t = this.relogio;
    const { mapa, carros } = this;
    const refs = carros.map((c) => this.referencia.em(c.carro, t));

    this.naPista = [];
    for (const c of carros) {
      const r = refs[c.carro];
      if (!r) continue;
      c.distanciaPedida = r.distancia;
      c.ativo = r.posicao.ativo;
      this.lerEstado(c, r, t);
      const noPit = this.andarNoPit(c, t);
      if (noPit) c.erroNoPit = r.posicao.deslize?.onde ?? null;
      if (!noPit && c.ativo) this.naPista.push(c);
      if (c.naRampa) {
        this.naPista.push(c);
        c.ladoPedido = c.lado;
        c.errando = true;
      }
      if (!noPit) c.ladoPedido = this.ladoPedido(c.carro, c.distancia, r);
    }
    this.naPista.sort(
      (a, b) =>
        trechoExato(mapa, b.distancia) - trechoExato(mapa, a.distancia) || a.carro - b.carro,
    );
    this.darPassagem();
    disputarEspaco(mapa, this.naPista, this.prova.porte);
    this.abrirParaARampa((c, lado) => (c.ladoPedido = lado));

    for (const c of carros) {
      const r = refs[c.carro];
      if (!r || c.noPit) continue;
      this.andar(c, r, t);
    }
    const lados = this.naPista.map((c) => c.lado);
    const velocidades = this.naPista.map((c) => c.velocidade);
    const naRampa = this.naPista.filter((c) => c.naRampa);
    const lugares = naRampa.map(({ distancia, velocidade, lado }) => ({
      distancia,
      velocidade,
      lado,
    }));
    separar(mapa, this.naPista, this.prova.porte, FIXED_DT);
    // Quem está na rampa segue o plano da parada: só os outros abrem espaço.
    naRampa.forEach((c, i) => Object.assign(c, lugares[i]));
    this.abrirParaARampa((c, lado) => {
      const passo = ABRE_PARA_A_RAMPA.porSegundo * FIXED_DT;
      c.lado += Math.max(-passo, Math.min(passo, lado - c.lado));
    });
    this.naPista.forEach((c, i) => {
      if (c.naRampa) return;
      // O encosto e o pedal juntos não freiam mais que o pneu aguenta.
      const antes = (velocidades[i] ?? c.velocidade) - c.aceleracao * FIXED_DT;
      const freio = freadaMaxima(antes, 1) * FIXED_DT;
      c.velocidade = Math.max(c.velocidade, Math.min(velocidades[i] ?? 0, antes - freio));
      c.aceleracao = (c.velocidade - antes) / FIXED_DT;
      const mudou = c.lado - (lados[i] ?? c.lado);
      if (!mudou || c.errando) return;
      c.volante.desvio += mudou;
      if (c.volante.velocidade * mudou < 0) c.volante.velocidade = 0;
    });
    this.verUltrapassagens(t);
    this.contarFatos(t);
  }

  /** Quem passa pela saída (ou entrada) do box deixa livre a borda onde o outro está. */
  private abrirParaARampa(mudar: (c: Carro, lado: number) => void) {
    for (const naRampa of this.carros) {
      if (!naRampa.noPit || !naRampa.chegandoNaPista) continue;
      const paraDentro = naRampa.lado > 0 ? -1 : 1;
      const livre =
        naRampa.lado + paraDentro * (this.prova.porte.largura + ABRE_PARA_A_RAMPA.folga);
      for (const c of this.naPista) {
        if (c.naRampa || c.errando) continue;
        const perto = Math.abs(distanciaEntre(this.mapa, naRampa, c)) < ABRE_PARA_A_RAMPA.metros;
        if (perto && (c.lado - livre) * paraDentro < 0) mudar(c, livre);
      }
    }
  }

  private lerEstado(c: Carro, r: Referencia, t: number) {
    const { pneu } = c;
    if (pneu.composto !== r.composto) pneu.temperatura = TEMPERATURA.inicial;
    pneu.composto = r.composto;
    pneu.desgaste = r.desgaste;
    c.bateria = r.bateria;
    if (c.modoPedido === r.modo) c.modoPedido = null;
    let ers = r.overtake ? t >= r.overtake[0] && t < r.overtake[1] : false;
    if (c.ersPedido) {
      if (ers === c.ersPedido.ligado || t > c.ersPedido.ate) c.ersPedido = null;
      else ers = c.ersPedido.ligado;
    }
    if (ers !== c.ers) {
      c.ers = ers;
      this.avisar({ tipo: 'ERS_TOGGLE', ...this.base(c, t, 1), ligado: ers });
    }
  }

  /** No pit lane manda o plano da parada (freada, limitador, box e saída). */
  private andarNoPit(c: Carro, t: number) {
    const parada = this.paradas[c.carro]?.find((p) => {
      const plano = this.planoDe(c.carro, p);
      return t >= plano.entrada && t < plano.saida;
    });
    if (!parada || !this.pit) {
      c.noPit = false;
      c.naRampa = false;
      c.paradoNoBox = false;
      c.limitador = false;
      c.noBoxAntes = false;
      return false;
    }
    const plano = this.planoDe(c.carro, parada);
    const { lane } = this.pit;
    const onde = noPlano(lane, plano, t);
    // Passou da rampa: volta a correr com os outros. Seguindo o plano até alcançar o lugar dele, o
    // carro atravessava quem vinha na pista e ficava preso no ritmo do limitador.
    if (onde.x > lane.desliga + lane.rampa) {
      const pedida = c.distanciaPedida - (plano.volta - 1) * this.mapa.comprimento;
      if (!c.noPit || Math.abs(pedida - onde.x) < PERDIDO * 0.8) {
        if (c.noPit) {
          // Sai da borda para a linha com o volante, no tempo dele.
          c.volante.ideal = valorEm(this.mapa, this.mapa.ideal, c.distancia);
          c.volante.desvio = c.lado - c.volante.ideal;
        }
        c.noPit = false;
        c.naRampa = false;
        c.limitador = false;
        c.noBoxAntes = false;
        return false;
      }
    }
    const antes = c.velocidade;
    const manda = (plano.volta - 1) * this.mapa.comprimento + onde.x;
    // Vinha um pouco à frente ou atrás do plano: acerta no caminho, sem pulo.
    if (!c.noPit) {
      c.recuo = Math.abs(manda - c.distancia) < PERDIDO ? c.distancia - manda : 0;
      // Do lado em que estava, mesmo no meio de um erro.
      c.volante.desvio = c.lado - valorEm(this.mapa, this.mapa.ideal, c.distancia);
    }
    c.recuo *= Math.exp(-FIXED_DT / ACERTA_NO_PIT);
    c.volante.desvio *= Math.exp(-FIXED_DT / ACERTA_NO_PIT);
    c.noPit = true;
    c.errando = false;
    c.ladoALado = false;
    c.giro = 0;
    c.distancia = manda + c.recuo;
    c.velocidade = onde.v;
    c.aceleracao = (onde.v - antes) / FIXED_DT;
    c.aceleracaoLateral = 0;
    c.velocidadeLateral = 0;
    c.erro = { metros: 0, velocidade: 0 };
    c.volante.velocidade = 0;
    c.volante.leva = 0;
    // Vai para a borda antes da rampa e sai dela pela borda, como no desenho do pit lane.
    const linha = valorEm(this.mapa, this.mapa.ideal, c.distancia) + c.volante.desvio;
    const borda = lane.lado * (valorEm(this.mapa, this.mapa.meia, c.distancia) - NA_BORDA);
    c.lado = linha + (borda - linha) * naBordaDoPit(lane, onde.x);
    const noCorredor = dentroDoPit(lane, onde.x);
    c.naRampa = noCorredor < 0.5;
    c.chegandoNaPista = noCorredor < 0.97;
    c.paradoNoBox = onde.parado;
    c.limitador = onde.limitador;
    c.pedais.brake = Math.min(1, Math.max(0, -c.aceleracao / 40));
    c.pedais.throttle = Math.min(1, Math.max(0, c.aceleracao / 13));
    c.slipRatio = 0;
    c.traseira = { slipAngle: 0, velocidade: 0, avisou: false };
    trocarMarcha(c.cambio, this.velocimetro(c.velocidade), FIXED_DT);
    const dentro = t >= plano.naLinha && t < plano.tDesliga;
    if (dentro !== c.noBoxAntes) {
      c.noBoxAntes = dentro;
      this.avisar({ tipo: dentro ? 'PIT_IN' : 'PIT_OUT', ...this.base(c, t, 1) });
    }
    return true;
  }

  private planoDe(carro: number, parada: ParadaNoPit) {
    return this.planosPedidos.get(`${carro}/${parada.volta}`) ?? parada.plano;
  }

  /** Bandeira azul: quem vai levar uma volta sai para fora da próxima curva e deixa passar. */
  private darPassagem() {
    const { mapa } = this;
    const { comprimento } = mapa;
    for (const a of this.naPista) {
      for (const b of this.naPista) {
        if (b.distancia - a.distancia < comprimento / 2) continue;
        const atras = -aFrente(comprimento, a.distancia, b.distancia);
        if (atras <= 0 || atras > 70) continue;
        const fora = -dentroDaProxima(this.tracado, a.distancia / comprimento);
        const quer = fora * (mapa.meia[trechoDe(mapa, a.distancia)] ?? 0) * 0.55;
        a.ladoPedido += (quer - a.ladoPedido) * Math.min(1, (70 - atras) / 35);
      }
    }
  }

  private andar(c: Carro, r: Referencia, t: number) {
    const { mapa } = this;
    const { deslize: erro } = r.posicao;
    const deslize = erro?.onde === c.erroNoPit ? undefined : erro;
    const atraso = r.distancia - c.distancia;
    const parando = deslize?.tipo === 'batida' || deslize?.tipo === 'parou';
    const antes = c.velocidade;
    const alvo = this.ritmoDe(r);
    c.ritmo += (alvo - c.ritmo) * Math.min(1, FIXED_DT / (alvo < c.ritmo ? 0.12 : 0.3));

    if (Math.abs(atraso) > PERDIDO) {
      c.distancia = r.distancia;
      c.velocidade = this.naLinha(r.distancia, r.velocidade);
    } else if (!c.ativo || parando) {
      // Fora de combate: anda até onde o motor da corrida o deixou.
      const quer = this.naLinha(c.distancia, r.velocidade) + atraso * 1.5;
      const muda = Math.max(-60 * FIXED_DT, Math.min(20 * FIXED_DT, quer - c.velocidade));
      c.velocidade = Math.max(0, c.velocidade + muda);
      c.pedais.throttle = 0;
      c.pedais.brake = c.velocidade > 0.5 ? 0.6 : 0;
    } else {
      const ideal = valorEm(mapa, mapa.ideal, c.distancia);
      const modo = c.modoPedido ?? r.modo;
      const piloto = this.piloto(c.carro);
      const disputa = c.ladoALado || c.passando !== null;
      const a = acelerar(
        mapa,
        c.distancia,
        c.velocidade,
        c.pedais,
        {
          condicao: {
            ritmo: c.ritmo,
            aderencia:
              aderencia(c.pneu, r.clima, piloto.perdaNaChuva) * (1 - ZEBRA_ESCORREGA * c.zebra),
            foraDaLinha: Math.abs(c.lado - ideal),
            ousadia: OUSADIA[modo],
            piloto: {
              curva: piloto.curva,
              saida: piloto.saida,
              freada: piloto.freada,
              foraDaLinha: piloto.foraDaLinha * (disputa ? piloto.foraNaDisputa : 1),
            },
          },
          atraso,
          largando: t < LARGANDO,
          errando: c.errando,
          teto: c.teto,
          potenciaExtra: (c.ers ? 0.25 : 0) + (c.noVacuo ? 0.08 : 0) - (c.bateria < 0.05 ? 0.2 : 0),
          escapando: Math.abs(c.traseira.slipAngle) / SLIP_INTENSITY,
        },
        FIXED_DT,
      );
      c.velocidade = Math.max(0, c.velocidade + a * FIXED_DT);
    }
    c.aceleracao = (c.velocidade - antes) / FIXED_DT;
    c.distancia += c.velocidade * valorEm(mapa, mapa.avanco, c.distancia) * FIXED_DT;

    this.virar(c, deslize, t);
    this.soltarTraseira(c, r, t);
    this.escorregar(c, deslize, t);
    this.trocar(c, t);
  }

  private virar(c: Carro, deslize: DeslizeNaTela | undefined, t: number) {
    const { mapa } = this;
    const ideal = valorEm(mapa, mapa.ideal, c.distancia);
    const ladoAntes = c.lado;
    const perto = valorEm(mapa, mapa.pertoDaFechada, c.distancia);
    acompanharAlvo(c.volante, c.ladoPedido, ideal, perto, FIXED_DT);
    estercar(c.volante, c.ladoPedido - ideal, FIXED_DT, perto);
    const limite = valorEm(mapa, mapa.beira, c.distancia);
    const normal = dentroDoLimite(ideal, c.volante.desvio, limite);
    c.errando = false;
    c.lado = normal;
    c.giro = 0;
    if (deslize) {
      const cena = encenar(deslize);
      const fora = foraNoDeslize(this.tracado, deslize);
      const alvo = ladoNoErro(mapa, c.distancia, normal, cena, fora) - normal;
      c.giro = cena.giro * fora;
      c.errando = cena.peso > 0.15;
      if (deslize.tipo === 'batida' || deslize.tipo === 'parou')
        c.erro = { metros: alvo, velocidade: 0 };
      else
        escorregarPeloErro(
          c.erro,
          alvo,
          FIXED_DT,
          deslize.tipo === 'muro' || deslize.tipo === 'rodada',
        );
    } else if (c.erro.metros) escorregarPeloErro(c.erro, 0, FIXED_DT, false);
    c.lado = normal + c.erro.metros;
    // Ainda fora do lugar por causa do erro: quem vem atrás continua desviando.
    if (Math.abs(c.erro.metros) > 1) c.errando = true;
    const v = (c.lado - ladoAntes) / FIXED_DT;
    c.velocidadeLateral += (v - c.velocidadeLateral) * 0.25;
    const curva = valorEm(mapa, mapa.curvaturaDaLinha, c.distancia);
    c.aceleracaoLateral = c.velocidade * c.velocidade * curva;

    // A zebra: a roda passa da linha branca numa curva.
    const beira = Math.abs(c.lado) + this.prova.porte.largura * 0.36;
    const naZebra =
      c.velocidade > 15 &&
      beira > valorEm(mapa, mapa.meia, c.distancia) &&
      Math.abs(valorEm(mapa, mapa.curvatura, c.distancia)) > 1 / 450;
    if (naZebra && !c.naZebra) {
      const erro = deslize?.tipo === 'zebra' || deslize?.tipo === 'larga';
      this.avisar({ tipo: 'KERB_HIT', ...this.base(c, t, erro ? 1 : 0.35), erro });
    }
    c.naZebra = naZebra;
    c.zebra += (Number(naZebra) - c.zebra) * 0.15;
  }

  /** Na saída da curva fechada, com o pé no fundo, a traseira escapa um pouco e volta. */
  private soltarTraseira(c: Carro, r: Referencia, t: number) {
    const { mapa } = this;
    const { traseira } = c;
    const livre = c.ativo && !c.errando && !r.posicao.deslize;
    const saida = livre ? valorEm(mapa, mapa.saidaFechada, c.distancia) : 0;
    // Uma sorte por carro, por curva e por volta: igual em 1x, em 8x e na repetição.
    if (!saida) c.sorte = sorteDe(c.carro, Math.floor(c.distancia / 100));
    const vontade = vontadeDeEscapar({
      saida,
      throttle: c.pedais.throttle,
      desgaste: c.pneu.desgaste,
      ataque: (c.modoPedido ?? r.modo) === 'ataque',
      molhado: r.clima !== 'seco',
      foraDaLinha: Math.abs(c.volante.desvio),
      sorte: c.sorte,
    });
    escaparTraseira(traseira, vontade, FIXED_DT);
    const forca = Math.abs(traseira.slipAngle) / SLIP_INTENSITY;
    if (forca < SLIDE_ENDS) traseira.avisou = false;
    else if (forca > SLIDE_STARTS && !traseira.avisou) {
      traseira.avisou = true;
      this.avisar({
        tipo: 'SLIDE',
        ...this.base(c, t, Math.min(0.7, 0.6 * forca)),
        dura: Math.min(1.2, SLIP_EXIT_REACH / 2 / Math.max(10, c.velocidade)),
        rodada: false,
      });
    }
  }

  /** Pneu: quanto escorrega, quanto esquenta e o aviso do erro na hora em que começa. */
  private escorregar(c: Carro, deslize: DeslizeNaTela | undefined, t: number) {
    const durante = deslize && deslize.desde >= 0 && deslize.desde <= deslize.dura;
    let escorrega = 0;
    if (deslize && durante && deslize.tipo !== 'batida' && deslize.tipo !== 'parou')
      escorrega = ESCORREGA[deslize.tipo];
    const normal = 0.06 * c.pedais.throttle - 0.08 * c.pedais.brake;
    const solta = (SLIP_RATIO * Math.abs(c.traseira.slipAngle)) / SLIP_INTENSITY;
    const alvo =
      deslize?.tipo === 'travada' && durante ? -escorrega : Math.min(1, normal + escorrega + solta);
    c.slipRatio += (alvo - c.slipRatio) * 0.2;
    c.pneu.temperatura = esquentar(
      c.pneu.temperatura,
      {
        gLateral: c.aceleracaoLateral / 9.81,
        gLongitudinal: c.aceleracao / 9.81,
        foraDaLinha: Math.min(1, Math.abs(c.volante.desvio) / 3.5),
        escorrega,
      },
      FIXED_DT,
      this.piloto(c.carro).aquecimento,
    );
    if (!deslize || deslize.desde < 0) return;
    const comecou = t - deslize.desde;
    if (Math.abs(comecou - c.erroAvisado) < 0.25) return;
    c.erroAvisado = comecou;
    const { dura } = deslize;
    const base = this.base(c, t, Math.min(1, 0.45 + dura * 0.3));
    if (deslize.tipo === 'travada') this.avisar({ tipo: 'LOCKUP', ...base, dura });
    else if (deslize.tipo === 'larga') this.avisar({ tipo: 'SLIDE', ...base, dura, rodada: false });
    else if (deslize.tipo === 'rodada' || deslize.tipo === 'batida')
      this.avisar({ tipo: 'SLIDE', ...base, intensidade: 1, dura, rodada: true });
    else if (deslize.tipo === 'muro')
      this.avisar({ tipo: 'KERB_HIT', ...base, intensidade: 1, erro: true });
  }

  private trocar(c: Carro, t: number) {
    const de = trocarMarcha(c.cambio, this.velocimetro(c.velocidade), FIXED_DT);
    if (de && c.carro === this.foco)
      this.avisar({ tipo: 'GEAR_SHIFT', ...this.base(c, t, 0.5), de, para: c.cambio.marcha });
  }

  private verUltrapassagens(t: number) {
    const { ordem, carros } = this;
    for (let i = 0; i + 1 < ordem.length; i += 1) {
      const a = carros[ordem[i] ?? -1];
      const b = carros[ordem[i + 1] ?? -1];
      if (!a || !b) continue;
      const passou = b.ativo && (!a.ativo || b.distancia > a.distancia + PASSOU);
      if (!passou) continue;
      ordem[i] = b.carro;
      ordem[i + 1] = a.carro;
      if (a.ativo && !a.noPit && !b.noPit)
        this.avisar({ tipo: 'OVERTAKE', ...this.base(b, t, 1), alvo: a.carro });
    }
  }

  /** Batida, quebra, bandeira e chuva: saem na hora em que acontecem, e não no começo da volta. */
  private contarFatos(t: number) {
    for (let fato = this.fatos[0]; fato && fato.em <= t; fato = this.fatos[0]) {
      this.fatos.shift();
      const { evento } = fato;
      const c = this.carros[evento.carro ?? this.ordem[0] ?? 0];
      if (!c) continue;
      const base = this.base(c, t, 1);
      const bandeira = BANDEIRA_DO_EVENTO[evento.tipo];
      if (evento.tipo === 'batida') {
        const toque = this.referencia.todas[fato.volta]?.eventos.find(
          (e) => e.tipo === 'toque' && (e.carro === c.carro || e.alvo === c.carro),
        );
        const alvo = toque ? ((toque.carro === c.carro ? toque.alvo : toque.carro) ?? null) : null;
        this.avisar({ tipo: 'CRASH', ...base, intensidade: evento.forte ? 1 : 0.7, alvo });
      } else if (evento.tipo === 'quebra' || (evento.tipo === 'furo' && evento.forte)) {
        this.avisar({ tipo: 'BREAKDOWN', ...base, furo: evento.tipo === 'furo' });
      } else if (evento.tipo === 'chuva' || evento.tipo === 'chuva-para') {
        const clima = evento.tipo === 'chuva-para' ? 'seco' : (evento.clima ?? 'leve');
        const intensidade = clima === 'forte' ? 1 : clima === 'leve' ? 0.5 : 0;
        this.avisar({ tipo: 'RAIN', ...base, intensidade, clima });
      } else if (bandeira) this.avisar({ tipo: 'FLAG', ...base, bandeira });
    }
  }

  private base(c: Carro, t: number, intensidade: number) {
    return {
      t,
      carro: c.carro,
      s: trechoExato(this.mapa, c.distancia),
      lateralOffset: c.lado,
      intensidade,
    };
  }

  private avisar(evento: EventoDaSimulacao) {
    if (!this.calado) this.eventos.push(evento);
  }

  /** O que aconteceu desde a última vez que alguém perguntou. */
  colherEventos() {
    const colhidos = this.eventos;
    if (colhidos.length) this.eventos = [];
    return colhidos;
  }

  get tamanho() {
    return tamanhoDoSnapshot(this.carros.length);
  }

  /**
   * km/h no painel. Para um carro mais rápido que a volta de referência o motor da corrida
   * encurta a volta inteira, e no fim da reta ele passaria de 390 km/h: perto do topo da
   * pista o ponteiro sobe cada vez menos.
   */
  private velocimetro(velocidade: number) {
    const kmh = velocidade * 3.6;
    const comeca = this.mapa.topo * 3.6 * 0.96;
    const folga = this.mapa.topo * 3.6 * 0.09;
    return kmh <= comeca ? kmh : comeca + folga * (1 - Math.exp((comeca - kmh) / folga));
  }

  /** Escreve a foto de agora no bloco (do tamanho de `tamanho`). */
  fotografar(bloco: Float32Array, epoca: number) {
    escreverCabecalho(bloco, epoca, this.relogio, this.carros.length);
    const { comprimento } = this.mapa;
    for (const c of this.carros) {
      const i = lugarDoCarro(c.carro);
      const volta = Math.floor(c.distancia / comprimento);
      const kmh = this.velocimetro(c.velocidade);
      bloco[i + CAMPO.volta] = volta;
      bloco[i + CAMPO.s] = c.distancia - volta * comprimento;
      bloco[i + CAMPO.lateralOffset] = c.lado;
      bloco[i + CAMPO.velocidade] = c.velocidade;
      bloco[i + CAMPO.speed] = kmh;
      bloco[i + CAMPO.velocidadeLateral] = c.velocidadeLateral;
      bloco[i + CAMPO.aceleracao] = c.aceleracao;
      bloco[i + CAMPO.aceleracaoLateral] = c.aceleracaoLateral;
      bloco[i + CAMPO.giro] = c.giro;
      bloco[i + CAMPO.throttle] = c.pedais.throttle;
      bloco[i + CAMPO.brake] = c.pedais.brake;
      bloco[i + CAMPO.gear] = c.cambio.marcha;
      bloco[i + CAMPO.rpm] = giroDoMotor(kmh, c.cambio.marcha, c.cambio.unica);
      bloco[i + CAMPO.slipRatio] = c.slipRatio;
      bloco[i + CAMPO.slipAngle] = c.traseira.slipAngle;
      bloco[i + CAMPO.bateria] = c.bateria;
      bloco[i + CAMPO.desgaste] = c.pneu.desgaste;
      bloco[i + CAMPO.temperatura] = c.pneu.temperatura;
      bloco[i + CAMPO.sinais] =
        (c.ativo ? SINAL.ativo : SINAL.foraDaCorrida) |
        (c.noPit ? SINAL.noPit : 0) |
        (c.paradoNoBox ? SINAL.paradoNoBox : 0) |
        (c.limitador ? SINAL.limitador : 0) |
        (c.ers ? SINAL.ersAtivo : 0) |
        (c.errando ? SINAL.errando : 0) |
        (c.ladoALado ? SINAL.ladoALado : 0);
    }
  }
}

/** De 0 a 1, sempre o mesmo para o mesmo carro no mesmo lugar da corrida. */
function sorteDe(carro: number, lugar: number) {
  const x = Math.sin(carro * 127.1 + lugar * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Metros na volta, com fração. */
function trechoExato(mapa: MapaDaPista, distancia: number) {
  return ((distancia % mapa.comprimento) + mapa.comprimento) % mapa.comprimento;
}
