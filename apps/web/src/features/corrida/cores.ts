import { ehSuaPintura, suaPinturaDeTexto } from '@drs/contracts';
import { tintaPorId } from '../garagem/tintas';
import { equipePorId } from '../montagem/catalogo';

/** O que a tela sabe de um carro para dar a cor dele. */
interface CarroColorido {
  equipe: string;
  /** A pintura da garagem (id especial ou "sua pintura"). */
  pintura?: string | undefined;
}

/**
 * A cor principal de uma pintura da garagem: a 1ª cor da amostra da pintura
 * especial (só se for da mesma equipe) ou a principal da "sua pintura".
 */
export function corDaPintura(pintura: string | undefined, equipe: string) {
  if (!pintura) return null;
  if (ehSuaPintura(pintura)) return suaPinturaDeTexto(pintura)?.principal ?? null;
  const tinta = tintaPorId(pintura);
  return tinta?.equipe === equipe ? (tinta.amostra[0] ?? null) : null;
}

/**
 * A cor de cada carro na pista. Carro com pintura da garagem: a cor dela.
 * Mais de um carro da mesma equipe: os outros usam a cor secundária.
 */
export function coresDosCarros(carros: readonly CarroColorido[]) {
  const usadas = new Set<string>();

  return carros.map(({ equipe: id, pintura }) => {
    const propria = corDaPintura(pintura, id);
    if (propria) {
      const cor = legivel(propria);
      usadas.add(cor);
      return cor;
    }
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
