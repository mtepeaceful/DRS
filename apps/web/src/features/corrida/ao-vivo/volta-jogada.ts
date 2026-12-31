import {
  type AcaoNaVolta,
  type DecisaoDaClassificacao,
  type PreviaDaChance,
  EFEITOS_DA_CLASSIFICACAO,
  efeitoDaBateria,
  efeitoDaFreada,
  FREADA,
  type PontosDaVolta,
  pontosDaVolta,
} from '@drs/contracts';

/** Segundos de verdade entre o ponteiro da freada aparecer e chegar ao ponto certo. */
export const AVISO_DA_FREADA = 1.2;
/** Depois disto (em erro) o ponteiro some: quem não apertou, a equipe freou. */
const FIM_DO_PONTEIRO = FREADA.passou + 0.2;

/** Onde o ponteiro fica na barra, em % (do começo do aviso até sumir). */
export const lugarDoPonteiro = (erro: number) =>
  Math.max(0, Math.min(1, (erro + 1) / (FIM_DO_PONTEIRO + 1))) * 100;

/** O que já vem marcado: marcar um tempo; com tempo marcado, ficar com ele. */
export function escolhaInicial(previa: PreviaDaChance): DecisaoDaClassificacao {
  const segunda = previa.passo % 2 === 1;
  if (segunda && previa.podeFicar) return { sair: false, pneu: 'usado', vacuo: null };
  return { sair: true, pneu: previa.jogos > 0 ? 'novo' : 'usado', vacuo: null };
}

export interface Retorno {
  acao: 'bateria' | 'freada';
  nivel: 'bom' | 'neutro' | 'ruim';
  qual: 'maiorReta' | 'outraReta' | 'foraDaReta' | 'noPonto' | 'cedo' | 'tarde' | 'passou';
  /** O que mudou no tempo, em segundos (null: a volta foi anulada). */
  tempo: number | null;
}

export interface Momento {
  /** O que o botão faz agora (null: não há o que apertar). */
  botao: 'bateria' | 'freada' | null;
  /** O ponteiro da freada: −1 é o começo, 0 o ponto certo (null: fora dela). */
  ponteiro: number | null;
  /** Está na maior reta da pista? */
  naMaiorReta: boolean;
}

const NADA: Momento = { botao: null, ponteiro: null, naMaiorReta: false };

/**
 * A sua volta rápida nas suas mãos: um botão só, que solta a bateria e vira a
 * freada na curva mais forte. O ponteiro anda em tempo real em qualquer velocidade.
 */
export class VoltaJogada {
  private readonly pontos: PontosDaVolta;
  private bateria: number | null | undefined;
  private freada: number | null | undefined;
  /** A velocidade da sessão quando o ponteiro apareceu: trocar no meio não o faz pular. */
  private ritmo: number | null = null;
  private entregue = false;

  constructor(
    private readonly circuito: string,
    private readonly volta: { readonly abre: number; readonly tempo: number },
    /** O kart não tem bateria: só a freada. */
    semBateria = false,
  ) {
    this.pontos = pontosDaVolta(circuito);
    if (semBateria) this.bateria = null;
  }

  private onde(t: number) {
    return (t - this.volta.abre) / this.volta.tempo;
  }

  private erro(t: number, ritmo: number) {
    const ponto = this.volta.abre + this.pontos.freada * this.volta.tempo;
    return (t - ponto) / (AVISO_DA_FREADA * (this.ritmo ?? ritmo));
  }

  momento(t: number, ritmo: number): Momento {
    const onde = this.onde(t);
    if (onde < 0 || onde >= 1) return NADA;
    const erro = this.erro(t, ritmo);
    const { reta } = this.pontos;
    const naMaiorReta = onde >= reta[0] && onde <= (reta[0] + reta[1]) / 2;
    if (this.freada === undefined && erro >= -1) {
      this.ritmo ??= ritmo;
      if (erro <= FIM_DO_PONTEIRO) return { botao: 'freada', ponteiro: erro, naMaiorReta };
      this.freada = null;
    }
    return { botao: this.bateria === undefined ? 'bateria' : null, ponteiro: null, naMaiorReta };
  }

  apertar(t: number, ritmo: number): Retorno | null {
    const { botao, ponteiro } = this.momento(t, ritmo);
    if (botao === 'freada' && ponteiro !== null) {
      const erro = Math.max(-1, Math.min(1, ponteiro));
      this.freada = erro;
      const { tempo, anulada } = efeitoDaFreada(erro);
      if (anulada) return { acao: 'freada', nivel: 'ruim', qual: 'passou', tempo: null };
      if (tempo < 0) return { acao: 'freada', nivel: 'bom', qual: 'noPonto', tempo };
      if (erro > 0) return { acao: 'freada', nivel: 'neutro', qual: 'tarde', tempo };
      return { acao: 'freada', nivel: 'ruim', qual: 'cedo', tempo };
    }
    if (botao !== 'bateria') return null;
    const onde = Math.max(0, Math.min(1, this.onde(t)));
    this.bateria = onde;
    const rende = efeitoDaBateria(this.circuito, onde);
    // Comparado com o que a equipe faria sozinha.
    const tempo = rende - EFEITOS_DA_CLASSIFICACAO.bateriaDaEquipe;
    if (rende === EFEITOS_DA_CLASSIFICACAO.bateriaNaMelhorReta)
      return { acao: 'bateria', nivel: 'bom', qual: 'maiorReta', tempo };
    if (rende < 0) return { acao: 'bateria', nivel: 'neutro', qual: 'outraReta', tempo };
    return { acao: 'bateria', nivel: 'ruim', qual: 'foraDaReta', tempo };
  }

  /** O que mandar, uma vez só: quando não falta nada, ou quando a volta acaba (null: ainda não). */
  entregar(t: number): AcaoNaVolta | null {
    if (this.entregue) return null;
    const completa = this.bateria !== undefined && this.freada !== undefined;
    if (!completa && this.onde(t) < 0.985) return null;
    this.entregue = true;
    const acao = { bateria: this.bateria ?? null, freada: this.freada ?? null };
    return acao.bateria === null && acao.freada === null ? null : acao;
  }
}
