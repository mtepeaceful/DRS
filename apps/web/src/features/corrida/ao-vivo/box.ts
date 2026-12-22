import type { Composto, VoltaDaCorrida } from '@drs/contracts';
import { type MapaDaVolta, posicaoNoRelogio, tempoEm } from './relogio';

/**
 * A parada de cada carro: quando chega, quanto fica e de que equipe é o box.
 * O motor decide quanto cada um perde (`box` da volta) e a ordem na tela segue
 * o `progresso` de sempre. O caminho do carro no pit lane está em pit-lane.ts.
 */

/** Metade do pit lane, em fração da volta, sem os dados da pista (pit-lane.ts tem o de cada uma). */
export const MEIA_DO_PIT = Math.round(720 * 0.035) / 720;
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
  /** O box da equipe (0 = o primeiro do pit lane, 1 = o último). */
  noPit: number;
}

/** O box de cada equipe (0 = o primeiro, 1 = o último): as garagens coloridas do cenário, na ordem das equipes. */
export function boxDaEquipe(equipes: readonly string[], equipe: string) {
  // 22 garagens em fila, duas por equipe: o carro para no meio das duas.
  const vaga = Math.max(0, equipes.indexOf(equipe)) % 11;
  return (vaga * 2 + 0.5) / 21;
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
      noPit,
    };
  }
  return null;
}

/** Saindo do box na classificação. */
export interface SaindoDoBox {
  /** Onde está, em fração da volta. */
  onde: number;
  /** km/h na tela (limitador). */
  kmh: number;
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
  /** Onde fica o box da equipe (fração da volta; antes da linha, negativo). */
  box: number,
  /** Onde o pit lane devolve o carro à pista (fração da volta). */
  saida = MEIA_DO_PIT,
): { pit: SaindoDoBox | null; progresso: number; alfa?: number } | null {
  if (fracao <= -SAIDA_NA_CLASSIFICACAO || fracao >= 1 + DEPOIS_DA_VOLTA_RAPIDA) return null;
  if (fracao < 0) {
    const k = 1 - -fracao / SAIDA_NA_CLASSIFICACAO;
    return {
      pit: { onde: box + (saida - box) * k * k, kmh: KMH_NO_PIT * Math.min(1, k * 2) },
      progresso: 0,
    };
  }
  // A volta começa na saída do pit lane e termina na linha.
  const ritmo = 1 - saida;
  if (fracao <= 1) return { pit: null, progresso: saida + fracao * ritmo };
  // Depois da linha: freia até parar logo depois da quadriculada e some ali,
  // em vez de seguir a toda velocidade e sumir no meio da pista.
  const x = (fracao - 1) / DEPOIS_DA_VOLTA_RAPIDA;
  return {
    pit: null,
    progresso: 1 + DEPOIS_DA_VOLTA_RAPIDA * ritmo * (x - (x * x) / 2),
    alfa: x < 0.4 ? 1 : Math.max(0, 1 - (x - 0.4) / 0.6),
  };
}
