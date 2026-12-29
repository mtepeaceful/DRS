import type { EventoDaSimulacao, TipoDeEvento } from '../contrato/eventos';
import type { CarroNaSimulacao } from '../contrato/snapshot';

/**
 * A saída de dados da corrida para quem quiser ouvir (o áudio, por exemplo). Aqui não
 * toca som nenhum: só saem os números do carro da câmera, a cada quadro, e os eventos,
 * na hora em que aparecem na tela.
 */
export interface TelemetriaDoFoco {
  /** O relógio da corrida (s) e quantas vezes ele anda mais rápido que o de verdade (0 = pausado). */
  t: number;
  ritmo: number;
  carro: number;
  rpm: number;
  gear: number;
  speedKmh: number;
  /** De 0 a 1. */
  throttle: number;
  brake: number;
  /** De −1 (roda travada) a 1 (roda girando em falso). */
  slipRatio: number;
  /** A traseira escapando na saída da curva fechada (rad, + = bico para a esquerda). */
  slipAngle: number;
  ersActive: boolean;
  /** Do carro até a câmera (m). */
  distancia: number;
}

/** O evento com a distância até a câmera no instante em que aparece. */
export type EventoNoBarramento<T extends TipoDeEvento = TipoDeEvento> = EventoDaSimulacao<T> & {
  /** Do evento até a câmera (m). */
  distancia: number;
  /** É do carro da câmera. */
  doFoco: boolean;
};

export interface Ponto {
  x: number;
  y: number;
  z: number;
}

type Ouvinte<T> = (valor: T) => void;

export class BarramentoDaCorrida {
  private readonly continuos = new Set<Ouvinte<Readonly<TelemetriaDoFoco>>>();
  private readonly discretos = new Map<TipoDeEvento, Set<Ouvinte<EventoNoBarramento>>>();
  private camera: Ponto | null = null;
  private foco = 0;
  private lugarDoFoco: Ponto | null = null;
  /** O último quadro publicado (para quem prefere perguntar a ser avisado). */
  ultimo: Readonly<TelemetriaDoFoco> | null = null;

  /** `lugarEm`: metros na volta e do meio da pista → o ponto no mundo (m). */
  constructor(private readonly lugarEm: (s: number, lateralOffset: number) => Ponto) {}

  /** Ouve a telemetria do carro da câmera, a cada quadro. Devolve como parar. */
  aoQuadro(ouvinte: Ouvinte<Readonly<TelemetriaDoFoco>>) {
    this.continuos.add(ouvinte);
    return () => void this.continuos.delete(ouvinte);
  }

  /** Ouve um tipo de evento. Devolve como parar. */
  ouvir<T extends TipoDeEvento>(tipo: T, ouvinte: Ouvinte<EventoNoBarramento<T>>) {
    let lista = this.discretos.get(tipo);
    if (!lista) this.discretos.set(tipo, (lista = new Set()));
    const guardado = ouvinte as unknown as Ouvinte<EventoNoBarramento>;
    lista.add(guardado);
    return () => void lista.delete(guardado);
  }

  /** Onde está a câmera (m, no mundo do 3D). Sem ela (no 2D), vale o carro em foco. */
  porCamera(ponto: Ponto | null) {
    this.camera = ponto;
  }

  publicarQuadro(carro: number, dados: CarroNaSimulacao, t: number, ritmo: number) {
    this.foco = carro;
    this.lugarDoFoco = this.lugarEm(dados.s, dados.lateralOffset);
    const quadro: TelemetriaDoFoco = {
      t,
      ritmo,
      carro,
      rpm: dados.rpm,
      gear: dados.gear,
      speedKmh: dados.speed,
      throttle: dados.throttle,
      brake: dados.brake,
      slipRatio: dados.slipRatio,
      slipAngle: dados.slipAngle,
      ersActive: dados.ersAtivo,
      distancia: this.ateACamera(this.lugarDoFoco),
    };
    this.ultimo = quadro;
    for (const ouvinte of this.continuos) ouvinte(quadro);
  }

  publicarEvento(evento: EventoDaSimulacao) {
    const lista = this.discretos.get(evento.tipo);
    if (!lista?.size) return;
    const pronto: EventoNoBarramento = {
      ...evento,
      distancia: this.ateACamera(this.lugarEm(evento.s, evento.lateralOffset)),
      doFoco: evento.carro === this.foco,
    };
    for (const ouvinte of lista) ouvinte(pronto);
  }

  private ateACamera(ponto: Ponto) {
    const camera = this.camera ?? this.lugarDoFoco;
    return camera ? Math.hypot(ponto.x - camera.x, ponto.y - camera.y, ponto.z - camera.z) : 0;
  }
}
