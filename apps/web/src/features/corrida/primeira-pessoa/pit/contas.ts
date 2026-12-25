// Pit stop em 3D: as curvas de tempo que todas as partes usam.
export const cl = (v: number) => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const suave = (t: number) => {
  const v = cl(t);
  return v * v * (3 - 2 * v);
};
/** Começa rápido e chega devagar. */
export const chega = (t: number) => 1 - (1 - cl(t)) ** 3;
/** De 0 a 1 enquanto `u` vai de `a` a `b`, sem canto nas pontas. */
export const entre = (u: number, a: number, b: number) => suave((u - a) / Math.max(1e-4, b - a));
/** Mistura dois ângulos pelo caminho curto. */
export const giro = (a: number, b: number, t: number) =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
/** O rotation.y que aponta +x para (dx, dz). */
export const rumoPara = (dx: number, dz: number) => Math.atan2(-dz, dx);
