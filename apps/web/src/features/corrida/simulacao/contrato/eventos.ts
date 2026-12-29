import type { BandeiraDaCorrida, Clima } from '@drs/contracts';

/** O que acontece num instante (e não a cada passo): vai do worker para a tela em mensagem própria. */
export const TIPOS_DE_EVENTO = [
  'OVERTAKE',
  'LOCKUP',
  'SLIDE',
  'PIT_IN',
  'PIT_OUT',
  'ERS_TOGGLE',
  'KERB_HIT',
  'GEAR_SHIFT',
  'CRASH',
  'BREAKDOWN',
  'FLAG',
  'RAIN',
] as const;

export type TipoDeEvento = (typeof TIPOS_DE_EVENTO)[number];

interface Base {
  /** O relógio da corrida (s) em que aconteceu. */
  t: number;
  carro: number;
  /** Onde: metros na volta e metros do meio da pista (+ = esquerda de quem dirige). */
  s: number;
  lateralOffset: number;
  /** De 0 a 1: o quanto foi forte. */
  intensidade: number;
}

/** O que cada tipo leva a mais. */
interface Extras {
  /** Quem foi ultrapassado. */
  OVERTAKE: { alvo: number };
  /** Quanto tempo a travada dura (s de corrida). */
  LOCKUP: { dura: number };
  /** `rodada`: girou de vez; senão, saiu largo ou a traseira escapou um pouco na saída da curva. */
  SLIDE: { dura: number; rodada: boolean };
  PIT_IN: object;
  PIT_OUT: object;
  ERS_TOGGLE: { ligado: boolean };
  /** `erro`: passou por cima da zebra errando (e não na linha normal). */
  KERB_HIT: { erro: boolean };
  GEAR_SHIFT: { de: number; para: number };
  /** `alvo`: o outro carro, quando foi um toque. */
  CRASH: { alvo: number | null };
  /** `furo`: o pneu se desfez; senão, o carro quebrou. */
  BREAKDOWN: { furo: boolean };
  /** A pista mudou de bandeira; `carro` é quem a causou (ou o líder). */
  FLAG: { bandeira: BandeiraDaCorrida };
  /** O tempo mudou: começou a chover, parou ou a pista secou. `carro` é o líder. */
  RAIN: { clima: Clima };
}

export type EventoDaSimulacao<T extends TipoDeEvento = TipoDeEvento> = {
  [K in T]: Base & { tipo: K } & Extras[K];
}[T];
