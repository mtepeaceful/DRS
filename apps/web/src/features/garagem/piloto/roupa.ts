import type { VeiculoId } from '@drs/contracts';
import { coresDoUniforme } from '../../corrida/primeira-pessoa/pit/uniforme';
import { paletaDaPintura } from '../paleta';
import { veiculoDoModelo } from '../veiculos-do-site';
import type { Roupa } from './macacao';
import { coresDoTraje } from './traje';
import { daEquipe, type NoCarro } from './quem-pilota';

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

/** O macacão: as cores da pintura do jogador, as da época do carro ou as da equipe. */
export function roupaNoCarro({ modelo, pintura, traje }: NoCarro): Roupa {
  const { macacao } = coresDoTraje(traje);
  if (macacao) return { macacao: macacao[0], detalhe: macacao[1] };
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
