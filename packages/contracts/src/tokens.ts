import { z } from 'zod';
import type { Atributo } from './garagem.js';
import { type Raridade } from './raridade.js';

/**
 * Os tokens de piloto: cada um dá ao carro um pouco do que aquele piloto faz
 * de melhor. Saem de uma roleta girada com troféus, a moeda rara que vem do
 * evento da semana e do baú diamante. Um token corre por vez; o repetido sobe
 * o nível dele. A sorte vem de fora (do servidor).
 */

export interface TokenDePiloto {
  id: string;
  /** O nome do piloto, igual nas duas línguas. */
  nome: string;
  raridade: Exclude<Raridade, 'comum'>;
  atributo: Atributo;
  /** Pontos no nível 1 (cada nível soma mais 1). */
  bonus: number;
  /** Só vale com chuva na corrida. */
  naChuva?: true;
}

export const TOKENS: readonly TokenDePiloto[] = [
  { id: 'gasly', nome: 'Pierre Gasly', raridade: 'rara', atributo: 'reta', bonus: 2 },
  { id: 'albon', nome: 'Alexander Albon', raridade: 'rara', atributo: 'tracao', bonus: 2 },
  { id: 'sainz', nome: 'Carlos Sainz', raridade: 'rara', atributo: 'curva', bonus: 2 },
  { id: 'bearman', nome: 'Oliver Bearman', raridade: 'rara', atributo: 'frenagem', bonus: 2 },
  { id: 'norris', nome: 'Lando Norris', raridade: 'epica', atributo: 'reta', bonus: 3 },
  { id: 'russell', nome: 'George Russell', raridade: 'epica', atributo: 'tracao', bonus: 3 },
  { id: 'leclerc', nome: 'Charles Leclerc', raridade: 'epica', atributo: 'curva', bonus: 3 },
  { id: 'piastri', nome: 'Oscar Piastri', raridade: 'epica', atributo: 'frenagem', bonus: 3 },
  { id: 'verstappen', nome: 'Max Verstappen', raridade: 'lendaria', atributo: 'reta', bonus: 5 },
  { id: 'hamilton', nome: 'Lewis Hamilton', raridade: 'lendaria', atributo: 'frenagem', bonus: 5 },
  {
    id: 'senna',
    nome: 'Ayrton Senna',
    raridade: 'mitica',
    atributo: 'curva',
    bonus: 10,
    naChuva: true,
  },
];

export const NIVEL_MAXIMO_DO_TOKEN = 3;
/** Quem chega gira uma vez de graça. */
export const TROFEUS_INICIAIS = 1;
/** Troféus que o baú diamante traz. */
export const TROFEUS_DO_DIAMANTE = 1;
/** Fragmentos do token repetido que já está no nível máximo. */
export const FRAGMENTOS_DO_TOKEN = 100;

/** A chance de cada raridade na roleta (somam 1). */
export const CHANCES_DA_ROLETA = { rara: 0.7, epica: 0.23, lendaria: 0.06, mitica: 0.01 } as const;
/** Giros até a raridade sair garantida. */
export const GARANTIA_DA_ROLETA = { lendaria: 10, mitica: 40 } as const;

export const estadoDoPilotoSchema = z.object({
  trofeus: z.number().int().min(0),
  /** Os tokens ganhos: id → nível. */
  tokens: z.record(z.string().max(40), z.number().int().min(1).max(NIVEL_MAXIMO_DO_TOKEN)),
  /** O token que corre (sem ele: nenhum). */
  emUso: z.string().max(40).optional(),
  /** Giros desde o último de cada raridade garantida. */
  garantia: z.object({ lendaria: z.number().int().min(0), mitica: z.number().int().min(0) }),
});

export type EstadoDoPilotoDTO = z.infer<typeof estadoDoPilotoSchema>;

export function pilotoNovo(): EstadoDoPilotoDTO {
  return { trofeus: TROFEUS_INICIAIS, tokens: {}, garantia: { lendaria: 0, mitica: 0 } };
}

export function pilotoDe(
  inventario: { piloto?: EstadoDoPilotoDTO | undefined } | null | undefined,
) {
  return inventario?.piloto ?? pilotoNovo();
}

export function tokenPorId(id: string | undefined) {
  return TOKENS.find((token) => token.id === id) ?? null;
}

/** Pontos do token no nível dado. */
export function pontosDoToken({ bonus }: TokenDePiloto, nivel: number) {
  return bonus + Math.max(1, nivel) - 1;
}

/** Quantos giros faltam para cada garantia (1 = o próximo). */
export function faltaNaRoleta({ garantia }: EstadoDoPilotoDTO) {
  return {
    lendaria: Math.max(1, GARANTIA_DA_ROLETA.lendaria - garantia.lendaria),
    mitica: Math.max(1, GARANTIA_DA_ROLETA.mitica - garantia.mitica),
  };
}

export const giroSchema = z.object({
  token: z.string(),
  nivel: z.number().int(),
  resultado: z.enum(['novo', 'subiu', 'repetido']),
  /** Fragmentos do repetido no nível máximo. */
  fragmentos: z.number().int(),
});

export type GiroDTO = z.infer<typeof giroSchema>;

function raridadeDoGiro({ garantia }: EstadoDoPilotoDTO, valor: number): TokenDePiloto['raridade'] {
  if (garantia.mitica + 1 >= GARANTIA_DA_ROLETA.mitica) return 'mitica';

  const { mitica, lendaria, epica } = CHANCES_DA_ROLETA;
  if (valor < mitica) return 'mitica';
  if (valor < mitica + lendaria || garantia.lendaria + 1 >= GARANTIA_DA_ROLETA.lendaria) {
    return 'lendaria';
  }
  return valor < mitica + lendaria + epica ? 'epica' : 'rara';
}

/** Gira a roleta com um troféu. Null sem troféu. */
export function girarRoleta(
  piloto: EstadoDoPilotoDTO,
  sortear: () => number,
): { piloto: EstadoDoPilotoDTO; giro: GiroDTO } | null {
  if (piloto.trofeus < 1) return null;

  const raridade = raridadeDoGiro(piloto, sortear());
  const daRaridade = TOKENS.filter((token) => token.raridade === raridade);
  const indice = Math.min(daRaridade.length - 1, Math.floor(sortear() * daRaridade.length));
  const { id } = daRaridade[indice] as TokenDePiloto;
  const antes = piloto.tokens[id] ?? 0;
  const nivel = Math.min(NIVEL_MAXIMO_DO_TOKEN, antes + 1);
  const resultado = antes === 0 ? 'novo' : nivel > antes ? 'subiu' : 'repetido';

  return {
    piloto: {
      ...piloto,
      trofeus: piloto.trofeus - 1,
      tokens: { ...piloto.tokens, [id]: nivel },
      // O primeiro token já entra no carro.
      emUso: piloto.emUso ?? id,
      garantia: {
        lendaria:
          raridade === 'lendaria' || raridade === 'mitica' ? 0 : piloto.garantia.lendaria + 1,
        mitica: raridade === 'mitica' ? 0 : piloto.garantia.mitica + 1,
      },
    },
    giro: {
      token: id,
      nivel,
      resultado,
      fragmentos: resultado === 'repetido' ? FRAGMENTOS_DO_TOKEN : 0,
    },
  };
}

/** O que o token em uso soma no carro nesta corrida. */
export function bonusDoToken(
  piloto: EstadoDoPilotoDTO | undefined,
  choveNaCorrida: boolean,
): Partial<Record<Atributo, number>> {
  const token = tokenPorId(piloto?.emUso);
  const nivel = token && piloto?.tokens[token.id];
  if (!token || !nivel || (token.naChuva && !choveNaCorrida)) return {};

  return { [token.atributo]: pontosDoToken(token, nivel) };
}

export const pedidoDoTokenSchema = z.object({ token: z.string().max(40).nullable() });
