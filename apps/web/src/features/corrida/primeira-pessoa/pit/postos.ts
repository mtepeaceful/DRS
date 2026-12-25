// Pit stop em 3D: as 22 pessoas, onde cada uma fica e o caminho da garagem até lá.
import { giro, lerp, rumoPara, suave } from './contas';
import { EQUIPE_ENTRA, EQUIPE_VOLTA } from './tempo';
import { CANTOS, type Posto, type RodaNoBox } from './tipos';

/** A ordem é fixa: é a dos esqueletos, das malhas e das listas. */
export const POSTOS: readonly Posto[] = [
  ...(['pistola', 'tira', 'poe'] as const).flatMap((funcao) =>
    CANTOS.map((canto, roda) => ({
      id: `${funcao}-${canto}`,
      funcao,
      roda,
      lado: canto.endsWith('D') ? (1 as const) : (-1 as const),
    })),
  ),
  { id: 'macaco-frente', funcao: 'macaco-frente', lado: 0 },
  { id: 'macaco-tras', funcao: 'macaco-tras', lado: 0 },
  { id: 'estabiliza-D', funcao: 'estabiliza', lado: 1 },
  { id: 'estabiliza-E', funcao: 'estabiliza', lado: -1 },
  { id: 'asa-D', funcao: 'asa', lado: 1 },
  { id: 'asa-E', funcao: 'asa', lado: -1 },
  { id: 'reserva-frente', funcao: 'reserva', lado: 0 },
  { id: 'reserva-tras', funcao: 'reserva', lado: 0 },
  { id: 'chefe', funcao: 'chefe', lado: 0 },
  { id: 'vigia', funcao: 'vigia', lado: 0 },
];
export const indiceDo = (id: string) => POSTOS.findIndex((p) => p.id === id);

export interface OndeEsta {
  x: number;
  z: number;
  rumo: number;
}

/** Quem não encosta no carro só entra quando há espaço até a garagem. */
export const cabeNoBox = (p: Posto, fundo: number) =>
  fundo >= 5 || !['reserva', 'chefe', 'vigia'].includes(p.funcao);

/** Onde cada um espera o carro (e para onde olha). */
export function lugarDoPosto(
  p: Posto,
  rodas: readonly RodaNoBox[],
  garagem: 1 | -1,
  saida: OndeEsta,
) {
  const por = (x: number, z: number, olhaX: number, olhaZ: number) => {
    saida.x = x;
    saida.z = z;
    saida.rumo = rumoPara(olhaX - x, olhaZ - z);
    return saida;
  };
  const r = p.roda === undefined ? undefined : rodas[p.roda];
  if (r) {
    const s = Math.sign(r.z);
    const z = Math.abs(r.z);
    if (p.funcao === 'pistola') return por(r.x, s * (z + 1.12), r.x, 0);
    // Quem tira fica atrás da roda; quem põe, na frente: a velha e a nova andam para o mesmo
    // lado ao mesmo tempo e não se cruzam.
    if (p.funcao === 'tira') return por(r.x - 1.1, s * (z + 0.72), r.x, r.z);
    return por(r.x + 0.95, s * (z + 1.24), r.x, r.z);
  }
  const frente = p.id.endsWith('frente');
  switch (p.funcao) {
    case 'macaco-frente':
      return por(4.52, 0, 0, 0);
    case 'macaco-tras':
      // O carro passa por ali: espera do lado da garagem e entra atrás dele.
      return por(-4.64, garagem * 2.8, 0, garagem * 0.85);
    case 'estabiliza':
      return por(-0.1, p.lado * 1.3, -0.1, 0);
    case 'asa':
      return por(3.2, p.lado * 1.12, 2.72, p.lado * 0.62);
    case 'reserva':
      return por(frente ? 5.9 : -5.6, garagem * 3.6, 0, 0);
    case 'chefe':
      return por(3, garagem * 3.7, 0, 0);
    default:
      return por(-3, garagem * 4.2, -12, 0);
  }
}

export interface Caminho extends OndeEsta {
  /** 0 = no posto, 1 = andando. */
  andando: number;
  /** Metros andados (para os passos). */
  andou: number;
}

const PORTA = { x: 0, z: 0 };
/** No posto, ou indo e voltando da garagem. */
export function caminhoDo(
  i: number,
  posto: OndeEsta,
  garagem: 1 | -1,
  fundo: number,
  u: number,
  saiu: number | undefined,
  saida: Caminho,
) {
  PORTA.x = posto.x * 0.5;
  PORTA.z = garagem * (fundo + 0.7);
  const dx = posto.x - PORTA.x;
  const dz = posto.z - PORTA.z;
  const longe = Math.hypot(dx, dz);
  const volta = saiu === undefined ? -1 : u - saiu - EQUIPE_VOLTA - (i % 7) * 0.12;
  const indo = volta > 0;
  // k = 1 no posto, 0 na porta.
  const k = indo
    ? 1 - suave(volta / Math.max(0.5, longe / 1.8))
    : suave((u - EQUIPE_ENTRA - (i % 7) * 0.15) / Math.max(0.5, longe / 2));
  saida.x = lerp(PORTA.x, posto.x, k);
  saida.z = lerp(PORTA.z, posto.z, k);
  const falta = longe * (1 - k);
  saida.andou = indo ? falta : longe - falta;
  saida.andando = suave(falta / 1);
  saida.rumo = giro(posto.rumo, indo ? rumoPara(-dx, -dz) : rumoPara(dx, dz), saida.andando);
  return saida;
}
