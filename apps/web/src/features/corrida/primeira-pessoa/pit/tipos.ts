// Pit stop em 3D: o que as partes trocam entre si (só tipos e nomes, sem three.js).
//
// O quadro do box: origem no chão, no meio do carro parado; x para a frente do carro, y para
// cima, z para a DIREITA de quem dirige. Metros e segundos. `u` é o relógio da parada:
// 0 = o carro parou e a equipe começa; negativo = chegando.

import type { NotaDaPorca } from '@drs/contracts';

/** Frente/trás e direita (z > 0)/esquerda. A ordem é a de todas as listas de 4. */
export const CANTOS = ['FD', 'FE', 'TD', 'TE'] as const;
export type Canto = (typeof CANTOS)[number];

/** Uma roda do carro parado, medida no modelo. */
export interface RodaNoBox {
  canto: Canto;
  /** O meio da roda com o carro no chão. */
  x: number;
  y: number;
  z: number;
  raio: number;
  /** Até onde a roda vai para fora (|z| da face de fora). */
  face: number;
  /** O índice em `carro.rodas` e na cena do minigame (CenaDoPitPop). */
  noCarro: number;
  daCena: number;
}

export interface LugarDoBox {
  x: number;
  y: number;
  z: number;
  /** rotation.y do quadro do box no mundo. */
  rumo: number;
  /** Subida do pit lane (rad): o quadro inteiro inclina junto, como o carro. */
  inclina: number;
  /** De que lado ficam as garagens (sinal de z). */
  garagem: 1 | -1;
  /** Do meio do carro até a parede ou a porta da garagem (m): 12 no normal, 1,5 no aperto. */
  fundo: number;
}

export type Funcao =
  | 'pistola'
  | 'tira'
  | 'poe'
  | 'macaco-frente'
  | 'macaco-tras'
  | 'estabiliza'
  | 'asa'
  | 'reserva'
  | 'chefe'
  | 'vigia';

/** Uma das 22 pessoas. */
export interface Posto {
  id: string;
  funcao: Funcao;
  /** A roda dela (índice em CANTOS), para quem troca pneu. */
  roda?: number;
  /** Lado do carro (sinal de z); 0 = no meio. */
  lado: 1 | -1 | 0;
}

/** Os momentos de uma roda (em `u`). Só `apertou` e `livre` dependem do que o jogador fez. */
export interface TempoDaRoda {
  /** A pistola encosta na porca. */
  encosta: number;
  /** A porca solta e a roda velha começa a sair. */
  solta: number;
  /** A velha saiu do eixo; a nova está na frente dele; a nova encostou no cubo. */
  saiu: number;
  entrou: number;
  assentou: number;
  /** Quando o anel do minigame encosta. */
  alvo: number;
  /** O aperto de verdade e quando a roda ficou pronta (presa = porca espanada ou pneu preso). */
  apertou: number | undefined;
  livre: number | undefined;
  presa: boolean;
  /** A nota do aperto, para o tamanho do efeito (undefined = ainda não apertou). */
  nota?: NotaDaPorca | undefined;
}

export type FaseDaParada = 'esperando' | 'chegando' | 'trocando' | 'descendo' | 'saindo';

/** O outro carro da equipe no mesmo box (em `u` desta parada): quando chega e quando sai. */
export interface ColegaNoBox {
  chega: number;
  saiu: number;
}

/** Tudo o que se sabe da parada num instante. As outras partes só leem. */
export interface QuadroDoPit {
  u: number;
  fase: FaseDaParada;
  rodas: readonly TempoDaRoda[];
  /** Quando os macacos descem e quando o carro sai (undefined = ainda não se sabe). */
  desce: number | undefined;
  liberado: number | undefined;
  /** Quanto cada eixo está levantado (m). */
  frente: number;
  tras: number;
  /** Quando o carro anda: igual a `liberado`, ou depois dele se há trânsito no pit lane. */
  saiu: number | undefined;
  /** O sinal do box: verde no instante em que o carro anda. */
  verde: boolean;
  /** As quatro porcas perfeitas: a equipe comemora quando o carro sai. */
  perfeita?: boolean;
  /** Só quando o colega para logo antes ou logo depois: a equipe já está (ou fica) no box. */
  colega?: ColegaNoBox | undefined;
}

/** Um objeto que a equipe segura, no quadro do box (rotação na ordem YXZ). */
export interface ObjetoNoBox {
  x: number;
  y: number;
  z: number;
  /** Rotação em y (para onde aponta) e em z (bico para cima). */
  rumo: number;
  arfa: number;
  /** Rotação em x: o pneu que se deita para um lado. */
  tomba?: number;
  /** 0 a 1: gatilho da pistola, alavanca do macaco. */
  acao: number;
  visivel: boolean;
}

export interface ObjetosDoBox {
  /** Um por canto. */
  pistolas: readonly ObjetoNoBox[];
  velhas: readonly ObjetoNoBox[];
  novas: readonly ObjetoNoBox[];
  macacoFrente: ObjetoNoBox;
  macacoTras: ObjetoNoBox;
  reservas: readonly ObjetoNoBox[];
}
