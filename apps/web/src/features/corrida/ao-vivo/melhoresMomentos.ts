import type { EventoAoVivo, VoltaDaCorrida } from '@drs/contracts';

/**
 * Os melhores momentos de uma corrida, tirados dos eventos de cada volta:
 * ultrapassagens (as do jogador e as no topo valem mais), batidas, quebras,
 * safety car, bandeira vermelha, chuva, volta mais rápida. Só leitura: não
 * muda a corrida nem o motor.
 */

export type TipoDeMomento =
  | 'ultrapassagem'
  | 'batida'
  | 'quebra'
  | 'furo'
  | 'toque'
  | 'safety-car'
  | 'vsc'
  | 'bandeira-vermelha'
  | 'chuva'
  | 'chuva-para'
  | 'volta-mais-rapida'
  | 'largada-queimada'
  | 'punicao';

export interface Momento {
  tipo: TipoDeMomento;
  volta: number;
  /** Quem fez (ou sofreu) o momento. */
  carro?: number;
  /** O outro carro (quem foi ultrapassado ou tocado). */
  alvo?: number;
  /** A posição que o carro de `carro` passou a ter, nas ultrapassagens. */
  posicao?: number;
  /** Tempo da volta (volta mais rápida), em s. */
  tempo?: number;
  /** O evento da volta, para quem mostra montar a frase com o texto da corrida. */
  evento: EventoAoVivo;
  /** Vale mais quando é do jogador. */
  seu: boolean;
  peso: number;
}

const BASE: Record<TipoDeMomento, number> = {
  'bandeira-vermelha': 8,
  batida: 7,
  'safety-car': 6,
  'volta-mais-rapida': 6,
  quebra: 5,
  chuva: 5,
  'chuva-para': 4,
  vsc: 4,
  furo: 4,
  'largada-queimada': 4,
  ultrapassagem: 3,
  toque: 3,
  punicao: 3,
};

/** Quantos momentos do mesmo tipo entram na lista (o jogador sempre entra). */
const LIMITE_POR_TIPO: Partial<Record<TipoDeMomento, number>> = {
  ultrapassagem: 3,
  toque: 1,
  quebra: 2,
  furo: 1,
};

export function tipoDoMomento(evento: EventoAoVivo): TipoDeMomento | null {
  switch (evento.tipo) {
    case 'ultrapassagem':
    case 'batida':
    case 'quebra':
    case 'furo':
    case 'toque':
    case 'safety-car':
    case 'vsc':
    case 'bandeira-vermelha':
    case 'chuva':
    case 'chuva-para':
    case 'volta-mais-rapida':
    case 'largada-queimada':
    case 'punicao':
      return evento.tipo;
    default:
      return null;
  }
}

/**
 * Os melhores momentos, em ordem de corrida (volta a volta).
 * `voce` é o índice do carro do jogador (null: quem vê não corre).
 */
export function melhoresMomentos(
  voltas: readonly VoltaDaCorrida[],
  voce: number | null,
  limite = 6,
): Momento[] {
  const total = Math.max(1, (voltas.at(-1)?.volta ?? 1) - 1);
  const candidatos: Momento[] = [];

  for (const volta of voltas) {
    const antes = voltas[volta.volta - 1];
    for (const evento of volta.eventos) {
      const tipo = tipoDoMomento(evento);
      if (!tipo) continue;
      const envolvidos = [evento.carro, evento.alvo].filter(
        (carro): carro is number => carro !== undefined,
      );
      const seu = voce !== null && envolvidos.includes(voce);
      let peso = BASE[tipo];
      if (seu) peso += 4;
      // No topo: os 3 primeiros antes da volta ou de quem fez a ultrapassagem.
      const nasPrimeiras = envolvidos.some((carro) => {
        const posicao = antes?.ordem.indexOf(carro) ?? -1;
        return posicao >= 0 && posicao < 3;
      });
      if (nasPrimeiras) peso += 3;
      // O fim da corrida pesa mais do que o meio.
      if (volta.volta > total * 0.8) peso += 1;
      const posicao =
        tipo === 'ultrapassagem' && evento.carro !== undefined
          ? volta.ordem.indexOf(evento.carro) + 1
          : undefined;
      candidatos.push({
        tipo,
        volta: volta.volta,
        ...(evento.carro === undefined ? {} : { carro: evento.carro }),
        ...(evento.alvo === undefined ? {} : { alvo: evento.alvo }),
        ...(posicao ? { posicao } : {}),
        ...(evento.tempo === undefined ? {} : { tempo: evento.tempo }),
        evento,
        seu,
        peso,
      });
    }
  }

  const usados = new Map<TipoDeMomento, number>();
  const escolhidos = candidatos
    .sort((a, b) => b.peso - a.peso || a.volta - b.volta)
    .filter((momento) => {
      const maximo = LIMITE_POR_TIPO[momento.tipo] ?? 2;
      const ja = usados.get(momento.tipo) ?? 0;
      if (momento.seu) return true;
      if (ja >= maximo) return false;
      usados.set(momento.tipo, ja + 1);
      return true;
    })
    .slice(0, limite);

  return escolhidos.sort((a, b) => a.volta - b.volta || b.peso - a.peso);
}

export interface LinhaDoPodio {
  carro: number;
  posicao: number;
  /** Diferença para o vencedor, em s (0 no vencedor). */
  diferenca: number;
}

/** O pódio: os 3 primeiros que terminaram a corrida, com a diferença para o vencedor. */
export function podioDaCorrida(final: VoltaDaCorrida | undefined): LinhaDoPodio[] {
  if (!final) return [];
  const terminaram = final.ordem.filter((carro) => final.carros[carro]?.tempo != null);
  const vencedor = terminaram[0];
  const tempoDoVencedor = vencedor === undefined ? 0 : (final.carros[vencedor]?.tempo ?? 0);
  return terminaram.slice(0, 3).map((carro, indice) => ({
    carro,
    posicao: indice + 1,
    diferenca: Math.max(0, (final.carros[carro]?.tempo ?? 0) - tempoDoVencedor),
  }));
}

/** As posições que o jogador ganhou (positivo) ou perdeu da largada à chegada. */
export function saldoDePosicoes(voltas: readonly VoltaDaCorrida[], voce: number | null) {
  if (voce === null) return null;
  const largada = voltas[0]?.ordem.indexOf(voce) ?? -1;
  const chegada = voltas.at(-1)?.ordem.indexOf(voce) ?? -1;
  if (largada < 0 || chegada < 0) return null;
  return { largada: largada + 1, chegada: chegada + 1, saldo: largada - chegada };
}
