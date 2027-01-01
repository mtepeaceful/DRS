import { RPM_MAX, RPM_SOBE, rpmDe, rpmDoKart } from '../../primeira-pessoa/cambio';

export interface EstadoDoCambio {
  marcha: number;
  /** Segundos até poder trocar de novo. */
  espera: number;
  /** Kart: uma marcha só. */
  unica?: boolean;
}

/** Tempo entre duas trocas: subindo e reduzindo (s). */
const SOBE = 0.06;
const REDUZ = 0.09;
/** Só reduz quando a marcha de baixo entra com folga (senão sobe e desce sem parar). */
const FOLGA = 0.86;

/** Troca no máximo uma marcha por vez. Devolve a marcha de antes, ou 0 se não trocou. */
export function trocarMarcha(cambio: EstadoDoCambio, kmh: number, dt: number) {
  cambio.espera = Math.max(0, cambio.espera - dt);
  if (cambio.unica || cambio.espera > 0) return 0;
  const antes = cambio.marcha;
  if (antes < 8 && rpmDe(kmh, antes) > RPM_SOBE) {
    cambio.marcha = antes + 1;
    cambio.espera = SOBE;
  } else if (antes > 1 && rpmDe(kmh, antes - 1) < RPM_SOBE * FOLGA) {
    cambio.marcha = antes - 1;
    cambio.espera = REDUZ;
  } else return 0;
  return antes;
}

export const giroDoMotor = (kmh: number, marcha: number, unica = false) =>
  unica ? rpmDoKart(kmh) : Math.min(RPM_MAX, rpmDe(kmh, marcha));
