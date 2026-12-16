/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas: os índices são sempre válidos */
// ---------- correções do traçado (dados do site) ----------
// O traçado de Mônaco (f1-circuits) começa na praça do Cassino, não na linha de
// chegada: no 2D e no 3D a largada, o box e a zona da asa ficavam no lugar errado
// e o túnel caía nas chicanes da piscina. Gira os pontos para começar na reta dos boxes.
import { TRACADOS } from '../tracados';
export const LARGADA_DE_VERDADE: Record<string, number> = { monaco: 0.72 };
export function corrigirTracados() {
  for (const [id, fracao] of Object.entries(LARGADA_DE_VERDADE)) {
    const pts = TRACADOS[id]!.split(' ');
    const xy = pts.map((p) => p.split(',').map(Number) as [number, number]);
    const acc = [0];
    for (let i = 1; i <= xy.length; i += 1) {
      const [a, b] = xy[i - 1]!;
      const [c, d] = xy[i % xy.length]!;
      acc.push(acc[i - 1]! + Math.hypot(c - a, d - b));
    }
    const alvo = fracao * acc[xy.length]!;
    let k = 0;
    while (acc[k + 1]! < alvo) k += 1;
    TRACADOS[id] = [...pts.slice(k + 1), ...pts.slice(0, k + 1)].join(' ');
  }
}
