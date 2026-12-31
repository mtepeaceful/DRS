import { z } from 'zod';
import type { Atributo } from './garagem.js';
import {
  ATRIBUTOS_DO_PILOTO,
  type AtributoDoPiloto,
  pontosDistribuidosSchema,
  statsDoJogador,
} from './atributos-do-piloto.js';
import type { IdDaHabilidade } from './habilidades-do-piloto.js';
import { type HabilidadeEquipada, resolverPiloto } from './modificadores.js';
import { type Raridade } from './raridade.js';

/**
 * Os tokens de piloto: cada um dá ao carro um pouco do que aquele piloto faz
 * de melhor. Saem de uma roleta girada com troféus, a moeda que só serve para
 * isso (corridas, níveis, evento da semana e baú diamante). Todo mundo começa
 * com o Novato, que é fraco. Cada token ocupa um slot, e o repetido sobe o
 * nível dele. Os especiais têm uma habilidade (habilidades-do-piloto.ts). A
 * sorte vem de fora (do servidor) e a chance é a mesma em todo giro.
 */

export interface TokenDePiloto {
  id: string;
  /** O nome do piloto, igual nas duas línguas. */
  nome: string;
  raridade: Raridade;
  atributo: Atributo;
  /** Pontos no nível 1 (cada nível soma mais 1). */
  bonus: number;
  /** Pontos a mais quando chove na corrida. */
  naChuva?: number;
  /** O jeito de guiar do piloto, que muda a corrida. */
  habilidade?: IdDaHabilidade;
  /** O de quem chega: não sai na roleta. */
  inicial?: true;
}

export const TOKENS: readonly TokenDePiloto[] = [
  {
    id: 'novato',
    nome: 'Piloto novato',
    raridade: 'comum',
    atributo: 'reta',
    bonus: 1,
    inicial: true,
  },
  { id: 'stroll', nome: 'Lance Stroll', raridade: 'comum', atributo: 'reta', bonus: 1 },
  { id: 'ocon', nome: 'Esteban Ocon', raridade: 'comum', atributo: 'curva', bonus: 1 },
  { id: 'colapinto', nome: 'Franco Colapinto', raridade: 'comum', atributo: 'tracao', bonus: 1 },
  { id: 'perez', nome: 'Sergio Pérez', raridade: 'comum', atributo: 'frenagem', bonus: 1 },
  { id: 'bottas', nome: 'Valtteri Bottas', raridade: 'comum', atributo: 'reta', bonus: 1 },
  { id: 'lawson', nome: 'Liam Lawson', raridade: 'comum', atributo: 'curva', bonus: 1 },
  { id: 'lindblad', nome: 'Arvid Lindblad', raridade: 'comum', atributo: 'tracao', bonus: 1 },
  {
    id: 'grosjean',
    nome: 'Romain Grosjean',
    raridade: 'comum',
    atributo: 'tracao',
    bonus: 1,
    habilidade: 'rocket-start',
  },
  {
    id: 'kobayashi',
    nome: 'Kamui Kobayashi',
    raridade: 'comum',
    atributo: 'frenagem',
    bonus: 1,
    habilidade: 'divebomb',
  },
  { id: 'gasly', nome: 'Pierre Gasly', raridade: 'rara', atributo: 'reta', bonus: 2 },
  { id: 'albon', nome: 'Alexander Albon', raridade: 'rara', atributo: 'tracao', bonus: 2 },
  { id: 'sainz', nome: 'Carlos Sainz', raridade: 'rara', atributo: 'curva', bonus: 2 },
  { id: 'bearman', nome: 'Oliver Bearman', raridade: 'rara', atributo: 'frenagem', bonus: 2 },
  { id: 'hadjar', nome: 'Isack Hadjar', raridade: 'rara', atributo: 'reta', bonus: 2 },
  { id: 'hulkenberg', nome: 'Nico Hülkenberg', raridade: 'rara', atributo: 'tracao', bonus: 2 },
  { id: 'bortoleto', nome: 'Gabriel Bortoleto', raridade: 'rara', atributo: 'curva', bonus: 2 },
  {
    id: 'barrichello',
    nome: 'Rubens Barrichello',
    raridade: 'rara',
    atributo: 'curva',
    bonus: 2,
    habilidade: 'safe-hands',
  },
  {
    id: 'button',
    nome: 'Jenson Button',
    raridade: 'rara',
    atributo: 'tracao',
    bonus: 2,
    habilidade: 'smooth-driver',
  },
  {
    id: 'ricciardo',
    nome: 'Daniel Ricciardo',
    raridade: 'rara',
    atributo: 'frenagem',
    bonus: 2,
    habilidade: 'full-send',
  },
  { id: 'norris', nome: 'Lando Norris', raridade: 'epica', atributo: 'reta', bonus: 3 },
  { id: 'russell', nome: 'George Russell', raridade: 'epica', atributo: 'tracao', bonus: 3 },
  {
    id: 'leclerc',
    nome: 'Charles Leclerc',
    raridade: 'epica',
    atributo: 'curva',
    bonus: 3,
    habilidade: 'quali-ace',
  },
  { id: 'piastri', nome: 'Oscar Piastri', raridade: 'epica', atributo: 'frenagem', bonus: 3 },
  { id: 'antonelli', nome: 'Kimi Antonelli', raridade: 'epica', atributo: 'reta', bonus: 3 },
  {
    id: 'raikkonen',
    nome: 'Kimi Räikkönen',
    raridade: 'epica',
    atributo: 'curva',
    bonus: 3,
    habilidade: 'strong-finish',
  },
  {
    id: 'vettel',
    nome: 'Sebastian Vettel',
    raridade: 'epica',
    atributo: 'tracao',
    bonus: 3,
    habilidade: 'front-runner',
  },
  {
    id: 'mansell',
    nome: 'Nigel Mansell',
    raridade: 'epica',
    atributo: 'reta',
    bonus: 3,
    habilidade: 'comeback',
  },
  {
    id: 'verstappen',
    nome: 'Max Verstappen',
    raridade: 'lendaria',
    atributo: 'reta',
    bonus: 5,
    habilidade: 'late-braker',
  },
  {
    id: 'hamilton',
    nome: 'Lewis Hamilton',
    raridade: 'lendaria',
    atributo: 'frenagem',
    bonus: 5,
    habilidade: 'tyre-whisperer',
  },
  {
    id: 'alonso',
    nome: 'Fernando Alonso',
    raridade: 'lendaria',
    atributo: 'tracao',
    bonus: 5,
    habilidade: 'iron-defense',
  },
  {
    id: 'prost',
    nome: 'Alain Prost',
    raridade: 'lendaria',
    atributo: 'curva',
    bonus: 5,
    habilidade: 'professor',
  },
  {
    id: 'schumacher',
    nome: 'Michael Schumacher',
    raridade: 'lendaria',
    atributo: 'reta',
    bonus: 5,
    habilidade: 'relentless',
  },
  {
    id: 'senna',
    nome: 'Ayrton Senna',
    raridade: 'mitica',
    atributo: 'curva',
    bonus: 6,
    naChuva: 4,
    habilidade: 'rain-master',
  },
];

export const NIVEL_MAXIMO_DO_TOKEN = 3;
/** O nível do jogador que abre cada slot (o 1º já vem aberto). */
export const NIVEL_DE_CADA_SLOT = [1, 5, 12] as const;
/** O token de quem chega. */
export const TOKEN_INICIAL = 'novato';
/** Quem chega gira uma vez de graça. */
export const TROFEUS_INICIAIS = 1;
/** Troféus que o baú diamante traz. */
export const TROFEUS_DO_DIAMANTE = 1;
/** Fragmentos do token repetido que já está no nível máximo. */
export const FRAGMENTOS_DO_TOKEN: Readonly<Record<Raridade, number>> = {
  comum: 5,
  rara: 15,
  epica: 50,
  lendaria: 150,
  mitica: 500,
};

/** Troféus de cada nível novo do jogador. */
export const TROFEUS_POR_NIVEL = 2;

/** Os troféus da corrida: terminar já dá um, o pódio e a vitória dão mais. */
export function trofeusDaCorrida(posicao: number, abandonou: boolean) {
  if (abandonou) return 0;
  return posicao === 1 ? 3 : posicao <= 3 ? 2 : 1;
}

/**
 * A chance de cada raridade, igual em todo giro (somam 1). O Senna é o único
 * mítico: 0,001%, sem garantia.
 */
export const CHANCES_DA_ROLETA = {
  comum: 0.75,
  rara: 0.2,
  epica: 0.045,
  lendaria: 0.00499,
  mitica: 0.00001,
} as const satisfies Record<Raridade, number>;

export const estadoDoPilotoSchema = z.object({
  trofeus: z.number().int().min(0),
  /** Os tokens ganhos: id → nível. */
  tokens: z.record(z.string().max(40), z.number().int().min(1).max(NIVEL_MAXIMO_DO_TOKEN)),
  /** O primeiro token que corre, que também dá o capacete (sem ele: nenhum). */
  emUso: z.string().max(40).optional(),
  /** Os tokens de cada slot (sem ele, só o `emUso`, no 1º). */
  slots: z.array(z.string().max(40).nullable()).max(NIVEL_DE_CADA_SLOT.length).optional(),
  /** Os pontos de nível já postos em cada atributo do piloto. */
  pontos: pontosDistribuidosSchema.optional(),
  /** Dos saves de quando a roleta tinha garantia. Não vale mais nada. */
  garantia: z
    .object({ lendaria: z.number().int().min(0), mitica: z.number().int().min(0) })
    .optional(),
});

export type EstadoDoPilotoDTO = z.infer<typeof estadoDoPilotoSchema>;

export function pilotoNovo(): EstadoDoPilotoDTO {
  return { trofeus: TROFEUS_INICIAIS, tokens: { [TOKEN_INICIAL]: 1 }, emUso: TOKEN_INICIAL };
}

/** O piloto da conta. Quem jogava antes do Novato também tem ele. */
export function pilotoDe(
  inventario: { piloto?: EstadoDoPilotoDTO | undefined } | null | undefined,
): EstadoDoPilotoDTO {
  const piloto = inventario?.piloto;
  if (!piloto) return pilotoNovo();
  if (piloto.tokens[TOKEN_INICIAL]) return piloto;
  return { ...piloto, tokens: { ...piloto.tokens, [TOKEN_INICIAL]: 1 } };
}

export function tokenPorId(id: string | undefined) {
  return TOKENS.find((token) => token.id === id) ?? null;
}

export function slotsDoNivel(nivel: number) {
  return NIVEL_DE_CADA_SLOT.filter((minimo) => nivel >= minimo).length;
}

/** O que está em cada slot, só com tokens que a pessoa tem (null: vazio). */
export function slotsDoPiloto(piloto: EstadoDoPilotoDTO | undefined): (string | null)[] {
  const guardados = piloto?.slots ?? [piloto?.emUso ?? null];
  return NIVEL_DE_CADA_SLOT.map((_, indice) => {
    const id = guardados[indice] ?? null;
    return id !== null && piloto?.tokens[id] && guardados.indexOf(id) === indice ? id : null;
  });
}

function comSlots(piloto: EstadoDoPilotoDTO, slots: (string | null)[]): EstadoDoPilotoDTO {
  const novo = { ...piloto, slots };
  delete novo.emUso;
  const primeiro = slots.find((id) => id !== null);
  return primeiro ? { ...novo, emUso: primeiro } : novo;
}

/**
 * Põe o token no slot (sem slot: no primeiro vazio ou, com tudo cheio, no 1º).
 * Se ele já corre em outro slot, muda de lugar. Null se o slot está fechado ou
 * a pessoa não tem o token.
 */
export function equiparToken(
  piloto: EstadoDoPilotoDTO,
  nivel: number,
  token: string,
  slot?: number,
): EstadoDoPilotoDTO | null {
  const abertos = slotsDoNivel(nivel);
  if (!piloto.tokens[token] || (slot !== undefined && slot >= abertos)) return null;
  const slots = slotsDoPiloto(piloto);
  const vazio = slots.slice(0, abertos).indexOf(null);
  const alvo = slot ?? Math.max(0, vazio);
  const antes = slots.indexOf(token);
  if (antes !== -1) slots[antes] = slot === undefined ? token : (slots[alvo] ?? null);
  if (antes === -1 || slot !== undefined) slots[alvo] = token;
  return comSlots(piloto, slots);
}

/** Tira o token do slot (sem slot: tira todos). */
export function tirarToken(piloto: EstadoDoPilotoDTO, slot?: number): EstadoDoPilotoDTO {
  return comSlots(
    piloto,
    slotsDoPiloto(piloto).map((id, indice) => (slot === undefined || indice === slot ? null : id)),
  );
}

/** As habilidades dos tokens que correm. */
export function habilidadesDoPiloto(piloto: EstadoDoPilotoDTO | undefined): HabilidadeEquipada[] {
  return slotsDoPiloto(piloto).flatMap((id) => {
    const habilidade = id ? tokenPorId(id)?.habilidade : undefined;
    return id && habilidade ? [{ id: habilidade, nivel: piloto?.tokens[id] ?? 1 }] : [];
  });
}

/** O piloto de quem joga pronto para a pista: 50 + pontos + tokens. */
export function pilotoDoJogador(piloto: EstadoDoPilotoDTO | undefined) {
  return resolverPiloto(statsDoJogador(piloto?.pontos), habilidadesDoPiloto(piloto));
}

/** Pontos do token no nível dado. */
export function pontosDoToken({ bonus }: TokenDePiloto, nivel: number) {
  return bonus + Math.max(1, nivel) - 1;
}

export const giroSchema = z.object({
  token: z.string(),
  nivel: z.number().int(),
  resultado: z.enum(['novo', 'subiu', 'repetido']),
  /** Fragmentos do repetido no nível máximo. */
  fragmentos: z.number().int(),
});

export type GiroDTO = z.infer<typeof giroSchema>;

/** A raridade de um sorteio de 0 a 1: da mais rara para a mais comum. */
function raridadeDoGiro(valor: number): Raridade {
  let ate = 0;
  for (const raridade of ['mitica', 'lendaria', 'epica', 'rara'] as const) {
    ate += CHANCES_DA_ROLETA[raridade];
    if (valor < ate) return raridade;
  }
  return 'comum';
}

/** Gira a roleta com um troféu. Null sem troféu. */
export function girarRoleta(
  piloto: EstadoDoPilotoDTO,
  sortear: () => number,
): { piloto: EstadoDoPilotoDTO; giro: GiroDTO } | null {
  if (piloto.trofeus < 1) return null;

  const raridade = raridadeDoGiro(sortear());
  const daRaridade = TOKENS.filter((token) => token.raridade === raridade && !token.inicial);
  const indice = Math.min(daRaridade.length - 1, Math.floor(sortear() * daRaridade.length));
  const { id } = daRaridade[indice] as TokenDePiloto;
  const antes = piloto.tokens[id] ?? 0;
  const nivel = Math.min(NIVEL_MAXIMO_DO_TOKEN, antes + 1);
  const resultado = antes === 0 ? 'novo' : nivel > antes ? 'subiu' : 'repetido';

  const comToken = { ...piloto, tokens: { ...piloto.tokens, [id]: nivel } };
  const correndo = slotsDoPiloto(piloto).filter((slot) => slot !== null);
  // O primeiro token da roleta já entra no lugar do Novato.
  const entra = correndo.every((slot) => slot === TOKEN_INICIAL);

  return {
    piloto: {
      ...(entra ? (equiparToken(tirarToken(comToken), 1, id) ?? comToken) : comToken),
      trofeus: piloto.trofeus - 1,
    },
    giro: {
      token: id,
      nivel,
      resultado,
      fragmentos: resultado === 'repetido' ? FRAGMENTOS_DO_TOKEN[raridade] : 0,
    },
  };
}

/** O que o token em uso soma no carro nesta corrida. */
export function bonusDoToken(
  piloto: EstadoDoPilotoDTO | undefined,
  choveNaCorrida: boolean,
): Partial<Record<Atributo, number>> {
  const bonus: Partial<Record<Atributo, number>> = {};
  for (const id of slotsDoPiloto(piloto)) {
    const token = id === null ? null : tokenPorId(id);
    const nivel = token && piloto?.tokens[token.id];
    if (!token || !nivel) continue;
    const pontos = pontosDoToken(token, nivel) + (choveNaCorrida ? (token.naChuva ?? 0) : 0);
    bonus[token.atributo] = (bonus[token.atributo] ?? 0) + pontos;
  }
  return bonus;
}

/** Pôr um token num slot, ou tirar (token null). Sem slot, vale o primeiro vazio. */
export const pedidoDoTokenSchema = z.object({
  token: z.string().max(40).nullable(),
  slot: z
    .number()
    .int()
    .min(0)
    .max(NIVEL_DE_CADA_SLOT.length - 1)
    .optional(),
});

/** Subir 1 num atributo, ou null para devolver todos os pontos. */
export const pedidoDoAtributoSchema = z.object({
  atributo: z.enum(ATRIBUTOS_DO_PILOTO).nullable(),
  /** Quantas vezes subir de uma vez: para quando os pontos acabam (padrão: 1). */
  quantos: z.number().int().min(1).max(100).optional(),
});

export type PedidoDoAtributoDTO = { atributo: AtributoDoPiloto | null; quantos?: number };
