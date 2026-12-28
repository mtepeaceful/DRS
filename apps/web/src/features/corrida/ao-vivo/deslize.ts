/**
 * A encenação dos erros de pilotagem (deslizes do motor, @drs/contracts): o
 * motor diz o que foi, onde e por quanto tempo; aqui sai o desvio de lado, o
 * giro, a fumaça e a poeira. O 2D e o 3D usam a mesma conta.
 */
import type { Deslize, TipoDeDeslize, VoltaDaCorrida } from '@drs/contracts';

export interface DeslizeNaTela {
  tipo: TipoDeDeslize;
  /** Segundos desde o começo do erro (negativo: está para acontecer) e quanto ele dura. */
  desde: number;
  dura: number;
  /** Onde começou (fração da volta): diz qual é a curva. */
  onde: number;
}

export interface Encenacao {
  /**
   * Onde o carro vai: metros além da linha branca do lado de fora da curva
   * (negativo: ainda no asfalto), e o peso disso (0 na linha ideal, 1 lá).
   */
  borda: number;
  peso: number;
  /** O carro procura o muro (e não só a borda). */
  noMuro: boolean;
  /** Rotação a mais em volta do próprio eixo (rad, + = para o lado de fora da curva). */
  giro: number;
  /** 0 a 1. */
  fumaca: number;
  poeira: number;
  faisca: number;
}

const suave = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Onde cada erro leva o carro (m além da linha branca). A zebra fica em cima dela. */
const BORDA: Readonly<Record<TipoDeDeslize, number>> = {
  zebra: -0.35,
  travada: -1.4,
  larga: 1.3,
  rodada: 2.6,
  muro: 0.4,
  batida: 9,
  parou: 4,
};
/** Quanto antes do erro o carro já começa a sair e quanto depois ele ainda volta (s). */
export const ANTES_DO_ERRO = 1.4;
export const DEPOIS_DO_ERRO = 2.4;
/** Quem quebra ou bate fica à mostra por este tempo (s), até os fiscais tirarem. */
export const CARRO_PARADO = 90;

const NADA: Encenacao = {
  borda: 0,
  peso: 0,
  noMuro: false,
  giro: 0,
  fumaca: 0,
  poeira: 0,
  faisca: 0,
};

/** O que desenhar neste instante do erro. */
export function encenar(d: DeslizeNaTela | undefined): Encenacao {
  if (!d) return NADA;
  const { desde: t, dura, tipo } = d;
  if (tipo === 'batida' || tipo === 'parou') {
    const bateu = tipo === 'batida';
    const vai = suave((t + (bateu ? 1.8 : 3)) / (bateu ? 2.6 : 5));
    return {
      borda: BORDA[tipo],
      peso: vai,
      noMuro: true,
      giro: bateu ? 0.35 * suave((t + 1.2) / 1.6) : 0,
      fumaca: bateu ? Math.max(0, 1 - Math.max(0, t) / 12) * suave((t + 1.4) / 0.4) : 0,
      poeira: bateu ? suave((t + 0.8) / 0.4) * Math.max(0, 1 - Math.max(0, t) / 3) : 0,
      faisca: bateu && t > 0.3 && t < 1 ? 1 : 0,
    };
  }
  const entra = suave((t + ANTES_DO_ERRO) / (ANTES_DO_ERRO + 0.2));
  const volta = 1 - suave((t - dura) / DEPOIS_DO_ERRO);
  const peso = Math.min(entra, volta) * (tipo === 'travada' ? 0.6 : 1);
  const durante = t >= 0 && t <= dura ? 1 : 0;
  // Fora do asfalto (roda na grama ou na brita) enquanto o carro está lá.
  const fora = BORDA[tipo] > 0.5 && peso > 0.75 ? 1 : 0;
  return {
    borda: BORDA[tipo],
    peso,
    noMuro: tipo === 'muro',
    giro:
      tipo === 'rodada'
        ? -Math.PI * 2 * suave(t / Math.max(1.5, dura * 0.7))
        : tipo === 'travada'
          ? 0.03 * durante
          : tipo === 'larga'
            ? -0.05 * Math.sin(Math.min(1, Math.max(0, t / dura)) * Math.PI)
            : 0,
    fumaca:
      tipo === 'travada'
        ? durante
        : tipo === 'rodada'
          ? suave(t / 0.3) * (1 - suave((t - dura * 0.5) / 1))
          : 0,
    poeira: fora * (t > dura + 0.8 ? 0 : 1),
    faisca: tipo === 'muro' && t >= 0 && t < 0.5 ? 1 : 0,
  };
}

const naTela = (d: Deslize, t: number): DeslizeNaTela => ({
  tipo: d.tipo,
  desde: t - d.em,
  dura: d.ate - d.em,
  onde: d.onde,
});

/** O erro que o carro está cometendo no relógio `t` (volta de agora ou o fim da anterior). */
export function deslizeNoRelogio(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  volta: number,
  t: number,
): DeslizeNaTela | undefined {
  for (const v of [volta, volta - 1, volta + 1]) {
    for (const d of voltas[v]?.carros[carro]?.deslizes ?? []) {
      if (d.tipo === 'batida' || d.tipo === 'parou') {
        if (v === volta && t >= d.em - 4) return naTela(d, t);
      } else if (t >= d.em - ANTES_DO_ERRO && t <= d.ate + DEPOIS_DO_ERRO) return naTela(d, t);
    }
  }
  return undefined;
}
