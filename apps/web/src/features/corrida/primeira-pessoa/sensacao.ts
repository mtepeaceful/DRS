// A sensação de velocidade da câmera: o campo de visão abre acima de 300 km/h e com o Overtake,
// e treme de leve na freada forte. Conta pura: quem move a câmera é o motor.

export interface CarroDaCamera {
  kmh: number;
  /** Força para a frente (g; freando é negativa). */
  gLong: number;
  overtake: boolean;
}
export interface Sensacao {
  /** Graus a mais no campo de visão. */
  fov: number;
  /** De 0 a 1: a força da freada que a câmera sente. */
  freada: number;
}

const FOV_NO_TOPO = 3;
const FOV_NO_OVERTAKE = 2.2;
/** A partir daqui (g) a freada treme; a cheia, a esta força. */
const TREME_DE = 2;
const TREME_ATE = 5;

const parte = (x: number, a: number, b: number) => Math.max(0, Math.min(1, (x - a) / (b - a)));

export function sentir(antes: Sensacao, carro: CarroDaCamera, dt: number, ritmo = 1): Sensacao {
  if (dt <= 0) return antes;
  const calma = 1 / Math.sqrt(Math.max(1, ritmo));
  const alvo = FOV_NO_TOPO * parte(carro.kmh, 300, 345) + (carro.overtake ? FOV_NO_OVERTAKE : 0);
  const freando = carro.kmh > 60 ? parte(-carro.gLong, TREME_DE, TREME_ATE) : 0;
  return {
    fov: antes.fov + (alvo - antes.fov) * (1 - Math.exp(-dt * 2.6 * calma)),
    freada: antes.freada + (freando - antes.freada) * (1 - Math.exp(-dt * 9 * calma)),
  };
}

/** O balanço de agora (de −1 a 1 em cada eixo), sem se repetir a olho nu. */
export const tremida = (t: number): readonly [number, number] => [
  0.6 * Math.sin(t * 97) + 0.4 * Math.sin(t * 61 + 1.3),
  0.6 * Math.sin(t * 83 + 0.7) + 0.4 * Math.sin(t * 131),
];
