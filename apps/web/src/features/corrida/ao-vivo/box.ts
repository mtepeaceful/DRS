import type { Composto, VoltaDaCorrida } from '@drs/contracts';
import type { Pista } from '../pista';
import { type MapaDaVolta, posicaoNoRelogio, tempoEm } from './relogio';

/**
 * O caminho pelo pit lane. Só muda o desenho: o motor continua decidindo
 * quanto cada um perde no box (`box` da volta) e a ordem na tela segue o
 * `progresso` de sempre. Aqui sai onde desenhar o carro dentro dessa janela.
 *
 * Linha do tempo de uma parada (relógio da corrida):
 * - entrada: o carro sai da pista ~3,5% antes da linha e freia até o box;
 * - fila: espera o colega de equipe (se houver);
 * - parada: a equipe troca os pneus (`parado` segundos);
 * - saída: acelera até a faixa rápida e volta à pista ~3,5% depois da linha.
 */

/** Metade do pit lane, em fração da volta (o mesmo do cenário: 25 de 720 amostras). */
export const MEIA_DO_PIT = Math.round(720 * 0.035) / 720;
/** Distância do pit lane ao meio da pista (o mesmo do cenário). */
export const LADO_DO_PIT = 44;
/** O limitador do pit lane. */
export const KMH_NO_PIT = 80;

export interface ParadaNaTela {
  /** A volta em que o carro para (o box é no começo dela). */
  volta: number;
  /** Quando sai da pista, chega ao box, a equipe começa, termina e volta à pista. */
  entrada: number;
  chegou: number;
  trabalho: number;
  saiu: number;
  saida: number;
  parado: number;
  espera: number;
  lenta: boolean;
  jogada: boolean;
  /** O pneu velho e o novo. */
  antigo: Composto;
  novo: Composto;
  /** Onde fica o box da equipe no pit lane (0 = entrada, 1 = saída). */
  noPit: number;
}

/** O box de cada equipe: as garagens coloridas do cenário, na ordem das equipes. */
export function boxDaEquipe(equipes: readonly string[], equipe: string) {
  const vaga = Math.max(0, equipes.indexOf(equipe)) % 11;
  const k = vaga * 2;
  const i = -0.7 + (k / 21) * 1.4;
  return (i + 1) / 2;
}

/** As equipes na ordem em que aparecem (a vaga de cada uma no pit lane). */
export function equipesNaOrdem(carros: readonly { equipe: string }[]) {
  const lista: string[] = [];
  for (const carro of carros) if (!lista.includes(carro.equipe)) lista.push(carro.equipe);
  return lista;
}

/** O momento em que o carro passa por `alvo` (voltas, com fração), procurando entre `de` e `ate`. */
function quandoPassa(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  alvo: number,
  de: number,
  ate: number,
  tempoDaVolta: number,
  mapa: MapaDaVolta | undefined,
) {
  let baixo = de;
  let alto = ate;
  for (let passo = 0; passo < 22; passo += 1) {
    const meio = (baixo + alto) / 2;
    const { progresso } = posicaoNoRelogio(voltas, carro, meio, tempoDaVolta, mapa);
    if (progresso < alvo) baixo = meio;
    else alto = meio;
  }
  return (baixo + alto) / 2;
}

/**
 * A parada do carro em volta do relógio `t` (da entrada no pit lane até a
 * volta à pista), ou null quando ele não está no pit lane.
 */
export function paradaNoRelogio(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  t: number,
  tempoDaVolta: number,
  noPit: number,
  mapa?: MapaDaVolta,
  folga = 0,
): ParadaNaTela | null {
  for (let volta = 1; volta < voltas.length; volta += 1) {
    const inicio = tempoEm(voltas, carro, volta - 1);
    const fim = tempoEm(voltas, carro, volta);
    if (inicio === null) return null;
    if (fim === null) return null;
    if (t > fim + folga) continue;
    if (t < inicio - tempoDaVolta * 0.3 - folga) return null;
    const dados = voltas[volta]?.carros[carro];
    const box = dados?.box ?? null;
    if (box === null || box <= 0) continue;

    const evento = voltas[volta]?.eventos.find(
      (item) => item.tipo === 'parada' && item.carro === carro,
    );
    const parado = Math.max(0, Math.min(box, evento?.parado ?? 0));
    const espera = Math.max(0, Math.min(box - parado, evento?.espera ?? 0));
    const travessia = Math.max(0, box - parado - espera);
    const chegou = inicio + travessia / 2;
    const trabalho = chegou + espera;
    const saiu = trabalho + parado;
    const fimDoBox = inicio + box;
    // A entrada (na volta anterior) e a volta à pista (depois do box), pelo progresso de sempre.
    const entrada =
      volta > 1
        ? quandoPassa(
            voltas,
            carro,
            volta - 1 - MEIA_DO_PIT,
            inicio - tempoDaVolta * 0.3,
            inicio,
            tempoDaVolta,
            mapa,
          )
        : inicio;
    const saida = quandoPassa(
      voltas,
      carro,
      volta - 1 + MEIA_DO_PIT,
      fimDoBox,
      fim,
      tempoDaVolta,
      mapa,
    );
    if (t < entrada - folga || t > saida + folga) return null;
    const antes = voltas[volta - 1]?.carros[carro];
    return {
      volta,
      entrada,
      chegou,
      trabalho,
      saiu,
      saida,
      parado,
      espera,
      lenta: Boolean(evento?.lenta),
      jogada: Boolean(evento?.jogada),
      antigo: antes?.composto ?? dados?.composto ?? 'medio',
      novo: (evento?.composto ?? dados?.composto ?? 'medio') as Composto,
      noPit: dentroDoPit(noPit),
    };
  }
  return null;
}

const dentroDoPit = (valor: number) => Math.min(0.9, Math.max(0.1, valor));

export interface NoPitLane {
  /** 0 a 1 ao longo do pit lane. */
  s: number;
  /** km/h na tela (limitador). */
  kmh: number;
  /** A equipe trabalhando: de 0 a 1 da parada (null fora dela). */
  trabalho: number | null;
  /** Parado no box (fila ou troca). */
  parado: boolean;
}

/** Onde no pit lane o carro está em `t`: freada constante até o box e aceleração constante até a saída. */
export function ondeNoPit(parada: ParadaNaTela, t: number): NoPitLane {
  const { entrada, chegou, trabalho, saiu, saida, noPit } = parada;
  if (t < chegou) {
    const dur = Math.max(0.001, chegou - entrada);
    const k = Math.min(1, Math.max(0, (t - entrada) / dur));
    return {
      s: noPit * (1 - (1 - k) ** 2),
      kmh: KMH_NO_PIT * (1 - k),
      trabalho: null,
      parado: false,
    };
  }
  if (t < saiu) {
    return {
      s: noPit,
      kmh: 0,
      trabalho: t >= trabalho && saiu > trabalho ? (t - trabalho) / (saiu - trabalho) : null,
      parado: true,
    };
  }
  const dur = Math.max(0.001, saida - saiu);
  const k = Math.min(1, Math.max(0, (t - saiu) / dur));
  return { s: noPit + (1 - noPit) * k * k, kmh: KMH_NO_PIT * k, trabalho: null, parado: false };
}

/** O ponto do mundo e a direção do carro no pit lane. */
export function pontoNoPit(pista: Pista, volta: number, s: number) {
  const ponto = (valor: number) => {
    const progresso = volta - 1 + (valor * 2 - 1) * MEIA_DO_PIT;
    const [x, y] = pista.pontoEm(progresso);
    const [fx, fy] = pista.pontoEm(progresso + 0.002);
    const angulo = Math.atan2(fy - y, fx - x);
    const parte = Math.abs(valor * 2 - 1);
    const k = Math.min(1, Math.max(0, (1 - parte) / 0.2));
    const lado = (LADO_DO_PIT + (pista.largura - 40) / 2) * k * k * (3 - 2 * k);
    return [x - Math.sin(angulo) * lado, y + Math.cos(angulo) * lado, angulo] as const;
  };
  const [x, y, angulo] = ponto(s);
  const [ax, ay] = ponto(Math.max(0, s - 0.01));
  const [bx, by] = ponto(Math.min(1, s + 0.01));
  const direcao = Math.hypot(bx - ax, by - ay) > 0.01 ? Math.atan2(by - ay, bx - ax) : angulo;
  return { x, y, direcao, lado: angulo + Math.PI / 2 };
}

/** Na classificação: quanto da volta (em fração do tempo dela) dura a saída do box e o fim da volta. */
export const SAIDA_NA_CLASSIFICACAO = 0.3;
/** Freia logo depois da quadriculada e some ali mesmo (~1,5% da volta), não no meio da reta seguinte. */
export const DEPOIS_DA_VOLTA_RAPIDA = 0.03;

/**
 * Onde um carro está na volta rápida da classificação, pela fração `fracao`
 * da animação dele: antes de 0 sai do box (pit lane, acelerando até a pista),
 * de 0 a 1 é a volta que vale (até cruzar a linha) e depois desacelera na
 * volta de desaquecimento e some. null quando não está na tela.
 */
export function naVoltaRapida(
  fracao: number,
  noPit: number,
): { pit: NoPitLane | null; progresso: number; alfa?: number } | null {
  if (fracao <= -SAIDA_NA_CLASSIFICACAO || fracao >= 1 + DEPOIS_DA_VOLTA_RAPIDA) return null;
  if (fracao < 0) {
    const k = 1 - -fracao / SAIDA_NA_CLASSIFICACAO;
    const inicio = Math.min(0.9, Math.max(0.1, noPit));
    return {
      pit: {
        s: inicio + (1 - inicio) * k * k,
        kmh: KMH_NO_PIT * k,
        trabalho: null,
        parado: false,
      },
      progresso: 0,
    };
  }
  // A volta começa na saída do pit lane e termina na linha.
  const ritmo = 1 - MEIA_DO_PIT;
  if (fracao <= 1) return { pit: null, progresso: MEIA_DO_PIT + fracao * ritmo };
  // Depois da linha: freia até parar logo depois da quadriculada e some ali,
  // em vez de seguir a toda velocidade e sumir no meio da pista.
  const x = (fracao - 1) / DEPOIS_DA_VOLTA_RAPIDA;
  return {
    pit: null,
    progresso: 1 + DEPOIS_DA_VOLTA_RAPIDA * ritmo * (x - (x * x) / 2),
    alfa: x < 0.4 ? 1 : Math.max(0, 1 - (x - 0.4) / 0.6),
  };
}
