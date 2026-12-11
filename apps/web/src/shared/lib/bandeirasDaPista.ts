/** As bandeiras e placas da pista que o site desenha (`BandeiraDaPista`). */
export const BANDEIRAS_DA_PISTA = [
  'verde',
  'amarela',
  'listrada',
  'branca',
  'sc',
  'vsc',
  'vermelha',
  'azul',
  'preta-laranja',
  'preta-branca',
  'preta',
  'quadriculada',
] as const;

export type IdDaBandeira = (typeof BANDEIRAS_DA_PISTA)[number];
