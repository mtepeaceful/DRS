import type { Clima, Composto, ModoDoMotor, VoltaDaCorrida } from '@drs/contracts';
import { janelaDoOvertake } from '../../ao-vivo/overtake';
import {
  type GridNaPista,
  type MapaDaVolta,
  pneuNaTela,
  type PosicaoNaTela,
  posicaoNoRelogio,
} from '../../ao-vivo/relogio';

/** De quanto em quanto tempo o resultado do motor da corrida é consultado (s). */
const NO = 0.1;

/** O que o motor da corrida (o mesmo do servidor) manda para um carro neste instante. */
export interface Referencia {
  /** Metros desde a largada e o ritmo na volta (m/s). */
  distancia: number;
  velocidade: number;
  posicao: PosicaoNaTela;
  composto: Composto;
  /** De 0 a 1. */
  desgaste: number;
  bateria: number;
  modo: ModoDoMotor;
  overtake: readonly [number, number] | undefined;
  clima: Clima;
}

interface NoDaReferencia {
  t: number;
  distancia: number;
  velocidade: number;
  dados: Omit<Referencia, 'distancia' | 'velocidade'>;
}

/**
 * As voltas que o motor da corrida já decidiu, lidas a 10 Hz e ligadas por retas. É o
 * árbitro: a física segue esta referência, então a chegada na tela é a do servidor.
 */
export class ReferenciaDaCorrida {
  private voltas: VoltaDaCorrida[] = [];
  private nos: (readonly [NoDaReferencia, NoDaReferencia] | undefined)[] = [];
  private ate = -Infinity;

  constructor(
    private readonly comprimento: number,
    private readonly tempoDaVolta: number,
    private readonly mapa: MapaDaVolta,
    private readonly grid: GridNaPista,
  ) {}

  /** Põe as voltas a partir de `de` (e corta o que vier depois delas). */
  receber(de: number, voltas: readonly VoltaDaCorrida[], total: number) {
    this.voltas = [...this.voltas.slice(0, de), ...voltas].slice(0, total);
    this.nos = [];
  }

  get todas(): readonly VoltaDaCorrida[] {
    return this.voltas;
  }

  get carros() {
    return this.voltas[0]?.carros.length ?? 0;
  }

  /** Depois daqui o motor da corrida ainda não disse nada. */
  limitar(ate: number) {
    if (ate === this.ate) return;
    this.ate = ate;
    this.nos = [];
  }

  em(carro: number, t: number): Referencia {
    let par = this.nos[carro];
    if (!par || t < par[0].t || t >= par[1].t) {
      const inicio = Math.floor(t / NO + 1e-6) * NO;
      const a = par && Math.abs(par[1].t - inicio) < 1e-6 ? par[1] : this.ler(carro, inicio);
      par = [a, this.ler(carro, inicio + NO)];
      this.nos[carro] = par;
    }
    const [a, b] = par;
    const parte = Math.min(1, Math.max(0, (t - a.t) / NO));
    const { posicao } = a.dados;
    const { deslize } = posicao;
    return {
      ...a.dados,
      // O erro anda com o relógio: lido só a cada 0,1 s, o carro sairia da linha aos trancos.
      ...(deslize
        ? { posicao: { ...posicao, deslize: { ...deslize, desde: deslize.desde + (t - a.t) } } }
        : {}),
      distancia: a.distancia + (b.distancia - a.distancia) * parte,
      velocidade: a.velocidade + (b.velocidade - a.velocidade) * parte,
    };
  }

  private onde(carro: number, t: number) {
    return posicaoNoRelogio(this.voltas, carro, t, this.tempoDaVolta, this.mapa, this.grid);
  }

  private ler(carro: number, t: number): NoDaReferencia {
    const { voltas, comprimento } = this;
    // Além do que se sabe o carro pararia na linha: segue no ritmo em que vinha.
    const sabe = Math.min(t, this.ate);
    const posicao = this.onde(carro, sabe);
    const antes = this.onde(carro, sabe - NO / 2).progresso;
    const depois = sabe + NO / 2 <= this.ate ? this.onde(carro, sabe + NO / 2).progresso : null;
    const andou = depois === null ? (posicao.progresso - antes) / (NO / 2) : (depois - antes) / NO;
    const velocidade = Math.max(0, andou * comprimento);
    const volta = Math.max(1, Math.floor(posicao.progresso) + 1);
    const agora = voltas[volta]?.carros[carro];
    const anterior = voltas[volta - 1]?.carros[carro];
    const pneu = pneuNaTela(voltas, carro, posicao);
    const parte = Math.max(0, posicao.progresso - (volta - 1));
    const bateria = agora?.bateria ?? anterior?.bateria ?? 100;
    const daVolta = voltas[volta] ?? voltas[volta - 1];
    return {
      t,
      distancia: posicao.progresso * comprimento + velocidade * (t - sabe),
      velocidade,
      dados: {
        posicao,
        composto: pneu?.composto ?? 'medio',
        desgaste: (pneu?.desgaste ?? 0) / 100,
        bateria: ((anterior?.bateria ?? bateria) * (1 - parte) + bateria * parte) / 100,
        modo: agora?.motor ?? anterior?.motor ?? 'normal',
        overtake: janelaDoOvertake(voltas, carro, volta, t),
        clima: daVolta?.clima ?? (daVolta?.chuva ? 'leve' : 'seco'),
      },
    };
  }
}
