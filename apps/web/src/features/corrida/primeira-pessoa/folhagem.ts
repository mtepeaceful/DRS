// 1ª pessoa: o que as árvores de perto (floresta.ts) e as de longe (paisagem.ts) dividem. Fica à
// parte porque floresta.ts só pode rodar depois de assentar.ts: importá-la antes põe o relevo duas
// vezes nas árvores, e elas voam.
const h2 = (x: number, z: number) => {
  const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
/** Ruído suave de 0 a 1, com manchas de uns `escala` metros. */
export function manchas(x: number, z: number, escala: number) {
  const gx = x / escala,
    gz = z / escala;
  const ix = Math.floor(gx),
    iz = Math.floor(gz);
  const fx = gx - ix,
    fz = gz - iz;
  const sx = fx * fx * (3 - 2 * fx),
    sz = fz * fz * (3 - 2 * fz);
  const a = h2(ix, iz),
    b = h2(ix + 1, iz),
    c = h2(ix, iz + 1),
    d = h2(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

/**
 * As placas têm a normal para cima. O Three inverte a normal do verso, e metade das árvores
 * ficava preta (iluminada por baixo): aqui os dois lados pegam a mesma luz.
 */
export const semVerso = (fragmento: string) =>
  fragmento.replace(
    '#include <normal_fragment_begin>',
    'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;',
  );
