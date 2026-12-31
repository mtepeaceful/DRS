import type { EventoAoVivo, VoltaDaCorrida } from '@drs/contracts';
import { type Trecho, trechoDoAcontecimento } from '../primeira-pessoa/diretor';
import { type Acontecimento, acontecimentosAte, type TemposDaCorrida } from './acontecimentos';
import { melhoresMomentos } from './melhoresMomentos';

/** Os momentos da corrida na linha do tempo e na lista: o que entra, com que ícone e filtro. */
export const FILTROS = ['tudo', 'seus', 'batidas', 'ultrapassagens'] as const;
export type FiltroDeMomentos = (typeof FILTROS)[number];

/** O ícone de cada tipo, do que pesa mais ao que pesa menos (o resto fica fora da linha). */
const ICONES = {
  'bandeira-vermelha': 'vermelha',
  batida: 'batida',
  quebra: 'quebra',
  furo: 'pneu',
  'safety-car': 'amarela',
  vsc: 'amarela',
  chuva: 'chuva',
  'chuva-para': 'sol',
  toque: 'batida',
  dano: 'batida',
  ultrapassagem: 'ultrapassagem',
} as const satisfies Partial<Record<EventoAoVivo['tipo'], string>>;
export type IconeDoMomento = (typeof ICONES)[keyof typeof ICONES];
export const iconeDo = ({ tipo }: EventoAoVivo): IconeDoMomento | undefined =>
  (ICONES as Partial<Record<EventoAoVivo['tipo'], IconeDoMomento>>)[tipo];
/** Quando dois caem no mesmo lugar da linha, aparece o que pesa mais. */
const PESO: readonly string[] = Object.keys(ICONES);

const ACIDENTES = new Set<EventoAoVivo['tipo']>(['batida', 'quebra', 'furo', 'toque', 'dano']);
/** De todo mundo, isto só enche a lista: ficam os seus e os do rival. */
const SO_DE_PERTO = new Set<EventoAoVivo['tipo']>([
  'tentativa',
  'overtake',
  'boost',
  'drs',
  'parada',
  'peca',
  'bateria',
  'combustivel',
  'bandeira-azul',
]);

export interface QuemVe {
  voce: number | null;
  rivais: ReadonlySet<number>;
}

const envolve = ({ carro, alvo }: EventoAoVivo, quem: (carro: number) => boolean) =>
  (carro !== undefined && quem(carro)) || (alvo !== undefined && quem(alvo));

/** O que já aconteceu até `t` e interessa a quem vê, em ordem de relógio. */
export function momentosAte(corrida: TemposDaCorrida, t: number, { voce, rivais }: QuemVe) {
  return acontecimentosAte(corrida, t).filter(
    ({ evento }) =>
      !SO_DE_PERTO.has(evento.tipo) || envolve(evento, (k) => k === voce || rivais.has(k)),
  );
}

export function filtrar(
  momentos: readonly Acontecimento[],
  filtro: FiltroDeMomentos,
  voce: number | null,
) {
  if (filtro === 'tudo') return [...momentos];
  return momentos.filter(({ evento }) =>
    filtro === 'seus'
      ? envolve(evento, (k) => k === voce)
      : filtro === 'batidas'
        ? ACIDENTES.has(evento.tipo)
        : evento.tipo === 'ultrapassagem',
  );
}

export interface PontoDaLinha {
  /** O lugar na linha, de 0 a `LUGARES` - 1. */
  lugar: number;
  /** O momento que aparece e todos os que caíram no mesmo lugar. */
  principal: Acontecimento;
  todos: Acontecimento[];
}

/** Quantos ícones cabem lado a lado numa tela de celular. */
export const LUGARES = 12;

/** A linha do tempo: os momentos com ícone, juntos quando caem no mesmo lugar. */
export function linhaDoTempo(
  momentos: readonly Acontecimento[],
  duracao: number,
  { voce, soDestaques }: { voce: number | null; soDestaques: boolean },
): PontoDaLinha[] {
  const lugares = new Map<number, Acontecimento[]>();
  for (const momento of momentos) {
    const { evento, em } = momento;
    if (!iconeDo(evento)) continue;
    // Com tudo na tela, ultrapassagem de quem não é você só enche a linha.
    if (soDestaques && evento.tipo === 'ultrapassagem' && !envolve(evento, (k) => k === voce))
      continue;
    const lugar = Math.min(LUGARES - 1, Math.max(0, Math.floor((em / duracao) * LUGARES)));
    lugares.set(lugar, [...(lugares.get(lugar) ?? []), momento]);
  }
  return [...lugares].map(([lugar, todos]) => ({
    lugar,
    todos,
    principal: todos.reduce((a, b) =>
      PESO.indexOf(b.evento.tipo) < PESO.indexOf(a.evento.tipo) ? b : a,
    ),
  }));
}

/** Os trechos de vários momentos, sem repetir a mesma cena (a batida e a bandeira dela). */
export function trechosDe(corrida: TemposDaCorrida, momentos: readonly Acontecimento[]): Trecho[] {
  const trechos: Trecho[] = [];
  for (const momento of momentos) {
    const trecho = trechoDoAcontecimento(corrida, momento);
    if (!trecho) continue;
    const repetido = trechos.some(
      (outro) =>
        outro.carro === trecho.carro &&
        Math.abs((outro.instante ?? outro.de) - (trecho.instante ?? trecho.de)) < 4,
    );
    if (!repetido) trechos.push(trecho);
  }
  return trechos.sort((a, b) => a.de - b.de);
}

/** O melhor da corrida, para assistir de uma vez. */
export function destaques(
  corrida: TemposDaCorrida,
  momentos: readonly Acontecimento[],
  voce: number | null,
): Acontecimento[] {
  const escolhidos = new Set(
    melhoresMomentos(corrida.voltas as VoltaDaCorrida[], voce, 8).map(({ evento }) => evento),
  );
  return momentos.filter(({ evento }) => escolhidos.has(evento));
}
