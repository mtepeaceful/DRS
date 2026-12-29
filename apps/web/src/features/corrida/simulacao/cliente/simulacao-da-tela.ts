import type { VoltaDaCorrida } from '@drs/contracts';
import type { PlanoDoPit } from '../../ao-vivo/pit-lane';
import { pistaDoCircuito } from '../../pista';
import type {
  ComandoDaTela,
  MensagemDoWorker,
  MensagemParaOWorker,
  ProvaDaSimulacao,
} from '../contrato/comandos';
import type { EventoDaSimulacao } from '../contrato/eventos';
import type { CarroNaSimulacao } from '../contrato/snapshot';
import { LacoDaSimulacao } from '../nucleo/laco';
import { BarramentoDaCorrida } from '../telemetria/barramento';
import { HISTORICO, Interpolador } from './interpolador';

/** De quanto em quanto tempo a tela conta onde está o relógio dela (ms). */
const AVISA = 100;
/** Um pulo do relógio maior que isto além das fotos (s) recomeça a simulação dali. */
const PULO = 1.5;

export interface RelogioDaTela {
  /** O relógio da corrida e até onde ele pode ir (s). */
  t: number;
  limite: number;
  /** Segundos de corrida por segundo de verdade. */
  velocidade: number;
  pausado: boolean;
}

/** Por onde as mensagens vão: um worker de verdade ou, sem ele, o mesmo laço na página. */
interface Canal {
  enviar(m: MensagemParaOWorker, transferir?: Transferable[]): void;
  /** Só na página: anda o que falta para este quadro. */
  avancar?(): void;
  fechar(): void;
}

function abrirWorker(receber: (m: MensagemDoWorker) => void, falhou: () => void): Canal | null {
  if (typeof Worker === 'undefined') return null;
  try {
    const worker = new Worker(new URL('../worker/raceSimWorker.ts', import.meta.url), {
      type: 'module',
      name: 'raceSimWorker',
    });
    worker.addEventListener('message', ({ data }: MessageEvent<MensagemDoWorker>) => receber(data));
    worker.addEventListener('error', falhou);
    return {
      enviar: (m, transferir = []) => worker.postMessage(m, transferir),
      fechar: () => worker.terminate(),
    };
  } catch {
    return null;
  }
}

function naPagina(receber: (m: MensagemDoWorker) => void): Canal {
  const livres: ArrayBuffer[] = [];
  const laco = new LacoDaSimulacao({
    bloco: (tamanho) => {
      const livre = livres.pop();
      return livre?.byteLength === tamanho * 4
        ? new Float32Array(livre)
        : new Float32Array(tamanho);
    },
    foto: (bloco) => receber({ tipo: 'SNAPSHOT', bloco: bloco.buffer as ArrayBuffer }),
    eventos: (epoca, eventos) => receber({ tipo: 'EVENTOS', epoca, eventos }),
  });
  const agora = () => performance.now();
  return {
    enviar: (m) => {
      if (m.tipo === 'DEVOLVER') livres.push(m.bloco);
      else laco.receber(m, agora());
    },
    avancar: () => laco.avancar(agora(), agora),
    fechar: () => undefined,
  };
}

/**
 * A simulação vista da tela: manda as voltas, o relógio e os comandos, e responde onde
 * cada carro está em qualquer instante. O 2D e o 3D perguntam ao mesmo objeto.
 */
export class SimulacaoDaTela {
  readonly barramento: BarramentoDaCorrida;
  private readonly interpolador: Interpolador;
  private canal: Canal;
  private enviadas: readonly VoltaDaCorrida[] = [];
  private epoca = 0;
  private comecou = false;
  private relogio: RelogioDaTela = { t: 0, limite: 0, velocidade: 1, pausado: false };
  private avisadoEm = -Infinity;
  private foco = -1;
  /** Os eventos em ordem de relógio; antes de `proximo`, já saíram no barramento. */
  private eventos: EventoDaSimulacao[] = [];
  private proximo = 0;
  private fechada = false;

  constructor(private readonly prova: ProvaDaSimulacao) {
    const tracado = pistaDoCircuito(prova.circuito)?.tracado;
    if (!tracado) throw new Error(`Sem traçado para ${prova.circuito}.`);
    const { N, PASSO, X, Z, TX, TZ } = tracado;
    this.barramento = new BarramentoDaCorrida((s, lado) => {
      const i = Math.floor(s / PASSO) % N;
      return {
        x: (X[i] ?? 0) + (TZ[i] ?? 0) * lado,
        y: 0,
        z: (Z[i] ?? 0) - (TX[i] ?? 0) * lado,
      };
    });
    this.interpolador = new Interpolador(N * PASSO, (bloco) =>
      this.canal.enviar({ tipo: 'DEVOLVER', bloco }, [bloco]),
    );
    const receber = (m: MensagemDoWorker) => this.receber(m);
    this.canal = abrirWorker(receber, () => this.voltarParaAPagina()) ?? naPagina(receber);
    this.canal.enviar({ tipo: 'INICIAR', prova });
  }

  /** O worker não abriu (navegador antigo, bloqueio): a mesma física roda na página. */
  private voltarParaAPagina() {
    if (this.fechada || this.canal.avancar) return;
    this.canal.fechar();
    this.canal = naPagina((m) => this.receber(m));
    this.canal.enviar({ tipo: 'INICIAR', prova: this.prova });
    const voltas = this.enviadas;
    this.enviadas = [];
    this.comecou = false;
    this.receberVoltas(voltas);
    const { velocidade, pausado } = this.relogio;
    this.canal.enviar({ tipo: 'SET_SIM_SPEED', velocidade });
    this.canal.enviar({ tipo: 'PAUSE', pausado });
    this.canal.enviar({ tipo: 'FOCO', carro: Math.max(0, this.foco) });
  }

  private receber(m: MensagemDoWorker) {
    if (m.tipo === 'SNAPSHOT') this.interpolador.guardar(new Float32Array(m.bloco));
    else if (m.tipo === 'EVENTOS' && m.epoca === this.epoca) this.eventos.push(...m.eventos);
  }

  /** As voltas que o motor da corrida já decidiu. Só o que mudou vai para o worker. */
  receberVoltas(voltas: readonly VoltaDaCorrida[]) {
    const { enviadas } = this;
    let de = 0;
    while (de < voltas.length && voltas[de] === enviadas[de]) de += 1;
    if (de === voltas.length && de === enviadas.length) return;
    // Uma cópia da lista: a tela acrescenta voltas na mesma.
    this.enviadas = [...voltas];
    this.canal.enviar({ tipo: 'VOLTAS', de, voltas: voltas.slice(de), total: voltas.length });
    // Mudou a largada (classificação, reação): começa de novo.
    if (de === 0) this.comecou = false;
  }

  /** Uma vez por quadro, com o relógio que a tela vai desenhar. */
  sincronizar(r: RelogioDaTela, foco: number, agora = performance.now()) {
    const antes = this.relogio;
    this.relogio = r;
    if (r.velocidade !== antes.velocidade)
      this.canal.enviar({ tipo: 'SET_SIM_SPEED', velocidade: r.velocidade });
    if (r.pausado !== antes.pausado) this.canal.enviar({ tipo: 'PAUSE', pausado: r.pausado });
    if (foco !== this.foco) {
      this.foco = foco;
      this.canal.enviar({ tipo: 'FOCO', carro: foco });
    }
    const voltou = r.t < antes.t - 0.05;
    const adiantou = r.t > Math.max(antes.t, this.interpolador.fim) + PULO * r.velocidade;
    if (!this.comecou || voltou || adiantou) this.pular(r, agora);
    else if (agora - this.avisadoEm >= AVISA || r.limite !== antes.limite) {
      this.avisadoEm = agora;
      this.canal.enviar({ tipo: 'RELOGIO', t: r.t, limite: r.limite });
    }
    this.canal.avancar?.();
    this.interpolador.esquecer(r.t);
    this.publicar(r, foco);
  }

  private pular({ t, limite }: RelogioDaTela, agora: number) {
    if (!this.enviadas.length) return;
    this.comecou = true;
    this.epoca += 1;
    this.avisadoEm = agora;
    this.interpolador.recomecar(this.epoca);
    this.eventos = [];
    this.proximo = 0;
    this.canal.enviar({ tipo: 'PULAR', t, limite, epoca: this.epoca });
  }

  private publicar({ t, velocidade, pausado }: RelogioDaTela, foco: number) {
    const dados = this.carroEm(foco, t);
    if (dados) this.barramento.publicarQuadro(foco, dados, t, pausado ? 0 : velocidade);
    for (; this.proximo < this.eventos.length; this.proximo += 1) {
      const evento = this.eventos[this.proximo];
      if (!evento || evento.t > t) break;
      this.barramento.publicarEvento(evento);
    }
    if (this.eventos.length < 2000) return;
    const velhos = this.eventos.findIndex((evento) => evento.t >= t - HISTORICO);
    const corta = Math.min(this.proximo, Math.max(0, velhos));
    this.eventos.splice(0, corta);
    this.proximo -= corta;
  }

  /** Onde o carro está em `t` (os últimos ~4 min também), ou null se ainda não se sabe. */
  carroEm(carro: number, t: number): CarroNaSimulacao | null {
    return this.interpolador.carroEm(carro, t);
  }

  /** O que aconteceu entre dois instantes (dentro dos últimos ~4 min). */
  eventosEntre(de: number, ate: number): EventoDaSimulacao[] {
    return this.eventos.filter((evento) => evento.t >= de && evento.t <= ate);
  }

  comandar(comando: ComandoDaTela) {
    this.canal.enviar(comando);
  }

  /** O minigame do box mudou a hora em que o carro sai. */
  mudarParada(carro: number, volta: number, plano: PlanoDoPit) {
    this.canal.enviar({ tipo: 'PLANO_DO_PIT', carro, volta, plano });
  }

  fechar() {
    this.fechada = true;
    this.canal.fechar();
  }
}
