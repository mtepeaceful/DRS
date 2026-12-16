import {
  type BandeiraDaCorrida,
  circuitoDaCorrida,
  type Clima,
  type Composto,
  type CorridaAoVivoDTO,
  OVERTAKE_NA_HORA,
  velocidadeMedia,
  type VoltaDaCorrida,
} from '@drs/contracts';
import { type Pista, velocidadeDeVerdade } from '../pista';
import { type FaseDoSafetyCar, faseDoSafetyCar } from './desenhar';
import { janelaDoDrs, temDueloDeDrs } from './duelo';
import {
  ARRANQUE,
  diferencaParaOLider,
  type GridNaPista,
  type MapaDaVolta,
  ordemNaTela,
  type PosicaoNaTela,
  pneuNaTela,
  posicaoNoRelogio,
} from './relogio';

/**
 * O quadro da corrida: tudo o que a tela mostra num instante `t` do relógio,
 * sem canvas nem three.js. O 2D de hoje (desenhar.ts) e a futura cena 3D
 * leem o mesmo quadro, então os dois mostram exatamente a mesma corrida.
 */

export interface CarroNoQuadro {
  indice: number;
  /** Posição na ordem da tela (1 = na frente). */
  posicao: number;
  /** Voltas andadas, com fração. */
  progresso: number;
  /** Onde está na volta, de 0 a 1. */
  fracao: number;
  /** Ponto no traçado (mundo de 0 a 1000) e a direção (rad) para onde aponta. */
  ponto: readonly [number, number];
  direcao: number;
  /** Lado na pista, de −1 a 1. Fica em 0 até o motor mandar o lado. */
  faixa: number;
  /**
   * Velocidade na tela (km/h): o perfil do traçado escalado pela média real
   * da volta (comprimento da pista ÷ tempo da volta do motor).
   */
  kmh: number;
  noBox: boolean;
  ativo: boolean;
  composto: Composto | null;
  desgaste: number | null;
  /** Bateria (%) na volta que o carro está correndo. */
  bateria: number | null;
  /** DRS: fechado, liberado nesta volta ou com a asa aberta (só dentro da zona). */
  drs: 'fechado' | 'liberado' | 'aberto';
  /** Boost (corridas antigas) nesta volta. */
  boost: boolean;
  dano: boolean;
  clipping: boolean;
  /** Segundos para o líder (null sem dados). */
  diferenca: number | null;
  destaque: 'voce' | 'rival' | null;
  pintura?: string | undefined;
}

export interface QuadroDaCorrida {
  t: number;
  /** A volta que o líder está correndo (pode passar do total depois da chegada). */
  volta: number;
  /** Progresso do líder (voltas com fração). */
  lider: number;
  /** A bandeira da volta do líder (undefined depois da chegada). */
  bandeira: BandeiraDaCorrida | undefined;
  chuva: boolean;
  clima: Clima | undefined;
  /** Onde foi o incidente da amarela (0 a 1). */
  trecho: number | undefined;
  safetyCar: { fracao: number; fase: FaseDoSafetyCar } | null;
  /** Duelo de DRS: liberado para alguém nesta volta (undefined nas corridas sem duelo). */
  drsAtivo: boolean | undefined;
  carros: CarroNoQuadro[];
  /** Os índices dos carros na ordem da tela. */
  ordem: number[];
  /** As posições cruas de cada carro (para quem ainda desenha por elas). */
  posicoes: PosicaoNaTela[];
}

export interface OpcoesDoQuadro {
  /** O seu carro (null: só assistindo). */
  voce: number | null;
  /** Os adversários em destaque (o rival ou os outros jogadores da sala). */
  rivais?: ReadonlySet<number> | undefined;
}

/** A distância entre duas vagas do grid no mundo (~8 m na escala do carro, que tem ~20). */
const VAGA_NO_MUNDO = 30;
const GRIDS = new WeakMap<Pista, GridNaPista>();

/** O grid de largada desta pista: a distância entre vagas em voltas. */
export function gridDaPista(pista: Pick<Pista, 'pontos'>): GridNaPista {
  let grid = GRIDS.get(pista as Pista);
  if (!grid) {
    let total = 0;
    const { pontos } = pista;
    for (let i = 0; i < pontos.length; i += 1) {
      const a = pontos[i] ?? [0, 0];
      const b = pontos[(i + 1) % pontos.length] ?? [0, 0];
      total += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    grid = { vaga: total > 0 ? VAGA_NO_MUNDO / total : 0.006 };
    GRIDS.set(pista as Pista, grid);
  }
  return grid;
}

/** O quadro da corrida no relógio `t`. */
export function quadroDaCorrida(
  corrida: Pick<CorridaAoVivoDTO, 'circuito' | 'carros' | 'voltas' | 'tempoDaVolta'>,
  voltas: readonly VoltaDaCorrida[],
  t: number,
  pista: Pista,
  mapa: MapaDaVolta | undefined,
  { voce, rivais = new Set() }: OpcoesDoQuadro,
): QuadroDaCorrida {
  const posicoes = corrida.carros.map((_, indice) =>
    posicaoNoRelogio(voltas, indice, t, corrida.tempoDaVolta, mapa, gridDaPista(pista)),
  );
  const ordem = ordemNaTela(posicoes);
  const lider = Math.max(...posicoes.map((posicao) => posicao.progresso));
  const volta = Math.floor(lider) + 1;
  const voltaDoLider = voltas[Math.min(volta, voltas.length - 1)];
  const fase = faseDoSafetyCar(voltas, volta);
  const duelo = temDueloDeDrs(voltas);
  const primeiro = ordem[0] ?? 0;
  const circuito = circuitoDaCorrida(corrida.circuito);

  const carros = corrida.carros.map((carro, indice): CarroNoQuadro => {
    const posicao = posicoes[indice] as PosicaoNaTela;
    const daVolta = voltas[Math.max(1, Math.floor(posicao.progresso) + 1)]?.carros[indice];
    const overtake = daVolta?.overtake;
    const comOvertake = overtake ? t >= overtake[0] && t < overtake[1] : false;
    const [x, y] = pista.pontoEm(posicao.progresso);
    const [fx, fy] = pista.pontoEm(posicao.progresso + 0.003);
    const fracao = ((posicao.progresso % 1) + 1) % 1;
    const pneu = pneuNaTela(voltas, indice, posicao);
    const naZona = janelaDoDrs(pista.zonaDoDrs, posicao.progresso).fase === 'zona';
    const liberado = Boolean(
      voltas[Math.max(1, Math.floor(posicao.progresso) + 1) - 1]?.carros[indice]?.drs,
    );
    return {
      indice,
      posicao: ordem.indexOf(indice) + 1,
      progresso: posicao.progresso,
      fracao,
      ponto: [x, y],
      direcao: Math.atan2(fy - y, fx - x),
      faixa: 0,
      // No grid parado: 0; na arrancada, sobe ~45 km/h por segundo até a velocidade da pista.
      kmh:
        posicao.ativo && !posicao.noBox
          ? (posicao.noGrid ? Math.min(1, Math.max(0, ((t + ARRANQUE) * 45) / 300)) : 1) *
            (circuito?.comprimento
              ? velocidadeDeVerdade(
                  pista,
                  circuito,
                  fracao,
                  daVolta?.kmh ?? velocidadeMedia(circuito, corrida.tempoDaVolta),
                ) * (comOvertake ? 1 + OVERTAKE_NA_HORA.ganhoPorSegundo : 1)
              : pista.velocidadeEm(fracao))
          : 0,
      noBox: posicao.noBox,
      ativo: posicao.ativo,
      composto: pneu?.composto ?? null,
      desgaste: pneu?.desgaste ?? null,
      bateria: daVolta?.bateria ?? null,
      drs: daVolta?.asaAberta && naZona ? 'aberto' : liberado ? 'liberado' : 'fechado',
      // Overtake de 11 s: o fogo só enquanto está ligado, não na volta inteira.
      boost: overtake ? comOvertake : Boolean(daVolta?.boost),
      dano: Boolean(daVolta?.dano),
      clipping: Boolean(daVolta?.clipping),
      diferenca: diferencaParaOLider(
        voltas,
        posicoes,
        indice,
        primeiro,
        corrida.tempoDaVolta,
        corrida.voltas,
      ),
      destaque: indice === voce ? 'voce' : rivais.has(indice) ? 'rival' : null,
      ...(carro.pintura ? { pintura: carro.pintura } : {}),
    };
  });

  return {
    t,
    volta,
    lider,
    bandeira: volta > corrida.voltas ? undefined : voltaDoLider?.bandeira,
    chuva: Boolean(voltaDoLider?.chuva),
    clima: voltaDoLider?.clima,
    trecho: voltaDoLider?.trecho,
    safetyCar: fase ? { fracao: lider - Math.floor(lider), fase } : null,
    drsAtivo: duelo
      ? Boolean(
          voltas[volta - 1]?.carros.some((carro) => carro.drs) &&
          (voltaDoLider?.bandeira ?? 'verde') === 'verde',
        )
      : undefined,
    carros,
    ordem,
    posicoes,
  };
}

/**
 * A volta rápida da classificação na tela: cada carro sai `espaco` ms depois
 * do anterior e leva `duracao` ms na volta. Quem está na pista (com a fração
 * da volta) e quem já cruzou a linha.
 */
export function quadroDaVoltaRapida(
  ordem: readonly number[],
  decorrido: number,
  espaco: number,
  duracao: number,
) {
  const naPista: number[] = [];
  const progresso = new Map<number, number>();
  const cruzaram: number[] = [];
  ordem.forEach((carro, posicao) => {
    const fracao = (decorrido - posicao * espaco) / duracao;
    if (fracao >= 1) cruzaram.push(carro);
    else if (fracao > 0) {
      naPista.push(carro);
      progresso.set(carro, fracao);
    }
  });
  return { naPista, progresso, cruzaram };
}
