// Pit stop em 3D: de onde a câmera olha a parada. A ida e a volta sem corte são do motor.
// Conta pura de (quadro, tela): pausar, acelerar e voltar no relógio dão a mesma imagem.
import { cl, entre, lerp } from './contas';
import type { Ponto } from './pontos';
import type { QuadroDoPit } from './tipos';

export interface CameraDoBox {
  /** Posição e alvo no quadro do box. */
  onde: Ponto;
  olha: Ponto;
  fov: number;
  /** Quanto o alvo já é o carro que vai embora (0 a 1), no lugar de `olha`. */
  segue: number;
}

/** Quanto depois de o carro sair a câmera volta para ele (s). */
export const VOLTA_PARA_O_CARRO = 1.3;

/** x, y, z (para o lado do pit lane) da câmera; x, y do alvo; campo de visão. */
type Vista = readonly [number, number, number, number, number, number];
// Todas olham por baixo dos braços do pórtico (y 4,05): a viga fica acima do quadro e só as
// mangueiras aparecem. Com a câmera alta de antes ela cortava o carro ao meio.
/** Baixa, vendo o carro entrar. */
const CHEGADA: Vista = [7.8, 3.7, 5.6, -0.7, 0.4, 41];
/** Sobe com o carro no macaco: as quatro rodas à vista. */
const TROCA: Vista = [6.6, 4.8, 6.1, 0.1, 0.2, 38];
/** Para onde ela vai deslizando enquanto a parada dura. */
const DEMORA: Vista = [5.1, 4.7, 7.1, 0.15, 0.25, 37];
/** Tela em pé: quase de frente, com o carro no comprimento da tela. */
const EM_PE: Vista = [9.6, 5.3, 1.6, 0.3, 0.3, 62];

/** Tela mais larga que isto usa as vistas de lado; mais estreita que `ate`, a de frente. */
const TELA = { de: 1.45, ate: 0.75 };
/** A lente é medida em 16:9; em tela mais estreita ela abre para caber a mesma largura. */
const LARGA = 16 / 9;

const passo = { sobe: 0, demora: 0, emPe: 0 };
const misturar = (i: 0 | 1 | 2 | 3 | 4 | 5) =>
  lerp(lerp(lerp(CHEGADA[i], TROCA[i], passo.sobe), DEMORA[i], passo.demora), EM_PE[i], passo.emPe);

/**
 * `aspecto` = largura / altura da tela. `calmo` (movimento reduzido): a câmera não desliza.
 */
export function filmarParada(
  q: QuadroDoPit,
  garagem: 1 | -1,
  c: CameraDoBox,
  aspecto = LARGA,
  calmo = false,
) {
  passo.sobe = calmo ? 1 : entre(q.u, -1.6, 0.5);
  // Desliza cada vez mais devagar: não para de repente nem foge numa parada longa.
  const parado = Math.max(0, q.u) - (q.saiu === undefined ? 0 : Math.max(0, q.u - q.saiu));
  passo.demora = calmo ? 0 : 1 - Math.exp(-(parado * parado) / (4 * (parado + 1)));
  passo.emPe = cl((TELA.de - aspecto) / (TELA.de - TELA.ate));
  c.onde.x = misturar(0);
  c.onde.y = misturar(1);
  c.onde.z = -garagem * misturar(2);
  c.olha.x = misturar(3);
  c.olha.y = misturar(4);
  c.olha.z = 0;
  // O carro arranca e a câmera vira com ele: a volta para trás dele começa já no mesmo rumo.
  c.segue = q.saiu === undefined ? 0 : entre(q.u, q.saiu, q.saiu + 0.6);
  const abre = lerp(Math.max(1, Math.min(LARGA / aspecto, LARGA / TELA.de)), 1, passo.emPe);
  c.fov = (Math.atan(Math.tan((misturar(5) * Math.PI) / 360) * abre) * 360) / Math.PI;
  return c;
}
