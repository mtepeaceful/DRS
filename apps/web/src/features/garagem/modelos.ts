import type { VeiculoId } from '@drs/contracts';

/**
 * Que equipe tem carro baixado do Sketchfab, e qual. Alpine, Racing Bulls e
 * Williams usam a mesma malha (o FW48 de demonstração da FIA) pintada com o
 * desenho 2D de cada uma. Fica fora de modelo.ts
 * para as páginas saberem o nome do carro sem carregar o three.js.
 */
const CARROS = {
  mclaren: 'mcl40',
  ferrari: 'sf26',
  mercedes: 'w17',
  'red-bull': 'rb22',
  williams: 'fw48',
  'aston-martin': 'amr26',
  haas: 'vf26',
  audi: 'r26',
  sauber: 'r26',
  cadillac: 'mac26',
  alpine: 'a526',
  'racing-bulls': 'vcarb03',
  rb: 'vcarb03',
} as const;

/**
 * Os carros que só saem em baú, pelo id do veículo (packages/contracts). Ficam
 * fora de CARROS: nenhuma equipe de hoje corre com eles.
 */
export const MODELOS_DA_COLECAO = {
  'senna-mp4-4': 'mp44',
  'historico-a523': 'a523',
  'historico-amr23': 'amr23',
  'historico-rb19': 'rb19',
  'historico-mcl39': 'mcl39',
  'historico-mcl35m': 'mcl35m',
  'historico-sf90': 'sf90',
  'historico-rb9': 'rb9',
  'historico-f138': 'f138',
  'historico-w04': 'w04',
  'historico-mp4-28': 'mp4-28',
  'historico-e21': 'e21',
  'historico-fw35': 'fw35',
  'historico-vjm06': 'vjm06',
  'historico-c32': 'c32',
  'historico-str8': 'str8',
  'historico-ct03': 'ct03',
  'historico-mr02': 'mr02',
} as const satisfies Partial<Record<VeiculoId, string>>;

/** O carro de uma equipe de hoje: tem peças, volante e editor de cores próprios. */
export type ModeloDaEquipe = (typeof CARROS)[keyof typeof CARROS];

export type ModeloDoSite =
  | ModeloDaEquipe
  | (typeof MODELOS_DA_COLECAO)[keyof typeof MODELOS_DA_COLECAO];

/**
 * Uma equipe que ainda não tem carro (um nome novo vindo da API) usa o FW48,
 * a mesma malha das três equipes pintadas pelo site. O carro antigo, feito
 * em código, não existe mais.
 */
const MODELO_DE_RESERVA: ModeloDaEquipe = 'fw48';

/** O carro que aparece para a equipe: o dela ou, sem um, o de reserva. */
export function carroDaEquipe(equipe: string): ModeloDaEquipe {
  return modeloDaEquipe(equipe) ?? MODELO_DE_RESERVA;
}

/** O modelo de uma equipe, pelo id da montagem ou pelo nome vindo da API. */
export function modeloDaEquipe(equipe: string): ModeloDaEquipe | undefined {
  const id = ` ${equipe
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;

  const achado = Object.entries(CARROS).find(([chave]) =>
    id.includes(` ${chave.replace('-', ' ')} `),
  );
  return achado?.[1];
}
