import type { VeiculoId } from '@drs/contracts';
import { coresDoUniforme } from '../../corrida/primeira-pessoa/pit/uniforme';
import type { ModeloDaEquipe } from '../modelos';
import { paletaDaPintura } from '../paleta';
import { veiculoDoModelo } from '../veiculos-do-site';
import { type Capacete, DOS_PILOTOS, DOS_VEICULOS, SKINS } from './capacetes';
import type { Roupa } from './corpo';

/** O que o carro diz sobre quem está nele. */
export interface NoCarro {
  modelo: string;
  /** O nome de um capacete dos baús ou de um piloto (o que o jogador usa). */
  capacete?: string | null | undefined;
  /** O piloto de verdade, nos carros oficiais da corrida. */
  piloto?: string | null | undefined;
  /** A pintura da garagem: o macacão acompanha as cores dela. */
  pintura?: string | null | undefined;
}

/** A equipe de cada carro de 2026 e quem aparece nele quando ninguém foi escolhido. */
const DE_2026: Record<ModeloDaEquipe, { equipe: string; piloto: string }> = {
  mcl40: { equipe: 'mclaren', piloto: 'norris' },
  sf26: { equipe: 'ferrari', piloto: 'leclerc' },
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

/** O macacão (e o detalhe dos cintos) de quem corria com cada carro de coleção. */
const DA_COLECAO: Partial<Record<VeiculoId, readonly [string, string]>> = {
  'senna-lotus-98t': ['#141414', '#c9a45c'],
  'senna-fw16': ['#f1f2f4', '#1b3f9c'],
  'senna-mp4-5': ['#d8141c', '#f4f5f7'],
  'senna-mp4-4': ['#d8141c', '#f4f5f7'],
  'historico-a523': ['#0b2f6b', '#ff7ab6'],
  'historico-amr23': ['#045a4e', '#cedc00'],
  'historico-rb19': ['#18264f', '#e0183a'],
  'historico-mcl39': ['#f57a00', '#17181c'],
  'historico-mcl35m': ['#f57a00', '#3cb4e6'],
  'historico-sf90': ['#cf0a12', '#f4f1ea'],
  'historico-rb9': ['#1b2350', '#ffc906'],
  'historico-f138': ['#cf0a12', '#f4f1ea'],
  'historico-w04': ['#c9ced3', '#00b8ab'],
  'historico-mp4-28': ['#c8ccd1', '#d5162b'],
  'historico-e21': ['#17181b', '#c9a45c'],
  'historico-fw35': ['#f1f2f4', '#12295c'],
  'historico-vjm06': ['#f1f2f4', '#ff7a1a'],
  'historico-c32': ['#3a3d43', '#f1f2f4'],
  'historico-str8': ['#1b2f7a', '#e0202e'],
  'historico-ct03': ['#0e6b3a', '#f2d21b'],
  'historico-mr02': ['#a3101d', '#17181b'],
};

const daEquipe = (modelo: string) =>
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

/** O macacão: as cores da pintura do jogador, as da época do carro ou as da equipe. */
export function roupaNoCarro({ modelo, pintura }: NoCarro): Roupa {
  const paleta = paletaDaPintura(pintura);
  const daEpoca = DA_COLECAO[veiculoDoModelo(modelo).id];
  if (!paleta && daEpoca) return { macacao: daEpoca[0], detalhe: daEpoca[1] };
  const { tronco, detalhe } = coresDoUniforme({
    cor: paleta?.primaria ?? '#23262d',
    cor2: paleta?.secundaria ?? '#f1f2f4',
    equipe: paleta ? undefined : daEquipe(modelo)?.equipe,
    nivel: 'leve',
  });
  return { macacao: tronco, detalhe };
}
