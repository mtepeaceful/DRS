import { type Encenacao } from '../../ao-vivo/deslize';
import { MAX_LATERAL_ACCEL, MAX_LATERAL_SPEED } from './curva-fechada';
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
  /** O desvio pedido e a linha ideal no passo anterior (m), e quanto desconta da linha (m/s). */
  alvo: number;
  ideal: number;
  leva: number;
}

/**
 * Leva o carro ao desvio pedido, com amortecimento (sem balançar e sem pulo). Na curva
 * fechada (0 a 1) ele troca de lado mais devagar: rápido ali virava uma virada seca.
 */
export function estercar(estado: EstadoLateral, alvo: number, dt: number, fechada = 0) {
  const puxao = PUXAO + (MAX_LATERAL_ACCEL - PUXAO) * fechada;
  const maximo = LADO_POR_SEGUNDO + (MAX_LATERAL_SPEED - LADO_POR_SEGUNDO) * fechada;
  const a = VOLANTE * VOLANTE * (alvo - estado.desvio) - 2 * VOLANTE * estado.velocidade;
  const v = estado.velocidade + Math.max(-puxao, Math.min(puxao, a)) * dt;
  estado.velocidade = Math.max(-maximo, Math.min(maximo, v));
  estado.desvio += estado.velocidade * dt;
}

/** Em quanto tempo (s) o carro pega e larga o movimento da linha. */
const PEGA_A_LINHA = 0.12;

/**
 * Na curva fechada a linha ideal cruza a pista em poucos metros. Quem segura outro lado (defesa,
 * lado a lado) fica no lugar dele em vez de ir com a linha e voltar depois: aqui só se desconta
 * o que a linha andou. Mudar de ideia (sair para passar) é com o volante.
 */
export function acompanharAlvo(
  estado: EstadoLateral,
  pedido: number,
  ideal: number,
  perto: number,
  dt: number,
) {
  const alvo = pedido - ideal;
  const linhaAndou = estado.ideal - ideal;
  const mudou = alvo - estado.alvo;
  estado.alvo = alvo;
  estado.ideal = ideal;
  const desconta = Math.max(Math.min(0, linhaAndou), Math.min(Math.max(0, linhaAndou), mudou));
  estado.leva += ((desconta / dt) * perto - estado.leva) * Math.min(1, dt / PEGA_A_LINHA);
  estado.desvio += estado.leva * dt;
}

/**
 * Onde o carro fica de lado: a linha ideal mais o desvio, sem nunca passar do limite. O desvio
 * encolhe aos poucos conforme a borda chega. Cortar ali de uma vez fazia o carro bater numa
 * parede invisível e ricochetear na zebra.
 */
export function dentroDoLimite(ideal: number, desvio: number, limite: number) {
  const sobra = Math.max(0.05, desvio > 0 ? limite - ideal : limite + ideal);
  return ideal + desvio / (1 + (Math.abs(desvio) / sobra) ** 5) ** (1 / 5);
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

/** Quanto o erro já tirou o carro do lugar (m) e a que velocidade (m/s). */
export interface DesvioDoErro {
  metros: number;
  velocidade: number;
}

/** O carro escorrega para fora até esta velocidade e volta devagar para a linha (m/s). */
const SAI = 6;
const SAI_BATENDO = 9;
const VOLTA = 2.6;
/** A mola (rad/s) e a força de lado (m/s²) com que o erro leva o carro. */
const MOLA_DO_ERRO = 5;
const FORCA_DO_ERRO = 14;

/**
 * Um passo do erro: escorrega para fora e volta aos poucos. Sem o limite, um erro de dois décimos
 * jogava o carro na zebra e de volta a 50 km/h de lado, como se batesse num elástico.
 */
export function escorregarPeloErro(
  estado: DesvioDoErro,
  alvo: number,
  dt: number,
  batendo: boolean,
) {
  const w = MOLA_DO_ERRO;
  const a = w * w * (alvo - estado.metros) - 2 * w * estado.velocidade;
  const v = estado.velocidade + Math.max(-FORCA_DO_ERRO, Math.min(FORCA_DO_ERRO, a)) * dt;
  // Voltando é quando anda para dentro: o piloto traz o carro com calma.
  const voltando = v * estado.metros < 0;
  const maximo = voltando
    ? Math.max(VOLTA, Math.abs(estado.velocidade) - FORCA_DO_ERRO * dt)
    : batendo
      ? SAI_BATENDO
      : SAI;
  estado.velocidade = Math.max(-maximo, Math.min(maximo, v));
  estado.metros += estado.velocidade * dt;
  if (!alvo && Math.abs(estado.metros) < 0.01 && Math.abs(estado.velocidade) < 0.05) {
    estado.metros = 0;
    estado.velocidade = 0;
  }
}
