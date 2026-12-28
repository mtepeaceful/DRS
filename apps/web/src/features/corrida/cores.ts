import { paletaDaPintura, paletaDoCarro } from '../garagem/paleta';

/** O que a tela sabe de um carro para dar a cor dele. */
interface CarroColorido {
  equipe: string;
  /** A pintura da garagem (id especial ou "sua pintura"). */
  pintura?: string | undefined;
}

/**
 * A cor principal de uma pintura da garagem (id especial ou "sua pintura"), ou
 * null se ela não existe ou não é daquela equipe.
 */
export function corDaPintura(pintura: string, equipe: string): string | null {
  return paletaDaPintura(pintura, equipe)?.primaria ?? null;
}

/**
 * A cor de cada carro na pista: a da pintura da garagem, se tiver; senão, a
 * cor principal da equipe (os dois carros da McLaren laranja, os dois da
 * Ferrari vermelhos). A sigla e o número separam os companheiros de equipe.
 */
export function coresDosCarros(carros: readonly CarroColorido[]) {
  return carros.map((carro) => legivel(paletaDoCarro(carro).primaria));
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
