/**
 * "Sua pintura": a pintura que a pessoa monta no editor da garagem. Ela viaja
 * como um código curto no mesmo campo das pinturas especiais (?pintura= no
 * link e `pintura` no carro guardado), sem texto livre: só cores, acabamento
 * e um desenho de uma lista fechada.
 *
 * Formato: sua.<principal>.<secundária>.<detalhes>.<logos>.<acabamento>.<desenho>.<cor do desenho>
 * Cores em hexadecimal sem #; logos "x" mantém os originais; desenho "x" é
 * nenhum. Exemplo: sua.ff8000.111114.f2f2f2.x.m.li.ffffff
 */

export const ACABAMENTOS_DA_SUA_PINTURA = [
  'padrao',
  'metalico',
  'acetinado',
  'fosco',
  'cromado',
  'iridescente',
  'perolado',
  'diamantado',
] as const;

export const DESENHOS_DA_SUA_PINTURA = [
  'listras',
  'faixa',
  'xadrez',
  'estrelas',
  'ondas',
  'hexagonos',
  'estilhacos',
  'circuito',
] as const;

export type AcabamentoDaSuaPintura = (typeof ACABAMENTOS_DA_SUA_PINTURA)[number];
export type DesenhoDaSuaPintura = (typeof DESENHOS_DA_SUA_PINTURA)[number];

export interface SuaPintura {
  /** Cores em #rrggbb. */
  principal: string;
  secundaria: string;
  detalhes: string;
  /** Cor dos logos, ou null para manter os originais. */
  logos: string | null;
  acabamento: AcabamentoDaSuaPintura;
  desenho: DesenhoDaSuaPintura | null;
  corDoDesenho: string;
}

const SIGLA_DO_ACABAMENTO: Record<AcabamentoDaSuaPintura, string> = {
  padrao: 'p',
  metalico: 'm',
  acetinado: 'a',
  fosco: 'f',
  cromado: 'c',
  iridescente: 'i',
  perolado: 'r',
  diamantado: 'd',
};

const SIGLA_DO_DESENHO: Record<DesenhoDaSuaPintura, string> = {
  listras: 'li',
  faixa: 'fa',
  xadrez: 'xa',
  estrelas: 'es',
  ondas: 'on',
  hexagonos: 'hx',
  estilhacos: 'ei',
  circuito: 'ci',
};

const PREFIXO = 'sua.';
const HEX = /^[0-9a-f]{6}$/;

function deSigla<T extends string>(siglas: Record<T, string>, sigla: string) {
  return (Object.keys(siglas) as T[]).find((chave) => siglas[chave] === sigla);
}

function semCerquilha(cor: string) {
  return cor.replace('#', '').toLowerCase();
}

/** Verdadeiro quando o texto parece uma "sua pintura" (sem conferir as partes). */
export function ehSuaPintura(texto: string | null | undefined): texto is string {
  return typeof texto === 'string' && texto.startsWith(PREFIXO);
}

export function suaPinturaParaTexto(pintura: SuaPintura) {
  return [
    'sua',
    semCerquilha(pintura.principal),
    semCerquilha(pintura.secundaria),
    semCerquilha(pintura.detalhes),
    pintura.logos ? semCerquilha(pintura.logos) : 'x',
    SIGLA_DO_ACABAMENTO[pintura.acabamento],
    pintura.desenho ? SIGLA_DO_DESENHO[pintura.desenho] : 'x',
    semCerquilha(pintura.corDoDesenho),
  ].join('.');
}

/** A pintura de um código, ou null se o código não for válido. */
export function suaPinturaDeTexto(texto: string | null | undefined): SuaPintura | null {
  if (!ehSuaPintura(texto) || texto.length > 60) {
    return null;
  }
  const partes = texto.slice(PREFIXO.length).split('.');
  if (partes.length !== 7) {
    return null;
  }
  const [principal, secundaria, detalhes, logos, acabamento, desenho, cor] = partes as [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ];
  const acabamentoLido = deSigla(SIGLA_DO_ACABAMENTO, acabamento);
  const desenhoLido = desenho === 'x' ? null : deSigla(SIGLA_DO_DESENHO, desenho);
  const cores = [principal, secundaria, detalhes, cor];

  if (
    !cores.every((item) => HEX.test(item)) ||
    !(logos === 'x' || HEX.test(logos)) ||
    !acabamentoLido ||
    desenhoLido === undefined
  ) {
    return null;
  }

  return {
    principal: `#${principal}`,
    secundaria: `#${secundaria}`,
    detalhes: `#${detalhes}`,
    logos: logos === 'x' ? null : `#${logos}`,
    acabamento: acabamentoLido,
    desenho: desenhoLido,
    corDoDesenho: `#${cor}`,
  };
}

/**
 * O que pode ir no campo `pintura` de um carro: nada, o id de uma pintura
 * especial (letras, números e hífens) ou uma "sua pintura" válida.
 */
export function pinturaGuardavel(texto: string | null) {
  return texto === null || /^[a-z0-9-]{1,60}$/.test(texto) || suaPinturaDeTexto(texto) !== null;
}

/** Até onde vai o nome que a pessoa dá para a pintura dela. */
export const LETRAS_DO_NOME_DA_PINTURA = 24;

/**
 * O nome da pintura como ele é guardado: sem espaços sobrando nem caracteres
 * invisíveis, e no tamanho certo. Null quando não sobra nada.
 */
export function nomeDaPinturaLimpo(texto: string | null | undefined): string | null {
  const limpo = [
    ...(texto ?? '')
      .replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '')
      .replace(/\s+/g, ' ')
      .trim(),
  ]
    .slice(0, LETRAS_DO_NOME_DA_PINTURA)
    .join('')
    .trim();
  return limpo || null;
}
