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
import { bandeiraEm } from './acontecimentos';
import { type FaseDoSafetyCar, faseDoSafetyCar } from './desenhar';
import { janelaDoDrs, temDueloDeDrs } from './duelo';
import { janelaDoOvertake, temOvertakeNaHora } from './overtake';
import {
  ARRANQUE,
  diferencaParaOLider,
  gridDaPista,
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
  /** Lado na pista, de −1 a 1 (o motor em tempo real manda; nas corridas antigas, 0). */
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
  /** Os adesivos da garagem (texto de decalquesParaTexto). */
  adesivos?: string | undefined;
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
  /** Parou de chover e a pista está secando: quanto ainda está molhada (null: não está). */
  molhada: number | null;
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

export { gridDaPista } from './relogio';

/** Na volta 1 o velocímetro sobe ~45 km/h por segundo desde a arrancada na vaga. */
function kmhDaLargada(t: number, progresso: number, kmh: number) {
  return progresso < 1 ? Math.min(kmh, Math.max(0, (t + ARRANQUE) * 45)) : kmh;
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
  // A bandeira só muda depois do incidente que a chamou, e não no começo da volta.
  const naPista = bandeiraEm({ voltas, tempoDaVolta: corrida.tempoDaVolta, mapa }, volta, t);
  const fase = naPista.bandeira === 'sc' ? faseDoSafetyCar(voltas, volta) : undefined;
  const duelo = temDueloDeDrs(voltas);
  const primeiro = ordem[0] ?? 0;
  const circuito = circuitoDaCorrida(corrida.circuito);

  const carros = corrida.carros.map((carro, indice): CarroNoQuadro => {
    const posicao = posicoes[indice] as PosicaoNaTela;
    const suaVolta = Math.max(1, Math.floor(posicao.progresso) + 1);
    const daVolta = voltas[suaVolta]?.carros[indice];
    const comOvertake = janelaDoOvertake(voltas, indice, suaVolta, t) !== undefined;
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
      // Motor em tempo real: o lado que o motor mandou (ataque, defesa); senão, 0.
      faixa: posicao.lado ?? 0,
      // No grid parado: 0; na arrancada, sobe ~45 km/h por segundo até a velocidade da pista
      // (e, na volta 1, nunca acima disso). O 2D e o 3D mostram este mesmo número.
      kmh: kmhDaLargada(
        t,
        posicao.progresso,
        posicao.ativo && !posicao.noBox
          ? (posicao.noGrid ? Math.min(1, Math.max(0, ((t + ARRANQUE) * 45) / 300)) : 1) *
              (circuito?.comprimento
                ? velocidadeDeVerdade(
                    pista,
                    circuito,
                    fracao,
                    daVolta?.kmh ?? velocidadeMedia(circuito, corrida.tempoDaVolta),
                  ) * (comOvertake ? 1 + OVERTAKE_NA_HORA.ganhoPorSegundo : 1)
                : pista.velocidadeEm(fracao)) *
              (posicao.ritmo ?? 1)
          : 0,
      ),
      noBox: posicao.noBox,
      ativo: posicao.ativo,
      composto: pneu?.composto ?? null,
      desgaste: pneu?.desgaste ?? null,
      bateria: daVolta?.bateria ?? null,
      drs: daVolta?.asaAberta && naZona ? 'aberto' : liberado ? 'liberado' : 'fechado',
      // Overtake de 11 s: o fogo só enquanto está ligado, não na volta inteira.
      boost: temOvertakeNaHora(voltas) ? comOvertake : Boolean(daVolta?.boost),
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
      ...(carro.adesivos ? { adesivos: carro.adesivos } : {}),
    };
  });

  return {
    t,
    volta,
    lider,
    bandeira: volta > corrida.voltas ? undefined : naPista.bandeira,
    chuva: Boolean(voltaDoLider?.chuva),
    molhada: voltaDoLider?.molhada ?? null,
    clima: voltaDoLider?.clima,
    trecho: naPista.trecho,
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
