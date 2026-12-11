import { TRACADOS } from './tracados';

export interface Pista {
  /** Os pontos do traçado, para desenhar. */
  pontos: readonly (readonly [number, number])[];
  /** Atributo `points` do <polygon> do SVG. */
  desenho: string;
  /** Onde está o carro numa fração da volta (0 a 1). */
  pontoEm: (fracao: number) => readonly [number, number];
}

const PISTAS = new Map<string, Pista>();

/** O traçado da pista pronto para o replay, ou null se não houver. */
export function pistaDoCircuito(id: string): Pista | null {
  const guardada = PISTAS.get(id);
  if (guardada) return guardada;

  const texto = TRACADOS[id];
  if (!texto) return null;

  const pontos = texto.split(' ').map((par) => {
    const [x, y] = par.split(',').map(Number);
    return [x ?? 0, y ?? 0] as const;
  });
  const fechada = [...pontos, pontos[0] ?? ([0, 0] as const)];
  const acumulado = [0];

  for (let indice = 1; indice < fechada.length; indice += 1) {
    const [x0, y0] = fechada[indice - 1] ?? [0, 0];
    const [x1, y1] = fechada[indice] ?? [0, 0];
    acumulado.push((acumulado[indice - 1] ?? 0) + Math.hypot(x1 - x0, y1 - y0));
  }

  const total = acumulado.at(-1) ?? 1;

  function pontoEm(fracao: number) {
    const alvo = (((fracao % 1) + 1) % 1) * total;
    let indice = 1;
    while (indice < acumulado.length - 1 && (acumulado[indice] ?? 0) < alvo) indice += 1;

    const inicio = acumulado[indice - 1] ?? 0;
    const trecho = (acumulado[indice] ?? total) - inicio || 1;
    const t = (alvo - inicio) / trecho;
    const [x0, y0] = fechada[indice - 1] ?? [0, 0];
    const [x1, y1] = fechada[indice] ?? [0, 0];

    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t] as const;
  }

  const pista = { pontos, desenho: texto, pontoEm };
  PISTAS.set(id, pista);

  return pista;
}
