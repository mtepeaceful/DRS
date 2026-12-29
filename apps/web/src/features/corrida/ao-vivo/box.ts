import { type Composto, tempoDoConserto, type VoltaDaCorrida } from '@drs/contracts';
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

/** Quanto a equipe parou a mais para consertar o carro nesta volta (s). */
export function consertoDaParada(voltas: readonly VoltaDaCorrida[], carro: number, volta: number) {
  const consertou = voltas[volta]?.eventos.some(
    (item) => item.tipo === 'parada' && item.carro === carro && item.conserto,
  );
  const pecas = voltas[volta - 1]?.carros[carro]?.pecas;
  return consertou && pecas ? tempoDoConserto(pecas) : 0;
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
