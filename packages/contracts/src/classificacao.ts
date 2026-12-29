import { z } from 'zod';
import { CorridaAoVivo, type PedidoDaCorridaAoVivo, sorteDaSemente } from './corrida-ao-vivo.js';

/**
 * A classificação antes da corrida: Q1, Q2 e Q3, uma volta rápida por
 * sessão. Antes de cada sessão, quem joga escolhe a hora de sair, o tipo de
 * volta e o pneu; os outros carros escolhem sozinhos. Tudo sai da semente da
 * corrida, então o servidor refaz igual.
 */
export const SESSOES_DA_CLASSIFICACAO = ['Q1', 'Q2', 'Q3'] as const;
export type SessaoDaClassificacao = (typeof SESSOES_DA_CLASSIFICACAO)[number];

/** Quantos seguem depois de cada sessão (o resto larga atrás, na ordem). */
export const PASSAM_DA_SESSAO = [17, 10, Number.POSITIVE_INFINITY] as const;

/** As luzes apagam entre 0,2 e 3 s depois de acenderem as 5 (uma por segundo), em ms. */
export function esperaDasLuzes(sortear: () => number = Math.random) {
  return 5000 + 200 + Math.round(sortear() * 2800);
}

/** Segundos para escolher antes de cada sessão (depois, a equipe decide). */
export const TEMPO_PARA_DECIDIR = 8;

export const decisaoDaClassificacaoSchema = z.object({
  /** Cedo: pista mais lenta, sem risco. Tarde: pista melhor, mas pode vir a vermelha. */
  saida: z.enum(['cedo', 'tarde']),
  /** No limite: mais rápida, mas a volta pode ser anulada pelo limite de pista. */
  volta: z.enum(['segura', 'limite']),
  /** No Q1 e no Q2: macio novo ou poupar um jogo para o Q3. */
  pneu: z.enum(['novo', 'poupar']),
});

export type DecisaoDaClassificacao = z.infer<typeof decisaoDaClassificacaoSchema>;

export const tempoNaSessaoSchema = z.object({
  carro: z.number().int(),
  /** A melhor volta da sessão, em segundos. */
  tempo: z.number(),
  /** A volta no limite foi anulada: ficou o tempo da volta de preparação. */
  anulada: z.boolean(),
  /** Saiu tarde e a vermelha tirou a volta boa. */
  pegouAVermelha: z.boolean(),
  decisao: decisaoDaClassificacaoSchema,
  /** Escolhida por quem joga (false = a equipe decidiu). */
  escolhida: z.boolean(),
});

export type TempoNaSessao = z.infer<typeof tempoNaSessaoSchema>;

export const resultadoDaSessaoSchema = z.object({
  sessao: z.enum(SESSOES_DA_CLASSIFICACAO),
  /** Os tempos, do mais rápido ao mais lento. */
  tempos: z.array(tempoNaSessaoSchema),
  /** Quem ficou de fora nesta sessão (largam atrás de quem passou). */
  eliminados: z.array(z.number().int()),
  /** Bandeira vermelha no fim da sessão: quem deixou para sair tarde perdeu a volta. */
  vermelha: z.boolean(),
});

export type ResultadoDaSessao = z.infer<typeof resultadoDaSessaoSchema>;

/** Segundos que cada escolha vale (positivo = mais lento). */
export const EFEITOS_DA_CLASSIFICACAO = {
  tarde: -0.2,
  vermelha: 1,
  limite: -0.25,
  anulada: 1.2,
  poupar: 0.3,
  pneuGuardado: -0.15,
} as const;

/** A chance da vermelha no fim de cada sessão. */
const CHANCE_DA_VERMELHA = 0.15;

export class Classificacao {
  readonly sessoes: ResultadoDaSessao[] = [];
  private readonly motor: CorridaAoVivo;
  private naPista: number[];
  private readonly atras: number[][] = [];
  private readonly guardados = new Map<number, number>();

  constructor(private readonly pedido: PedidoDaCorridaAoVivo) {
    this.motor = new CorridaAoVivo({ ...pedido, grid: undefined, luzes: undefined });
    this.naPista = pedido.carros.map((_, indice) => indice);
  }

  get terminou() {
    return this.sessoes.length >= SESSOES_DA_CLASSIFICACAO.length;
  }

  /** A próxima sessão (null quando acabou). */
  get proxima(): SessaoDaClassificacao | null {
    return SESSOES_DA_CLASSIFICACAO[this.sessoes.length] ?? null;
  }

  /** Quem ainda está na disputa (os que vão correr a próxima sessão). */
  get naDisputa(): readonly number[] {
    return this.naPista;
  }

  private sorte(sessao: number, carro: number, canal: number) {
    return sorteDaSemente(this.pedido.semente, 1000 + sessao, carro, canal);
  }

  /** O que a equipe escolhe sozinha (os oficiais e quem não escolheu a tempo). */
  decisaoAutomatica(indice: number): DecisaoDaClassificacao {
    const numero = this.sessoes.length;
    const sorte = this.sorte(numero, indice, 13);
    const rapidos = [...this.naPista].sort(
      (a, b) => this.motor.ritmoNaLargada(b) - this.motor.ritmoNaLargada(a),
    );
    const folgado = rapidos.indexOf(indice) < 6;
    return {
      saida: sorte() < 0.5 ? 'cedo' : 'tarde',
      volta: sorte() < 0.3 ? 'limite' : 'segura',
      pneu: numero < 2 && folgado ? 'poupar' : 'novo',
    };
  }

  /** Corre a próxima sessão com as escolhas de quem joga, pelo índice do carro. */
  proximaSessao(
    decisoes: ReadonlyMap<number, DecisaoDaClassificacao> = new Map(),
  ): ResultadoDaSessao {
    const numero = this.sessoes.length;
    const sessao = SESSOES_DA_CLASSIFICACAO[numero];
    if (!sessao) return this.sessoes.at(-1) as ResultadoDaSessao;

    const { circuito } = this.pedido;
    const vermelha = this.sorte(numero, 0, 9)() < CHANCE_DA_VERMELHA;
    const tempos: TempoNaSessao[] = this.naPista.map((indice) => {
      const escolhida = decisoes.get(indice);
      const decisao = escolhida ?? this.decisaoAutomatica(indice);
      const sorte = this.sorte(numero, indice, 10);
      const notas = this.motor.notasDoPiloto(indice);
      const variacao = (sorte() + sorte() + sorte() - 1.5) * 2 * 0.12;
      let tempo =
        circuito.tempoDaVolta * 0.985 + (70 - this.motor.ritmoNaLargada(indice)) * 0.09 + variacao;

      const pegouAVermelha = vermelha && decisao.saida === 'tarde';
      if (decisao.saida === 'tarde') tempo += EFEITOS_DA_CLASSIFICACAO.tarde;
      if (pegouAVermelha) tempo += EFEITOS_DA_CLASSIFICACAO.vermelha;

      // No limite: mais rápido, mas quem erra mais perde a volta pelo limite de pista.
      const precisao = this.pedido.carros[indice]?.modificadores?.vezes.desvioNoPico ?? 1;
      const chanceDeAnular = 0.2 * (1.6 - (1.2 * notas.consistencia) / 100) * precisao;
      const anulada =
        decisao.volta === 'limite' && this.sorte(numero, indice, 11)() < chanceDeAnular;
      if (decisao.volta === 'limite') {
        tempo += anulada ? EFEITOS_DA_CLASSIFICACAO.anulada : EFEITOS_DA_CLASSIFICACAO.limite;
      }

      if (sessao === 'Q3') {
        tempo += (this.guardados.get(indice) ?? 0) * EFEITOS_DA_CLASSIFICACAO.pneuGuardado;
      } else if (decisao.pneu === 'poupar') {
        tempo += EFEITOS_DA_CLASSIFICACAO.poupar;
        this.guardados.set(indice, (this.guardados.get(indice) ?? 0) + 1);
      }

      return {
        carro: indice,
        tempo: Math.round(tempo * 1000) / 1000,
        anulada,
        pegouAVermelha,
        decisao: sessao === 'Q3' ? { ...decisao, pneu: 'novo' as const } : decisao,
        escolhida: Boolean(escolhida),
      };
    });

    tempos.sort((a, b) => a.tempo - b.tempo || a.carro - b.carro);
    const passam = Math.min(tempos.length, PASSAM_DA_SESSAO[numero] ?? tempos.length);
    const eliminados = tempos.slice(passam).map((item) => item.carro);
    this.naPista = tempos.slice(0, passam).map((item) => item.carro);
    if (eliminados.length > 0) this.atras.unshift(eliminados);

    const resultado: ResultadoDaSessao = { sessao, tempos, eliminados, vermelha };
    this.sessoes.push(resultado);
    return resultado;
  }

  /** Corre o que falta no automático. */
  terminar() {
    while (!this.terminou) this.proximaSessao();
    return this.sessoes;
  }

  /** O grid: a ordem do Q3, depois quem caiu no Q2 e no Q1. */
  grid(): number[] {
    if (!this.terminou) this.terminar();
    return [...this.naPista, ...this.atras.flat()];
  }
}

/** Refaz a classificação com as escolhas de quem jogou (por carro, uma por sessão). */
export function refazerClassificacao(
  pedido: PedidoDaCorridaAoVivo,
  porCarro: ReadonlyMap<number, readonly (DecisaoDaClassificacao | null)[]>,
) {
  const classificacao = new Classificacao(pedido);
  for (let numero = 0; numero < SESSOES_DA_CLASSIFICACAO.length; numero += 1) {
    const decisoes = new Map<number, DecisaoDaClassificacao>();
    for (const [indice, lista] of porCarro) {
      const decisao = lista[numero];
      if (decisao) decisoes.set(indice, decisao);
    }
    classificacao.proximaSessao(decisoes);
  }
  return classificacao;
}
