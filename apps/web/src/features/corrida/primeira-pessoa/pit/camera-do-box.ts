// Pit stop em 3D: de onde a câmera olha a parada. A ida e a volta sem corte são do motor.
import type { Ponto } from './pontos';
import type { QuadroDoPit } from './tipos';

export interface CameraDoBox {
  /** Posição e alvo no quadro do box. */
  onde: Ponto;
  olha: Ponto;
  fov: number;
}

/** Quanto depois de o carro sair a câmera volta para ele (s). */
export const VOLTA_PARA_O_CARRO = 1.3;

/** Alta, na frente e do lado do pit lane, olhando o carro parado. */
export function filmarParada(_q: QuadroDoPit, garagem: 1 | -1, c: CameraDoBox) {
  c.onde.x = 6.2;
  c.onde.y = 6.6;
  c.onde.z = -garagem * 4.2;
  c.olha.x = -0.9;
  c.olha.y = 0;
  c.olha.z = 0;
  c.fov = 46;
  return c;
}
