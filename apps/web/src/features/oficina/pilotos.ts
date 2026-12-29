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
};

/** O que o token faz: "+3 Velocidade" ou "+10 Curvas na chuva". */
export function efeitoDoToken(token: TokenDePiloto, nivel: number, idioma: Idioma) {
  const chuva = idioma === 'en' ? ' in the rain' : ' na chuva';
  const pontos = `+${pontosDoToken(token, nivel)} ${nomeDoAtributo(token.atributo, idioma)}`;
  return token.naChuva ? pontos + chuva : pontos;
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
