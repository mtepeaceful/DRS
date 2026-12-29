import {
  type AcaoNaVolta,
  type AcertoDoCarro,
  type CarroMontadoDTO,
  carroNaTela,
  carroDoMontado,
  carroParaCorrida,
  circuitoDaCorrida,
  Classificacao,
  climasDaCorrida,
  CorridaAoVivo,
  type CorridaAoVivoDTO,
  type DecisaoDaClassificacao,
  type DecisaoDaVolta,
  divisaoDaCategoria,
  ESTRATEGIA_PADRAO,
  type FimDaCorridaDTO,
  type GridOficialDTO,
  juntarDecisao,
  type MudancaDaVoltaDTO,
  novaSemente,
  paraLargada,
  pilotoDoJogador,
  type PedidoDaCorridaAoVivo,
  type PedidoDeLargadaDTO,
  type PreviaDaChance,
  pilotosDaLiga,
  refazerCorridaAoVivo,
  type RespostaDaClassificacaoDTO,
  type ResultadoDaSessao,
  sementeDoGridDoMes,
  type VoltaDaCorrida,
  voltasDaCorrida,
} from '@drs/contracts';

export type PedidoDoTreino = Pick<
  PedidoDeLargadaDTO,
  'circuito' | 'tamanho' | 'pneu' | 'motor' | 'clima' | 'dificuldade'
> & {
  classificacao?: boolean;
  acerto?: AcertoDoCarro | undefined;
};

interface EmAndamento {
  pedido: PedidoDaCorridaAoVivo;
  motor: CorridaAoVivo;
  classificacao: Classificacao | null;
  decisoes: DecisaoDaVolta[];
}

/**
 * O treino sem conta: o mesmo motor de corrida do servidor, sem tela, sem relógio e sem
 * créditos. Roda num worker (worker/treinoWorker.ts) ou, sem ele, na página.
 */
export class Treino {
  private corrida: EmAndamento | null = null;

  largar(
    carro: CarroMontadoDTO,
    pedido: PedidoDoTreino,
    grid: GridOficialDTO,
  ): (CorridaAoVivoDTO & { previa: PreviaDaChance | null }) | null {
    const circuito = circuitoDaCorrida(pedido.circuito);
    const meu = carroParaCorrida('voce', carro, null, ESTRATEGIA_PADRAO);
    if (!circuito || !meu) return null;

    const semente = novaSemente();
    const clima = pedido.clima ?? 'pista';
    const voltas = voltasDaCorrida(pedido.circuito, pedido.tamanho);
    const climaDaLargada = climasDaCorrida(semente, circuito, voltas, clima)[0] ?? 'seco';
    // Sem conta, a pessoa está no começo da escada: o grid é o da categoria do carro dela.
    const pilotos = pilotosDaLiga(
      {
        divisao: divisaoDaCategoria(carroDoMontado(carro)?.categoria ?? 'F1'),
        grid,
        sementeDoGrid: sementeDoGridDoMes(new Date()),
        dificuldade: pedido.dificuldade,
      },
      { circuito, semente, clima: climaDaLargada, jaNaPista: 1 },
    );
    const carros = [
      {
        ...paraLargada(meu, pedido.pneu, pedido.motor),
        ...(pedido.acerto ? { acerto: pedido.acerto } : {}),
        modificadores: pilotoDoJogador(undefined),
      },
      ...pilotos.map((piloto) => piloto.carro),
    ];
    const doMotor: PedidoDaCorridaAoVivo = {
      semente,
      circuito,
      voltas,
      carros,
      clima,
      jogadores: [0],
    };
    const comClassificacao = pedido.classificacao !== false;
    const motor = new CorridaAoVivo(doMotor);
    const classificacao = comClassificacao ? new Classificacao(doMotor) : null;
    this.corrida = {
      pedido: doMotor,
      motor,
      classificacao,
      decisoes: [],
    };
    return {
      circuito: circuito.id,
      voltas,
      tempoDaVolta: circuito.tempoDaVolta,
      pitCompleto: motor.pitCompleto,
      clima,
      carros: carros.map((item, indice) => pilotos[indice - 1]?.tela ?? carroNaTela(item, null)),
      voce: 0,
      rival: null,
      voltasDaCorrida: [motor.largada()],
      preparacao: { classificacao: comClassificacao, luzes: true },
      previa: classificacao?.previa(0) ?? null,
    };
  }

  classificar(decisao: DecisaoDaClassificacao | null): RespostaDaClassificacaoDTO {
    const corrida = this.emAndamento();
    const { classificacao } = corrida;
    if (!classificacao || classificacao.terminou) {
      throw new Error('A classificação desta corrida já acabou.');
    }
    const sessao = classificacao.proximaSessao(decisao ? new Map([[0, decisao]]) : new Map());
    return this.respostaDaChance(classificacao, sessao);
  }

  /** A bateria e a freada da sua volta na chance que está correndo. */
  agir(acao: AcaoNaVolta): RespostaDaClassificacaoDTO {
    const { classificacao } = this.emAndamento();
    const sessao = classificacao?.agir(0, acao);
    if (!classificacao || !sessao) throw new Error('Essa volta da classificação já acabou.');
    return this.respostaDaChance(classificacao, sessao);
  }

  private respostaDaChance(classificacao: Classificacao, sessao: ResultadoDaSessao) {
    const largada = classificacao.terminou
      ? this.recomecar({
          grid: classificacao.grid(),
          jogosGuardados: classificacao.jogosGuardados(),
        })
      : null;
    return { sessao, previa: classificacao.previa(0), largada };
  }

  /** A sua reação às luzes (segundos; −1 = queimou; null = a equipe largou por você). */
  reagir(reacao: number | null) {
    this.recomecar({ luzes: { reacoes: { 0: reacao }, facil: true } });
  }

  proximaVolta(decisao: DecisaoDaVolta): { volta: VoltaDaCorrida; fim: null } {
    const { motor, decisoes } = this.emAndamento();
    decisoes.push(decisao);
    // A última volta não fecha: até ela acabar na tela ainda vale o boost nela.
    return { volta: motor.proximaVolta(new Map([[0, decisao]])), fim: null };
  }

  terminar() {
    return { voltas: this.emAndamento().motor.terminar(), fim: this.fim() };
  }

  /** Refaz as voltas a partir da que mudou. */
  mudar(volta: number, mudanca: MudancaDaVoltaDTO['decisao']): VoltaDaCorrida[] {
    const corrida = this.emAndamento();
    const { decisoes, pedido } = corrida;
    const andadas = decisoes.length;
    if (volta > andadas || volta < Math.max(1, andadas - 1)) return [];
    decisoes[volta - 1] = juntarDecisao(decisoes[volta - 1], mudanca);
    corrida.motor = refazerCorridaAoVivo(pedido, 0, decisoes, andadas);
    return corrida.motor.historico.slice(volta);
  }

  fechar() {
    this.emAndamento().motor.terminar();
    return this.fim();
  }

  private emAndamento() {
    if (!this.corrida) throw new Error('O treino ainda não largou.');
    return this.corrida;
  }

  private recomecar(muda: Partial<PedidoDaCorridaAoVivo>) {
    const corrida = this.emAndamento();
    corrida.pedido = { ...corrida.pedido, ...muda };
    corrida.motor = new CorridaAoVivo(corrida.pedido);
    return corrida.motor.largada();
  }

  private fim(): FimDaCorridaDTO | null {
    const { motor, pedido } = this.emAndamento();
    if (!motor.terminou) return null;
    const posicao = motor.chegada.indexOf(0) + 1;
    return {
      id: null,
      tipo: 'treino',
      posicao,
      total: pedido.carros.length,
      venceu: posicao === 1,
      creditosGanhos: 0,
      creditos: 0,
      pontosGanhos: null,
      adversario: null,
      placar: null,
    };
  }
}

/** O que a tela pode pedir ao treino. */
export type PedidoAoTreino = Exclude<keyof Treino, 'corrida'>;
export type RespostaDoTreino<P extends PedidoAoTreino> = ReturnType<Treino[P]>;
