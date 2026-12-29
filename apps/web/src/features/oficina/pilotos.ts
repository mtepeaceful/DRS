import {
  type EquipeDaPeca,
  FORCA_DA_EQUIPE,
  pontosDoToken,
  type TokenDePiloto,
} from '@drs/contracts';
import type { Idioma } from '../../shared/i18n/idioma';
import { nomeDoAtributo } from './cartas';

/** O número de cada piloto, que vira a arte do token. */
export const NUMEROS_DOS_PILOTOS: Record<string, number> = {
  novato: 0,
  stroll: 18,
  ocon: 31,
  colapinto: 43,
  perez: 11,
  bottas: 77,
  lawson: 30,
  lindblad: 41,
  hadjar: 6,
  hulkenberg: 27,
  bortoleto: 5,
  antonelli: 12,
  alonso: 14,
  gasly: 10,
  albon: 23,
  sainz: 55,
  bearman: 87,
  norris: 1,
  russell: 63,
  leclerc: 16,
  piastri: 81,
  verstappen: 3,
  hamilton: 44,
  senna: 12,
  grosjean: 8,
  kobayashi: 10,
  barrichello: 11,
  button: 22,
  ricciardo: 3,
  raikkonen: 7,
  vettel: 5,
  mansell: 5,
  prost: 2,
  schumacher: 7,
};

/** O que o token faz: "+3 Velocidade" ou "+6 Curvas (+10 na chuva)". */
export function efeitoDoToken(token: TokenDePiloto, nivel: number, idioma: Idioma) {
  const chuva = idioma === 'en' ? ' in the rain' : ' na chuva';
  const pontos = `+${pontosDoToken(token, nivel)} ${nomeDoAtributo(token.atributo, idioma)}`;
  if (!token.naChuva) return pontos;
  return `${pontos} (+${pontosDoToken(token, nivel) + token.naChuva}${chuva})`;
}

/** O nome curto e a cor de cada equipe que dá bônus. */
export const EQUIPES_DO_BONUS: Record<EquipeDaPeca, { nome: string; cor: string }> = {
  ferrari: { nome: 'Ferrari', cor: '#ff3b30' },
  mclaren: { nome: 'McLaren', cor: '#ff9a2e' },
  mercedes: { nome: 'Mercedes', cor: '#2ee6c8' },
  'red-bull-racing': { nome: 'Red Bull', cor: '#7b93ff' },
};

export function forcaDaEquipe(equipe: EquipeDaPeca, idioma: Idioma) {
  return nomeDoAtributo(FORCA_DA_EQUIPE[equipe], idioma);
}
