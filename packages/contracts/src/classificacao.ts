import { z } from 'zod';
import { semEletrico } from './corrida-regras.js';
import { CorridaAoVivo } from './corrida-ao-vivo.js';
import { type PedidoDaCorridaAoVivo } from './corrida-formatos.js';
import { sorteDaSemente } from './corrida-largada.js';
import { mapaDaVolta, PONTOS_DO_MAPA } from './volta-real.js';

/**
 * A classificação antes da corrida: Q1, Q2 e Q3, com duas chances por sessão.
 * Na primeira a pista é mais lenta; na segunda é mais rápida, mas pode chover ou
 * vir a vermelha. Cada volta com pneu novo gasta um dos jogos, e o que sobra
 * vale na corrida. Tudo sai da semente e das escolhas, então o servidor refaz igual.
 */
export const SESSOES_DA_CLASSIFICACAO = ['Q1', 'Q2', 'Q3'] as const;
export type SessaoDaClassificacao = (typeof SESSOES_DA_CLASSIFICACAO)[number];

/** Quantos seguem depois de cada sessão (o resto larga atrás, na ordem). */
export const PASSAM_DA_SESSAO = [17, 10, Number.POSITIVE_INFINITY] as const;

/** Duas chances por sessão: os passos vão de 0 (Q1, primeira) a 5 (Q3, segunda). */
export const CHANCES_POR_SESSAO = 2;
export const PASSOS_DA_CLASSIFICACAO = SESSOES_DA_CLASSIFICACAO.length * CHANCES_POR_SESSAO;

/** Os jogos de macio novo para a classificação inteira. */
export const JOGOS_DA_CLASSIFICACAO = 4;

/** As luzes apagam entre 0,2 e 3 s depois de acenderem as 5 (uma por segundo), em ms. */
export function esperaDasLuzes(sortear: () => number = Math.random) {
  return 5000 + 200 + Math.round(sortear() * 2800);
}

/** Créditos por largar na frente do rival do dia. */
export const BONUS_DO_RIVAL_DO_DIA = 10;

/** Segundos para escolher antes de cada chance (depois, a equipe decide). */
export const TEMPO_PARA_DECIDIR = 10;

export const decisaoDaClassificacaoSchema = z.object({
  /** Sair para a volta rápida ou ficar nos boxes. */
  sair: z.boolean(),
  /** Pneu novo gasta um jogo; o usado é mais lento e não gasta nada. */
  pneu: z.enum(['novo', 'usado']),
  /** O carro em que você cola na reta (null: volta sozinho). */
  vacuo: z.number().int().nullable(),
});

export type DecisaoDaClassificacao = z.infer<typeof decisaoDaClassificacaoSchema>;

/** O que você faz na volta (null: a equipe faz por você, sem brilho). */
export const acaoNaVoltaSchema = z.object({
  /** Onde soltou a bateria, em fração da volta. */
  bateria: z.number().min(0).max(1).nullable(),
  /** O quanto errou a freada: 0 é o ponto certo, negativo é cedo, positivo é tarde. */
  freada: z.number().min(-1).max(1).nullable(),
});

export type AcaoNaVolta = z.infer<typeof acaoNaVoltaSchema>;

/** O que estragou a segunda chance. */
export const ESTRAGOS_DA_SESSAO = ['chuva', 'vermelha'] as const;

export const tempoNaSessaoSchema = z.object({
  carro: z.number().int(),
  /** A melhor volta da sessão, em segundos (null: ainda sem tempo). */
  tempo: z.number().nullable(),
  /** A volta desta chance (null: ficou nos boxes). */
  volta: z.number().nullable(),
  /** A volta desta chance não valeu: limite de pista, ou o carro da frente errou. */
  anulada: z.boolean(),
  decisao: decisaoDaClassificacaoSchema,
  /** Escolhida por quem joga (false = a equipe decidiu). */
  escolhida: z.boolean(),
  /** Os jogos de pneu novo que sobram. */
  jogos: z.number().int(),
});

export type TempoNaSessao = z.infer<typeof tempoNaSessaoSchema>;

export const resultadoDaSessaoSchema = z.object({
  sessao: z.enum(SESSOES_DA_CLASSIFICACAO),
  /** A primeira ou a segunda chance da sessão. */
  chance: z.number().int().min(1).max(CHANCES_POR_SESSAO),
  /** A tabela da sessão, do mais rápido ao mais lento (sem tempo no fim). */
  tempos: z.array(tempoNaSessaoSchema),
  /** Quem ficou de fora (só depois da segunda chance). */
  eliminados: z.array(z.number().int()),
  /** O que estragou esta chance (null: nada). */
  estrago: z.enum(ESTRAGOS_DA_SESSAO).nullable(),
});

export type ResultadoDaSessao = z.infer<typeof resultadoDaSessaoSchema>;

/** O que quem joga sabe antes de escolher. */
export const previaDaChanceSchema = z.object({
  /** 0 (Q1, primeira chance) a 5 (Q3, segunda). */
  passo: z.number().int(),
  /** Os seus jogos de pneu novo. */
  jogos: z.number().int(),
  /** Já tem um jogo usado para sair de novo. */
  temUsado: z.boolean(),
  /** Pode ficar nos boxes agora (na segunda chance, só com tempo marcado). */
  podeFicar: z.boolean(),
  /** A chance de a segunda parte da sessão ser estragada (0 a 1). */
  risco: z.number(),
  vacuo: z.object({
    /** Segundos que o vácuo vale nesta pista. */
    ganho: z.number(),
    /** Quem vai sair e serve para colar. */
    carros: z.array(z.number().int()),
  }),
  /** O rival do dia e o plano dele (null: já ficou de fora). */
  rival: z
    .object({
      carro: z.number().int(),
      sair: z.boolean(),
      pneu: z.enum(['novo', 'usado']),
      /** Créditos por largar na frente dele (0: só a honra). */
      bonus: z.number().int(),
    })
    .nullable(),
});

export type PreviaDaChance = z.infer<typeof previaDaChanceSchema>;

/** Segundos que cada coisa vale (positivo = mais lento). */
export const EFEITOS_DA_CLASSIFICACAO = {
  /** A pista com borracha, na segunda chance. */
  borracha: -0.25,
  usado: 0.2,
  /** Sem ninguém no volante: o que a equipe tira da bateria. */
  bateriaDaEquipe: -0.12,
  bateriaNaMelhorReta: -0.18,
  bateriaEmOutraReta: -0.1,
  freadaNoPonto: -0.08,
  /** A freada mais cedo possível. */
  freadaCedo: 0.15,
} as const;

/** Até onde a freada é perfeita e a partir de onde ela passa do limite. */
export const FREADA = { noPonto: 0.15, passou: 0.5 } as const;

const RISCOS = [0.1, 0.2, 0.35, 0.5] as const;

/** Onde soltar a bateria e onde frear, em fração do tempo da volta. */
export interface PontosDaVolta {
  /** O começo e o fim da maior reta (pode passar da linha: fim menor que começo). */
  reta: readonly [number, number];
  freada: number;
}

const naRetaDoMapa = 0.82;

export function pontosDaVolta(circuito: string): PontosDaVolta {
  const mapa = mapaDaVolta(circuito);
  if (!mapa) return { reta: [0.6, 0.72], freada: 0.72 };
  const { ritmo, freio } = mapa;
  // A maior reta de dentro da volta (a da linha de chegada fica cortada ao meio).
  let melhor: [number, number] = [0, 0];
  let comeco = -1;
  const cabe = (ponto: number) => ponto >= PONTOS_DO_MAPA * 0.05 && ponto <= PONTOS_DO_MAPA * 0.9;
  for (let i = 0; i <= PONTOS_DO_MAPA; i += 1) {
    const rapido = i < PONTOS_DO_MAPA && (ritmo[i] ?? 0) >= naRetaDoMapa && !freio[i];
    if (rapido && comeco < 0) comeco = i;
    if (!rapido && comeco >= 0) {
      // Colada na linha não dá tempo de apertar.
      if (cabe(comeco) && i - comeco > melhor[1] - melhor[0]) melhor = [comeco, i];
      comeco = -1;
    }
  }
  // A freada mais forte, longe do começo e do fim da volta (dá tempo de se preparar), e
  // longe da maior reta: o botão é um só, e o aviso da freada taparia a hora da bateria.
  const tapaABateria = (ponto: number) =>
    ponto >= melhor[0] && ponto < melhor[1] + PONTOS_DO_MAPA * 0.11;
  let freada = 0.5;
  let maior = 0;
  for (let i = Math.round(PONTOS_DO_MAPA * 0.12); i < PONTOS_DO_MAPA * 0.88; i += 1) {
    if (!freio[i] || freio[i - 1] || tapaABateria(i)) continue;
    let fim = i;
    while (fim < i + 24 && (ritmo[fim + 1] ?? 1) <= (ritmo[fim] ?? 0)) fim += 1;
    const queda = (ritmo[i] ?? 0) - (ritmo[fim] ?? 0);
    if (queda > maior) {
      maior = queda;
      freada = i / PONTOS_DO_MAPA;
    }
  }
  return { reta: [melhor[0] / PONTOS_DO_MAPA, melhor[1] / PONTOS_DO_MAPA], freada };
}

/** O que a bateria rende solta neste ponto da volta. */
export function efeitoDaBateria(circuito: string, onde: number | null) {
  const { bateriaDaEquipe, bateriaNaMelhorReta, bateriaEmOutraReta } = EFEITOS_DA_CLASSIFICACAO;
  if (onde === null) return bateriaDaEquipe;
  const { reta } = pontosDaVolta(circuito);
  // Na maior reta, quanto mais cedo melhor: solta no fim dela, a carga não acaba a tempo.
  if (onde >= reta[0] - 0.01 && onde <= reta[1]) {
    const sobra = Math.max(0, Math.min(1, (reta[1] - onde) / (reta[1] - reta[0])));
    return sobra >= 0.5 ? bateriaNaMelhorReta : bateriaEmOutraReta;
  }
  const ritmo = mapaDaVolta(circuito)?.ritmo[Math.floor(onde * PONTOS_DO_MAPA)] ?? 0;
  return ritmo >= naRetaDoMapa ? bateriaEmOutraReta : 0;
}

/** O que a freada rende (`anulada`: passou do ponto e saiu da pista). */
export function efeitoDaFreada(erro: number | null) {
  if (erro === null) return { tempo: 0, anulada: false };
  if (Math.abs(erro) <= FREADA.noPonto) {
    return { tempo: EFEITOS_DA_CLASSIFICACAO.freadaNoPonto, anulada: false };
  }
  if (erro > FREADA.passou) return { tempo: 0, anulada: true };
  if (erro > 0) return { tempo: 0, anulada: false };
  const cedo = (-erro - FREADA.noPonto) / (1 - FREADA.noPonto);
  return { tempo: cedo * EFEITOS_DA_CLASSIFICACAO.freadaCedo, anulada: false };
}

/** Quanto o vácuo vale na pista: muito em Monza, quase nada em Mônaco. */
export function ganhoDoVacuo(circuito: string) {
  const mapa = mapaDaVolta(circuito);
  if (!mapa) return 0.1;
  const naReta = mapa.ritmo.filter((ritmo) => ritmo >= naRetaDoMapa).length / PONTOS_DO_MAPA;
  return Math.round(Math.max(0.02, Math.min(0.3, (naReta - 0.2) * 0.8)) * 100) / 100;
}

interface NaVolta {
  decisao: DecisaoDaClassificacao;
  escolhida: boolean;
  acao: AcaoNaVolta | null;
}

/** A chance que acabou de correr: ainda aceita a ação de quem está na volta. */
interface ChanceAberta {
  passo: number;
  naVolta: Map<number, NaVolta>;
  /** A melhor volta de cada um antes desta chance. */
  antes: ReadonlyMap<number, number>;
  disputa: readonly number[];
}

export class Classificacao {
  /** O resultado de cada chance que já correu. */
  readonly sessoes: ResultadoDaSessao[] = [];
  private readonly motor: CorridaAoVivo;
  private readonly jogos: number[];
  private aberta: ChanceAberta | null = null;

  constructor(private readonly pedido: PedidoDaCorridaAoVivo) {
    this.motor = new CorridaAoVivo({ ...pedido, grid: undefined, luzes: undefined });
    this.jogos = pedido.carros.map(() => JOGOS_DA_CLASSIFICACAO);
  }

  /** O próximo passo (6: acabou). */
  get passo() {
    return this.sessoes.length;
  }

  get terminou() {
    return this.passo >= PASSOS_DA_CLASSIFICACAO;
  }

  /** Quem ainda está na disputa (os que podem correr a próxima chance). */
  get naDisputa(): readonly number[] {
    const ultima = this.sessoes.at(-1);
    if (!ultima) return this.pedido.carros.map((_, indice) => indice);
    const fora = new Set(ultima.eliminados);
    return ultima.tempos.map((item) => item.carro).filter((carro) => !fora.has(carro));
  }

  /** O carro da equipe (sem ninguém jogando) de ritmo mais perto do seu. */
  rivalDe(indice: number): number | null {
    const jogadores = new Set(this.pedido.jogadores ?? [indice]);
    const meu = this.motor.ritmoNaLargada(indice);
    const distancia = (outro: number) => Math.abs(this.motor.ritmoNaLargada(outro) - meu);
    return (
      this.pedido.carros
        .map((_, outro) => outro)
        .filter((outro) => outro !== indice && !jogadores.has(outro))
        .sort((a, b) => distancia(a) - distancia(b) || a - b)[0] ?? null
    );
  }

  private sorte(passo: number, carro: number, canal: number) {
    return sorteDaSemente(this.pedido.semente, 1000 + passo, carro, canal);
  }

  /** A chance de chuva ou vermelha na segunda parte desta sessão. */
  private risco(sessao: number) {
    return RISCOS[Math.floor(this.sorte(sessao * CHANCES_POR_SESSAO, 0, 8)() * RISCOS.length)] ?? 0;
  }

  private estrago(passo: number) {
    if (passo % CHANCES_POR_SESSAO === 0) return null;
    const sorte = this.sorte(passo, 0, 9);
    if (sorte() >= this.risco(Math.floor(passo / CHANCES_POR_SESSAO))) return null;
    return sorte() < 0.5 ? ('chuva' as const) : ('vermelha' as const);
  }

  /** A melhor volta de cada um na sessão da vez, antes da próxima chance. */
  private marcados(): ReadonlyMap<number, number> {
    const ultima = this.sessoes.at(-1);
    if (!ultima || this.passo % CHANCES_POR_SESSAO === 0) return new Map();
    return new Map(
      ultima.tempos.flatMap(({ carro, tempo }) =>
        tempo === null ? [] : [[carro, tempo] as const],
      ),
    );
  }

  /** O que a equipe escolhe sozinha (os outros carros e quem não escolheu a tempo). */
  decisaoAutomatica(indice: number): DecisaoDaClassificacao {
    const { passo } = this;
    const sessao = Math.floor(passo / CHANCES_POR_SESSAO);
    const segunda = passo % CHANCES_POR_SESSAO === 1;
    const sorte = this.sorte(passo, indice, 13)();
    const jogos = this.jogos[indice] ?? 0;
    const sozinho = { vacuo: null };
    const ficar = { sair: false, pneu: 'usado' as const, ...sozinho };
    if (!segunda) {
      // Quase todos marcam um tempo cedo; com pouco risco, alguns esperam a borracha.
      if (sorte < 0.15 && this.risco(sessao) <= 0.2) return ficar;
      return { sair: true, pneu: jogos > 0 ? 'novo' : 'usado', ...sozinho };
    }
    const tempos = this.sessoes.at(-1)?.tempos ?? [];
    const lugar = tempos.findIndex((item) => item.carro === indice) + 1;
    const semTempo = (tempos[lugar - 1]?.tempo ?? null) === null;
    // Guarda um jogo para cada sessão que ainda falta.
    const pneu = jogos > 2 - sessao ? ('novo' as const) : ('usado' as const);
    if (semTempo) return { sair: true, pneu: jogos > 0 ? 'novo' : 'usado', ...sozinho };
    const passam = PASSAM_DA_SESSAO[sessao] ?? tempos.length;
    const apertado = sessao === 2 ? sorte < 0.6 : lugar > passam - 3;
    return apertado ? { sair: true, pneu, ...sozinho } : ficar;
  }

  /** O que dá para fazer de verdade: jogo que acabou vira usado, e sem tempo tem de sair. */
  private conferir(indice: number, pedida: DecisaoDaClassificacao): DecisaoDaClassificacao {
    const jogos = this.jogos[indice] ?? 0;
    const segunda = this.passo % CHANCES_POR_SESSAO === 1;
    const sair = pedida.sair || (segunda && !this.marcados().has(indice));
    const novo = jogos > 0 && (pedida.pneu === 'novo' || jogos === JOGOS_DA_CLASSIFICACAO);
    const { vacuo } = pedida;
    return {
      sair,
      pneu: novo ? 'novo' : 'usado',
      vacuo: sair && vacuo !== null && this.paraColar(indice).includes(vacuo) ? vacuo : null,
    };
  }

  /** Os carros da equipe que saem nesta chance, os de ritmo mais perto primeiro. */
  private paraColar(indice: number) {
    const jogadores = new Set(this.pedido.jogadores ?? [indice]);
    const meu = this.motor.ritmoNaLargada(indice);
    const distancia = (outro: number) => Math.abs(this.motor.ritmoNaLargada(outro) - meu);
    return this.naDisputa
      .filter(
        (outro) => outro !== indice && !jogadores.has(outro) && this.decisaoAutomatica(outro).sair,
      )
      .sort((a, b) => distancia(a) - distancia(b) || a - b)
      .slice(0, 3);
  }

  /** O que este carro sabe antes da próxima chance (null: acabou, ou ele está fora). */
  previa(
    indice: number,
    { rival = this.rivalDe(indice), bonus = 0 }: { rival?: number | null; bonus?: number } = {},
  ): PreviaDaChance | null {
    if (this.terminou || !this.naDisputa.includes(indice)) return null;
    const { passo } = this;
    const jogos = this.jogos[indice] ?? 0;
    const plano =
      rival !== null && this.naDisputa.includes(rival) ? this.decisaoAutomatica(rival) : null;
    return {
      passo,
      jogos,
      temUsado: jogos < JOGOS_DA_CLASSIFICACAO,
      podeFicar: passo % CHANCES_POR_SESSAO === 0 || this.marcados().has(indice),
      risco: this.risco(Math.floor(passo / CHANCES_POR_SESSAO)),
      vacuo: { ganho: ganhoDoVacuo(this.pedido.circuito.id), carros: this.paraColar(indice) },
      rival:
        plano && rival !== null
          ? { carro: rival, sair: plano.sair, pneu: plano.pneu, bonus }
          : null,
    };
  }

  /** Corre a próxima chance com as escolhas de quem joga, pelo índice do carro. */
  proximaSessao(
    decisoes: ReadonlyMap<number, DecisaoDaClassificacao> = new Map(),
  ): ResultadoDaSessao {
    if (this.terminou) return this.sessoes.at(-1) as ResultadoDaSessao;
    const { passo } = this;
    const disputa = [...this.naDisputa];
    const antes = this.marcados();
    const naVolta = new Map<number, NaVolta>(
      disputa.map((indice) => {
        const pedida = decisoes.get(indice);
        const decisao = this.conferir(indice, pedida ?? this.decisaoAutomatica(indice));
        return [indice, { decisao, escolhida: Boolean(pedida), acao: null }];
      }),
    );
    for (const [indice, { decisao }] of naVolta) {
      if (decisao.sair && decisao.pneu === 'novo')
        this.jogos[indice] = (this.jogos[indice] ?? 1) - 1;
    }
    this.aberta = { passo, naVolta, antes, disputa };
    const resultado = this.resultado(this.aberta);
    this.sessoes.push(resultado);
    return resultado;
  }

  /**
   * O que quem joga fez na volta que está correndo: uma vez por chance. Devolve o
   * resultado refeito, ou null se já não vale (ficou no box, ou a chance passou).
   */
  agir(indice: number, acao: AcaoNaVolta): ResultadoDaSessao | null {
    const minha = this.aberta?.naVolta.get(indice);
    if (!this.aberta || !minha?.decisao.sair || minha.acao) return null;
    minha.acao = acao;
    const resultado = this.resultado(this.aberta);
    this.sessoes[this.sessoes.length - 1] = resultado;
    return resultado;
  }

  /** A volta de um carro nesta chance, sem olhar o carro da frente. */
  private voltaDe(passo: number, indice: number, { decisao, acao, escolhida }: NaVolta) {
    const { circuito, jogadores } = this.pedido;
    const sorte = this.sorte(passo, indice, 10);
    const variacao = (sorte() + sorte() + sorte() - 1.5) * 2 * 0.12;
    const jogando = escolhida || (jogadores?.includes(indice) ?? false);
    let tempo =
      circuito.tempoDaVolta * 0.985 + (70 - this.motor.ritmoNaLargada(indice)) * 0.09 + variacao;
    if (passo % CHANCES_POR_SESSAO === 1) tempo += EFEITOS_DA_CLASSIFICACAO.borracha;
    if (decisao.pneu === 'usado') tempo += EFEITOS_DA_CLASSIFICACAO.usado;
    let anulada: boolean;
    if (jogando) {
      const freada = efeitoDaFreada(acao?.freada ?? null);
      // No kart não há bateria para soltar: vale o mesmo que sem ninguém no volante.
      const bateria = semEletrico(this.pedido.carros[indice]?.veiculo)
        ? null
        : (acao?.bateria ?? null);
      tempo += efeitoDaBateria(circuito.id, bateria) + freada.tempo;
      anulada = freada.anulada;
    } else {
      // Os outros pilotos: bateria e freada pela sorte; quem erra mais perde mais voltas.
      const { consistencia } = this.motor.notasDoPiloto(indice);
      tempo -= 0.04 + this.sorte(passo, indice, 14)() * 0.16;
      // O Quali Ace foge menos do traçado na volta rápida.
      const precisao = this.pedido.carros[indice]?.modificadores?.vezes.desvioNoPico ?? 1;
      const chance = 0.07 * (1.6 - (1.2 * consistencia) / 100) * precisao;
      anulada = this.sorte(passo, indice, 11)() < chance;
    }
    return { tempo, anulada };
  }

  private resultado({ passo, naVolta, antes, disputa }: ChanceAberta): ResultadoDaSessao {
    const numero = Math.floor(passo / CHANCES_POR_SESSAO);
    const segunda = passo % CHANCES_POR_SESSAO === 1;
    const estrago = this.estrago(passo);
    const vacuo = ganhoDoVacuo(this.pedido.circuito.id);
    const tempos: TempoNaSessao[] = disputa.map((indice) => {
      const minha = naVolta.get(indice) as NaVolta;
      const { decisao, escolhida } = minha;
      const antesDela = antes.get(indice) ?? null;
      const base = { carro: indice, decisao, escolhida, jogos: this.jogos[indice] ?? 0 };
      if (!decisao.sair) return { ...base, tempo: antesDela, volta: null, anulada: false };
      const { tempo, anulada: minhaAnulada } = this.voltaDe(passo, indice, minha);
      const daFrente = decisao.vacuo === null ? undefined : naVolta.get(decisao.vacuo);
      // Colado em quem erra, você perde a volta junto.
      const caiuJunto =
        daFrente !== undefined && this.voltaDe(passo, decisao.vacuo as number, daFrente).anulada;
      const anulada = minhaAnulada || caiuJunto;
      const volta =
        Math.round((tempo - (daFrente ? vacuo : 0) + (estrago === 'chuva' ? 3 : 0)) * 1000) / 1000;
      const vale = !anulada && estrago !== 'vermelha';
      const melhor = vale ? Math.min(volta, antesDela ?? Infinity) : antesDela;
      return { ...base, tempo: melhor, volta, anulada };
    });
    const ritmo = (carro: number) => this.motor.ritmoNaLargada(carro);
    tempos.sort(
      (a, b) =>
        (a.tempo ?? Infinity) - (b.tempo ?? Infinity) ||
        ritmo(b.carro) - ritmo(a.carro) ||
        a.carro - b.carro,
    );
    const passam = Math.min(tempos.length, PASSAM_DA_SESSAO[numero] ?? tempos.length);
    return {
      sessao: SESSOES_DA_CLASSIFICACAO[numero] ?? 'Q3',
      chance: segunda ? 2 : 1,
      tempos,
      eliminados: segunda ? tempos.slice(passam).map((item) => item.carro) : [],
      estrago,
    };
  }

  /** Corre o que falta no automático. */
  terminar() {
    while (!this.terminou) this.proximaSessao();
    return this.sessoes;
  }

  /** O grid: a ordem do Q3, depois quem caiu no Q2 e no Q1. */
  grid(): number[] {
    this.terminar();
    const fora = this.sessoes.map((item) => item.eliminados).reverse();
    return [...this.naDisputa, ...fora.flat()];
  }

  /** Os jogos novos que sobraram, pelo índice do carro (valem no pneu da largada). */
  jogosGuardados(): number[] {
    this.terminar();
    return [...this.jogos];
  }
}
