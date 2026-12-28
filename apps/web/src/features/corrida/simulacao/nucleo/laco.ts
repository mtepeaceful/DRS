import type { MensagemParaOWorker } from '../contrato/comandos';
import type { EventoDaSimulacao } from '../contrato/eventos';
import { FIXED_DT, SimulacaoDaCorrida } from './simulacao';

/** Quanto a física anda na frente da tela (s de verdade): a tela sempre tem o próximo quadro. */
const FOLGA = 0.1;
/** Sem notícia do relógio da tela por mais que isto (s), a física espera (aba escondida). */
const SEM_NOTICIA = 0.4;
/** Entre duas fotos, no máximo tantos passos: em 8x a curva continua redonda. */
const PASSOS_POR_FOTO = 8;
/** O máximo de trabalho de uma vez (ms): um engasgo não vira uma fila sem fim. */
const ORCAMENTO = 24;

export interface SaidaDoLaco {
  /** Um bloco vazio do tamanho pedido (reaproveitado, quando há). */
  bloco(tamanho: number): Float32Array;
  foto(bloco: Float32Array): void;
  eventos(epoca: number, eventos: EventoDaSimulacao[]): void;
}

/**
 * Leva a simulação até onde a tela vai precisar, em passos fixos. O mesmo laço serve ao
 * worker e, sem worker, à própria página.
 */
export class LacoDaSimulacao {
  private simulacao: SimulacaoDaCorrida | null = null;
  private relogio = { t: 0, em: 0, limite: 0 };
  private velocidade = 1;
  private pausado = false;
  private epoca = 0;
  private rodando = false;

  constructor(private readonly saida: SaidaDoLaco) {}

  receber(m: MensagemParaOWorker, agora: number) {
    const { simulacao } = this;
    switch (m.tipo) {
      case 'INICIAR':
        this.simulacao = new SimulacaoDaCorrida(m.prova);
        this.rodando = false;
        break;
      case 'VOLTAS':
        simulacao?.receberVoltas(m.de, m.voltas, m.total);
        break;
      case 'RELOGIO':
        this.relogio = { t: m.t, limite: m.limite, em: agora };
        simulacao?.limitar(m.limite);
        break;
      case 'PULAR':
        this.relogio = { t: m.t, limite: m.limite, em: agora };
        this.epoca = m.epoca;
        simulacao?.limitar(m.limite);
        simulacao?.pular(m.t);
        this.rodando = Boolean(simulacao?.totalDeCarros);
        if (this.rodando) this.fotografar();
        break;
      case 'SET_SIM_SPEED':
        this.relogio = { ...this.relogio, t: this.estimar(agora), em: agora };
        this.velocidade = m.velocidade;
        break;
      case 'PAUSE':
        this.relogio = { ...this.relogio, t: this.estimar(agora), em: agora };
        this.pausado = m.pausado;
        break;
      case 'SET_ENGINE_MODE':
        simulacao?.pedirModo(m.carro, m.modo);
        break;
      case 'TOGGLE_OVERTAKE':
        simulacao?.pedirOvertake(m.carro, m.ligado);
        break;
      case 'REQUEST_PIT':
        // Quem decide a parada é o motor da corrida: ela chega nas voltas refeitas.
        break;
      case 'PLANO_DO_PIT':
        simulacao?.trocarPlanoDoPit(m.carro, m.volta, m.plano);
        break;
      case 'FOCO':
        simulacao?.focar(m.carro);
        break;
      case 'DEVOLVER':
        break;
    }
  }

  /** Onde o relógio da tela está agora, pelo último aviso. */
  private estimar(agora: number) {
    if (this.pausado) return this.relogio.t;
    const passou = Math.min(SEM_NOTICIA, (agora - this.relogio.em) / 1000);
    return this.relogio.t + Math.max(0, passou) * this.velocidade;
  }

  /** Anda até a folga à frente da tela. `medir` é o relógio do navegador, para o orçamento. */
  avancar(agora: number, medir: () => number) {
    const { simulacao } = this;
    if (!simulacao || !this.rodando) return;
    const folga = this.pausado ? 0 : FOLGA * Math.max(1, this.velocidade);
    const ate = Math.min(this.relogio.limite, this.estimar(agora) + folga);
    const comeco = medir();
    let desdeAFoto = 0;
    while (simulacao.relogio + FIXED_DT <= ate) {
      simulacao.passo();
      desdeAFoto += 1;
      if (desdeAFoto < PASSOS_POR_FOTO) continue;
      desdeAFoto = 0;
      this.fotografar();
      if (medir() - comeco > ORCAMENTO) break;
    }
    if (desdeAFoto) this.fotografar();
  }

  private fotografar() {
    const { simulacao } = this;
    if (!simulacao) return;
    const eventos = simulacao.colherEventos();
    if (eventos.length) this.saida.eventos(this.epoca, eventos);
    const bloco = this.saida.bloco(simulacao.tamanho);
    simulacao.fotografar(bloco, this.epoca);
    this.saida.foto(bloco);
  }
}
