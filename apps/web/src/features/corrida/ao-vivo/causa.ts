import {
  type Composto,
  type FatoresDeRisco,
  multiplicadorDeRisco,
  type PecaDoCarro,
  type VoltaDaCorrida,
} from '@drs/contracts';
import { setorDoIncidente } from '../textos';
import { abandonoDe, type TemposDaCorrida } from './acontecimentos';
import { distanciaAteAFrente } from './relogio';

/**
 * Por que o carro saiu da corrida: a causa que mais pesou, com os mesmos fatores que o motor
 * usa para sortear o erro (multiplicadorDeRisco).
 */
export type TipoDeCausa =
  | 'peca'
  | 'quebra'
  | 'furo'
  | 'toque'
  | 'pneu-errado'
  | 'chuva'
  | 'pneu-gasto'
  | 'briga'
  | 'largada'
  | 'ataque'
  | 'asa'
  | 'azar';

export interface FimDeProva {
  /** Relógio da corrida (s) e a volta em que saiu. */
  em: number;
  volta: number;
  setor: number | null;
  /** Bateu (e não quebrou nem furou). */
  bateu: boolean;
  causa: TipoDeCausa;
  desgaste: number;
  composto: Composto;
  peca?: PecaDoCarro | undefined;
  /** O outro carro do toque. */
  outro?: number | undefined;
  /** Já tinha passado no box. */
  parou: boolean;
}

/** Uma causa só entra no cartão se aumentou o risco pelo menos isto. */
const PESA = 1.15;
/** Os vizinhos de disputa do motor: a menos de 1 s. */
const PERTO = 1;

function causaDaBatida(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  numero: number,
): TipoDeCausa {
  const volta = voltas[numero];
  const estado = volta?.carros[carro];
  if (!estado) return 'azar';
  const antes = voltas[numero - 1];
  const meu = antes?.carros[carro]?.tempo ?? null;
  const fatores: FatoresDeRisco = {
    consistencia: 50,
    clima: volta.clima ?? (volta.chuva ? 'leve' : 'seco'),
    composto: estado.composto,
    desgaste: estado.desgaste,
    distancia: distanciaAteAFrente(voltas.slice(0, numero), carro),
    perto: (antes?.carros ?? []).filter(
      ({ tempo }, k) =>
        k !== carro && tempo !== null && meu !== null && Math.abs(tempo - meu) < PERTO,
    ).length,
    motor: estado.motor,
    boost: estado.boost,
    momento: numero === 1 ? 'largada' : 'normal',
    tracao: 50,
    dano: Boolean(estado.dano),
  };
  const total = multiplicadorDeRisco(fatores);
  /** Quantas vezes o risco cairia sem este fator. */
  const sem = (muda: Partial<FatoresDeRisco>) =>
    total / multiplicadorDeRisco({ ...fatores, ...muda });
  const molhado = fatores.clima !== 'seco';
  const certo: Composto = fatores.clima === 'forte' ? 'chuva' : 'intermediario';
  const pesos: [TipoDeCausa, number][] = [
    ['pneu-errado', molhado ? sem({ composto: certo }) : 1],
    ['chuva', molhado ? sem({ clima: 'seco' }) / sem({ composto: certo }) : 1],
    ['pneu-gasto', sem({ desgaste: 0 })],
    ['briga', sem({ distancia: null, perto: 0 })],
    ['largada', sem({ momento: 'normal' })],
    ['ataque', sem({ motor: 'normal', boost: false })],
    ['asa', sem({ dano: false })],
  ];
  const maior = pesos.reduce((a, b) => (b[1] > a[1] ? b : a));
  return maior[1] >= PESA ? maior[0] : 'azar';
}

/** O fim da corrida de um carro, com a causa (null: ele não saiu). */
export function fimDeProva(corrida: TemposDaCorrida, carro: number): FimDeProva | null {
  const saida = abandonoDe(corrida, carro);
  if (!saida) return null;
  const { voltas } = corrida;
  const { evento, volta: numero, em } = saida;
  const volta = voltas[numero];
  const estado = volta?.carros[carro];
  if (!estado) return null;
  const toque = volta.eventos.find(
    ({ tipo, carro: a, alvo: b }) => tipo === 'toque' && (a === carro || b === carro),
  );
  const causa: TipoDeCausa =
    evento.tipo === 'furo'
      ? 'furo'
      : evento.tipo === 'quebra'
        ? evento.peca
          ? 'peca'
          : 'quebra'
        : toque
          ? 'toque'
          : causaDaBatida(voltas, carro, numero);
  return {
    em,
    volta: numero,
    setor: setorDoIncidente(evento.onde),
    bateu: evento.tipo === 'batida',
    causa,
    desgaste: Math.min(100, estado.desgaste),
    composto: estado.composto,
    ...(evento.peca ? { peca: evento.peca } : {}),
    ...(toque ? { outro: toque.carro === carro ? toque.alvo : toque.carro } : {}),
    parou: voltas
      .slice(0, numero + 1)
      .some((v) => v.eventos.some((e) => e.tipo === 'parada' && e.carro === carro)),
  };
}
