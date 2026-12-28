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

/** O carro de uma equipe de hoje: tem peças e volante próprios. */
export type ModeloDaEquipe = (typeof CARROS)[keyof typeof CARROS];

/** Os carros que não são de uma equipe de 2026: a pasta do modelo → a ficha do veículo. */
export const MODELOS_ESPECIAIS = {
  kart: 'kart-padrao',
  lotus98t: 'senna-lotus-98t',
  mp45: 'senna-mp4-5',
  fw16: 'senna-fw16',
  mp44: 'senna-mp4-4',
  a523: 'historico-a523',
  amr23: 'historico-amr23',
  rb19: 'historico-rb19',
  mcl39: 'historico-mcl39',
  mcl35m: 'historico-mcl35m',
  sf90: 'historico-sf90',
  rb9: 'historico-rb9',
  f138: 'historico-f138',
  w04: 'historico-w04',
  'mp4-28': 'historico-mp4-28',
  e21: 'historico-e21',
  fw35: 'historico-fw35',
  vjm06: 'historico-vjm06',
  c32: 'historico-c32',
  str8: 'historico-str8',
  ct03: 'historico-ct03',
  mr02: 'historico-mr02',
} as const satisfies Record<string, VeiculoId>;

export type ModeloEspecial = keyof typeof MODELOS_ESPECIAIS;
export type ModeloDoSite = ModeloDaEquipe | ModeloEspecial;

/** O modelo 3D de um veículo especial. Na F1 de 2026 ele depende da equipe: undefined. */
export function modeloDoVeiculo(veiculo: string): ModeloEspecial | undefined {
  return (Object.keys(MODELOS_ESPECIAIS) as ModeloEspecial[]).find(
    (modelo) => MODELOS_ESPECIAIS[modelo] === veiculo,
  );
}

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

/** O modelo de um carro da corrida: o do veículo especial ou o da equipe. */
export function modeloDoCarro(carro: {
  equipe: string;
  veiculo?: string | null | undefined;
}): ModeloDoSite {
  return (carro.veiculo && modeloDoVeiculo(carro.veiculo)) || carroDaEquipe(carro.equipe);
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
