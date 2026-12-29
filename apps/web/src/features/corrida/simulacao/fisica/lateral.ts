import { type Encenacao } from '../../ao-vivo/deslize';
import { type MapaDaPista, trechoDe, valorEm } from './mapa-da-pista';

/** De lado o carro anda no máximo isto (m/s): uma faixa em pouco mais de 1 s. */
export const LADO_POR_SEGUNDO = 2.4;
/** A mola do volante: rapidez (rad/s) e a aceleração de lado que ela aceita (m/s²). */
const VOLANTE = 2.2;
const PUXAO = 6;

export interface EstadoLateral {
  /** Metros do traçado ideal (+ = esquerda). */
  desvio: number;
  velocidade: number;
}

/** Leva o carro ao desvio pedido, com amortecimento (sem balançar e sem pulo). */
export function estercar(estado: EstadoLateral, alvo: number, dt: number) {
  const a = VOLANTE * VOLANTE * (alvo - estado.desvio) - 2 * VOLANTE * estado.velocidade;
  const v = estado.velocidade + Math.max(-PUXAO, Math.min(PUXAO, a)) * dt;
  estado.velocidade = Math.max(-LADO_POR_SEGUNDO, Math.min(LADO_POR_SEGUNDO, v));
  estado.desvio += estado.velocidade * dt;
}

/** O jeito de cada piloto: um pouco mais aberto ou fechado, mudando devagar pela volta. */
export function jeitoDoPiloto(carro: number, s: number, linha: number, chuva: boolean) {
  const jeito = Math.sin(s / 170 + carro * 1.7) * 0.28 + Math.sin(s / 61 + carro * 2.9) * 0.12;
  // Na chuva a borracha da linha seca escorrega: ele procura o asfalto limpo.
  return chuva ? jeito - 0.45 * linha + Math.sin(s / 90 + carro) * 0.35 : jeito;
}

export const cabeNaPista = (mapa: MapaDaPista, s: number, lado: number) => {
  const limite = mapa.limite[trechoDe(mapa, s)] ?? 0;
  return Math.max(-limite, Math.min(limite, lado));
};

/** Onde o erro põe o carro (m do meio da pista), a partir de onde ele estaria. */
export function ladoNoErro(
  mapa: MapaDaPista,
  s: number,
  normal: number,
  cena: Encenacao,
  fora: 1 | -1,
) {
  const alvo = fora * (valorEm(mapa, mapa.meia, s) + cena.borda);
  return normal + (alvo - normal) * cena.peso;
}
