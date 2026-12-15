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
 * A cor de cada carro na pista: a da pintura da garagem, se tiver; senão, a
 * cor principal da equipe (os dois carros da McLaren laranja, os dois da
 * Ferrari vermelhos). A sigla e o número separam os companheiros de equipe.
 */
export function coresDosCarros(carros: readonly CarroColorido[]) {
  return carros.map(({ equipe, pintura }) =>
    legivel(corDaPintura(pintura, equipe) ?? equipePorId(equipe)?.cor ?? '#e10600'),
  );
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
