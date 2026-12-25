// Pit stop em 3D: o quadro do box no mundo, para qualquer vaga do pit lane.
import { PASSO, alturaEm, noTracado } from '../contexto';
import { noPitLane } from '../corrida3d';
import { PIT_L, amostraDoPit, pitDist, pitDistEm, pitFora } from '../tracado3d';
import type { LugarDoBox } from './tipos';

/** O carro para isto mais perto das garagens que o meio do pit lane (noPitLane). */
const PARA_DENTRO = 4;

/** `box`: metros da linha de chegada até onde o carro para (lugarDoBox ou plano.box). */
export function lugarNoMundo(box: number): LugarDoBox {
  const a = noPitLane(box, box, 0);
  const b = noPitLane(box + 0.6, box, 0);
  const rumo = -Math.atan2(b.z - a.z, b.x - a.x);
  const g = noTracado(a.s, PIT_L * (pitDistEm(a.s) + 14));
  const garagem = (g.x - a.x) * Math.sin(rumo) + (g.z - a.z) * Math.cos(rumo) > 0 ? 1 : -1;
  // O pior lugar na frente da equipe: em Mônaco, Xangai e Zandvoort a parede chega perto.
  let fundo = Infinity;
  for (let m = -5; m <= 5; m += PASSO) {
    const i = amostraDoPit(box + m);
    fundo = Math.min(fundo, pitFora(i) - (pitDist(i) ?? 0) - PARA_DENTRO);
  }
  // A mesma subida que o motor dá ao carro (porNoLugar).
  const inclina = Math.atan2(alturaEm(box + 2) - alturaEm(box - 2), 4);
  return { x: a.x, y: alturaEm(a.s), z: a.z, rumo, inclina, garagem, fundo };
}
