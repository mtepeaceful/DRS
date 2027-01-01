import type { ModeloDaEquipe } from '../modelos';
import { veiculoDoModelo } from '../veiculos-do-site';
import { type Capacete, DOS_PILOTOS, DOS_VEICULOS, SKINS } from './capacetes';

/** Fica fora do 3D: a tela de personalizar também pergunta qual é o capacete. */

/** O que o carro diz sobre quem está nele. */
export interface NoCarro {
  modelo: string;
  /** O nome de um capacete dos baús ou de um piloto (o que o jogador usa). */
  capacete?: string | null | undefined;
  /** O traje dos baús (texto de trajeParaTexto). */
  traje?: string | null | undefined;
  /** O piloto de verdade, nos carros oficiais da corrida. */
  piloto?: string | null | undefined;
  /** A pintura da garagem: o macacão acompanha as cores dela. */
  pintura?: string | null | undefined;
}

/** A equipe de cada carro de 2026 e quem aparece nele quando ninguém foi escolhido. */
const DE_2026: Record<ModeloDaEquipe, { equipe: string; piloto: string }> = {
  mcl40: { equipe: 'mclaren', piloto: 'norris' },
  // O nome no halo do modelo é o dele.
  sf26: { equipe: 'ferrari', piloto: 'hamilton' },
  w17: { equipe: 'mercedes', piloto: 'russell' },
  rb22: { equipe: 'red-bull-racing', piloto: 'max_verstappen' },
  fw48: { equipe: 'williams', piloto: 'albon' },
  amr26: { equipe: 'aston-martin', piloto: 'alonso' },
  vf26: { equipe: 'haas', piloto: 'ocon' },
  r26: { equipe: 'audi', piloto: 'hulkenberg' },
  mac26: { equipe: 'cadillac', piloto: 'perez' },
  a526: { equipe: 'alpine', piloto: 'gasly' },
  vcarb03: { equipe: 'racing-bulls', piloto: 'lawson' },
};

/** A equipe de um carro de 2026 (undefined no kart e na coleção). */
export const daEquipe = (modelo: string) =>
  DE_2026[modelo as ModeloDaEquipe] as (typeof DE_2026)[ModeloDaEquipe] | undefined;

/** A roleta e a API nem sempre usam o mesmo id: `verstappen`, `arvid_lindblad`. */
function chaveDe(nome: string) {
  const curto = nome.slice(nome.lastIndexOf('_') + 1);
  return [nome, curto === 'verstappen' ? 'max_verstappen' : curto].find(
    (chave) => Object.hasOwn(SKINS, chave) || Object.hasOwn(DOS_PILOTOS, chave),
  );
}

function capacetePorNome(nome: string | null | undefined) {
  const chave = nome && chaveDe(nome);
  const desenho = chave ? (SKINS[chave] ?? DOS_PILOTOS[chave]) : undefined;
  return chave && desenho ? { chave, desenho } : null;
}

/**
 * O capacete que aparece no carro: o que o jogador usa, o do piloto daquele
 * carro na corrida, o de quem corria com ele (coleção) ou o do primeiro piloto
 * da equipe.
 */
export function capaceteNoCarro({ modelo, capacete, piloto }: NoCarro): {
  chave: string;
  desenho: Capacete;
} {
  const escolhido = capacetePorNome(capacete) ?? capacetePorNome(piloto);
  if (escolhido) return escolhido;
  const { id } = veiculoDoModelo(modelo);
  const doVeiculo = DOS_VEICULOS[id];
  if (doVeiculo) return { chave: id, desenho: doVeiculo };
  return (
    capacetePorNome(daEquipe(modelo)?.piloto) ?? {
      chave: 'bandeirada',
      desenho: SKINS.bandeirada as Capacete,
    }
  );
}
