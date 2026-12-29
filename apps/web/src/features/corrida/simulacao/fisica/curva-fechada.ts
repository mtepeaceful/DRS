/**
 * Os ajustes das curvas fechadas (grampos e chicanes lentas), num lugar só. Nada daqui vale
 * nas curvas médias e rápidas nem nas retas: tudo entra aos poucos a partir do limiar.
 */

/** Curvatura (1/m) em que a curva começa a ser fechada (raio de 60 m) e em que é grampo de vez (20 m). */
export const HAIRPIN_CURVATURE_THRESHOLD = 1 / 60;
export const HAIRPIN_CURVATURE_FULL = 1 / 20;

/** Quanto o pneu aguenta de lado no grampo de vez (g): devagar a asa quase não ajuda. */
export const HAIRPIN_LATERAL_G = 2.3;
/** Menor que 1, a velocidade já cai bastante logo depois do limiar. */
export const HAIRPIN_SPEED_CURVE = 0.5;
/** O carro já está na velocidade da curva tantos metros antes dela. */
export const HAIRPIN_BRAKING_MARGIN = 6;
/** Quanto some, na curva fechada, da pressa de quem está atrás do lugar dele (0 a 1). */
export const HAIRPIN_RUSH_CUT = 0.3;

/** Até onde o traçado é refeito antes e depois da curva fechada (m). */
export const RACING_LINE_REACH = 70;

/** Quanto a linha ideal puxa, na curva fechada, quem está atacando ou defendendo (0 a 1). */
export const HAIRPIN_LINE_PULL = 0.6;

/** De lado, na curva fechada, o carro anda no máximo isto (m/s) e com esta aceleração (m/s²). */
export const MAX_LATERAL_SPEED = 1.5;
export const MAX_LATERAL_ACCEL = 3;
/** O bico vira no máximo isto (rad/s) na tela. */
export const MAX_YAW_RATE = 1.5;

/** O ângulo da escorregada mais forte na saída (rad). */
export const SLIP_INTENSITY = 0.13;
/** Por quantos metros depois do ápice a traseira ainda pode escapar. */
export const SLIP_EXIT_REACH = 55;
/** Quanto da tração se perde na escorregada mais forte. */
export const SLIP_TRACTION_LOSS = 0.22;
/** O slipRatio que a escorregada mais forte soma. */
export const SLIP_RATIO = 0.4;
/** A partir de quanto da escorregada mais forte (0 a 1) sai o evento SLIDE, e quando ele rearma. */
export const SLIDE_STARTS = 0.5;
export const SLIDE_ENDS = 0.2;
/** A mola da traseira: rapidez (rad/s) para escapar e para voltar. */
const SLIP_ESCAPA = 9;
const SLIP_VOLTA = 5;

const entre01 = (x: number) => Math.min(1, Math.max(0, x));

/** O quanto a curva é fechada: 0 até o limiar, 1 no grampo. */
export const quantoFechada = (curvatura: number) =>
  entre01(
    (Math.abs(curvatura) - HAIRPIN_CURVATURE_THRESHOLD) /
      (HAIRPIN_CURVATURE_FULL - HAIRPIN_CURVATURE_THRESHOLD),
  );

/** O máximo de lado (g) numa curva: `normal` até o limiar e cada vez menos na fechada. */
export const gDaCurva = (curvatura: number, normal: number) =>
  normal - (normal - HAIRPIN_LATERAL_G) * quantoFechada(curvatura) ** HAIRPIN_SPEED_CURVE;

/**
 * Onde a traseira pode escapar em cada trecho: 0 até o ápice, o máximo logo depois dele e
 * de volta a 0 em `SLIP_EXIT_REACH`. O sinal é o lado da curva (+ = esquerda).
 */
export function saidaDasFechadas(curvatura: Float64Array, passo: number) {
  const N = curvatura.length;
  const saida = new Float64Array(N);
  const em = (i: number) => curvatura[((i % N) + N) % N] ?? 0;
  const alcance = Math.round(SLIP_EXIT_REACH / passo);
  const perto = Math.round(12 / passo);
  for (let i = 0; i < N; i += 1) {
    const aqui = Math.abs(em(i));
    const quanto = quantoFechada(aqui);
    if (!quanto) continue;
    let apice = true;
    for (let j = -perto; j <= perto && apice; j += 1)
      if (j) apice = j < 0 ? aqui > Math.abs(em(i + j)) : aqui >= Math.abs(em(i + j));
    if (!apice) continue;
    // Fechada só um pouco já solta um pouco a traseira; o grampo solta tudo.
    const forca = Math.sign(em(i)) * Math.sqrt(quanto);
    for (let j = 0; j <= alcance; j += 1) {
      // A curva seguinte manda assim que começa a virar para o outro lado.
      if (j && em(i + j) * forca < 0 && quantoFechada(em(i + j)) > 0) break;
      const x = j / alcance;
      const sobe = entre01(x / 0.15);
      const desce = 1 - entre01((x - 0.35) / 0.65);
      const k = (i + j) % N;
      const valor = forca * sobe * desce * desce * (3 - 2 * desce);
      if (Math.abs(valor) > Math.abs(saida[k] ?? 0)) saida[k] = valor;
    }
  }
  return saida;
}

/** O rumo da tela um quadro depois, sem virar mais depressa que `MAX_YAW_RATE`. */
export function limitarGuinada(antes: number, rumo: number, dt: number) {
  const maximo = MAX_YAW_RATE * dt;
  return antes + Math.max(-maximo, Math.min(maximo, rumo - antes));
}

export interface Escorregada {
  /** Da frente do carro para onde ele anda (rad, + = bico para a esquerda). */
  slipAngle: number;
  /** Rapidez do ângulo (rad/s). */
  velocidade: number;
  /** Já avisou o SLIDE desta escorregada. */
  avisou: boolean;
}

export interface CargaNaSaida {
  /** saidaDasFechadas no lugar do carro. */
  saida: number;
  throttle: number;
  /** De 0 a 1 (passa de 1 com o pneu no fim). */
  desgaste: number;
  ataque: boolean;
  molhado: boolean;
  /** Metros longe do traçado ideal. */
  foraDaLinha: number;
  /** O jeito do piloto nesta curva e nesta volta (0 a 1). */
  sorte: number;
}

/** Quanto a traseira quer escapar (−1 a 1): só com o pé no fundo na saída da curva fechada. */
export function vontadeDeEscapar(c: CargaNaSaida) {
  const pe = entre01((c.throttle - 0.35) / 0.5);
  const risco =
    0.26 +
    0.4 * Math.min(1.1, Math.max(0, c.desgaste)) +
    (c.ataque ? 0.28 : 0) +
    (c.molhado ? 0.2 : 0) +
    0.25 * entre01(c.foraDaLinha / 2.5) +
    0.3 * (c.sorte - 0.5);
  return c.saida * pe * entre01(risco);
}

/** Um passo da traseira: escapa depressa e volta suave, sem balançar. */
export function escaparTraseira(e: Escorregada, vontade: number, dt: number) {
  const alvo = vontade * SLIP_INTENSITY;
  const w = Math.abs(alvo) > Math.abs(e.slipAngle) ? SLIP_ESCAPA : SLIP_VOLTA;
  e.velocidade += (w * w * (alvo - e.slipAngle) - 2 * w * e.velocidade) * dt;
  e.slipAngle += e.velocidade * dt;
}
