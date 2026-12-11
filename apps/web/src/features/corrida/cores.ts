import { equipePorId } from '../montagem/catalogo';

/** A cor de cada carro na pista. Mais de um carro da mesma equipe: os outros usam a cor secundária. */
export function coresDosCarros(equipes: readonly string[]) {
  const usadas = new Set<string>();

  return equipes.map((id) => {
    const equipe = equipePorId(id);
    const principal = equipe?.cor ?? '#e10600';
    const cor = legivel(usadas.has(principal) ? (equipe?.corSecundaria ?? '#ffffff') : principal);
    // Se a secundária também já está na pista, clareia mais um pouco.
    const final = usadas.has(cor) ? clarear(cor, 0.45) : cor;
    usadas.add(principal);
    usadas.add(final);
    return final;
  });
}

function canais(cor: string) {
  const hex = /^#([0-9a-f]{6})$/i.exec(cor)?.[1] ?? 'ffffff';
  return [0, 2, 4].map((inicio) => Number.parseInt(hex.slice(inicio, inicio + 2), 16));
}

function clarear(cor: string, quanto: number) {
  return `#${canais(cor)
    .map((valor) =>
      Math.round(valor + (255 - valor) * quanto)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** Cores muito escuras somem na pista escura: clareia até dar para ver. */
function legivel(cor: string) {
  return Math.max(...canais(cor)) < 110 ? clarear(cor, 0.5) : cor;
}
