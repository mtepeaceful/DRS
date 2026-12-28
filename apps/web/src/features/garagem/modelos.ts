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

export type ModeloDoSite = (typeof CARROS)[keyof typeof CARROS];

/**
 * Uma equipe que ainda não tem carro (um nome novo vindo da API) usa o FW48,
 * a mesma malha das três equipes pintadas pelo site. O carro antigo, feito
 * em código, não existe mais.
 */
const MODELO_DE_RESERVA: ModeloDoSite = 'fw48';

/** O carro que aparece para a equipe: o dela ou, sem um, o de reserva. */
export function carroDaEquipe(equipe: string): ModeloDoSite {
  return modeloDaEquipe(equipe) ?? MODELO_DE_RESERVA;
}

/**
 * Os carros da coleção (liga, Senna e outras temporadas): o veículo de
 * contracts/veiculos.ts → o modelo 3D. Ao pôr um veículo como `pronto`, o
 * modelo dele entra aqui (o teste test/carros-da-colecao.test.ts confere).
 */
export const MODELOS_DA_COLECAO: Partial<Record<string, ModeloDoSite>> = {};

/** O modelo de um carro da garagem ou da corrida: o da coleção ou o da equipe. */
export function modeloDoCarro({
  equipe,
  carro,
}: {
  equipe: string;
  /** O id na coleção (`carro:…`), se for um carro dela. */
  carro?: string | null | undefined;
}): ModeloDoSite {
  return MODELOS_DA_COLECAO[carro?.replace(/^carro:/, '') ?? ''] ?? carroDaEquipe(equipe);
}

/** O modelo de uma equipe, pelo id da montagem ou pelo nome vindo da API. */
export function modeloDaEquipe(equipe: string): ModeloDoSite | undefined {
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
