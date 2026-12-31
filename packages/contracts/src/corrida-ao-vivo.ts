import {
  CHUVA_QUE_PARA,
  type Clima,
  climasDaCorrida,
  tempoDaCorrida,
  type TempoDaCorrida,
} from './corrida-clima.js';
import type {
  CarroNaLargada,
  DecisaoDaVolta,
  EstadoDoCarro,
  EventoAoVivo,
  PedidoDaCorridaAoVivo,
  VoltaDaCorrida,
} from './corrida-formatos.js';
import {
  AJUDA_DO_DRS,
  AVISO_DO_ERRO,
  BATERIA_RECUPERADA,
  capacidadeDaBateria,
  CHUVA_NOS_PESOS,
  COLADO,
  DEFESA_CERTA,
  DEFESA_ERRADA,
  DESGASTE_NO_CLIMA,
  DURACAO,
  GANHO_DO_DRS,
  LENTIDAO,
  limitarAcerto,
  misturar,
  type Neutralizacao,
  PESO_DO_SETOR,
  RITMO_POR_PONTO_DO_PILOTO,
  ruido,
  SEM_DEFESA,
  sobreposicao,
  VOLTAS_DE_CORRIDA_LONGA,
  VULNERAVEL_NO_CLIPPING,
} from './corrida-interno.js';
import { efeitoDaReacao, pneuDaLargada, PUNICAO_DA_LARGADA } from './corrida-largada.js';
import {
  acertoIdeal,
  ASA_ATIVA,
  type BandeiraDaCorrida,
  capacidadeRealista,
  CARGAS_DE_BOOST,
  CARGAS_DE_BOOST_SEM_RECARGA,
  CHANCE_DE_INCIDENTE,
  chanceDeErroNoBox,
  chanceDeFuro,
  type Composto,
  confiabilidadeDasPecas,
  DEFESA_AUTOMATICA,
  DESGASTE_DO_FURO,
  DIFICULDADE_DA_PISTA,
  DISPUTA,
  efeitoDoAcerto,
  eficienciaDaRecarga,
  ESPERA_DA_FILA,
  FATOR_DO_BOX_NEUTRALIZADO,
  type FatoresDeRisco,
  fragilidadeDaQuebra,
  ganhoDoAcerto,
  GASTO_DO_BOOST,
  gastoDaBateria,
  JANELA_DO_BOOST,
  JANELA_DO_DRS,
  type LadoDoDuelo,
  LADOS_DA_VOLTA,
  MARCOS_DA_VOLTA,
  MOTOR,
  MOTOR_REALISTA,
  multiplicadorDeRisco,
  OVERTAKE_MODE,
  OVERTAKE_NA_HORA,
  PARTE_ELETRICA,
  PECAS_COM_CUSTO,
  PERDA_SEM_BATERIA,
  perdaDoClipping,
  perdaDoDesgaste,
  pesosDeRitmo,
  PILOTAGEM_REAL,
  pneuDoClima,
  PNEUS,
  recargaDaBateria,
  retaComAsaAtiva,
  RITMO_DO_PNEU,
  ritmoDoCarro,
  saldoRealista,
  COMBUSTIVEL,
  gastoDeCombustivel,
  semEletrico,
  SEGUNDOS_POR_PONTO,
  SEM_ORDENS,
  type SituacaoDoIncidente,
  TEMPO_REAL,
  tempoParado,
  tracaoDoOvertake,
  travessiaDoBox,
  velocidadeMedia,
  VOLTA_COM_FURO,
  VOLTA_DO_DRS,
  VOLTAS_PARA_RECARREGAR_O_BOOST,
  VOLTAS_SEM_DRS_NA_RELARGADA,
  ZONAS_DE_ATAQUE,
} from './corrida-regras.js';
import { type ModoDoMotor, sorteador } from './corrida.js';
import {
  CHANCE_DE_DESLIZE,
  type Deslize,
  DESLIZES_PEQUENOS,
  type ErroMarcado,
  ERROS_GRANDES,
  ondeErra,
  ousadiaDoPiloto,
  RITMO_NO_ERRO,
  type TipoDeDeslize,
} from './erros-na-pista.js';
import type { AcertoDoCarro } from './garagem.js';
import { NOTAS_NEUTRAS, type NotasDoPiloto } from './grid-oficial.js';
import { type ModificadoresDoPiloto, noPico, ritmoDoMomento } from './modificadores.js';
import {
  chanceDeQuebrarAPeca,
  DESGASTE_DAS_PECAS,
  fatorDaPista,
  fatorDoModo,
  fragilidadeDasPecas,
  type IntegridadeDasPecas,
  type PecaDoCarro,
  pecaDoDefeito,
  PECAS_CONSERTAVEIS,
  PECAS_CRITICAS,
  PECAS_DO_CARRO,
  pecasNovas,
  perdaDasPecas,
  piorConsertavel,
  tempoDoConserto,
} from './pecas-na-corrida.js';
import { tempoDaParadaJogada } from './pit-pop.js';
import {
  dentroDaZona,
  freandoNoMapa,
  type MapaDaVolta,
  mapaDaVolta,
  ritmoNoMapa,
  type ZonaDeAtaque,
} from './volta-real.js';

/**
 * A corrida ao vivo (motor da versão 3): o grid com os pilotos de verdade, 2
 * por equipe, volta a volta, com decisões no meio (box, modo do motor e boost).
 * A sorte de cada volta sai da semente, da volta, do carro e de um canal, então
 * a mesma semente e as mesmas decisões dão sempre a mesma corrida (o replay se
 * refaz assim). O servidor guarda a semente em segredo enquanto a corrida
 * acontece. O motor da versão 2 (1 carro por equipe) está congelado em
 * corrida-ao-vivo-v2.ts, só para os replays antigos.
 *
 * Aqui fica só o motor. Os números estão em corrida-regras.ts, os formatos em
 * corrida-formatos.ts, a chuva em corrida-clima.ts, a largada em
 * corrida-largada.ts e o que refaz corridas guardadas em corrida-resultado.ts.
 *
 * Canais de sorte: 1 clima, 2 grid, 3 decisão automática, 4 volta, 5
 * ultrapassagem, 6 incidente do piloto, 7 toque na ultrapassagem, 8
 * neutralização (VSC, safety car, vermelha), 9 intensidade da chuva, 10 box,
 * 42 fim da chuva.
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

/** As notas que o motor usa: as dos atributos resolvidos, quando o carro tem. */
function notasNaCorrida({ piloto, modificadores }: CarroNaLargada): NotasDoPiloto {
  const notas = piloto?.notas ?? NOTAS_NEUTRAS;
  if (!modificadores) return notas;
  const { pace, overtaking, control, tyreManagement } = modificadores.stats;
  return {
    ritmo: pace,
    ataque: overtaking,
    consistencia: control,
    largada: notas.largada,
    pneus: tyreManagement,
  };
}

interface Piloto {
  carro: CarroNaLargada;
  notas: NotasDoPiloto;
  /** O piloto resolvido (null nas corridas antigas). */
  mods: ModificadoresDoPiloto | null;
  /** Quem divide o box: a equipe nos oficiais, o próprio carro nos de usuário. */
  box: string;
  tempo: number | null;
  composto: Composto;
  desgaste: number;
  /** Quanto este jogo gasta por volta (menos de 1: pneu guardado da classificação). */
  gastoDoJogo: number;
  bateria: number;
  capacidade: number;
  boosts: number;
  /** Voltas que faltam para o boost recarregar (0 = carregado). */
  recarga: number;
  motor: ModoDoMotor;
  semBateria: boolean;
  /** Kart com as regras do combustível: não tem bateria nem Overtake. */
  semEletrico: boolean;
  /** O tanque, em % (versões 34 e 35). */
  combustivel: number;
  /** O pneu furou na volta passada: para no box no começo desta (versões 32 e 33). */
  furado: boolean;
  /** Eficiência da recarga (motor realista; 1 nos outros). */
  eficiencia: number;
  dano: boolean;
  /** Integridade das peças (versões 18 e 19). */
  pecas: IntegridadeDasPecas;
  /** O quanto este carro gasta cada peça (fragilidade × um pouco de sorte da largada). */
  gastoDasPecas: Record<PecaDoCarro, number>;
  /** O efeito do acerto escolhido (regras da temporada). */
  acerto: ReturnType<typeof efeitoDoAcerto> | null;
  /** Overtake de 11 s ligado: de quando até quando, no tempo de corrida. */
  overtake: readonly [number, number] | null;
}

function errosNaChuva({ mods }: Piloto, clima: Clima) {
  return clima === 'seco' ? 1 : (mods?.vezes.errosNaChuva ?? 1);
}

/** O peso de cada erro pequeno para este piloto (travada, saída larga, zebra). */
function pesosDosDeslizes(mods: ModificadoresDoPiloto | null) {
  if (!mods) return { lista: DESLIZES_PEQUENOS.map(({ peso }) => peso), soma: 1, total: 1 };
  const lista = DESLIZES_PEQUENOS.map(({ tipo, peso }) => peso * mods.vezes[tipo]);
  const soma = lista.reduce((a, b) => a + b, 0);
  return { lista, soma, total: soma * mods.vezes.erros };
}

/** Um incidente da volta, para decidir a bandeira. */
interface Incidente {
  carro: number;
  tipo: 'erro' | 'dano' | 'batida' | 'quebra';
  forte?: boolean;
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
  /** Chuva que pode parar e pista que seca (versões 30 e 31). */
  readonly chuvaQuePara: boolean;
  /** Pit lane com o tempo inteiro e furo que termina numa parada (versões 32 e 33). */
  readonly pitCompleto: boolean;
  /** Tanque único, e kart sem bateria (versões 34 e 35). */
  readonly combustivel: boolean;
  private readonly tempo: TempoDaCorrida;
  protected readonly pilotos: Piloto[];
  protected ordem: number[] = [];
  private maisRapida: { carro: number; tempo: number; volta: number } | null = null;
  private readonly incidentes: boolean;
  private readonly recarrega: boolean;
  private readonly regulamento: boolean;
  /** Regras da temporada (Duelo de DRS, bateria por volta, furo e acerto). */
  readonly temporada: boolean;
  /** Motor realista (versões 12 a 15). */
  readonly realista: boolean;
  /** Asa ativa de 2026, sem DRS (versões 14 e 15). */
  readonly asaAtiva: boolean;
  /** Peças com custo: quebra pela confiabilidade e Overtake mais forte (versões 16 e 17). */
  readonly pecasComCusto: boolean;
  /** Integridade das peças: desgaste, defeito, dano em incidente e conserto (versões 18 e 19). */
  readonly desgasteDasPecas: boolean;
  /** Overtake de 11 s, ligado na hora (versões 20 e 21). */
  readonly overtakeNaHora: boolean;
  /** Overtake pela distância na pista, retardatário incluído (versões 22 e 23). */
  readonly overtakeNaPista: boolean;
  /** Motor em tempo real: passos de 0,1 s, ultrapassagem na hora e defesa (versões 24 e 25). */
  readonly tempoReal: boolean;
  /** Erros com lugar e duração e disputa em etapas (versões 26 e 27). */
  readonly errosNaPista: boolean;
  readonly overtakeDaquiParaFrente: boolean;
  /** Defesa automática, sem botão (versões 28 e 29). */
  readonly defesaAutomatica: boolean;
  /** Há quantas voltas cada carro de jogador está sem ordens (versões 28 e 29). */
  private readonly semOrdens = new Map<number, number>();
  /** A mesma conta no começo da volta: a ordem dada no meio dela vale a partir da próxima. */
  private readonly semOrdensAntes = new Map<number, number>();
  /** Os erros marcados para a volta e os que já aconteceram nela. */
  private readonly marcados = new Map<number, ErroMarcado[]>();
  private readonly deslizes = new Map<number, Deslize[]>();
  /** Onde (fração da volta) e quando está o toque que se resolve agora. */
  private noToque: { onde: number; em: number } | null = null;
  private readonly dificuldadeDaPista: number;
  /** A volta real da pista (retas, curvas e zonas de ataque), quando tem telemetria. */
  private readonly mapa: MapaDaVolta | null;
  /** Motor em tempo real: os marcos e os lados de cada carro na volta que acabou de andar. */
  private readonly trajetos = new Map<
    number,
    { marcos: number[]; lados: number[]; chegada: number }
  >();
  private readonly precisaParaPassar: number;
  /** Se o DRS valia na volta anterior (para avisar quando liga e desliga). */
  private drsAntes = false;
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
    this.temporada = pedido.regras2026 ?? true;
    this.realista = this.temporada && (pedido.realista ?? true);
    this.asaAtiva = this.realista && (pedido.asaAtiva ?? true);
    this.pecasComCusto = this.asaAtiva && (pedido.pecasComCusto ?? true);
    this.desgasteDasPecas = this.pecasComCusto && (pedido.desgasteDasPecas ?? true);
    this.overtakeNaHora = this.desgasteDasPecas && (pedido.overtakeNaHora ?? true);
    this.overtakeNaPista = this.overtakeNaHora && (pedido.overtakeNaPista ?? true);
    this.tempoReal = this.overtakeNaPista && (pedido.tempoReal ?? true);
    this.errosNaPista = this.tempoReal && (pedido.errosNaPista ?? true);
    this.overtakeDaquiParaFrente = this.errosNaPista && (pedido.overtakeDaquiParaFrente ?? true);
    this.defesaAutomatica = this.errosNaPista && (pedido.defesaAutomatica ?? true);
    for (const indice of pedido.jogadores ?? []) this.semOrdens.set(indice, 0);
    this.dificuldadeDaPista = this.tempoReal
      ? (DIFICULDADE_DA_PISTA[pedido.circuito.id] ?? 0.5) +
        (this.errosNaPista ? DISPUTA.maisDificil : 0)
      : 0;
    this.mapa = this.tempoReal ? mapaDaVolta(pedido.circuito.id) : null;
    this.precisaParaPassar = this.pecasComCusto ? PECAS_COM_CUSTO.precisaParaPassar : 0.9;
    this.chuvaQuePara = this.defesaAutomatica && (pedido.chuvaQuePara ?? true);
    this.pitCompleto = this.chuvaQuePara && (pedido.pitCompleto ?? true);
    this.combustivel = this.pitCompleto && (pedido.combustivel ?? true);
    const doTempo = [
      pedido.semente,
      pedido.circuito,
      pedido.voltas,
      pedido.clima ?? 'pista',
    ] as const;
    this.tempo = this.chuvaQuePara
      ? tempoDaCorrida(...doTempo)
      : { climas: climasDaCorrida(...doTempo), molhada: [], comeca: null, para: null };
    this.climas = this.tempo.climas;
    this.pilotos = pedido.carros.map((carro, indiceDoCarro) => {
      const capacidade = this.realista
        ? capacidadeRealista(carro.atributos.energia)
        : capacidadeDaBateria(carro.atributos.energia);
      const jogo = pneuDaLargada(pedido.jogosGuardados?.[indiceDoCarro]);
      return {
        carro,
        notas: notasNaCorrida(carro),
        mods: carro.modificadores ?? null,
        box: carro.id.startsWith('oficial:') ? `equipe:${carro.equipe}` : `carro:${carro.id}`,
        tempo: 0,
        composto: carro.pneu,
        desgaste: jogo.desgaste,
        gastoDoJogo: jogo.gasto,
        bateria: capacidade,
        capacidade,
        boosts: this.temporada ? 0 : this.recarrega ? CARGAS_DE_BOOST : CARGAS_DE_BOOST_SEM_RECARGA,
        recarga: 0,
        motor: carro.motor,
        semBateria: false,
        semEletrico: this.combustivel && semEletrico(carro.veiculo),
        combustivel: 100,
        furado: false,
        eficiencia: this.realista ? eficienciaDaRecarga(carro.atributos.energia) : 1,
        dano: false,
        pecas: pecasNovas(),
        gastoDasPecas: this.gastoDasPecasDoCarro(carro, indiceDoCarro),
        acerto: this.temporada ? efeitoDoAcerto(this.acertoDoCarro(carro), pedido.circuito) : null,
        overtake: null,
      };
    });
  }

  get volta() {
    return this.historico.length - 1;
  }

  /**
   * O acerto de cada carro: o escolhido por quem joga; as equipes chegam
   * perto do ideal da pista, cada uma errando um pouco (pela semente).
   */
  private acertoDoCarro(carro: CarroNaLargada): AcertoDoCarro {
    if (carro.acerto) return carro.acerto;
    const ideal = acertoIdeal(this.pedido.circuito);
    const indice = this.pedido.carros.indexOf(carro);
    const sorte = this.sorte(0, indice, 15);
    const desvio = () => {
      const valor = sorte();
      return valor < 0.2 ? -1 : valor > 0.8 ? 1 : 0;
    };
    return {
      asa: limitarAcerto(Math.round(ideal.asa) + desvio()),
      altura: limitarAcerto(Math.round(ideal.altura) + desvio()),
      suspensao: limitarAcerto(Math.round(ideal.suspensao) + desvio()),
    };
  }

  get terminou() {
    return this.volta >= this.voltas;
  }

  /** O clima de uma volta. */
  climaDaVolta(volta: number): Clima {
    return this.climas[Math.min(Math.max(0, volta), this.climas.length - 1)] ?? 'seco';
  }

  /**
   * Uma conta que depende do clima, na pista desta volta: secando, ela vai
   * aos poucos da pista molhada para a seca.
   */
  private naPista(volta: number, conta: (clima: Clima) => number) {
    const molhada = this.tempo.molhada[volta] ?? null;
    if (molhada === null) return conta(this.climaDaVolta(volta));
    return conta('leve') * molhada + conta('seco') * (1 - molhada);
  }

  /** O que a equipe conta sobre o tempo nesta volta. */
  private avisosDoTempo(volta: number, eventos: EventoAoVivo[]) {
    const { comeca, para, climas, molhada } = this.tempo;
    if (comeca === null) return;
    if (volta === Math.max(1, comeca - CHUVA_QUE_PARA.aviso))
      eventos.push({ volta, tipo: 'chuva-vem', clima: climas[comeca], faltam: comeca - volta });
    if (volta === para) eventos.push({ volta, tipo: 'chuva-para' });
    // Uma volta antes de o pneu liso compensar: quem para agora já sai na hora certa.
    if (
      para !== null &&
      volta >= para &&
      climas[volta] === 'leve' &&
      climas[volta + 1] === 'seco' &&
      (molhada[volta] ?? 0) > 0
    )
      eventos.push({ volta, tipo: 'pista-seca' });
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

  /** A integridade das peças de um carro (null fora das versões 18 e 19). */
  pecasDoCarro(indice: number): IntegridadeDasPecas | null {
    const piloto = this.pilotos[indice];
    return piloto && this.desgasteDasPecas ? this.pecasNaTela(piloto) : null;
  }

  private pecasNaTela(piloto: Piloto): IntegridadeDasPecas {
    return Object.fromEntries(
      PECAS_DO_CARRO.map((peca) => [
        peca,
        Math.min(100, Math.max(0, Math.round(piloto.pecas[peca]))),
      ]),
    ) as IntegridadeDasPecas;
  }

  /** O gasto de cada peça deste carro por volta: fragilidade e um pouco de sorte (±20%). */
  private gastoDasPecasDoCarro(carro: CarroNaLargada, indice: number) {
    // As peças da garagem pesam pouco no desgaste: o custo delas vem nos defeitos e na quebra.
    const fragil = fragilidadeDasPecas(
      carro.atributos.confiabilidade ?? 50,
      confiabilidadeDasPecas(carro.montagem),
      0.3,
    );
    const sorte = this.sorte(0, indice, 20);
    return Object.fromEntries(
      PECAS_DO_CARRO.map((peca) => [
        peca,
        DESGASTE_DAS_PECAS.porVolta[peca] * fragil * (0.8 + sorte() * 0.4),
      ]),
    ) as Record<PecaDoCarro, number>;
  }

  /** Tira integridade de uma peça e avisa no rádio quando ela fica crítica ou quebra. */
  private machucar(
    volta: number,
    indice: number,
    peca: PecaDoCarro,
    perda: number,
    eventos: EventoAoVivo[],
    defeito = false,
  ) {
    const piloto = this.pilotos[indice] as Piloto;
    const antes = piloto.pecas[peca];
    const depois = Math.max(0, antes - perda);
    piloto.pecas[peca] = depois;
    if (piloto.tempo === null) return;
    const critica = DESGASTE_DAS_PECAS.critica;
    const consertavel = PECAS_CONSERTAVEIS.includes(peca);
    if (
      defeito ||
      (antes >= critica && depois < critica) ||
      (consertavel && antes > 0 && depois <= 0)
    ) {
      eventos.push({
        volta,
        tipo: 'peca',
        carro: indice,
        peca,
        integridade: Math.round(depois),
        ...(defeito ? { defeito: true } : {}),
      });
    }
  }

  /**
   * Começo da volta (versões 18 e 19): um defeito de repente e a chance de a
   * peça crítica quebrar. Devolve a peça que tirou o carro (motor ou câmbio).
   */
  private pecasNoComeco(
    volta: number,
    indice: number,
    eventos: EventoAoVivo[],
    fator: number,
    neutra: Neutralizacao | null,
  ): PecaDoCarro | null {
    const piloto = this.pilotos[indice] as Piloto;
    const sorte = this.sorte(volta, indice, 21);
    const risco = neutra ? 0.3 : MOTOR[piloto.motor].risco;
    const fragil = fragilidadeDasPecas(
      piloto.carro.atributos.confiabilidade ?? 50,
      confiabilidadeDasPecas(piloto.carro.montagem),
    );
    if (sorte() < DESGASTE_DAS_PECAS.defeito * fator * fragil * risco) {
      const peca = pecaDoDefeito(sorte());
      const { minimo, variacao } = DESGASTE_DAS_PECAS.perdaDoDefeito;
      this.machucar(volta, indice, peca, minimo + sorte() * variacao, eventos, true);
    }
    for (const peca of PECAS_DO_CARRO) {
      const valor = piloto.pecas[peca];
      const sorteio = sorte();
      if (valor <= 0 && !PECAS_CRITICAS.includes(peca)) continue;
      if (sorteio >= chanceDeQuebrarAPeca(valor, fator, fragil)) continue;
      if (PECAS_CRITICAS.includes(peca)) {
        piloto.pecas[peca] = 0;
        return peca;
      }
      this.machucar(volta, indice, peca, valor, eventos);
    }
    return null;
  }

  /** O gasto das peças na volta, pelo carro, modo do motor, pista, clima e Overtake. */
  private gastarPecas(
    volta: number,
    indice: number,
    clima: Clima,
    neutra: Neutralizacao | null,
    overtake: boolean,
    eventos: EventoAoVivo[],
  ) {
    const piloto = this.pilotos[indice] as Piloto;
    const pesos = pesosDeRitmo(this.pedido.circuito, clima);
    const fator = (12 / this.voltas) * (neutra ? DESGASTE_DAS_PECAS.neutralizada : 1);
    for (const peca of PECAS_DO_CARRO) {
      let gasto =
        piloto.gastoDasPecas[peca] *
        fatorDaPista(peca, pesos) *
        fatorDoModo(peca, piloto.motor, clima !== 'seco') *
        fator;
      if (overtake && peca === 'ers') gasto += 1.5 * (12 / this.voltas);
      this.machucar(volta, indice, peca, gasto, eventos);
    }
  }

  /** O que cada incidente machuca (versões 18 e 19), com a sorte de um canal só dele. */
  private pecasNoIncidente(
    volta: number,
    indice: number,
    tipo: 'erro' | 'dano' | 'toque' | 'batida' | 'furo',
    eventos: EventoAoVivo[],
  ) {
    if (!this.desgasteDasPecas) return;
    const piloto = this.pilotos[indice] as Piloto;
    const sorte = this.sorte(volta, indice, 22);
    const machucar = (peca: PecaDoCarro, perda: number) =>
      this.machucar(volta, indice, peca, perda, eventos);
    switch (tipo) {
      case 'erro':
        // Rodada: a suspensão sente e, às vezes, a asa de trás raspa.
        machucar('suspensao', 8 + sorte() * 22);
        if (sorte() < 0.4) machucar('asaTraseira', 10 + sorte() * 20);
        break;
      case 'dano':
        // Asa perdida (bandeira preta e laranja): a dianteira fica no chão.
        machucar('asaDianteira', Math.max(0, piloto.pecas.asaDianteira - (10 + sorte() * 20)));
        break;
      case 'toque':
        machucar('asaDianteira', 5 + sorte() * 20);
        if (sorte() < 0.35) machucar('suspensao', 5 + sorte() * 15);
        break;
      case 'furo':
        machucar('suspensao', 10 + sorte() * 15);
        if (sorte() < 0.5) machucar('asaTraseira', 5 + sorte() * 15);
        break;
      case 'batida':
        // O carro sai da corrida; as peças ficam como na foto do acidente.
        for (const peca of ['asaDianteira', 'suspensao', 'asaTraseira', 'freios'] as const) {
          piloto.pecas[peca] = Math.min(piloto.pecas[peca], sorte() * 30);
        }
        break;
    }
  }

  /** Conserta as peças consertáveis (no box ou na bandeira vermelha). */
  private consertar(piloto: Piloto) {
    for (const peca of PECAS_CONSERTAVEIS) piloto.pecas[peca] = 100;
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
    const clima = this.climaDaVolta(volta);
    const risco = multiplicadorDeRisco({
      consistencia: piloto.notas.consistencia,
      clima,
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
    return risco * errosNaChuva(piloto, clima);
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

  /**
   * Os marcos e os lados que vão para a tela. O que mudou depois da simulação
   * (amarela, bandeira azul, punição) se espalha pela volta: a tela continua
   * sem pulo e chega no tempo certo.
   */
  private trajetoNaTela(
    trajeto: { marcos: number[]; lados: number[]; chegada: number },
    tempo: number,
  ) {
    const sobra = tempo - trajeto.chegada;
    return {
      marcos: trajeto.marcos.map(
        (marco, k) => Math.round((marco + (sobra * (k + 1)) / MARCOS_DA_VOLTA) * 1000) / 1000,
      ),
      lados: trajeto.lados,
    };
  }

  /** Os erros da volta para a tela, no tempo já com o que mudou depois da simulação. */
  private deslizesNaTela(indice: number, trajeto: { chegada: number } | null) {
    const lista = this.deslizes.get(indice);
    if (!lista?.length) return {};
    const tempo = this.pilotos[indice]?.tempo ?? null;
    const sobra = trajeto && tempo !== null ? tempo - trajeto.chegada : 0;
    const mil = (x: number) => Math.round(x * 1000) / 1000;
    const dezMil = (x: number) => Math.round(x * 10000) / 10000;
    return {
      deslizes: lista.map((item) => ({
        tipo: item.tipo,
        onde: dezMil(item.onde),
        fim: dezMil(item.fim),
        em: mil(item.em + sobra * item.onde),
        ate: mil(item.ate + sobra * item.fim),
      })),
    };
  }

  private estado(
    indice: number,
    box: number | null,
    boost: boolean,
    temporada?: {
      asa: number;
      clipping: boolean;
      parciais?: readonly [number, number] | null;
      kmh?: number | null;
      overtake?: readonly [number, number] | null;
      trajeto?: { marcos: number[]; lados: number[]; chegada: number } | null;
    },
  ): EstadoDoCarro {
    const piloto = this.pilotos[indice] as Piloto;
    return {
      tempo: piloto.tempo === null ? null : Math.round(piloto.tempo * 1000) / 1000,
      composto: piloto.composto,
      desgaste: Math.round(piloto.desgaste),
      bateria: Math.max(0, Math.round((piloto.bateria / piloto.capacidade) * 100)),
      ...(this.combustivel
        ? { combustivel: Math.min(100, Math.max(0, Math.round(piloto.combustivel))) }
        : {}),
      boosts: piloto.boosts,
      ...(this.recarrega && !this.temporada
        ? {
            recargaDoBoost: Math.round((1 - piloto.recarga / VOLTAS_PARA_RECARREGAR_O_BOOST) * 100),
          }
        : {}),
      motor: piloto.motor,
      box,
      boost,
      ...(piloto.dano ? { dano: true } : {}),
      ...((this.semOrdens.get(indice) ?? 0) >= SEM_ORDENS.folga ? { semOrdens: true } : {}),
      ...(this.desgasteDasPecas ? { pecas: this.pecasNaTela(piloto) } : {}),
      ...(this.temporada
        ? {
            // Com a asa ativa não há DRS: o campo some (a tela sabe que é 2026).
            ...(this.asaAtiva ? {} : { drs: this.drsLiberado(indice, this.historico.length + 1) }),
            ...(temporada && temporada.asa > 0 ? { asaAberta: temporada.asa } : {}),
            ...(temporada?.clipping ? { clipping: true } : {}),
            ...(temporada?.parciais
              ? { parciais: temporada.parciais.map((t) => Math.round(t * 1000) / 1000) }
              : {}),
            ...(temporada?.kmh ? { kmh: temporada.kmh } : {}),
            ...(temporada?.overtake
              ? {
                  overtake: [
                    Math.round(temporada.overtake[0] * 1000) / 1000,
                    Math.round(temporada.overtake[1] * 1000) / 1000,
                  ] as [number, number],
                }
              : {}),
            ...(temporada?.trajeto && piloto.tempo !== null
              ? this.trajetoNaTela(temporada.trajeto, piloto.tempo)
              : {}),
            ...(this.errosNaPista ? this.deslizesNaTela(indice, temporada?.trajeto ?? null) : {}),
          }
        : {}),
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

  /** O que a reação fez com a largada: a janela maior é só de quem joga. */
  private efeitoDaLargada(indice: number) {
    const { luzes } = this.pedido;
    const facil = Boolean(luzes?.facil) && String(indice) in (luzes?.reacoes ?? {});
    return efeitoDaReacao(this.reacao(indice), facil);
  }

  /** O ritmo do carro com o piloto, numa volta com este clima. */
  private ritmo(piloto: Piloto, clima: Clima) {
    const { atributos } = piloto.carro;
    // Motor realista: na reta, a parte elétrica (energia) vale quase metade.
    const naReta = piloto.semEletrico
      ? atributos
      : this.realista
        ? {
            ...atributos,
            reta: retaComAsaAtiva(
              atributos.reta * (1 - PARTE_ELETRICA) + atributos.energia * PARTE_ELETRICA,
              this.asaAtiva,
            ),
          }
        : atributos;
    const carro = ritmoDoCarro(naReta, pesosDeRitmo(this.pedido.circuito, clima));
    const { mods } = piloto;
    if (mods) {
      const { ritmo, chuva, pico } = mods.soma;
      const bateria = piloto.semEletrico
        ? piloto.combustivel / 100
        : piloto.bateria / piloto.capacidade;
      return (
        carro +
        ritmo +
        chuva * CHUVA_NOS_PESOS[clima] +
        (pico && noPico(piloto.desgaste / 100, bateria) ? pico : 0) +
        ritmoDoMomento(mods.soma, {
          volta: this.volta + 1,
          voltas: this.voltas,
          posicao: this.ordem.indexOf(this.pilotos.indexOf(piloto)) + 1,
          ataque: piloto.motor === 'ataque',
        })
      );
    }
    const doPiloto = (piloto.notas.ritmo - 50) * RITMO_POR_PONTO_DO_PILOTO;
    // Na chuva, errar pouco vale ritmo.
    const naChuva = (piloto.notas.consistencia - 50) * 0.03 * CHUVA_NOS_PESOS[clima];
    return carro + doPiloto + naChuva;
  }

  /** Uma ordem é mudar o motor, usar o Overtake ou chamar o box (null: não mandou nada). */
  private contarOrdens(indice: number, decisao: DecisaoDaVolta | null) {
    const paradas = this.semOrdens.get(indice);
    if (paradas === undefined) return;
    const mandou =
      decisao !== null &&
      ((decisao.box !== null && !decisao.doPlano) ||
        decisao.boost ||
        decisao.motor !== this.pilotos[indice]?.motor);
    this.semOrdens.set(indice, mandou ? 0 : paradas + 1);
    // Senão a volta inteira ficaria mais rápida, e o carro pularia para a frente ao apertar.
    if (this.overtakeDaquiParaFrente) this.semOrdensAntes.set(indice, paradas + 1);
  }

  /** O ritmo na volta: o do carro ou, sem ordens, o que cai até o do fundo do grid. */
  private ritmoComOrdens(indice: number, clima: Clima) {
    const ritmo = this.ritmo(this.pilotos[indice] as Piloto, clima);
    const voltas = this.semOrdensAntes.get(indice) ?? this.semOrdens.get(indice) ?? 0;
    const demais = voltas - SEM_ORDENS.folga;
    if (demais <= 0) return ritmo;
    const outros = this.pilotos
      .filter((_, outro) => !this.semOrdens.has(outro))
      .map((piloto) => this.ritmo(piloto, clima))
      .sort((a, b) => a - b);
    const fundo = outros[Math.min(outros.length, SEM_ORDENS.carroDoFundo) - 1];
    const melhor = outros.at(-1);
    if (fundo === undefined || melhor === undefined) return ritmo;
    // Quanto o carro sobra: 0 se não é melhor que o melhor dos outros, 1 na nota 100.
    const sobra = Math.min(1, Math.max(0, (ritmo - melhor) / Math.max(1, 100 - melhor)));
    const [comum, nota100] = SEM_ORDENS.lugar;
    const lugar = this.ordem.indexOf(indice) + 1;
    const alvo =
      fundo +
      (melhor - fundo) * sobra -
      (lugar < comum - (comum - nota100) * sobra ? SEM_ORDENS.caindo : 0);
    return ritmo - Math.max(0, ritmo - alvo) * Math.min(1, demais / SEM_ORDENS.queda);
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
      ...(this.asaAtiva ? { asaAtiva: true as const } : {}),
      ...(this.overtakeNaHora ? { overtakeNaHora: true as const } : {}),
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

  /**
   * Distância (s) até o carro logo à frente NA PISTA ao cruzar a linha (a
   * detecção do Overtake), retardatário incluído: quem levou volta e passou
   * pela linha pouco antes de você está logo ali na frente. null sozinho.
   */
  distanciaNaPista(indice: number) {
    const eu = this.pilotos[indice]?.tempo;
    if (eu === null || eu === undefined) return null;
    const umaVolta = this.pedido.circuito.tempoDaVolta;
    let menor: number | null = null;
    for (const [outro, piloto] of this.pilotos.entries()) {
      if (outro === indice || piloto.tempo === null) continue;
      const antes = (((eu - piloto.tempo) % umaVolta) + umaVolta) % umaVolta;
      if (antes > 0 && (menor === null || antes < menor)) menor = antes;
    }
    return menor;
  }

  /** Pode usar o boost na próxima volta: tem carga, bateria e está na janela. */
  podeUsarBoost(indice: number) {
    if (this.temporada) return this.realista && this.podeUsarOvertake(indice);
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

  /**
   * Overtake Mode: a menos de 1 s do da frente, com carga, fora das bandeiras
   * e da 1ª volta. No Overtake de 11 s, sem `comDistancia` a distância fica
   * para o começo do setor em que apertou (e não liga de novo enquanto dura).
   */
  podeUsarOvertake(indice: number, comDistancia = true) {
    const piloto = this.pilotos[indice];
    // Na F1 de 2026 vale a distância na pista para qualquer carro, até um retardatário.
    const distancia = this.overtakeNaPista
      ? this.distanciaNaPista(indice)
      : this.distanciaAteAFrente(indice);
    const volta = this.volta + 1;
    return Boolean(
      this.realista &&
      piloto &&
      !piloto.semEletrico &&
      piloto.tempo !== null &&
      volta >= 2 &&
      !(this.incidentes && (this.neutralizada(volta) || this.trocaLivre(volta))) &&
      piloto.bateria >= OVERTAKE_MODE.gasto &&
      (this.overtakeDaquiParaFrente ||
        !(this.overtakeNaHora && piloto.overtake && piloto.overtake[1] > piloto.tempo)) &&
      (!comDistancia || (distancia !== null && distancia <= OVERTAKE_MODE.janela)),
    );
  }

  /**
   * O DRS vale na pista nesta volta: regras da temporada, a partir da 3ª
   * volta, sem chuva, sem bandeira e só 2 voltas depois de uma relargada.
   */
  drsNaPista(volta: number) {
    if (this.asaAtiva) return false;
    if (!this.temporada || volta < VOLTA_DO_DRS || volta > this.voltas) return false;
    if (this.climaDaVolta(volta) !== 'seco' || this.climaDaVolta(volta - 1) !== 'seco') {
      return false;
    }
    if (!this.incidentes) return true;
    if (this.neutralizada(volta) || this.trocaLivre(volta)) return false;
    const relargada = this.relargadaEm;
    if (
      relargada !== null &&
      volta >= relargada &&
      volta < relargada + VOLTAS_SEM_DRS_NA_RELARGADA
    ) {
      return false;
    }
    return !(this.vermelha !== null && volta <= this.vermelha + VOLTAS_SEM_DRS_NA_RELARGADA);
  }

  /** O DRS liberado para este carro numa volta: cruzou a detecção a menos de 1 s do da frente. */
  drsLiberado(indice: number, volta = this.volta + 1) {
    if (!this.drsNaPista(volta)) return false;
    const distancia = this.distanciaAteAFrente(indice);
    return distancia !== null && distancia <= JANELA_DO_DRS;
  }

  /** Quanto a bateria gasta por volta neste modo, nesta corrida. */
  private gasto(motor: ModoDoMotor) {
    return MOTOR[motor].gasto * (12 / this.voltas);
  }

  /** O desgaste por volta de um pneu, neste clima, com este piloto. */
  private desgastePorVolta(piloto: Piloto, composto: Composto, clima: Clima) {
    const { mods } = piloto;
    const cuidado = mods
      ? mods.vezes.desgaste * (piloto.motor === 'ataque' ? mods.vezes.desgasteNoAtaque : 1)
      : 1 - (piloto.notas.pneus - 50) / 500;
    return (
      (100 / (PNEUS[composto].vida * this.voltas)) *
      DESGASTE_NO_CLIMA[clima][composto] *
      cuidado *
      (piloto.acerto?.desgaste ?? 1)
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

    if (this.temporada && !box && faltam >= 1 && piloto.desgaste >= DESGASTE_DO_FURO - 2) {
      // Regras da temporada: a equipe não deixa o pneu passar dos 100% (fura).
      box = certo ?? this.slickPara(faltam);
    }

    let motor: ModoDoMotor;
    if (this.temporada) {
      motor = piloto.semEletrico ? 'normal' : this.motorPelaBateria(indice, faltam);
      if (this.combustivel) motor = this.motorPeloTanque(indice, faltam, motor);
    } else {
      const sobra = piloto.bateria - this.gasto('normal') * faltam;
      motor =
        faltam <= 3 && sobra > (this.gasto('ataque') - this.gasto('normal')) * faltam
          ? 'ataque'
          : sobra < 0
            ? 'economico'
            : 'normal';
    }

    let conserto: boolean | undefined;
    if (this.desgasteDasPecas) {
      // Peça consertável crítica: a equipe chama para o box.
      const pior = piorConsertavel(piloto.pecas);
      if (!box && faltam >= 1 && pior < DESGASTE_DAS_PECAS.critica) {
        box = certo ?? this.slickPara(faltam);
      }
      conserto = pior < DESGASTE_DAS_PECAS.consertaAbaixoDe;
      // Motor ou câmbio cansados: a equipe poupa.
      const cansado = Math.min(piloto.pecas.motor, piloto.pecas.cambio);
      if (cansado < 20) motor = 'economico';
      else if (cansado < 35 && motor === 'ataque') motor = 'normal';
    }
    const comConserto = conserto === undefined ? {} : { conserto };

    const boost = this.realista
      ? this.podeUsarBoost(indice) &&
        piloto.bateria / piloto.capacidade > 0.35 &&
        sorte() <
          (this.pecasComCusto
            ? PECAS_COM_CUSTO.usoDosBots
            : this.asaAtiva
              ? ASA_ATIVA.usoDosBots
              : 0.5) *
            (piloto.mods?.vezes.overtake ?? 1)
      : this.podeUsarBoost(indice) && sorte() < 0.45;
    const duelo = this.temporada ? this.dueloAutomatico(indice, proxima) : {};
    if (!this.incidentes) return { box, motor, boost, ...duelo, ...comConserto };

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
    return { box, motor, boost: boost && !neutra, ...duelo, ...comConserto };
  }

  /** Quanto do tanque este carro gasta numa volta neste modo. */
  private gastoDoTanque({ semEletrico, mods }: Piloto, motor: ModoDoMotor) {
    // No kart, quem poupa bateria poupa o tanque.
    const cuidado = semEletrico ? (mods?.vezes.bateria ?? 1) : 1;
    return gastoDeCombustivel(this.voltas, motor, semEletrico) * cuidado;
  }

  /** A equipe não deixa o tanque secar: só ataca com sobra, e poupa se vai faltar. */
  private motorPeloTanque(indice: number, faltam: number, quer: ModoDoMotor): ModoDoMotor {
    const piloto = this.pilotos[indice] as Piloto;
    const normal = this.gastoDoTanque(piloto, 'normal');
    const sobra = piloto.combustivel - normal * faltam;
    const aMais = this.gastoDoTanque(piloto, 'ataque') - normal;
    if (sobra < 0) return 'economico';
    if (quer === 'ataque') return sobra >= aMais ? 'ataque' : 'normal';
    if (!piloto.semEletrico || sobra < aMais) return quer;
    // No kart, sem bateria para cuidar, a sobra do tanque vira ataque na briga e no fim.
    const briga = (this.distanciaAteAFrente(indice) ?? 9) < 0.8;
    const sorte = this.sorte(this.volta + 1, indice, 17)();
    const noFim = faltam <= 3 && sobra >= aMais * faltam;
    return (briga && sorte < 0.35) || noFim ? 'ataque' : quer;
  }

  /** A bateria que o carro ganha (ou perde) numa volta neste modo (regras da temporada). */
  private saldoDaBateria(motor: ModoDoMotor) {
    const { circuito } = this.pedido;
    return (recargaDaBateria(circuito) - gastoDaBateria(circuito, motor)) * (12 / this.voltas);
  }

  /**
   * O modo do motor dos carros automáticos pela bateria: econômico quando
   * está acabando, ataque com bateria sobrando numa briga ou no fim.
   */
  private motorPelaBateria(indice: number, faltam: number): ModoDoMotor {
    if (this.realista) return this.motorRealista(indice, faltam);
    const piloto = this.pilotos[indice] as Piloto;
    const carga = piloto.bateria / piloto.capacidade;
    if (carga < 0.25 || piloto.bateria + this.saldoDaBateria('normal') * faltam < 0) {
      return this.saldoDaBateria('normal') < 0 ? 'economico' : 'normal';
    }
    const ataque = piloto.bateria + this.saldoDaBateria('ataque') * Math.min(faltam, 3);
    const briga = (this.distanciaAteAFrente(indice) ?? 9) < 0.6;
    if (
      ataque > piloto.capacidade * 0.2 &&
      ((carga > 0.7 && briga) || (faltam <= 2 && carga > 0.4))
    ) {
      return 'ataque';
    }
    return 'normal';
  }

  /**
   * O modo do motor dos automáticos no motor realista: as equipes gerenciam
   * a bateria, mas nem sempre bem (umas arriscam mais e entram em clipping).
   */
  private motorRealista(indice: number, faltam: number): ModoDoMotor {
    const piloto = this.pilotos[indice] as Piloto;
    const energia = piloto.carro.atributos.energia;
    const saldo = (motor: ModoDoMotor) =>
      saldoRealista(this.pedido.circuito, motor, energia, piloto.mods?.vezes.bateria);
    const carga = piloto.bateria / piloto.capacidade;
    // Quanto cada equipe arrisca (fixo na corrida): 0 = conservadora, 1 = gananciosa.
    const ousadia = Math.min(
      1,
      this.sorte(0, indice, 16)() * (2 - (piloto.mods?.vezes.gestao ?? 1)),
    );
    const sorte = this.sorte(this.volta + 1, indice, 17)();
    const reserva = 0.2 - ousadia * 0.22;
    if (carga < reserva) return 'economico';
    const briga = (this.distanciaAteAFrente(indice) ?? 9) < 0.8;
    const atacando = piloto.bateria + saldo('ataque') > piloto.capacidade * (0.22 - ousadia * 0.45);
    if (atacando && ((briga && sorte < 0.4 + ousadia * 0.5) || (faltam <= 3 && carga > 0.3))) {
      return 'ataque';
    }
    if (saldo('normal') < 0 && piloto.bateria + saldo('normal') * Math.min(faltam, 6) < 0) {
      return sorte < ousadia * 0.8 ? 'normal' : 'economico';
    }
    return 'normal';
  }

  /** O duelo de DRS dos carros automáticos: abrem a asa (bem ou não) e escolhem os lados. */
  private dueloAutomatico(indice: number, volta: number): Partial<DecisaoDaVolta> {
    const sorte = this.sorte(volta, indice, 14);
    const qualidade = Math.round((0.45 + sorte() * 0.5) * 100) / 100;
    const ataque: LadoDoDuelo = sorte() < 0.5 ? 'dentro' : 'fora';
    const defesa: LadoDoDuelo = sorte() < 0.5 ? 'dentro' : 'fora';
    return {
      drs: this.drsLiberado(indice, volta) ? qualidade : null,
      ataque,
      defesa,
    };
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
    this.marcados.clear();
    this.deslizes.clear();
    const parouDeChover = this.tempo.para !== null && volta >= this.tempo.para;
    if (clima !== 'seco' && clima !== antes && !parouDeChover)
      eventos.push({ volta, tipo: 'chuva', clima });
    this.avisosDoTempo(volta, eventos);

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
      if (decisao) {
        if (decisao.box || (this.semOrdens.get(indice) ?? 0) < SEM_ORDENS.folga) return decisao;
        // Sem ordens há voltas: a equipe chama para o box antes de o pneu furar.
        const { box } = this.decisaoAutomatica(indice);
        return box ? { ...decisao, box, doPlano: true } : decisao;
      }
      automaticas.add(indice);
      return this.decisaoAutomatica(indice);
    });
    this.evitarFila(escolhas, automaticas);

    const tempoDaVolta: (number | null)[] = this.pilotos.map(() => null);
    const boxes: (number | null)[] = this.pilotos.map(() => null);
    const boosts: boolean[] = this.pilotos.map(() => false);
    const anteriores = this.pilotos.map((piloto) => piloto.tempo);
    const podeBoost = this.pilotos.map(
      (_, indice) =>
        !neutra &&
        (this.overtakeNaHora ? this.podeUsarOvertake(indice, false) : this.podeUsarBoost(indice)),
    );
    // Overtake de 11 s: a hora pedida (s desde o começo da volta) e o que sobrou da volta passada.
    const pedidos: (number | null)[] = this.pilotos.map(() => null);
    const restantes: boolean[] = this.pilotos.map(() => false);
    // A detecção do Overtake é na linha (versões 22 e 23): a menos de 1 s de qualquer carro à
    // frente na pista, retardatário incluído, a energia fica liberada para usar na volta toda.
    const naLinha = this.pilotos.map(
      (_, indice) =>
        this.overtakeNaPista && (this.distanciaNaPista(indice) ?? 9) <= OVERTAKE_MODE.janela,
    );
    const distancias = this.pilotos.map((_, indice) => this.distanciaAteAFrente(indice));
    const perto = this.pilotos.map((_, indice) => this.carrosPerto(indice));
    // Duelo de DRS: quanto a asa abriu (0 = fechada) e os lados de cada carro.
    const asas: number[] = this.pilotos.map((piloto, indice) => {
      const qualidade = escolhas[indice]?.drs ?? 0;
      return this.temporada && qualidade > 0 && this.drsLiberado(indice, volta)
        ? Math.min(1, qualidade) * (piloto.acerto?.drs ?? 1)
        : 0;
    });
    const clipping: boolean[] = this.pilotos.map(() => false);
    const incidentes: Incidente[] = [];
    // A fila do box de cada equipe nesta volta: até quando o box está ocupado.
    const filaDoBox = new Map<string, number>();

    // Na ordem da pista: quem chega primeiro ao box é atendido primeiro.
    for (const indice of this.ordem) {
      const piloto = this.pilotos[indice] as Piloto;
      if (piloto.tempo === null) continue;

      const pedida = escolhas[indice] as DecisaoDaVolta;
      const escolha =
        piloto.furado && !pedida.box
          ? { ...pedida, box: pneuDoClima(clima) ?? this.slickPara(this.voltas - volta + 1) }
          : pedida;
      piloto.furado = false;
      const sorte = this.sorte(volta, indice, 4);
      if (!neutra) this.contarOrdens(indice, automaticas.has(indice) ? null : escolha);
      piloto.motor = escolha.motor;
      const motor = MOTOR[piloto.motor];

      // Quebra: cai com a confiabilidade e sobe no modo de ataque. Com a
      // integridade das peças, a quebra vem delas (o sorteio antigo só gira a sorte).
      const fragilidade = fragilidadeDaQuebra(piloto.carro, this.pecasComCusto);
      const sorteDaQuebra = sorte();
      const quebrou = this.desgasteDasPecas
        ? this.pecasNoComeco(volta, indice, eventos, fator, neutra)
        : sorteDaQuebra < 0.0035 * fator * fragilidade * motor.risco
          ? true
          : null;
      if (quebrou) {
        piloto.tempo = null;
        this.abandonou(volta, indice, 'parou', anteriores[indice] ?? 0, neutra);
        eventos.push({
          volta,
          tipo: 'quebra',
          carro: indice,
          ...(typeof quebrou === 'string' ? { peca: quebrou } : {}),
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
        piloto.gastoDoJogo = 1;
        if (this.desgasteDasPecas) this.consertar(piloto);
        eventos.push({
          volta,
          tipo: 'parada',
          carro: indice,
          composto: escolha.box,
          parado: 0,
          ...(this.desgasteDasPecas ? { conserto: true } : {}),
        });
      } else if (escolha.box) {
        const sorteDoBox = this.sorte(volta, indice, 10);
        const mecanicos = piloto.carro.mecanicos ?? 50;
        const espera = filaDoBox.get(piloto.box) ?? 0;
        const base = tempoParado(mecanicos);
        const jogada = escolha.parada ? tempoDaParadaJogada(base, escolha.parada) : null;
        const lenta = !jogada && sorteDoBox() < chanceDeErroNoBox(mecanicos);
        const consertou =
          this.desgasteDasPecas &&
          (escolha.conserto ?? piorConsertavel(piloto.pecas) < DESGASTE_DAS_PECAS.consertaAbaixoDe);
        const conserto = consertou ? tempoDoConserto(piloto.pecas) : 0;
        const parado =
          (jogada
            ? jogada.parado
            : base + Math.abs(ruido(sorteDoBox)) * 0.15 + (lenta ? 3 + sorteDoBox() * 7 : 0)) +
          conserto;
        if (consertou) this.consertar(piloto);
        const perdido =
          Math.round(
            (travessiaDoBox(circuito.id, this.fatorDoBox(volta), this.pitCompleto) +
              espera +
              parado) *
              1000,
          ) / 1000;
        filaDoBox.set(piloto.box, espera + parado + ESPERA_DA_FILA);
        boxes[indice] = perdido;
        tempo += perdido;
        piloto.composto = escolha.box;
        piloto.desgaste = 0;
        piloto.gastoDoJogo = 1;
        piloto.dano = false;
        eventos.push({
          volta,
          tipo: 'parada',
          carro: indice,
          composto: escolha.box,
          parado: Math.round(parado * 10) / 10,
          ...(jogada ? { jogada: true } : {}),
          ...(lenta ? { lenta: true } : {}),
          ...(espera > 0 ? { espera: Math.round(espera * 10) / 10 } : {}),
          ...(consertou ? { conserto: true } : {}),
        });
      }

      // Regras da temporada: o pneu passado de 100% pode furar (volta lenta até o box).
      if (this.temporada && !neutra && !livre && boxes[indice] === null) {
        const sorteDoFuro = this.sorte(volta, indice, 13);
        if (sorteDoFuro() < chanceDeFuro(piloto.desgaste)) {
          if (sorteDoFuro() < 0.12) {
            // O pneu se desfez e o carro não volta.
            piloto.tempo = null;
            this.abandonou(volta, indice, 'parou', anteriores[indice] ?? 0, neutra);
            this.pecasNoIncidente(volta, indice, 'batida', eventos);
            eventos.push({
              volta,
              tipo: 'furo',
              carro: indice,
              forte: true,
              ...this.local(volta, indice, 'quebra'),
            });
            incidentes.push({ carro: indice, tipo: 'quebra' });
            continue;
          }
          if (this.pitCompleto) {
            // Vai devagar até o fim da volta e para no box na seguinte, como qualquer parada.
            tempo += VOLTA_COM_FURO;
            piloto.furado = true;
            eventos.push({ volta, tipo: 'furo', carro: indice });
            this.pecasNoIncidente(volta, indice, 'furo', eventos);
          } else {
            const mecanicos = piloto.carro.mecanicos ?? 50;
            const base = tempoParado(mecanicos);
            const jogada = escolha.parada ? tempoDaParadaJogada(base, escolha.parada) : null;
            const parado = jogada ? jogada.parado : base;
            const novo = pneuDoClima(clima) ?? this.slickPara(this.voltas - volta + 1);
            const perdido =
              Math.round(
                (VOLTA_COM_FURO + travessiaDoBox(circuito.id, this.fatorDoBox(volta)) + parado) *
                  1000,
              ) / 1000;
            boxes[indice] = perdido;
            tempo += perdido;
            eventos.push({ volta, tipo: 'furo', carro: indice });
            this.pecasNoIncidente(volta, indice, 'furo', eventos);
            eventos.push({
              volta,
              tipo: 'parada',
              carro: indice,
              composto: novo,
              parado: Math.round(parado * 10) / 10,
              ...(jogada ? { jogada: true } : {}),
            });
            piloto.composto = novo;
            piloto.desgaste = 0;
            piloto.gastoDoJogo = 1;
          }
        }
      }

      if (this.temporada && (asas[indice] ?? 0) > 0) {
        eventos.push({
          volta,
          tipo: 'drs',
          carro: indice,
          qualidade: Math.round((escolha.drs ?? 0) * 100) / 100,
          ...(escolha.ataque ? { ataque: escolha.ataque } : {}),
        });
      }

      if (this.overtakeNaHora) {
        // O que sobrou do Overtake continua no começo desta volta (sem box nem bandeira).
        const ligado = piloto.overtake;
        if (ligado && ligado[1] > (anteriores[indice] ?? 0) && !neutra && boxes[indice] === null) {
          restantes[indice] = true;
        } else {
          piloto.overtake = null;
        }
        if (escolha.boost && podeBoost[indice] && boxes[indice] === null) {
          // Os carros automáticos ligam na reta principal, no começo da volta.
          pedidos[indice] =
            escolha.overtakeEm ??
            (automaticas.has(indice)
              ? this.sorte(volta, indice, 41)() * circuito.tempoDaVolta * 0.2
              : 0);
        }
      } else if (escolha.boost && podeBoost[indice]) {
        boosts[indice] = true;
        if (this.realista) {
          piloto.bateria -= OVERTAKE_MODE.gasto;
        } else {
          piloto.boosts -= 1;
          if (this.recarrega) piloto.recarga = VOLTAS_PARA_RECARREGAR_O_BOOST;
          piloto.bateria -= GASTO_DO_BOOST;
        }
        eventos.push({ volta, tipo: this.realista ? 'overtake' : 'boost', carro: indice });
      }

      if (neutra) {
        // Todos no mesmo ritmo lento: o VSC mantém as distâncias, o safety car junta o pelotão.
        tempo += circuito.tempoDaVolta * LENTIDAO[neutra];
        if (this.desgasteDasPecas) {
          // Com peça quebrada o carro nem acompanha o safety car.
          tempo +=
            PECAS_CONSERTAVEIS.filter((peca) => piloto.pecas[peca] <= 0).length *
            DESGASTE_DAS_PECAS.arrastando;
        }
        piloto.desgaste +=
          piloto.gastoDoJogo *
          this.naPista(volta, (c) => this.desgastePorVolta(piloto, piloto.composto, c)) *
          (neutra === 'sc' ? 0.4 : 0.5);
        piloto.bateria = Math.min(
          piloto.capacidade,
          piloto.bateria + piloto.capacidade * (neutra === 'sc' ? 0.12 : 0.08),
        );
        if (this.combustivel) {
          piloto.combustivel -=
            this.gastoDoTanque(piloto, 'normal') * COMBUSTIVEL.neutralizado[neutra];
        }
      } else {
        tempo +=
          circuito.tempoDaVolta +
          (70 - this.naPista(volta, (c) => this.ritmoComOrdens(indice, c))) * SEGUNDOS_POR_PONTO -
          (piloto.acerto ? piloto.acerto.ganho : ganhoDoAcerto(piloto.carro.montagem, circuito)) -
          (this.realista ? MOTOR_REALISTA[piloto.motor].ritmo : motor.ritmo) +
          this.naPista(volta, (c) => RITMO_DO_PNEU[c][piloto.composto]) +
          perdaDoDesgaste(piloto.desgaste, piloto.mods?.vezes.penhasco) -
          (boosts[indice] ? (this.realista ? OVERTAKE_MODE.ganho : 0.5) : 0) -
          GANHO_DO_DRS * (asas[indice] ?? 0) -
          (volta === 1 || livre ? (piloto.notas.largada - 50) * 0.012 : 0) -
          (volta === 1 ? this.efeitoDaLargada(indice).ganho : 0) +
          (piloto.dano && !this.desgasteDasPecas ? 0.6 : 0) +
          (this.desgasteDasPecas ? perdaDasPecas(piloto.pecas, pesosDeRitmo(circuito, clima)) : 0) +
          ruido(sorte) * 0.25;

        piloto.desgaste +=
          piloto.gastoDoJogo *
          this.naPista(volta, (c) => this.desgastePorVolta(piloto, piloto.composto, c));
        if (this.combustivel) {
          const gasto = this.gastoDoTanque(piloto, piloto.motor);
          const tinha = piloto.combustivel;
          piloto.combustivel = Math.max(0, tinha - gasto);
          if (tinha < gasto) {
            tempo += COMBUSTIVEL.perda * (1 - tinha / gasto);
            if (tinha > 0) eventos.push({ volta, tipo: 'combustivel', carro: indice });
          }
        }
        if (piloto.semEletrico) {
          piloto.bateria = piloto.capacidade;
        } else if (this.realista) {
          piloto.bateria = Math.min(
            piloto.capacidade,
            piloto.bateria +
              saldoRealista(
                circuito,
                piloto.motor,
                piloto.carro.atributos.energia,
                piloto.mods?.vezes.bateria,
              ),
          );
          if (piloto.bateria < 0) {
            const falta = -piloto.bateria;
            piloto.bateria = 0;
            tempo += perdaDoClipping(falta);
            clipping[indice] = true;
            if (!piloto.semBateria) {
              piloto.semBateria = true;
              eventos.push({ volta, tipo: 'bateria', carro: indice });
            }
          } else if (
            piloto.semBateria &&
            (piloto.bateria / piloto.capacidade) * 100 > BATERIA_RECUPERADA
          ) {
            piloto.semBateria = false;
          }
        } else if (this.temporada) {
          // Recarrega nas frenagens, gasta nas retas; sem carga, o motor elétrico corta (clipping).
          piloto.bateria = Math.min(
            piloto.capacidade,
            piloto.bateria + this.saldoDaBateria(piloto.motor),
          );
          if (piloto.bateria < 0) {
            const falta = -piloto.bateria;
            piloto.bateria = 0;
            tempo += PERDA_SEM_BATERIA * Math.min(1, falta / (6 * fator));
            clipping[indice] = true;
            if (!piloto.semBateria) {
              piloto.semBateria = true;
              eventos.push({ volta, tipo: 'bateria', carro: indice });
            }
          } else if (
            piloto.semBateria &&
            (piloto.bateria / piloto.capacidade) * 100 > BATERIA_RECUPERADA
          ) {
            piloto.semBateria = false;
          }
        } else {
          piloto.bateria -= this.gasto(piloto.motor);
        }
        if (!this.temporada && piloto.bateria <= 0) {
          piloto.bateria = 0;
          tempo += 1.2;
          if (!piloto.semBateria) {
            piloto.semBateria = true;
            eventos.push({ volta, tipo: 'bateria', carro: indice });
          }
        }
      }

      if (this.desgasteDasPecas) {
        this.gastarPecas(
          volta,
          indice,
          clima,
          neutra,
          (boosts[indice] ?? false) || pedidos[indice] !== null || (restantes[indice] ?? false),
          eventos,
        );
      }

      if (this.incidentes) {
        const pedido = pedidos[indice] ?? null;
        const fatores = {
          consistencia: piloto.notas.consistencia,
          clima,
          composto: piloto.composto,
          desgaste: piloto.desgaste,
          distancia: distancias[indice] ?? null,
          perto: perto[indice] ?? 0,
          motor: piloto.motor,
          boost:
            (boosts[indice] ?? false) ||
            (pedido !== null && !this.overtakeDaquiParaFrente) ||
            (restantes[indice] ?? false),
          momento,
          tracao: piloto.carro.atributos.tracao,
          dano: piloto.dano,
        };
        const riscoCom = (f: FatoresDeRisco) =>
          this.naPista(
            volta,
            (c) => multiplicadorDeRisco({ ...f, clima: c }) * errosNaChuva(piloto, c),
          );
        const vezesORisco = riscoCom(fatores);
        const risco = CHANCE_DE_INCIDENTE * fator * vezesORisco;
        const sorteDoIncidente = this.sorte(volta, indice, 6);
        const grandes = this.errosNaPista ? ERROS_GRANDES : null;
        if (sorteDoIncidente() < risco * (grandes?.vezes ?? 1)) {
          const tipo = sorteDoIncidente();
          if (tipo < (grandes?.rodada ?? 0.6)) {
            tempo += this.errou(volta, indice, 'rodada', 3 + sorteDoIncidente() * 5, neutra);
            eventos.push({
              volta,
              tipo: 'erro',
              carro: indice,
              ...this.local(volta, indice, 'erro'),
            });
            incidentes.push({ carro: indice, tipo: 'erro' });
            this.pecasNoIncidente(volta, indice, 'erro', eventos);
          } else if (tipo < (grandes ? grandes.rodada + grandes.muro : 0.82) && !piloto.dano) {
            tempo += this.errou(volta, indice, 'muro', 1 + sorteDoIncidente() * 2, neutra);
            piloto.dano = true;
            eventos.push({
              volta,
              tipo: 'dano',
              carro: indice,
              ...this.local(volta, indice, 'dano'),
            });
            incidentes.push({ carro: indice, tipo: 'dano' });
            this.pecasNoIncidente(volta, indice, 'dano', eventos);
          } else {
            const forte = sorteDoIncidente() < 0.2;
            piloto.tempo = null;
            this.abandonou(volta, indice, 'batida', anteriores[indice] ?? 0, neutra);
            this.pecasNoIncidente(volta, indice, 'batida', eventos);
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
        } else if (this.errosNaPista && neutra === null) {
          // Os erros pequenos: poucos décimos, sem bandeira nem rádio, mas dá para ver.
          const sorteDoErro = this.sorte(volta, indice, 90);
          const pesos = pesosDosDeslizes(piloto.mods);
          const chance = (risco: number) =>
            CHANCE_DE_DESLIZE * fator * Math.min(4, risco) * pesos.total;
          const saiu = sorteDoErro();
          const erraria = saiu < chance(vezesORisco);
          // O erro que só o Overtake provoca vem depois do aperto: o que já passou não muda.
          const peloOvertake =
            !erraria &&
            this.overtakeDaquiParaFrente &&
            pedido !== null &&
            saiu < chance(riscoCom({ ...fatores, boost: true }));
          if (erraria || peloOvertake) {
            let qual = sorteDoErro() * pesos.soma;
            const erro =
              DESLIZES_PEQUENOS.find((_, k) => (qual -= pesos.lista[k] ?? 0) < 0) ??
              DESLIZES_PEQUENOS[0];
            const [menor, maior] = erro.perde;
            tempo += this.errou(
              volta,
              indice,
              erro.tipo,
              menor + (maior - menor) * sorteDoErro(),
              neutra,
              peloOvertake ? (pedido + AVISO_DO_ERRO) / circuito.tempoDaVolta : 0,
            );
          }
        }
      }

      tempoDaVolta[indice] = tempo;
      piloto.tempo = (anteriores[indice] ?? 0) + tempo;
    }

    let amarela = false;
    let trecho: number | undefined;
    let parciais: (readonly [number, number] | null)[] = [];
    if (neutra === 'sc') {
      this.juntarOPelotao(volta, anteriores, tempoDaVolta);
    } else if (neutra === null && this.tempoReal) {
      this.trajetos.clear();
      parciais = this.resolverEmTempoReal(
        volta,
        anteriores,
        tempoDaVolta,
        boosts,
        boxes,
        eventos,
        incidentes.length > 0 ? 0.4 : 0,
        incidentes,
        {
          asas,
          ataque: escolhas.map((escolha) => escolha.ataque),
          defesa: escolhas.map((escolha) => escolha.defesa),
        },
        clipping,
        this.overtakeNaHora ? { pedidos, restantes, naLinha } : null,
        escolhas.map((escolha, indice) =>
          !automaticas.has(indice) && escolha.defesa && escolha.defesaEm !== undefined
            ? {
                lado: escolha.defesa,
                desde: (anteriores[indice] ?? 0) + (boxes[indice] ?? 0) + escolha.defesaEm,
              }
            : null,
        ),
      );
      const naPista = this.regulamento
        ? incidentes.filter((item) => this.gravidade(volta, item).situacao !== 'box')
        : incidentes;
      if (this.incidentes && naPista.length > 0) {
        amarela = true;
        trecho = this.amarela(volta, naPista, anteriores, tempoDaVolta);
      }
      if (this.incidentes) this.bandeirasAzuis(volta, eventos);
    } else if (neutra === null && this.realista) {
      parciais = this.resolverPorSetores(
        volta,
        anteriores,
        tempoDaVolta,
        boosts,
        boxes,
        eventos,
        incidentes.length > 0 ? 0.4 : 0,
        incidentes,
        {
          asas,
          ataque: escolhas.map((escolha) => escolha.ataque),
          defesa: escolhas.map((escolha) => escolha.defesa),
        },
        clipping,
        this.overtakeNaHora ? { pedidos, restantes, naLinha } : null,
      );
      const naPista = this.regulamento
        ? incidentes.filter((item) => this.gravidade(volta, item).situacao !== 'box')
        : incidentes;
      if (this.incidentes && naPista.length > 0) {
        amarela = true;
        trecho = this.amarela(volta, naPista, anteriores, tempoDaVolta);
      }
      if (this.incidentes) this.bandeirasAzuis(volta, eventos);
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
        this.temporada
          ? {
              asas,
              ataque: escolhas.map((escolha) => escolha.ataque),
              defesa: escolhas.map((escolha) => escolha.defesa),
            }
          : undefined,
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
        if (!this.efeitoDaLargada(indice).queimou) continue;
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

    // O DRS liga e desliga para a próxima volta (avisos da direção de prova).
    if (this.temporada && volta < this.voltas) {
      const agora = this.drsNaPista(volta + 1);
      if (agora !== this.drsAntes) {
        eventos.push({ volta, tipo: agora ? 'drs-habilitado' : 'drs-desabilitado' });
        this.drsAntes = agora;
      }
    }

    // O boost recarrega uma parte a cada volta em que não foi usado.
    if (this.recarrega && !this.temporada) {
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
      chuva: clima !== 'seco' && !parouDeChover,
      clima,
      ...(typeof this.tempo.molhada[volta] === 'number'
        ? { molhada: this.tempo.molhada[volta] }
        : {}),
      ...(this.incidentes ? { bandeira } : {}),
      ...(trecho === undefined ? {} : { trecho }),
      carros: this.pilotos.map((_, indice) =>
        this.estado(indice, boxes[indice] ?? null, boosts[indice] ?? false, {
          asa: Math.round((asas[indice] ?? 0) * 100) / 100,
          clipping: clipping[indice] ?? false,
          overtake:
            boosts[indice] && this.overtakeNaHora ? (this.pilotos[indice]?.overtake ?? null) : null,
          trajeto: this.tempoReal && neutra === null ? (this.trajetos.get(indice) ?? null) : null,
          ...(this.realista
            ? {
                parciais: parciais[indice] ?? null,
                kmh:
                  tempoDaVolta[indice] === null || tempoDaVolta[indice] === undefined
                    ? null
                    : velocidadeMedia(circuito, (tempoDaVolta[indice] ?? 0) - (boxes[indice] ?? 0)),
              }
            : {}),
        }),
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
      if (this.desgasteDasPecas) this.consertar(piloto);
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
    const qualquer = Math.round((0.1 + sorte() * 0.8) * 100) / 100;
    const onde = this.ondeFoi(incidente) ?? qualquer;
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

  /** O ponto da volta em que o incidente aconteceu de verdade (null no motor antigo). */
  private ondeFoi(incidente: Incidente) {
    if (!this.errosNaPista) return null;
    const ponto =
      this.noToque?.onde ??
      this.marcados.get(incidente.carro)?.at(-1)?.onde ??
      this.deslizes.get(incidente.carro)?.at(-1)?.onde;
    return ponto === undefined ? null : Math.round(ponto * 100) / 100;
  }

  /** Marca um erro desta volta num ponto da pista. Devolve o tempo a somar já (0: paga na pista). */
  private errou(
    volta: number,
    indice: number,
    tipo: TipoDeDeslize,
    perde: number,
    neutra: Neutralizacao | null,
    /** Só depois deste ponto (fração da volta); sem curva dali até a linha, não erra. */
    depoisDe = 0,
  ) {
    if (!this.errosNaPista || neutra !== null) return perde;
    const sorte = this.sorte(volta, indice, 91);
    let onde = ondeErra(this.mapa, tipo, sorte(), sorte());
    for (let vez = 0; onde < depoisDe && vez < 12; vez += 1)
      onde = ondeErra(this.mapa, tipo, sorte(), sorte());
    if (onde < depoisDe) return 0;
    this.marcados.set(indice, [...(this.marcados.get(indice) ?? []), { tipo, onde, perde }]);
    return 0;
  }

  /** Quem quebrou ou bateu nesta volta: o ponto em que o carro fica. */
  private abandonou(
    volta: number,
    indice: number,
    tipo: 'batida' | 'parou',
    inicio: number,
    neutra: Neutralizacao | null,
  ) {
    if (!this.errosNaPista) return;
    const sorte = this.sorte(volta, indice, 91);
    const onde = ondeErra(this.mapa, tipo, sorte(), sorte());
    const em = inicio + onde * this.pedido.circuito.tempoDaVolta * (neutra ? LENTIDAO[neutra] : 1);
    this.deslizes.set(indice, [{ tipo, onde, fim: onde, em, ate: em }]);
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

    const limite = this.voltas >= VOLTAS_DE_CORRIDA_LONGA ? 3 : 2;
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
    const tamanho = this.voltas >= VOLTAS_DE_CORRIDA_LONGA ? 'longa' : 'normal';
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
    duelo?: {
      asas: readonly number[];
      ataque: readonly (LadoDoDuelo | undefined)[];
      defesa: readonly (LadoDoDuelo | undefined)[];
    },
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
        const precisa = duelo
          ? this.precisaNoDuelo(indice, duelo) * habilidade +
            this.ladoDoDuelo(indice, frente, duelo) +
            (sorte() - 0.5) * 0.3 +
            margem
          : (boosts[indice] ? 0.15 : 0.9) * habilidade + (sorte() - 0.5) * 0.3 + margem;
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
   * Motor realista: a volta em 3 setores. Cada carro anda cada setor no seu
   * ritmo (o box, o DRS e o Overtake Mode contam no 1º, a reta principal);
   * quem chega colado no da frente tenta passar no setor: passa, desiste
   * (tentativa) ou se toca. Devolve o tempo de corrida ao fim do 1º e do 2º
   * setor de cada carro.
   */
  private resolverPorSetores(
    volta: number,
    antes: readonly (number | null)[],
    tempoDaVolta: (number | null)[],
    boosts: boolean[],
    boxes: readonly (number | null)[],
    eventos: EventoAoVivo[],
    margem: number,
    incidentes: Incidente[],
    duelo: {
      asas: readonly number[];
      ataque: readonly (LadoDoDuelo | undefined)[];
      defesa: readonly (LadoDoDuelo | undefined)[];
    },
    clipping: readonly boolean[],
    naHora: {
      pedidos: readonly (number | null)[];
      restantes: readonly boolean[];
      naLinha?: readonly boolean[];
    } | null = null,
  ): (readonly [number, number] | null)[] {
    // O tempo de cada setor: a volta sem box e sem os ganhos da reta, em 3, e
    // o box e os ganhos (DRS e Overtake) no setor 1. O Overtake de 11 s ganha
    // em cada setor pelos segundos ligados nele.
    const setores = this.pilotos.map((_, indice) => {
      const total = tempoDaVolta[indice];
      if (total === null || total === undefined) return null;
      const box = boxes[indice] ?? 0;
      const reta =
        GANHO_DO_DRS * (duelo.asas[indice] ?? 0) +
        (boosts[indice] && !naHora ? OVERTAKE_MODE.ganho : 0);
      const base = (total - box + reta) / 3;
      return [base + box - reta, base, base] as const;
    });
    // Overtake de 11 s: o tempo de cada carro no setor que está andando agora.
    const noSetor: number[] = this.pilotos.map(() => 0);
    const ajudas: number[] = this.pilotos.map(() => 0);
    const aguardando = naHora ? [...naHora.pedidos] : [];
    if (naHora) {
      for (const [indice, piloto] of this.pilotos.entries()) {
        if (naHora.restantes[indice]) boosts[indice] = true;
        else if (naHora.pedidos[indice] === null) piloto.overtake = null;
      }
    }
    const parciais: ([number, number] | null)[] = this.pilotos.map(() => null);
    // Quem já tem o tempo do setor anterior (começa no fim da volta passada).
    const inicio = this.pilotos.map((piloto, indice) =>
      piloto.tempo === null || setores[indice] === null ? null : (antes[indice] ?? 0),
    );

    for (let setor = 1; setor <= 3; setor += 1) {
      const ordem = this.pilotos
        .map((_, indice) => indice)
        .filter((indice) => inicio[indice] !== null && this.pilotos[indice]?.tempo !== null)
        .sort((a, b) => (inicio[a] ?? 0) - (inicio[b] ?? 0) || a - b);
      const fim = new Map<number, number>();
      const resolvidos: number[] = [];

      for (const indice of ordem) {
        const piloto = this.pilotos[indice] as Piloto;
        if (piloto.tempo === null) continue;
        let meu = setores[indice]?.[setor - 1] ?? 0;
        if (naHora) {
          const comeco = inicio[indice] ?? 0;
          const base = setores[indice]?.[1] ?? 0;
          const pedido = aguardando[indice] ?? null;
          // Liga no setor em que apertou: liberado na linha (versões 22 e 23) ou, antes, a menos
          // de 1 s do da frente no começo do setor.
          const hora =
            pedido === null ? null : (antes[indice] ?? 0) + (boxes[indice] ?? 0) + pedido;
          if (hora !== null && !boosts[indice] && (setor === 3 || hora < comeco + base)) {
            aguardando[indice] = null;
            const daFrente = ordem[ordem.indexOf(indice) - 1];
            const distancia = daFrente === undefined ? null : comeco - (inicio[daFrente] ?? comeco);
            const liberado = this.overtakeNaPista
              ? (naHora.naLinha?.[indice] ?? false)
              : distancia !== null && distancia <= OVERTAKE_MODE.janela;
            if (liberado) {
              const desde = Math.max(comeco, hora);
              piloto.overtake = [desde, desde + OVERTAKE_NA_HORA.duracao];
              piloto.bateria = Math.max(0, piloto.bateria - OVERTAKE_MODE.gasto);
              boosts[indice] = true;
              eventos.push({ volta, tipo: 'overtake', carro: indice });
            } else {
              piloto.overtake = null;
            }
          }
          const ligado = boosts[indice] ? piloto.overtake : null;
          const segundos = ligado
            ? sobreposicao(
                ligado[0],
                ligado[1],
                comeco + (setor === 1 ? (boxes[indice] ?? 0) : 0),
                comeco + meu,
              )
            : 0;
          meu -= segundos * OVERTAKE_NA_HORA.ganhoPorSegundo * tracaoDoOvertake(piloto.carro);
          ajudas[indice] = Math.min(1, segundos / OVERTAKE_NA_HORA.ajudaCheia);
          noSetor[indice] = meu;
        }
        let chegada = (inicio[indice] ?? 0) + meu;
        const sorte = this.sorte(volta, indice, 5 + setor * 20);

        for (let posicao = resolvidos.length - 1; posicao >= 0; posicao -= 1) {
          const frente = resolvidos[posicao] as number;
          const daFrente = this.pilotos[frente] as Piloto;
          if (daFrente.tempo === null) continue;
          const chegadaDaFrente = fim.get(frente) ?? 0;
          if (chegada >= chegadaDaFrente + COLADO) break;

          const noBoxAgora = (carro: number) => setor === 1 && boxes[carro] !== null;
          const ganho =
            (naHora ? (noSetor[frente] ?? 0) : (setores[frente]?.[setor - 1] ?? 0)) - meu;
          const habilidade =
            (1 - (piloto.notas.ataque - 50) / 150) * (1 + (daFrente.notas.ataque - 50) / 250);
          const naReta = setor === 1;
          const precisa =
            ((this.precisaParaPassar -
              (naReta ? AJUDA_DO_DRS * Math.min(1.2, duelo.asas[indice] ?? 0) : 0) -
              (naHora
                ? PECAS_COM_CUSTO.ajudaDoOvertake * (ajudas[indice] ?? 0)
                : naReta && boosts[indice]
                  ? this.pecasComCusto
                    ? PECAS_COM_CUSTO.ajudaDoOvertake
                    : this.asaAtiva
                      ? ASA_ATIVA.ajudaDoOvertake
                      : OVERTAKE_MODE.ajuda
                  : 0)) *
              habilidade +
              (naReta ? this.ladoDoDuelo(indice, frente, duelo) : 0) -
              (naReta && clipping[frente] ? VULNERAVEL_NO_CLIPPING : 0) +
              (sorte() - 0.5) * 0.3 +
              margem) *
            (PESO_DO_SETOR[setor - 1] ?? 0.35);
          const passa = noBoxAgora(frente) || (!noBoxAgora(indice) && ganho > precisa);

          if (!passa) {
            if (!noBoxAgora(indice) && ganho > precisa - 0.15) {
              eventos.push({ volta, tipo: 'tentativa', carro: indice, alvo: frente, setor });
            }
            if (this.incidentes && !noBoxAgora(indice) && ganho > precisa - 0.12) {
              piloto.tempo = chegada;
              daFrente.tempo = chegadaDaFrente;
              this.toque(
                volta,
                indice,
                frente,
                antes,
                tempoDaVolta,
                eventos,
                incidentes,
                7 + setor * 20,
                0.5,
              );
              if (piloto.tempo === null) break;
              chegada = piloto.tempo;
              if (daFrente.tempo === null) {
                resolvidos.splice(posicao, 1);
                continue;
              }
              fim.set(frente, daFrente.tempo);
            }
            chegada = Math.max(chegada, (fim.get(frente) ?? 0) + COLADO + sorte() * 0.2);
            break;
          }

          if (chegada > chegadaDaFrente - 0.1) chegada = chegadaDaFrente - 0.1;
          if (!noBoxAgora(frente)) {
            eventos.push({ volta, tipo: 'ultrapassagem', carro: indice, alvo: frente, setor });
          }
        }

        if (piloto.tempo === null) {
          inicio[indice] = null;
          continue;
        }
        piloto.tempo = chegada;
        fim.set(indice, chegada);
        resolvidos.push(indice);
        resolvidos.sort((a, b) => (fim.get(a) ?? 0) - (fim.get(b) ?? 0));
      }

      for (const indice of ordem) {
        const chegada = fim.get(indice);
        inicio[indice] = chegada === undefined ? null : chegada;
        if (chegada === undefined) continue;
        if (setor === 1) parciais[indice] = [chegada, chegada];
        else if (setor === 2) (parciais[indice] as [number, number])[1] = chegada;
      }
    }

    for (const [indice, piloto] of this.pilotos.entries()) {
      if (tempoDaVolta[indice] === null) continue;
      if (piloto.tempo === null) {
        tempoDaVolta[indice] = null;
        parciais[indice] = null;
        continue;
      }
      tempoDaVolta[indice] = piloto.tempo - (antes[indice] ?? 0);
    }
    return parciais;
  }

  /**
   * Motor em tempo real (versões 24 e 25): a volta anda em passos de 0,1 s,
   * com cada carro numa posição (fração da volta) e numa velocidade. O carro
   * de trás que chega colado fica no vácuo, atrás, sem passar por dentro do
   * outro. Nas 3 zonas de ataque (a reta principal e duas freadas) ele tenta
   * na hora em que tem a abertura: passa se for mais rápido do que precisa
   * (as mesmas contas do motor por setores), e o da frente pode defender
   * escolhendo o lado. O Overtake de 11 s acelera o carro na hora em que liga.
   * Devolve os parciais e guarda os marcos e os lados de cada carro na volta.
   */
  private resolverEmTempoReal(
    volta: number,
    antes: readonly (number | null)[],
    tempoDaVolta: (number | null)[],
    boosts: boolean[],
    boxes: readonly (number | null)[],
    eventos: EventoAoVivo[],
    margem: number,
    incidentes: Incidente[],
    duelo: {
      asas: readonly number[];
      ataque: readonly (LadoDoDuelo | undefined)[];
      defesa: readonly (LadoDoDuelo | undefined)[];
    },
    clipping: readonly boolean[],
    naHora: {
      pedidos: readonly (number | null)[];
      restantes: readonly boolean[];
      naLinha?: readonly boolean[];
    } | null,
    /** Quem joga e escolheu defender: o lado e desde quando (null: a equipe/o bot decide). */
    defesas: readonly ({ lado: LadoDoDuelo; desde: number } | null)[],
  ): (readonly [number, number] | null)[] {
    const passo = TEMPO_REAL.passo;
    const K = MARCOS_DA_VOLTA;

    interface NaPista {
      indice: number;
      piloto: Piloto;
      /** Fração da volta (negativa: ainda terminando a anterior). */
      x: number;
      /** Ritmo sozinho (fração da volta por segundo). */
      v: number;
      /** Quando sai do box (ou começa a volta). */
      saida: number;
      inicio: number;
      chegada: number | null;
      fora: boolean;
      lado: number;
      ladoAlvo: number;
      /** Até quando segura o lado (s). */
      ladoAte: number;
      /** Ultrapassando este carro agora. */
      passando: number | null;
      /** Segundos a perder (toque): o carro anda mais devagar até pagar. */
      atraso: number;
      /** Segundos com o Overtake ligado nesta volta (ajuda a passar). */
      ligado: number;
      folga: number;
      /** Onde quer chegar neste passo. */
      q: number;
      /** Quem acabou de passar este carro, e até quando ele está no ar sujo. */
      revanche: { carro: number; ate: number } | null;
      marcos: number[];
      lados: number[];
      /** Segundos até o carro da frente (no passo anterior). */
      gap: number;
      /** Até quando sai pior da curva (fechou a porta). */
      saidaRuimAte: number;
      /** Ficou lado a lado e não passou: cruza na saída e chega mais forte na próxima zona. */
      cruzar: { alvo: number; ate: number } | null;
      /** Ritmo da pista (fração da máxima) e se está freando, no começo do passo. */
      r: number;
      freando: boolean;
      /** O erro que está pagando agora, os que ainda vêm na volta e os que já foram. */
      erro: { tipo: TipoDeDeslize; onde: number; em: number } | null;
      marcados: ErroMarcado[];
      ousadia: number;
      /** Tentativas sem passar contra este carro, e até quando desistiu. */
      falhou: { alvo: number; vezes: number } | null;
      desistiuAte: number;
    }
    const mapa = this.mapa;
    const comErros = this.errosNaPista;

    const aguardando = naHora ? [...naHora.pedidos] : [];
    if (naHora) {
      for (const [indice, piloto] of this.pilotos.entries()) {
        if (naHora.restantes[indice]) boosts[indice] = true;
        else if (naHora.pedidos[indice] === null) piloto.overtake = null;
      }
    }

    const carros: NaPista[] = [];
    for (const [indice, piloto] of this.pilotos.entries()) {
      const total = tempoDaVolta[indice];
      if (piloto.tempo === null || total === null || total === undefined) continue;
      const box = boxes[indice] ?? 0;
      const inicio = antes[indice] ?? 0;
      const andando = Math.max(1, total - box);
      carros.push({
        indice,
        piloto,
        x: 0,
        v: 1 / andando,
        saida: inicio + box,
        inicio,
        chegada: null,
        fora: false,
        lado: 0,
        ladoAlvo: 0,
        ladoAte: 0,
        passando: null,
        atraso: 0,
        ligado: 0,
        folga: COLADO + this.sorte(volta, indice, 80)() * 0.2,
        q: 0,
        revanche: null,
        marcos: [],
        lados: [0],
        gap: Infinity,
        saidaRuimAte: -Infinity,
        cruzar: null,
        r: 1,
        freando: false,
        erro: null,
        marcados: comErros ? [...(this.marcados.get(indice) ?? [])] : [],
        ousadia: ousadiaDoPiloto(piloto.notas),
        falhou: null,
        desistiuAte: -Infinity,
      });
    }
    const porIndice = new Map(carros.map((carro) => [carro.indice, carro]));
    const parciais: ([number, number] | null)[] = this.pilotos.map(() => null);
    if (carros.length === 0) return parciais;

    // O fator do Overtake ligado agora: anda (ganho × tração) segundos a menos por segundo.
    const fatorDoOvertake = (carro: NaPista, t: number) => {
      const intervalo = carro.piloto.overtake;
      if (!naHora || !boosts[carro.indice] || !intervalo) return 1;
      if (t < intervalo[0] || t >= intervalo[1]) return 1;
      // Na volta real o Overtake rende no fim das retas (o motor elétrico não cai).
      const peso = mapa
        ? PILOTAGEM_REAL.overtake * Math.min(1, Math.max(0, (carro.r - 0.6) / 0.4))
        : 1;
      const ganho = OVERTAKE_NA_HORA.ganhoPorSegundo * tracaoDoOvertake(carro.piloto.carro) * peso;
      return 1 / (1 - ganho);
    };
    // Colado no carro da frente: vácuo no fim da reta, ar sujo nas curvas rápidas.
    // E quem fechou a porta sai pior da curva.
    const fatorDaPista = (carro: NaPista, t: number) => {
      if (!mapa) return 1;
      let fator = t < carro.saidaRuimAte ? 1 - PILOTAGEM_REAL.custoDaDefesa : 1;
      if (carro.gap > PILOTAGEM_REAL.janela) return fator;
      const r = carro.r;
      if (carro.freando) return fator;
      fator += PILOTAGEM_REAL.vacuo * Math.max(0, (r - 0.6) / 0.4) ** 2;
      if (r >= 0.45 && r <= 0.8) fator -= PILOTAGEM_REAL.arSujo;
      return fator;
    };
    const ritmoNoErro = (carro: NaPista) =>
      carro.atraso <= 0 ? 1 : carro.erro ? RITMO_NO_ERRO[carro.erro.tipo] : 0.4;
    const ritmo = (carro: NaPista, t: number) =>
      carro.v * fatorDoOvertake(carro, t) * fatorDaPista(carro, t) * ritmoNoErro(carro);
    /** Terminou de pagar o erro (ou a volta acabou): guarda onde e quando foi. */
    const fecharErro = (carro: NaPista, x: number, quando: number) => {
      if (!carro.erro) return;
      const lista = this.deslizes.get(carro.indice) ?? [];
      lista.push({ ...carro.erro, fim: Math.max(carro.erro.onde, Math.min(1, x)), ate: quando });
      this.deslizes.set(carro.indice, lista);
      carro.erro = null;
    };
    /** Quem errou abre a porta: dá para passar sem disputa. */
    const abriuAPorta = (carro: NaPista) =>
      carro.erro !== null && carro.erro.tipo !== 'zebra' && carro.atraso > 0;
    // As zonas de ataque: as freadas fortes da volta real, ou as 3 de sempre.
    const zonas: ZonaDeAtaque[] = mapa
      ? mapa.zonas
      : ZONAS_DE_ATAQUE.map(([inicio, fim]) => ({ inicio, freada: inicio, fim }));
    const voltaLocal = (x: number) => ((x % 1) + 1) % 1;
    const zonaEm = (x: number) => {
      for (let zona = 0; zona < zonas.length; zona += 1) {
        if (dentroDaZona(zonas[zona] as ZonaDeAtaque, x)) return zona;
      }
      return -1;
    };
    /** Ainda chegando na freada da zona (antes do ponto de frear)? */
    const antesDaFreada = (zona: ZonaDeAtaque, x: number) =>
      voltaLocal(x - zona.inicio) < voltaLocal(zona.freada - zona.inicio);
    /** Passou por este ponto da volta entre `de` e `ate`? */
    const cruzou = (de: number, ate: number, ponto: number) =>
      Math.floor(ate - ponto) > Math.floor(de - ponto);
    // A defesa de cada carro em cada zona (decidida na chegada, um movimento só).
    const defesasNaZona = new Map<number, LadoDoDuelo | null>();
    const noBox = (carro: NaPista, t: number) => t < carro.saida;

    // O que cada carro já viveu em cada zona: o melhor que chegou perto e de quem.
    const tentativas = new Map<
      number,
      { alvo: number; melhor: number; passou: boolean; zona: number; fechada: boolean }
    >();

    const fecharZona = (carro: NaPista, zona: number, t: number) => {
      const chave = carro.indice * 16 + zona;
      const tentativa = tentativas.get(chave);
      if (!tentativa || tentativa.fechada) return;
      tentativa.fechada = true;
      if (tentativa.passou) return;
      const alvo = porIndice.get(tentativa.alvo);
      if (tentativa.melhor > -0.15) {
        eventos.push({
          volta,
          tipo: 'tentativa',
          carro: carro.indice,
          alvo: tentativa.alvo,
          ...(mapa
            ? {
                setor: Math.min(3, Math.floor(voltaLocal(zonas[zona]?.freada ?? 0) * 3) + 1),
                freada: true,
              }
            : { setor: zona + 1 }),
        });
      }
      if (!this.incidentes || !alvo || tentativa.melhor <= -0.12) return;
      if (comErros && (carro.chegada !== null || alvo.chegada !== null)) return;
      // Por pouco: às vezes vira toque. O tempo a perder vira atraso na pista.
      const projetar = (c: NaPista) => t + Math.max(0, 1 - c.x) / Math.max(1e-6, ritmo(c, t));
      carro.piloto.tempo = projetar(carro);
      alvo.piloto.tempo = projetar(alvo);
      const antesDoToque = [carro.piloto.tempo, alvo.piloto.tempo];
      this.noToque = { onde: Math.min(1, Math.max(0, carro.x)), em: t };
      const danoAntes = [carro.piloto.dano, alvo.piloto.dano];
      this.toque(
        volta,
        carro.indice,
        alvo.indice,
        antes,
        tempoDaVolta,
        eventos,
        incidentes,
        88 + zona,
        0.5,
      );
      for (const [k, c] of [carro, alvo].entries()) {
        if (c.piloto.tempo === null) {
          if (!c.fora && c.chegada === null) faltam -= 1;
          c.fora = true;
          continue;
        }
        const custou = Math.max(0, c.piloto.tempo - (antesDoToque[k] ?? c.piloto.tempo));
        c.atraso += custou;
        if (comErros && custou > 0 && !c.erro)
          c.erro = {
            tipo: c.piloto.dano && !danoAntes[k] ? 'muro' : 'larga',
            onde: Math.max(0, c.x),
            em: t,
          };
      }
      this.noToque = null;
    };

    const naOrdem: NaPista[] = [];
    const todos = [...carros];
    let t = Math.min(...carros.map((carro) => carro.inicio));
    const limite =
      t + 4 * Math.max(...carros.map((carro) => 1 / carro.v + carro.saida - carro.inicio));
    for (const carro of carros) carro.x = noBox(carro, t) ? 0 : (t - carro.saida) * carro.v;

    let faltam = carros.length;
    while (faltam > 0 && t < limite) {
      const agora = t + passo;

      // Overtake de 11 s: liga quando chega a hora do aperto (se estiver liberado).
      if (naHora) {
        for (const carro of carros) {
          const pedido = aguardando[carro.indice] ?? null;
          if (pedido === null || carro.fora) continue;
          const hora = carro.saida + pedido;
          if (hora >= agora) continue;
          if (boosts[carro.indice]) {
            // Ainda gasta o da volta passada: só liga outro depois que ele acabar.
            const acaba = carro.piloto.overtake?.[1] ?? 0;
            if (!this.overtakeDaquiParaFrente || hora < acaba) continue;
          }
          aguardando[carro.indice] = null;
          let liberado: boolean;
          if (this.overtakeNaPista) {
            liberado = naHora.naLinha?.[carro.indice] ?? false;
          } else {
            const frente = carros
              .filter((c) => c !== carro && !c.fora && !noBox(c, t) && c.x > carro.x)
              .sort((a, b) => a.x - b.x)[0];
            liberado =
              frente !== undefined && (frente.x - carro.x) / carro.v <= OVERTAKE_MODE.janela;
          }
          if (liberado) {
            const desde = Math.max(carro.saida, hora);
            carro.piloto.overtake = [desde, desde + OVERTAKE_NA_HORA.duracao];
            carro.piloto.bateria = Math.max(0, carro.piloto.bateria - OVERTAKE_MODE.gasto);
            boosts[carro.indice] = true;
            eventos.push({ volta, tipo: 'overtake', carro: carro.indice });
          } else {
            carro.piloto.overtake = null;
          }
        }
      }

      // Onde cada um quer chegar neste passo, sozinho.
      if (mapa) {
        for (const carro of carros) {
          carro.r = ritmoNoMapa(mapa, carro.x);
          carro.freando = freandoNoMapa(mapa, carro.x);
        }
      }
      for (const carro of carros) {
        if (carro.fora) continue;
        if (noBox(carro, agora)) {
          carro.q = 0;
          continue;
        }
        const desde = Math.max(t, carro.saida);
        let x = carro.x + ritmo(carro, t) * (agora - desde);
        if (carro.atraso > 0) {
          carro.atraso = Math.max(0, carro.atraso - passo * (1 - ritmoNoErro(carro)));
          if (carro.atraso === 0) fecharErro(carro, x, agora);
        }
        if (fatorDoOvertake(carro, t) > 1) carro.ligado += passo;
        // Ultrapassando: o vácuo e a abertura levam o carro um pouco mais rápido que o outro.
        const alvo = carro.passando === null ? undefined : porIndice.get(carro.passando);
        if (alvo && !alvo.fora) {
          x = Math.max(x, carro.x + ritmo(alvo, t) * (1 + TEMPO_REAL.vacuo) * passo);
        }
        carro.q = x;
      }

      // Da frente para trás: ninguém atravessa o carro da frente sem estar passando.
      // Quase sempre já na ordem do passo anterior: ordenação por inserção.
      for (let k = 1; k < todos.length; k += 1) {
        const carro = todos[k] as NaPista;
        let j = k - 1;
        while (j >= 0) {
          const outro = todos[j] as NaPista;
          if (outro.q > carro.q || (outro.q === carro.q && outro.indice < carro.indice)) break;
          todos[j + 1] = outro;
          j -= 1;
        }
        todos[j + 1] = carro;
      }
      naOrdem.length = 0;
      for (const carro of todos) if (!carro.fora && !noBox(carro, agora)) naOrdem.push(carro);
      for (let k = 0; k < naOrdem.length; k += 1) {
        const carro = naOrdem[k] as NaPista;
        let x = carro.q;
        for (let j = k - 1; j >= 0; j -= 1) {
          const frente = naOrdem[j] as NaPista;
          if (frente.indice === carro.passando || abriuAPorta(frente)) continue;
          x = Math.min(x, frente.q - carro.folga * carro.v);
          // Desistiu por agora: tira o pé aos poucos até abrir distância.
          if (t < carro.desistiuAte)
            x = Math.min(
              x,
              Math.max(
                carro.x + ritmo(carro, t) * 0.93 * passo,
                frente.q - DISPUTA.distanciaDeQuemDesiste * carro.v,
              ),
            );
          break;
        }
        carro.q = Math.max(carro.x, x);
      }

      // As zonas de ataque: quem está colado tenta.
      for (let k = 1; k < naOrdem.length; k += 1) {
        const carro = naOrdem[k] as NaPista;
        if (carro.passando !== null || carro.atraso > 0) continue;
        const frente = naOrdem[k - 1] as NaPista;
        if ((frente.x - carro.x) / carro.v > TEMPO_REAL.colado) continue;
        const zona = zonaEm(carro.x);
        if (zona < 0) continue;
        const aZona = zonas[zona] as ZonaDeAtaque;
        if (frente.passando === carro.indice) continue;
        if (abriuAPorta(frente) || t < carro.desistiuAte) continue;
        // Quem acabou de ser passado não troca de novo na mesma curva.
        if (carro.revanche && carro.revanche.carro === frente.indice && t < carro.revanche.ate) {
          continue;
        }
        const distancia = (frente.x - carro.x) / carro.v;
        if (distancia > TEMPO_REAL.colado) continue;
        const chave = carro.indice * 16 + zona;
        let tentativa = tentativas.get(chave);
        if (tentativa?.passou || tentativa?.fechada) continue;
        if (!tentativa || tentativa.alvo !== frente.indice) {
          tentativa = { alvo: frente.indice, melhor: -9, passou: false, zona, fechada: false };
          tentativas.set(chave, tentativa);
        }

        // A defesa: na volta real, o da frente escolhe o lado na chegada (antes da
        // freada), um movimento só; fechar a porta custa a saída da curva e bateria.
        const chaveDaDefesa = (frente.indice * 16 + zona) * 1024 + carro.indice;
        let defesa: LadoDoDuelo | null;
        if (defesasNaZona.has(chaveDaDefesa)) {
          defesa = defesasNaZona.get(chaveDaDefesa) ?? null;
        } else {
          defesa = this.defesaAutomatica
            ? 'dentro'
            : this.defesaNaHora(volta, frente.indice, zona, t, defesas, mapa !== null);
          defesasNaZona.set(chaveDaDefesa, defesa);
          if (defesa !== null && mapa && !this.defesaAutomatica) {
            const ateOFim = voltaLocal(aZona.fim - frente.x) / Math.max(1e-6, frente.v);
            frente.saidaRuimAte = agora + ateOFim + PILOTAGEM_REAL.saidaRuim;
            frente.piloto.bateria = Math.max(
              0,
              frente.piloto.bateria - PILOTAGEM_REAL.bateriaDaDefesa,
            );
          }
        }
        // O da frente mostra a defesa: fecha a porta do lado escolhido.
        if (defesa !== null && frente.passando === null) {
          frente.ladoAlvo = (defesa === 'dentro' ? -1 : 1) * TEMPO_REAL.ladoDaDefesa;
          frente.ladoAte = agora + 2;
        }
        // Na volta real a passada se decide na freada (quem freia mais tarde), não na chegada.
        if (mapa && antesDaFreada(aZona, carro.x)) {
          // Na chegada já põe o carro de lado, no lado livre: mostra que vai.
          if (comErros && distancia < 0.4) {
            const livre =
              (this.defesaAutomatica ? undefined : duelo.ataque[carro.indice]) ??
              (defesa === 'dentro' ? 'fora' : 'dentro');
            carro.ladoAlvo = (livre === 'dentro' ? -1 : 1) * DISPUTA.mostraOCarro;
            carro.ladoAte = agora + 0.8;
          }
          continue;
        }
        if (mapa && tentativa.melhor > -9) continue;

        // As contas do motor por setores, com o ritmo de agora.
        // O Overtake conta pelos segundos que ainda vai ficar ligado no setor (como no
        // motor por setores), e não como se ficasse ligado o setor inteiro.
        const setorDe = (c: NaPista) => {
          const setor = 1 / 3 / (c.v * (c.atraso > 0 ? 0.4 : 1));
          const intervalo = c.piloto.overtake;
          if (!naHora || !boosts[c.indice] || !intervalo || t < intervalo[0]) return setor;
          const ligadoAinda = Math.min(setor, Math.max(0, intervalo[1] - t));
          return (
            setor -
            ligadoAinda * OVERTAKE_NA_HORA.ganhoPorSegundo * tracaoDoOvertake(c.piloto.carro)
          );
        };
        const ganho = setorDe(frente) - setorDe(carro);
        const atacante = carro.piloto;
        const defensor = frente.piloto;
        const habilidade =
          (1 - (atacante.notas.ataque - 50) / 150) * (1 + (defensor.notas.ataque - 50) / 250);
        // O kart não tem Overtake: o que ajuda quem vem atrás é o vácuo.
        const ajuda = atacante.semEletrico
          ? COMBUSTIVEL.vacuoDoKart
          : naHora
            ? PECAS_COM_CUSTO.ajudaDoOvertake *
              Math.min(1, carro.ligado / OVERTAKE_NA_HORA.ajudaCheia)
            : 0;
        const naReta = zona === 0;
        const sorte = this.sorte(volta, carro.indice, 81 + zona)();
        // O atacante reage à defesa: vai pelo lado livre (por fora é mais difícil).
        // Quem joga escolhe o lado; contra a porta fechada quase não passa.
        const escolhido = this.defesaAutomatica ? undefined : duelo.ataque[carro.indice];
        const ladoDoAtaque: LadoDoDuelo = mapa
          ? (escolhido ?? (defesa === 'dentro' ? 'fora' : 'dentro'))
          : (escolhido ?? (this.sorte(volta, carro.indice, 84 + zona)() < 0.5 ? 'dentro' : 'fora'));
        const lado = mapa
          ? defesa === ladoDoAtaque
            ? DEFESA_CERTA
            : (ladoDoAtaque === 'fora' ? PILOTAGEM_REAL.porFora : 0) -
              (defesa === null ? SEM_DEFESA : 0)
          : defesa === null
            ? -SEM_DEFESA
            : defesa === ladoDoAtaque
              ? DEFESA_CERTA
              : -DEFESA_ERRADA;
        const cruzando =
          mapa && carro.cruzar && carro.cruzar.alvo === frente.indice && t < carro.cruzar.ate
            ? PILOTAGEM_REAL.cruzamento
            : 0;
        // Sem DRS em 2026 (volta real): a ajuda de quem ataca é só o Overtake e o vácuo.
        const drs =
          naReta && !mapa ? AJUDA_DO_DRS * Math.min(1.2, duelo.asas[carro.indice] ?? 0) : 0;
        const semBateria = (mapa || naReta) && clipping[frente.indice] ? VULNERAVEL_NO_CLIPPING : 0;
        const precisa =
          ((this.defesaAutomatica
            ? this.precisaParaPassar -
              ajuda +
              DEFESA_AUTOMATICA.segura +
              (defensor.mods?.soma.defesa ?? 0) -
              (atacante.mods?.soma.ataque ?? 0)
            : (this.precisaParaPassar - drs - ajuda) * habilidade +
              lado -
              cruzando +
              (sorte - 0.5) * 0.3) -
            semBateria +
            margem +
            this.dificuldadeDaPista *
              (this.defesaAutomatica && this.dificuldadeDaPista > 0
                ? DEFESA_AUTOMATICA.pistaDificil
                : 1)) *
          (mapa ? 0.35 : (PESO_DO_SETOR[zona] ?? 0.35));
        tentativa.melhor = Math.max(tentativa.melhor, ganho - precisa);

        // Faltou pouco: o ousado freia mais tarde e se joga (e às vezes abre demais na saída).
        let tarde = false;
        if (
          comErros &&
          !this.defesaAutomatica &&
          ganho <= precisa &&
          ganho > precisa - DISPUTA.freadaTardia * carro.ousadia &&
          defesa !== ladoDoAtaque
        ) {
          const aposta = this.sorte(volta, carro.indice, 94 + zona);
          const [minima, maxima] = DISPUTA.chanceDeTentar;
          tarde = aposta() < minima + (maxima - minima) * carro.ousadia;
          if (tarde && aposta() < DISPUTA.abreDemais) {
            const [menor, maior] = DISPUTA.perdeAoAbrir;
            carro.marcados.push({
              tipo: aposta() < 0.4 ? 'travada' : 'larga',
              onde: Math.min(0.97, carro.x + voltaLocal(aZona.fim - carro.x) + 0.002),
              perde: menor + (maior - menor) * aposta(),
            });
          }
        }
        if (ganho > precisa || tarde) {
          tentativa.passou = true;
          carro.passando = frente.indice;
          carro.cruzar = null;
          carro.ladoAlvo = (ladoDoAtaque === 'dentro' ? -1 : 1) * TEMPO_REAL.ladoDoAtaque;
          carro.ladoAte = agora + 6;
        } else if (mapa && ganho > precisa - PILOTAGEM_REAL.quasePassou * 0.35) {
          // Lado a lado na freada, mas sem o eixo na frente: desiste e cruza na saída,
          // chegando mais forte na próxima zona.
          carro.cruzar = { alvo: frente.indice, ate: agora + PILOTAGEM_REAL.ateCruzar };
          carro.ladoAlvo = (ladoDoAtaque === 'dentro' ? -1 : 1) * TEMPO_REAL.ladoDoAtaque * 0.7;
          carro.ladoAte = agora + 1.5;
        }
        if (comErros && !tentativa.passou) {
          const vezes = carro.falhou?.alvo === frente.indice ? carro.falhou.vezes + 1 : 1;
          carro.falhou = { alvo: frente.indice, vezes };
          if (!this.defesaAutomatica && vezes >= DISPUTA.desisteDepoisDe && carro.ousadia < 0.5) {
            carro.desistiuAte = agora + DISPUTA.desistePor;
            carro.falhou = null;
          }
        }
      }

      // Quem errou é passado: quem vem atrás desvia para o lado de dentro e segue.
      if (comErros) {
        for (const errado of naOrdem) {
          if (!abriuAPorta(errado)) continue;
          for (const outro of naOrdem) {
            if (outro === errado || outro.x > errado.x) continue;
            if ((errado.x - outro.x) / outro.v < 0.6) {
              // Quem errou fechando por dentro é passado por fora.
              outro.ladoAlvo = this.defesaAutomatica && errado.ladoAlvo < 0 ? 0.5 : -0.5;
              outro.ladoAte = agora + 0.8;
            }
            if (outro.q <= errado.q || outro.passando === errado.indice) continue;
            errado.revanche = { carro: outro.indice, ate: agora + TEMPO_REAL.arSujo };
            eventos.push({
              volta,
              tipo: 'ultrapassagem',
              carro: outro.indice,
              alvo: errado.indice,
              setor: Math.min(3, Math.floor(voltaLocal(outro.q) * 3) + 1),
            });
          }
        }
      }

      // Anda, marca os marcos e fecha as zonas que ficaram para trás.
      for (const carro of carros) {
        if (carro.fora) continue;
        const de = carro.x;
        const ate = carro.q;
        for (let k = carro.marcos.length + 1; k <= K; k += 1) {
          const alvo = k / K;
          if (ate < alvo || carro.chegada !== null) break;
          const parte = ate > de ? (alvo - de) / (ate - de) : 1;
          const quando = t + passo * Math.min(1, Math.max(0, parte));
          if (k === K) {
            carro.chegada = quando;
            faltam -= 1;
          } else carro.marcos.push(quando);
          if (!comErros) carro.lados.push(Math.round(carro.lado * 100) / 100);
        }
        if (comErros) {
          while (carro.lados.length <= LADOS_DA_VOLTA && ate >= carro.lados.length / LADOS_DA_VOLTA)
            carro.lados.push(Math.round(carro.lado * 100) / 100);
          if (carro.chegada !== null) fecharErro(carro, 1, carro.chegada);
          else if (!carro.erro) {
            const proximo = carro.marcados.findIndex((item) => ate >= item.onde);
            const erro = proximo < 0 ? undefined : carro.marcados.splice(proximo, 1)[0];
            if (erro) {
              carro.atraso += erro.perde;
              carro.erro = { tipo: erro.tipo, onde: Math.max(0, ate), em: agora };
              if (erro.tipo === 'rodada') carro.passando = null;
            }
          }
        }
        for (let zona = 0; zona < zonas.length; zona += 1) {
          if (cruzou(de, ate, (zonas[zona] as ZonaDeAtaque).fim)) fecharZona(carro, zona, agora);
        }
        carro.x = ate;

        // A ultrapassagem acaba quando já abriu um pouco na frente.
        const alvo = carro.passando === null ? undefined : porIndice.get(carro.passando);
        // Lado a lado: o atacante fica na faixa livre (do outro lado do defensor).
        if (alvo && Math.abs(carro.ladoAlvo - alvo.ladoAlvo) < TEMPO_REAL.ladoDoAtaque) {
          carro.ladoAlvo = (alvo.ladoAlvo > 0 ? -1 : 1) * TEMPO_REAL.ladoDoAtaque;
        }
        if (alvo && (alvo.fora || carro.x - alvo.x >= TEMPO_REAL.abriu * carro.v)) {
          if (!alvo.fora) {
            alvo.revanche = { carro: carro.indice, ate: agora + TEMPO_REAL.arSujo };
            eventos.push({
              volta,
              tipo: 'ultrapassagem',
              carro: carro.indice,
              alvo: alvo.indice,
              ...(mapa
                ? { setor: Math.min(3, Math.floor(voltaLocal(carro.x) * 3) + 1), freada: true }
                : { setor: Math.max(1, zonaEm(carro.x) + 1) }),
            });
          }
          carro.passando = null;
          // Segura o lado até passar do marco seguinte: a tela vê o carro de lado na troca.
          const proximo = (Math.floor(carro.x * K) + 1.5) / K;
          carro.ladoAte = agora + Math.max(1.2, (proximo - carro.x) / carro.v);
        }
        if (carro.ladoAte <= agora && carro.passando === null) carro.ladoAlvo = 0;
        const andaDeLado = (comErros ? DISPUTA : TEMPO_REAL).ladoPorSegundo * passo;
        carro.lado += Math.max(-andaDeLado, Math.min(andaDeLado, carro.ladoAlvo - carro.lado));
      }
      // Quanto cada um está do carro da frente (vácuo e ar sujo no próximo passo).
      for (let k = 0; k < naOrdem.length; k += 1) {
        const carro = naOrdem[k] as NaPista;
        const frente = k > 0 ? (naOrdem[k - 1] as NaPista) : undefined;
        carro.gap = frente ? (frente.x - carro.x) / carro.v : Infinity;
      }
      t = agora;
    }

    for (const carro of carros) {
      const { indice, piloto } = carro;
      if (carro.fora || piloto.tempo === null) {
        piloto.tempo = null;
        tempoDaVolta[indice] = null;
        continue;
      }
      // Sem chegar no limite (não deveria acontecer): termina no ritmo dele.
      const chegada = carro.chegada ?? t + Math.max(0, 1 - carro.x) / carro.v;
      while (carro.marcos.length < K - 1) carro.marcos.push(chegada);
      while (carro.lados.length < (comErros ? LADOS_DA_VOLTA : K) + 1) carro.lados.push(0);
      fecharErro(carro, 1, chegada);
      piloto.tempo = chegada;
      tempoDaVolta[indice] = chegada - (antes[indice] ?? 0);
      parciais[indice] = [
        carro.marcos[K / 3 - 1] as number,
        carro.marcos[(2 * K) / 3 - 1] as number,
      ];
      this.trajetos.set(indice, {
        marcos: carro.marcos,
        lados: carro.lados,
        chegada,
      });
    }
    return parciais;
  }

  /**
   * A defesa do carro da frente numa tentativa: quem joga, pelo botão Defender
   * (a partir da hora em que apertou); os bots decidem na hora, acertando o
   * lado mais vezes quanto mais consistentes são. null = não defendeu.
   */
  private defesaNaHora(
    volta: number,
    frente: number,
    zona: number,
    t: number,
    defesas: readonly ({ lado: LadoDoDuelo; desde: number } | null)[],
    real: boolean,
  ): LadoDoDuelo | null {
    const escolhida = defesas[frente];
    if (escolhida && t >= escolhida.desde) return escolhida.lado;
    const piloto = this.pilotos[frente] as Piloto;
    const sorte = this.sorte(volta, frente, 86 + zona);
    // Com temperamento: o ousado defende quase sempre, o tranquilo deixa ir mais vezes.
    const chance = this.errosNaPista
      ? 0.55 + 0.4 * ousadiaDoPiloto(piloto.notas)
      : TEMPO_REAL.chanceDeDefender;
    if (sorte() > chance) return null;
    // Na volta real o bot escolhe primeiro e quase sempre fecha por dentro (o
    // normal na F1); os mais consistentes fecham por dentro mais vezes.
    const porDentro = real ? 0.7 + (piloto.notas.consistencia - 50) / 250 : 0.5;
    return sorte() < porDentro ? 'dentro' : 'fora';
  }

  /** Quanto o carro de trás precisa ser mais rápido para passar, com a asa aberta ou não. */
  private precisaNoDuelo(atras: number, duelo: { asas: readonly number[] }) {
    return 0.9 - AJUDA_DO_DRS * Math.min(1.2, duelo.asas[atras] ?? 0);
  }

  /**
   * Os lados do duelo, só com a asa aberta: a defesa do mesmo lado do ataque
   * segura melhor; do outro lado (ou sem defesa) a porta fica aberta.
   */
  private ladoDoDuelo(
    atras: number,
    frente: number,
    duelo: {
      asas: readonly number[];
      ataque: readonly (LadoDoDuelo | undefined)[];
      defesa: readonly (LadoDoDuelo | undefined)[];
    },
  ) {
    if ((duelo.asas[atras] ?? 0) <= 0) return 0;
    const defesa = duelo.defesa[frente];
    if (!defesa) return -SEM_DEFESA;
    return defesa === (duelo.ataque[atras] ?? 'dentro') ? DEFESA_CERTA : -DEFESA_ERRADA;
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
    canal = 7,
    porSetor = 1,
  ) {
    const deTras = this.pilotos[atras] as Piloto;
    const daFrente = this.pilotos[frente] as Piloto;
    const sorte = this.sorte(volta, atras, canal);
    const consistencia = (deTras.notas.consistencia + daFrente.notas.consistencia) / 2;
    const agressivo = 1 + (deTras.notas.ataque - daFrente.notas.ataque) / 200;
    // Nas regras da temporada há mais duelos de perto (DRS): cada um arrisca um pouco menos.
    const chance =
      0.012 *
      (12 / this.voltas) *
      (1.6 - (1.2 * consistencia) / 100) *
      agressivo *
      (this.temporada ? 0.6 : 1) *
      porSetor;
    if (sorte() >= chance) return;

    const resultado = sorte();
    const vitima = sorte() < 0.5 ? atras : frente;
    const alvo = this.pilotos[vitima] as Piloto;
    eventos.push({ volta, tipo: 'toque', carro: atras, alvo: frente });
    for (const indice of [atras, frente]) this.pecasNoIncidente(volta, indice, 'toque', eventos);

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
      this.pecasNoIncidente(volta, vitima, 'dano', eventos);
    } else {
      alvo.tempo = null;
      if (this.errosNaPista && this.noToque) {
        const { onde, em } = this.noToque;
        this.deslizes.set(vitima, [
          ...(this.deslizes.get(vitima) ?? []),
          { tipo: 'batida', onde, fim: onde, em, ate: em },
        ]);
      }
      this.pecasNoIncidente(volta, vitima, 'batida', eventos);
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
