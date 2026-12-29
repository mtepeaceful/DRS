import { type CapaceteDeCima, desenharCapacete } from './capacete-de-cima';
import {
  alvoDaPorca,
  CEDO_DEMAIS,
  type Composto,
  erroDaEquipe,
  janelaDoAnel,
  notaDaParada,
  notaDaPorca,
  type NotaDaPorca,
  ORDEM_DAS_PORCAS,
  PERDA_DA_ESPANADA,
  type ParadaJogada,
  tempoDaParadaJogada,
  TARDE_DEMAIS,
} from '@drs/contracts';

/**
 * Pit Pop: a sua parada no box vista de perto (o corte da TV). O carro entra
 * no pit lane, para, a equipe troca os pneus e você aperta as porcas: um anel
 * fecha em volta de cada porca e você aperta (Espaço, clique ou toque) quando
 * ele encosta. Sem apertar nada, a equipe faz sozinha.
 *
 * O tempo da cena (`u`) é o relógio da corrida menos o momento em que a
 * equipe começa: negativo chegando, positivo parado e saindo.
 */

export interface TextosDoPitPop {
  notas: Record<NotaDaPorca, string>;
  parada: Record<ReturnType<typeof notaDaParada>['nota'], string>;
  perfeitas: (quantas: number) => string;
  automatico: string;
  jogar: string;
  soAssistir: string;
  presoTexto: string;
  limitador: string;
  combo: (vezes: number) => string;
}

export interface FotoDoCarro {
  imagem: HTMLImageElement | null;
  /** Altura ÷ comprimento da foto. */
  proporcao: number;
  /** Caixas das 4 rodas, de 0 a 1 na foto: [x0, x1, y0, y1] (x pela frente). */
  rodas: readonly (readonly [number, number, number, number])[];
  /** O capacete do piloto, desenhado por cima da foto. */
  capacete?: CapaceteDeCima | null;
}

export interface DadosDoPitPop {
  foto: FotoDoCarro;
  /** Cor da equipe e a segunda cor do macacão. */
  cor: string;
  cor2: string;
  /** O tempo da equipe (pela nota dos mecânicos) e o parado que o motor mandou. */
  base: number;
  parado: number;
  /** Segundos a mais para consertar o carro: valem também quando a parada é sua. */
  conserto?: number;
  /** Pneu preso no automático (o motor mandou `lenta`). */
  lenta: boolean;
  antigo: Composto;
  novo: Composto;
  /** Dá para jogar (corrida sozinho e a opção "eu aperto"). */
  jogavel: boolean;
  hora: 'dia' | 'entardecer' | 'noite';
  /** PC fraco: sem grão, sombras nem degradês. */
  leve: boolean;
  textos: TextosDoPitPop;
}

export const COR_DO_COMPOSTO: Record<Composto, string> = {
  macio: '#e10600',
  medio: '#f5c400',
  duro: '#f2f2f2',
  intermediario: '#39b54a',
  chuva: '#0f6fd6',
};

const COR_DA_NOTA: Record<NotaDaPorca, string> = {
  perfeito: '#b44dff',
  bom: '#22c55e',
  ok: '#f5c400',
  espanou: '#ff3b3b',
};

const COR_DA_PARADA = { perfeita: '#b44dff', rapida: '#22c55e', boa: '#f5c400', lenta: '#ff3b3b' };

// ---------- contas ----------
const cl = (v: number) => Math.min(1, Math.max(0, v));
const suave = (t: number) => {
  const v = cl(t);
  return v * v * (3 - 2 * v);
};
const sai = (t: number) => 1 - (1 - cl(t)) ** 3;
const mola = (t: number) => {
  const v = cl(t);
  return 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2;
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Comprimento do carro no mundo da cena (80 km/h = 147 por segundo). */
const COMP = 37;
const V = 147;
const SOMBRA = [3, 4] as const;
const SOL = [-0.6, -0.8] as const;

type Ponto = readonly [number, number];

function bez(p0: Ponto, p1: Ponto, p2: Ponto, p3: Ponto, n = 60) {
  const pts: Ponto[] = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const a = (1 - t) ** 3;
    const b = 3 * (1 - t) ** 2 * t;
    const c = 3 * (1 - t) * t * t;
    const d = t ** 3;
    pts.push([
      a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
      a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
    ]);
  }
  return pts;
}

function caminho(pts: readonly Ponto[]) {
  const comprimentos = [0];
  for (let i = 1; i < pts.length; i += 1) {
    const [ax, ay] = pts[i - 1] ?? [0, 0];
    const [bx, by] = pts[i] ?? [0, 0];
    comprimentos.push((comprimentos[i - 1] ?? 0) + Math.hypot(bx - ax, by - ay));
  }
  const total = comprimentos.at(-1) ?? 0;
  const em = (distancia: number): Ponto => {
    const s = Math.max(0, Math.min(total, distancia));
    let i = 1;
    while (i < comprimentos.length - 1 && (comprimentos[i] ?? 0) < s) i += 1;
    const de = comprimentos[i - 1] ?? 0;
    const k = (s - de) / ((comprimentos[i] ?? 0) - de || 1);
    const [ax, ay] = pts[i - 1] ?? [0, 0];
    const [bx, by] = pts[i] ?? [0, 0];
    return [lerp(ax, bx, k), lerp(ay, by, k)];
  };
  const angulo = (s: number) => {
    const [a, b] = em(s - 1.5);
    const [c, d] = em(s + 1.5);
    return Math.atan2(d - b, c - a);
  };
  return { em, angulo, total };
}

// Entrada: faixa rápida em y = 31, esterça e para na marca (0,0). Saída: o contrário.
const ENTRA = caminho(bez([-130, 31], [-62, 31], [-46, 0], [0, 0]));
const SAI = caminho(bez([0, 0], [46, 0], [62, 31], [130, 31]));
/** Freada constante: chega a 0 exatamente na marca. Aceleração constante na saída. */
export const T_ENTRA = (2 * ENTRA.total) / V;
export const T_SAI = (2 * SAI.total) / V;
/** Quanto antes da parada a cena aparece e quanto depois da saída ela some. */
export const ANTES_DO_PIT_POP = T_ENTRA + 0.9;
// Depois da saída, o placar da parada fica ~1,8 s e a cena some em fade (TelaDaCorrida.module.css).
export const DEPOIS_DO_PIT_POP = T_SAI + 1.8;
/** Solto o carro, a corrida volta à velocidade escolhida depois disto (s). */
export const FIM_DO_TEMPO_REAL = 0.4;

interface Rotulo {
  roda: number;
  nota: NotaDaPorca;
  u: number;
}

interface Roda {
  x: number;
  y: number;
  w: number;
  h: number;
  frente: boolean;
}

/** O estado do minigame e o desenho da cena. */
export class CenaDoPitPop {
  readonly dados: DadosDoPitPop;
  private readonly janela: number;
  private readonly alvos: number[];
  private readonly solta: number[];
  private readonly altura: number;
  private readonly rodas: Roda[];
  /** Erro de cada porca (na ordem do minigame); undefined = ainda não. */
  readonly erros: (number | null | undefined)[] = [undefined, undefined, undefined, undefined];
  private readonly rotulos: Rotulo[] = [];
  private readonly encaixou: (number | undefined)[] = [];
  private readonly presoAte: (number | undefined)[] = [];
  private prox = 0;
  private combo = 0;
  /** Você apertou alguma porca (a parada é sua, não da equipe). */
  jogou = false;
  /** Quando os macacos descem e quando o carro sai (u). */
  private desce: number | undefined;
  liberado: number | undefined;
  /** O tempo parado da parada (o que vale na corrida). */
  paradoFinal: number | undefined;
  private camX = -200;
  private camY = 31;
  private px = 3.6;
  private giro = 0;
  private anguloAntes = 0;
  private uAntes: number | null = null;
  private padroes: { asfalto: CanvasPattern; trabalho: CanvasPattern; piso: CanvasPattern } | null =
    null;

  constructor(dados: DadosDoPitPop) {
    this.dados = dados;
    this.janela = janelaDoAnel(dados.base);
    this.alvos = [0, 1, 2, 3].map((k) => alvoDaPorca(dados.base, k));
    const soltaNaOrdem = this.alvos.map((alvo) => alvo - this.janela);
    this.solta = [0, 1, 2, 3].map(
      (roda) => soltaNaOrdem[ORDEM_DAS_PORCAS.indexOf(roda as 0 | 1 | 2 | 3)] ?? 0,
    );
    this.altura = COMP * dados.foto.proporcao;
    this.rodas = dados.foto.rodas.map(([x0, x1, y0, y1]) => ({
      x: ((x0 + x1) / 2) * COMP - COMP / 2,
      y: ((y0 + y1) / 2) * this.altura - this.altura / 2,
      w: (x1 - x0) * COMP * 1.06,
      h: (y1 - y0) * this.altura * 1.08,
      frente: x0 > 0.5,
    }));
  }

  /** O minigame está esperando o aperto agora. */
  esperandoAperto(u: number) {
    return this.dados.jogavel && u >= 0 && this.prox <= 3 && this.liberado === undefined;
  }

  /** Você apertou (Espaço, clique ou toque) no momento `u`. Devolve se valeu. */
  apertar(u: number) {
    if (!this.esperandoAperto(u)) return false;
    const alvo = this.alvos[this.prox] ?? 0;
    const erro = u - alvo;
    if (erro < -CEDO_DEMAIS) return false; // cedo demais: ignora (não pune o dedo nervoso)
    this.jogou = true;
    this.resolver(this.prox, Math.round(erro * 1000) / 1000, u);
    return true;
  }

  /** A jogada para mandar ao servidor (só quando você jogou e acabou). */
  jogada(): ParadaJogada | null {
    if (!this.jogou || this.prox <= 3) return null;
    return { toques: this.erros.map((erro) => (erro === undefined ? null : erro)) };
  }

  private resolver(k: number, erro: number | null, u: number) {
    const roda = ORDEM_DAS_PORCAS[k] ?? 0;
    const nota = notaDaPorca(erro);
    this.erros[k] = nota === 'espanou' ? null : erro;
    this.rotulos.push({ roda, nota, u });
    this.encaixou[roda] = u;
    if (nota === 'espanou') {
      this.presoAte[roda] = u + PERDA_DA_ESPANADA;
      this.combo = 0;
    } else {
      this.combo = nota === 'perfeito' ? this.combo + 1 : 0;
    }
    this.prox = k + 1;
  }

  /** Anda o minigame até `u` (a equipe no automático, as porcas que passaram, a saída). */
  atualizar(u: number) {
    if (u < 0) return;
    while (this.prox <= 3) {
      const alvo = this.alvos[this.prox] ?? 0;
      if (!this.jogou) {
        const erro = erroDaEquipe(this.dados.base, this.prox);
        if (u >= alvo + erro) {
          this.resolver(this.prox, Math.round(erro * 1000) / 1000, alvo + erro);
          continue;
        }
      }
      if (u > alvo + TARDE_DEMAIS) {
        this.resolver(this.prox, null, alvo + TARDE_DEMAIS);
        continue;
      }
      break;
    }
    if (this.prox > 3 && this.desce === undefined) {
      // Pneu preso no automático: a última roda trava até o fim do tempo do motor.
      if (!this.jogou && this.dados.lenta) {
        const ultima = ORDEM_DAS_PORCAS[3];
        this.presoAte[ultima] = Math.max(this.presoAte[ultima] ?? 0, this.dados.parado - 0.32);
      }
      const jogada = this.jogada();
      this.paradoFinal = jogada
        ? tempoDaParadaJogada(this.dados.base, jogada).parado + (this.dados.conserto ?? 0)
        : this.dados.parado;
      const natural = Math.max(
        ...this.encaixou.filter((v): v is number => v !== undefined),
        ...this.presoAte.filter((v): v is number => v !== undefined),
      );
      this.desce = Math.max(natural + 0.08, this.paradoFinal - 0.22);
      this.liberado = this.desce + 0.22;
    }
  }

  /** As notas na ordem (para o placar e os testes). */
  notas() {
    return this.erros.map((erro) => (erro === undefined ? null : notaDaPorca(erro)));
  }

  /** Para o box em 3D: quando a roda `i` solta, encaixa e fica presa, e de que lado ela está. */
  roda(i: number) {
    const r = this.rodas[i];
    return {
      solta: this.solta[i],
      encaixou: this.encaixou[i],
      presoAte: this.presoAte[i],
      frente: r?.frente ?? false,
      lado: Math.sign(r?.y ?? 1) || 1,
    };
  }

  /** Quando os macacos descem (u), depois da última porca. */
  get macacosDescem() {
    return this.desce;
  }

  /** O carro está parado no box agora (a equipe trabalhando). */
  parado(u: number) {
    return u >= 0 && (this.liberado === undefined || u < this.liberado);
  }

  /**
   * Só o que vai por cima do 3D (fundo transparente): o anel que fecha em cada
   * porca, a nota de cada aperto, o placar e a nota da parada. `naTela` diz onde
   * cada roda aparece na tela (px) e o raio dela.
   */
  desenharPorCima(
    c: CanvasRenderingContext2D,
    largura: number,
    altura: number,
    u: number,
    densidade: number,
    naTela: (roda: number) => { x: number; y: number; raio: number } | null,
  ) {
    this.atualizar(u);
    const parado = this.parado(u);
    const ui =
      densidade * Math.max(0.8, Math.min(largura / densidade / 960, altura / densidade / 600));
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, largura, altura);
    if (parado && this.dados.jogavel) {
      for (let k = this.prox; k <= Math.min(3, this.prox + 1); k += 1) {
        const r = naTela(ORDEM_DAS_PORCAS[k] ?? 0);
        if (!r) continue;
        const alvo = this.alvos[k] ?? 0;
        const kk = (u - (alvo - this.janela)) / this.janela;
        if (kk < 0) continue;
        const r0 = r.raio;
        const raio = Math.max(r0 * 0.6, lerp(r0 * 2.6, r0, kk));
        const vez = k === this.prox;
        const perto = vez && Math.abs(u - alvo) < 0.11;
        c.strokeStyle = 'rgba(255,255,255,0.6)';
        c.lineWidth = 2 * densidade;
        c.beginPath();
        c.arc(r.x, r.y, r0, 0, 7);
        c.stroke();
        c.strokeStyle = perto ? '#22c55e' : '#ffffff';
        c.globalAlpha =
          cl(kk * 3) * (kk > 1 ? Math.max(0, 1 - (kk - 1) * 2) : 1) * (vez ? 1 : 0.25);
        c.lineWidth = (perto ? 6 : 4) * densidade;
        c.beginPath();
        c.arc(r.x, r.y, raio, 0, 7);
        c.stroke();
        c.globalAlpha = 1;
      }
    }
    const { textos } = this.dados;
    for (const rotulo of this.rotulos) {
      const d = u - rotulo.u;
      const r = naTela(rotulo.roda);
      if (!r || d < 0) continue;
      if (d < 0.3 && rotulo.nota !== 'espanou') {
        c.strokeStyle = COR_DA_NOTA[rotulo.nota];
        c.globalAlpha = 1 - d / 0.3;
        c.lineWidth = 4 * densidade;
        c.beginPath();
        c.arc(r.x, r.y, r.raio * (1.1 + d * 4), 0, 7);
        c.stroke();
        c.globalAlpha = 1;
      }
      if (d > 0.9 || !parado) continue;
      const e = mola(d / 0.18);
      c.save();
      c.globalAlpha = 1 - suave((d - 0.6) / 0.3);
      c.translate(r.x, r.y - r.raio * 1.6 - 26 * d * ui);
      c.scale(e * ui, e * ui);
      c.font = '900 22px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 5;
      c.strokeStyle = '#0a0a0b';
      c.strokeText(textos.notas[rotulo.nota], 0, 0);
      c.fillStyle = COR_DA_NOTA[rotulo.nota];
      c.fillText(textos.notas[rotulo.nota], 0, 0);
      c.restore();
    }
    // No 3D o carro fica no meio da tela e o painel embaixo: o placar vai para o alto.
    this.placar(c, largura, altura, u, parado, ui, true);
    c.restore();
  }

  // ---------- desenho ----------

  desenhar(c: CanvasRenderingContext2D, largura: number, altura: number, u: number, densidade = 1) {
    const dt = this.uAntes === null ? 0 : Math.min(0.1, Math.max(0, u - this.uAntes));
    this.uAntes = u;
    this.atualizar(u);
    const parado = u >= 0 && (this.liberado === undefined || u < this.liberado);

    // Onde está o carro.
    let x: number;
    let y: number;
    let a: number;
    let vel: number;
    if (u < -T_ENTRA) {
      x = -130 + V * (u + T_ENTRA);
      y = 31;
      a = 0;
      vel = V;
    } else if (u < 0) {
      const k = (u + T_ENTRA) / T_ENTRA;
      const s = ENTRA.total * (1 - (1 - cl(k)) ** 2);
      [x, y] = ENTRA.em(s);
      a = ENTRA.angulo(Math.min(s, ENTRA.total - 2));
      vel = V * (1 - cl(k));
    } else if (parado) {
      x = 0;
      y = 0;
      a = 0;
      vel = 0;
    } else {
      const tt = u - (this.liberado ?? 0);
      if (tt < T_SAI) {
        const k = tt / T_SAI;
        const s = SAI.total * k * k;
        [x, y] = SAI.em(s);
        a = SAI.angulo(Math.max(2, s));
        vel = V * k;
      } else {
        x = 130 + V * (tt - T_SAI);
        y = 31;
        a = 0;
        vel = V;
      }
    }
    let da = a - this.anguloAntes;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    const esterco = vel > 1 && dt > 0 ? Math.max(-0.35, Math.min(0.35, (da / (vel * dt)) * 14)) : 0;
    this.anguloAntes = a;
    this.giro += (vel * dt) / (Math.PI * 4.8);

    // Câmera: segue com folga, olha para onde o carro vai e aproxima quando desacelera.
    const alvoX = x + Math.cos(a) * vel * 0.3;
    const alvoY = y + Math.sin(a) * vel * 0.3 + 2;
    const f = dt === 0 && this.camX === -200 ? 1 : 1 - Math.exp(-dt * 3.2);
    this.camX += (alvoX - this.camX) * f;
    this.camY += (alvoY - this.camY) * f;
    this.px += (lerp(8.4, 3.8, vel / V) - this.px) * (dt === 0 ? 1 : 1 - Math.exp(-dt * 2.4));

    // A cena tem 960 × 600 de referência: num celular em pé, o carro continua enchendo a tela.
    const escala = Math.min(largura / 960, altura / 600);
    const mundo = this.px * Math.max(escala, Math.min(largura / 620, altura / 600));
    // Os textos seguem o tamanho na tela (CSS), para continuarem legíveis no celular.
    const ui =
      densidade * Math.max(0.8, Math.min(largura / densidade / 960, altura / densidade / 600));

    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#1d1e22';
    c.fillRect(0, 0, largura, altura);
    let tremor = 0;
    if (parado && u < 0.08) tremor = 1;
    for (const t of this.encaixou) if (t !== undefined && u > t && u < t + 0.06) tremor = 1.2;
    const treme = () => (Math.random() - 0.5) * tremor;
    c.setTransform(
      mundo,
      0,
      0,
      mundo,
      largura / 2 - this.camX * mundo + treme(),
      altura / 2 - this.camY * mundo + treme(),
    );
    const meiaVista = largura / 2 / mundo + 20;
    this.chao(c, this.camX - meiaVista, this.camX + meiaVista);
    this.equipeECarro(c, u, parado, x, y, a, vel, esterco);

    // Um filtro só para tudo (tom do horário) e vinheta.
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.dados.leve) {
      c.globalCompositeOperation = this.dados.hora === 'dia' ? 'soft-light' : 'multiply';
      c.fillStyle =
        this.dados.hora === 'noite'
          ? 'rgba(74,85,116,0.55)'
          : this.dados.hora === 'entardecer'
            ? 'rgba(242,215,189,0.5)'
            : 'rgba(255,220,170,0.14)';
      c.fillRect(0, 0, largura, altura);
      c.globalCompositeOperation = 'source-over';
      const vg = c.createRadialGradient(
        largura / 2,
        altura / 2,
        Math.min(largura, altura) * 0.4,
        largura / 2,
        altura / 2,
        Math.max(largura, altura) * 0.65,
      );
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.35)');
      c.fillStyle = vg;
      c.fillRect(0, 0, largura, altura);
    }

    // ---- textos da tela ----
    const tela = (wx: number, wy: number): Ponto => [
      (wx - this.camX) * mundo + largura / 2,
      (wy - this.camY) * mundo + altura / 2,
    ];
    const { textos } = this.dados;
    for (const rotulo of this.rotulos) {
      const d = u - rotulo.u;
      if (d > 0.9 || !parado) continue;
      const roda = this.rodas[rotulo.roda];
      if (!roda) continue;
      const lado = Math.sign(roda.y) || 1;
      const [sx, sy] = tela(roda.x, roda.y + lado * 6);
      const e = mola(d / 0.18);
      c.save();
      c.globalAlpha = 1 - suave((d - 0.6) / 0.3);
      c.translate(sx, sy + lado * 30 * ui - 26 * d * lado * ui);
      c.scale(e * ui, e * ui);
      c.font = '900 22px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 5;
      c.strokeStyle = '#0a0a0b';
      c.strokeText(textos.notas[rotulo.nota], 0, 0);
      c.fillStyle = COR_DA_NOTA[rotulo.nota];
      c.fillText(textos.notas[rotulo.nota], 0, 0);
      c.restore();
    }

    const saindo = !parado && u >= 0 ? u - (this.liberado ?? 0) : -1;
    this.placar(c, largura, altura, u, parado, ui);

    // Velocímetro e o limitador (na tela estreita, some enquanto o placar está embaixo).
    const kmh = Math.round((80 * vel) / V);
    const estreita = largura / ui < 760;
    if (estreita && (parado || (saindo >= 0 && saindo < 0.3))) {
      c.restore();
      return;
    }
    c.save();
    c.translate(largura - 160 * ui, altura - 80 * ui);
    c.scale(ui, ui);
    caixa(c, 0, 0, 140, 60);
    texto(c, String(kmh), 16, 30, 30, '#fff', 800);
    texto(c, 'km/h', 80, 36, 13, '#aab', 600);
    if (!parado) {
      caixa(c, 0, -38, 140, 30);
      texto(c, textos.limitador, 70, -23, 12, '#f5c400', 800, 'center');
    }
    c.restore();
    c.restore();
  }

  /** O placar da parada (tempo, as 4 porcas, o combo), a dica e, no fim, a nota da parada. */
  private placar(
    c: CanvasRenderingContext2D,
    largura: number,
    altura: number,
    u: number,
    parado: boolean,
    ui: number,
    noAlto = false,
  ) {
    // O placar da parada: tempo, as 4 porcas e o combo.
    const saindo = !parado && u >= 0 ? u - (this.liberado ?? 0) : -1;
    const { textos } = this.dados;
    if (parado || (saindo >= 0 && saindo < 0.3)) {
      const tempo = parado ? u : (this.paradoFinal ?? u);
      c.save();
      c.translate(largura / 2, noAlto ? 70 * ui : altura - 60 * ui);
      const e = mola(u / 0.3);
      c.scale(e * ui, e * ui);
      caixa(c, -180, -34, 360, 68, this.dados.cor);
      texto(c, `${tempo.toFixed(1).replace('.', ',')} s`, -160, 0, 34, '#fff', 900);
      for (let k = 0; k < 4; k += 1) {
        const erro = this.erros[k];
        const nota = erro === undefined ? null : notaDaPorca(erro);
        const rotulo = this.rotulos.find((item) => item.roda === ORDEM_DAS_PORCAS[k]);
        const ek = nota && rotulo ? mola((u - rotulo.u) / 0.22) : 1;
        c.save();
        c.translate(10 + k * 34, 0);
        c.scale(ek, ek);
        c.fillStyle = '#151518';
        c.beginPath();
        c.roundRect(-11, -15, 22, 30, 6);
        c.fill();
        c.fillStyle = nota ? COR_DA_NOTA[nota] : k === this.prox ? '#5b5c63' : '#3a3b41';
        c.fillRect(-11, -4, 22, 8);
        c.restore();
      }
      if (this.combo >= 2) texto(c, textos.combo(this.combo), 168, 0, 14, '#b44dff', 900, 'right');
      c.restore();

      // A dica: jogar ou assistir.
      const preso =
        !this.jogou && this.dados.lenta && this.prox > 3 && parado && u < (this.liberado ?? 0);
      const dica = preso
        ? textos.presoTexto
        : !this.dados.jogavel
          ? textos.soAssistir
          : this.jogou
            ? textos.jogar
            : textos.automatico;
      c.save();
      c.translate(largura / 2, noAlto ? 128 * ui : altura - 128 * ui);
      c.scale(ui, ui);
      c.font = '700 14px system-ui, sans-serif';
      const larguraDaDica = c.measureText(dica).width + 40;
      caixa(c, -larguraDaDica / 2, -16, larguraDaDica, 32, preso ? '#ff3b3b' : undefined);
      texto(c, dica, 0, 0, 14, preso ? '#ff8a8a' : '#cfd0d6', 700, 'center');
      c.restore();
    }

    // No fim: o tempo, a nota da parada, as estrelas e "x/4 perfeitas".
    if (saindo > 0.15 && this.paradoFinal !== undefined) {
      const nota = notaDaParada(this.paradoFinal);
      const cor = COR_DA_PARADA[nota.nota];
      const perfeitas = this.notas().filter((item) => item === 'perfeito').length;
      const e = mola((saindo - 0.15) / 0.3);
      c.save();
      c.translate(largura / 2, 96 * ui);
      c.scale(e * ui, e * ui);
      caixa(c, -160, -50, 320, 100, cor);
      texto(c, `${this.paradoFinal.toFixed(1).replace('.', ',')} s`, -138, -14, 46, '#fff', 900);
      texto(c, textos.parada[nota.nota], -138, 24, 18, cor, 900);
      texto(c, textos.perfeitas(perfeitas), 140, -28, 12, '#9a9ca3', 700, 'right');
      for (let k = 0; k < 3; k += 1) {
        const ek = mola((saindo - 0.35 - k * 0.12) / 0.25);
        c.save();
        c.translate(84 + k * 26, 16);
        c.scale(ek, ek);
        estrela(c, k < nota.estrelas ? cor : '#3a3b41');
        c.restore();
      }
      c.restore();
    }
  }

  private padrao(c: CanvasRenderingContext2D, base: readonly number[], amp: number) {
    const e = document.createElement('canvas');
    e.width = 64;
    e.height = 64;
    const x = e.getContext('2d');
    if (!x) return null;
    const im = x.createImageData(64, 64);
    let semente = 7;
    const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 64 * 64; i += 1) {
      const v = (sorte() - 0.5) * amp;
      im.data[i * 4] = (base[0] ?? 0) + v;
      im.data[i * 4 + 1] = (base[1] ?? 0) + v;
      im.data[i * 4 + 2] = (base[2] ?? 0) + v;
      im.data[i * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    const p = c.createPattern(e, 'repeat');
    p?.setTransform?.(new DOMMatrix().scale(0.25));
    return p;
  }

  private chao(c: CanvasRenderingContext2D, xMin: number, xMax: number) {
    if (!this.padroes && !this.dados.leve && typeof DOMMatrix !== 'undefined') {
      const asfalto = this.padrao(c, [60, 61, 64], 14);
      const trabalho = this.padrao(c, [70, 71, 74], 12);
      const piso = this.padrao(c, [42, 43, 47], 8);
      if (asfalto && trabalho && piso) this.padroes = { asfalto, trabalho, piso };
    }
    const p = this.padroes;
    const w = xMax - xMin;
    c.fillStyle = p?.asfalto ?? '#3c3d40';
    c.fillRect(xMin, -34, w, 84);
    c.fillStyle = p?.trabalho ?? '#46474a';
    c.fillRect(xMin, -34, w, 50);
    c.fillStyle = 'rgba(255,255,255,0.72)';
    c.fillRect(xMin, 15.4, w, 1.2);
    c.fillStyle = p?.piso ?? '#2a2b2f';
    c.fillRect(xMin, -80, w, 46);
    const outras = ['#e8002d', '#00d2be', '#3671c6', '#229971', '#ff87bc', '#64c4ff'];
    for (let k = -6; k <= 6; k += 1) {
      const gx = k * 70;
      if (gx + 31 < xMin || gx - 31 > xMax) continue;
      c.fillStyle = '#26272c';
      c.fillRect(gx - 31, -76, 62, 40);
      c.fillStyle = k === 0 ? this.dados.cor : (outras[(k + 6) % 6] ?? '#888');
      c.fillRect(gx - 31, -36, 62, 1.6);
    }
    // Marcas das rodas no chão do seu box.
    c.strokeStyle = 'rgba(255,255,255,0.18)';
    c.lineWidth = 0.4;
    for (const r of this.rodas)
      c.strokeRect(r.x - r.w * 0.75, r.y - r.h * 0.7, r.w * 1.5, r.h * 1.4);
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.fillRect(COMP / 2 + 3, -1.5, 1, 3);
    // Muro do pit e a pista.
    c.fillStyle = '#9a9ca3';
    c.fillRect(xMin, 46, w, 4);
    c.fillStyle = p?.asfalto ?? '#3c3d40';
    c.fillRect(xMin, 50, w, 120);
    c.fillStyle = 'rgba(255,255,255,0.75)';
    c.fillRect(xMin, 56, w, 1.2);
    c.fillStyle = 'rgba(0,0,0,0.13)';
    c.fillRect(xMin, 74, w, 14);
  }

  private pneu(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    fase: number,
    fora: number,
    composto: Composto,
    esterco: number,
    gasto: number,
  ) {
    const cor = COR_DO_COMPOSTO[composto];
    c.save();
    c.translate(x, y);
    c.rotate(esterco);
    c.fillStyle = '#151518';
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, h * 0.28);
    c.fill();
    c.save();
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, h * 0.28);
    c.clip();
    if (!this.dados.leve) {
      for (let k = -1; k < 3; k += 1) {
        const px = -w / 2 + (((fase * w * 1.6) % (w * 0.8)) + k * w * 0.8);
        const g = c.createLinearGradient(px - w * 0.18, 0, px + w * 0.18, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.5, 'rgba(255,255,255,0.13)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(px - w * 0.18, -h / 2, w * 0.36, h);
      }
    }
    if (gasto) {
      c.fillStyle = `rgba(120,110,100,${0.35 * gasto})`;
      c.fillRect(-w / 2, -h / 2, w, h);
    }
    const vis = Math.cos(fora);
    const sw = h * 0.34 * Math.abs(vis);
    if (Math.abs(vis) >= 0.2) {
      const sy = vis < 0 ? -h / 2 : h / 2 - sw;
      c.fillStyle = '#222226';
      c.fillRect(-w / 2, sy, w, sw);
      c.fillStyle = cor;
      c.globalAlpha = 0.9;
      c.fillRect(-w / 2, sy + (vis < 0 ? sw * 0.55 : sw * 0.15), w, sw * 0.3);
      c.globalAlpha = 1;
    }
    c.restore();
    c.restore();
  }

  private pessoa(c: CanvasRenderingContext2D, x: number, y: number, dir: number, o: Pessoa) {
    const cor = this.dados.cor;
    const cor2 = this.dados.cor2;
    const leve = this.dados.leve;
    c.save();
    c.translate(x + 0.9, y + 1.3);
    c.rotate(dir);
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath();
    c.ellipse(o.ajoelha ? -0.6 : 0, 0, o.ajoelha ? 2.6 : 1.9, 2.2, 0, 0, 7);
    c.fill();
    c.restore();
    c.save();
    c.translate(x, y);
    c.rotate(dir);
    const inc = o.inclina ?? 0;
    if (o.ajoelha) {
      capsula(c, -0.5, -0.7, -2.6, -0.9, 0.5, escurecer(cor, 0.7));
      capsula(c, -0.5, 0.7, -2.4, 1.0, 0.5, escurecer(cor, 0.7));
      c.fillStyle = '#0d0d10';
      c.beginPath();
      c.arc(-3.2, -1.1, 0.5, 0, 7);
      c.arc(-2.9, 1.2, 0.5, 0, 7);
      c.fill();
    } else {
      c.fillStyle = '#0d0d10';
      c.beginPath();
      c.ellipse(0.4, -0.75, 0.75, 0.42, 0, 0, 7);
      c.ellipse(0.4, 0.75, 0.75, 0.42, 0, 0, 7);
      c.fill();
    }
    // Tronco com a luz do sol.
    if (leve) {
      c.fillStyle = cor;
    } else {
      const sl = [
        SOL[0] * Math.cos(-dir) - SOL[1] * Math.sin(-dir),
        SOL[0] * Math.sin(-dir) + SOL[1] * Math.cos(-dir),
      ] as const;
      const g = c.createRadialGradient(inc + sl[0] * 0.9, sl[1] * 1.2, 0.2, inc, 0, 2.4);
      g.addColorStop(0, cor);
      g.addColorStop(1, escurecer(cor, 0.62));
      c.fillStyle = g;
    }
    c.beginPath();
    c.ellipse(inc, 0, 1.05, 1.7, 0, 0, 7);
    c.fill();
    c.fillStyle = cor2;
    c.globalAlpha = 0.9;
    c.beginPath();
    c.ellipse(inc - 0.1, -1.25, 0.55, 0.42, 0, 0, 7);
    c.ellipse(inc - 0.1, 1.25, 0.55, 0.42, 0, 0, 7);
    c.fill();
    c.globalAlpha = 1;
    const maos = o.maos ?? [
      [1.2, -1.2],
      [1.2, 1.2],
    ];
    braco(c, inc + 0.1, -1.3, maos[0][0], maos[0][1], -1, cor);
    braco(c, inc + 0.1, 1.3, maos[1][0], maos[1][1], 1, cor);
    o.ferramenta?.(c);
    // Capacete (verde quando a porca dele está pronta, vermelho piscando se travou).
    const capacete = o.capacete ?? cor;
    const hx = inc + 0.2;
    c.fillStyle = capacete;
    c.beginPath();
    c.arc(hx, 0, 1.12, 0, 7);
    c.fill();
    c.fillStyle = cor2;
    c.fillRect(hx - 1.0, -0.18, 1.6, 0.36);
    c.fillStyle = '#0b0c10';
    c.beginPath();
    c.arc(hx, 0, 1.05, -0.75, 0.75);
    c.lineTo(hx + 0.3, 0);
    c.closePath();
    c.fill();
    c.restore();
  }

  private equipeECarro(
    c: CanvasRenderingContext2D,
    u: number,
    parado: boolean,
    x: number,
    y: number,
    a: number,
    vel: number,
    esterco: number,
  ) {
    const { antigo, novo } = this.dados;
    const saindo = !parado && u >= 0;
    const dentro = parado
      ? sai(u / 0.18) * (this.desce !== undefined ? 1 - suave((u - this.desce) / 0.18) : 1)
      : 0;
    const esperando = u < -T_ENTRA ? 0 : u < 0 ? suave(((u + T_ENTRA) / T_ENTRA) * 1.4) : 1;
    const naFila = !parado && !saindo ? 6 * (1 - esperando) : 0;
    const rodasNoCarro: ({ composto: Composto; gasto: number } | null)[] = [];
    const soltos: {
      x: number;
      y: number;
      giro: number;
      composto: Composto;
      gasto: number;
      roda: Roda;
      treme?: boolean;
    }[] = [];
    const gente: {
      x: number;
      y: number;
      dir: number;
      o: Pessoa;
      nota?: NotaDaPorca | null;
      preso?: boolean;
    }[] = [];

    this.rodas.forEach((r, i) => {
      const lado = Math.sign(r.y) || 1;
      const olhaRoda = lado > 0 ? -Math.PI / 2 : Math.PI / 2;
      const solta = this.solta[i];
      const encaixa = this.encaixou[i];
      const presoAte = this.presoAte[i];
      const preso = parado && presoAte !== undefined && u < presoAte;
      const fora = r.y + lado * (r.h / 2);
      // Pneu velho e quem tira.
      let tx = r.x - 7;
      let ty = fora + lado * 8.5;
      let temVelho = false;
      rodasNoCarro[i] = null;
      if (!parado) {
        rodasNoCarro[i] = saindo ? { composto: novo, gasto: 0 } : { composto: antigo, gasto: 1 };
      } else if (solta === undefined || u < solta) {
        rodasNoCarro[i] = { composto: antigo, gasto: 1 };
        const k = solta === undefined ? 0 : sai((u - solta + 0.12) / 0.12);
        tx = lerp(tx, r.x - 0.5, k);
        ty = lerp(ty, fora + lado * 2.6, k);
      } else {
        const k = sai((u - solta) / 0.3);
        const px = lerp(r.x, r.x - 13, k);
        const py = lerp(r.y, r.y + lado * 17, k);
        soltos.push({ x: px, y: py, giro: -k * 0.25 * lado, composto: antigo, gasto: 1, roda: r });
        tx = px - 0.5;
        ty = py + lado * (r.h / 2 + 2.4);
        temVelho = true;
      }
      if (!parado && !saindo) ty += lado * naFila;
      gente.push({
        x: tx,
        y: ty,
        dir: olhaRoda,
        o: {
          maos:
            temVelho || (solta !== undefined && parado && u > solta - 0.12)
              ? [
                  [2.6, -1.3],
                  [2.6, 1.3],
                ]
              : [
                  [1.3, -1.3],
                  [1.3, 1.3],
                ],
          inclina: temVelho ? -0.2 : 0.2,
        },
      });
      // Pneu novo e quem põe.
      let nx = r.x + 8;
      let ny = fora + lado * 6.5;
      if (parado && encaixa === undefined) {
        const k = solta !== undefined && u > solta ? sai((u - solta - 0.05) / 0.16) : 0;
        nx = lerp(nx, r.x + 0.8, k);
        ny = lerp(ny, r.y + lado * 1.8, k);
        soltos.push({ x: nx, y: ny, giro: 0, composto: novo, gasto: 0, roda: r });
      } else if (parado && encaixa !== undefined && u < encaixa + 0.08) {
        const k = (u - encaixa) / 0.08;
        nx = lerp(r.x + 0.8, r.x, k);
        ny = lerp(r.y + lado * 1.8, r.y, k);
        soltos.push({ x: nx, y: ny, giro: 0, composto: novo, gasto: 0, roda: r });
      } else if (preso) {
        nx = r.x;
        ny = r.y;
        soltos.push({
          x: r.x + Math.sin(u * 70) * 0.5,
          y: r.y,
          giro: Math.sin(u * 40) * 0.06,
          composto: novo,
          gasto: 0,
          roda: r,
          treme: true,
        });
      } else if (parado) {
        rodasNoCarro[i] = { composto: novo, gasto: 0 };
        nx = r.x + 1;
        ny = r.y;
      } else if (!saindo) {
        soltos.push({ x: nx, y: ny + lado * naFila, giro: 0, composto: novo, gasto: 0, roda: r });
      }
      const segura = parado && (encaixa === undefined || u < encaixa + 0.25);
      gente.push({
        x: segura ? nx + 0.6 : r.x + 6,
        y:
          (segura ? ny + lado * (r.h / 2 + 2.4) : fora + lado * 6) +
          (!parado && !saindo ? lado * (r.h / 2 + 2.4 + naFila) : 0),
        dir: olhaRoda,
        o: {
          maos:
            segura || !parado
              ? [
                  [2.6, -1.3],
                  [2.6, 1.3],
                ]
              : [
                  [1.2, -1.2],
                  [1.2, 1.2],
                ],
          inclina: segura ? 0.3 : 0,
        },
      });
      // Pistola: ajoelhado na roda.
      const rotulo = this.rotulos.find((item) => item.roda === i);
      const pronto = parado && rotulo && rotulo.nota !== 'espanou' && !preso;
      const gx = r.x;
      const gy = fora + lado * lerp(9, 3.4, dentro) + (!parado && !saindo ? lado * naFila : 0);
      const girando =
        parado &&
        ((solta !== undefined && u > solta - 0.1 && u < solta + 0.05) ||
          (encaixa !== undefined && u > encaixa - 0.02 && u < encaixa + 0.12) ||
          preso);
      const pistolaX = pronto ? 0.6 : 2.2;
      const pistolaY = pronto ? -2.4 : 0;
      gente.push({
        x: gx,
        y: gy,
        dir: olhaRoda,
        nota: rotulo ? rotulo.nota : null,
        preso,
        o: {
          ajoelha: true,
          inclina: dentro * 0.35,
          ...(pronto
            ? { capacete: '#22c55e' }
            : preso && Math.floor(u * 6) % 2 === 0
              ? { capacete: '#ff3b3b' }
              : {}),
          maos: pronto
            ? [
                [1.4, -2.2],
                [-0.5, 3.2 * lado],
              ]
            : [
                [2.2, -0.5],
                [2.2, 0.5],
              ],
          ferramenta: (ctx) => pistola(ctx, pistolaX, pistolaY, Boolean(girando), u),
        },
      });
    });
    // Macacos (frente e trás) e os dois que seguram o carro pelas laterais.
    const mf = COMP / 2 + lerp(17, 9.5, dentro);
    const mt = -COMP / 2 - lerp(17, 9.5, dentro);
    const alt = this.altura;
    const macaco: Pessoa = {
      maos: [
        [1.6, -0.9],
        [1.6, 0.9],
      ],
      inclina: dentro * -0.4,
    };
    gente.push({ x: mf, y: -naFila, dir: Math.PI, o: macaco });
    gente.push({ x: mt, y: -naFila, dir: 0, o: macaco });
    const lateral: Pessoa = {
      maos: [
        [2.6, -1.0],
        [2.6, 1.0],
      ],
      inclina: dentro * 0.4,
    };
    gente.push({
      x: -3,
      y: -alt / 2 - lerp(8, 3.2, dentro) - naFila,
      dir: Math.PI / 2,
      o: lateral,
    });
    gente.push({
      x: -3,
      y: alt / 2 + lerp(8, 3.2, dentro) + naFila,
      dir: -Math.PI / 2,
      o: lateral,
    });

    // Mangueiras das pistolas até a garagem.
    c.strokeStyle = 'rgba(14,14,16,0.5)';
    c.lineWidth = 0.45;
    for (const p of gente) {
      if (!p.o.ajoelha) continue;
      const lado = Math.sign(p.y) || 1;
      c.beginPath();
      c.moveTo(p.x, p.y + lado * 1.2);
      c.quadraticCurveTo(p.x - 8, lado > 0 ? 30 : -18, p.x - 4, -34);
      c.stroke();
    }
    // Macacos: alavanca até o bico e o difusor.
    c.strokeStyle = '#7d7f87';
    c.lineWidth = 0.9;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(mf - 1.5, 0);
    c.lineTo(COMP / 2 - 0.5 + (1 - dentro) * 5, 0);
    c.moveTo(mt + 1.5, 0);
    c.lineTo(-COMP / 2 + 0.5 - (1 - dentro) * 5, 0);
    c.stroke();

    this.carro(c, x, y, a, rodasNoCarro, esterco, dentro, !parado, u);

    for (const s of soltos) {
      this.pneu(c, s.x, s.y, s.roda.w, s.roda.h, 0, 0, s.composto, s.giro, s.gasto);
      if (s.treme) {
        c.strokeStyle = `rgba(255,59,59,${0.6 + 0.4 * Math.sin(u * 20)})`;
        c.lineWidth = 0.7;
        c.beginPath();
        c.roundRect(s.x - s.roda.w / 2 - 1, s.y - s.roda.h / 2 - 1, s.roda.w + 2, s.roda.h + 2, 2);
        c.stroke();
      }
    }
    for (const p of gente) {
      if (p.nota && p.nota !== 'espanou' && !p.preso) {
        c.fillStyle = COR_DA_NOTA[p.nota];
        c.globalAlpha = 0.35;
        c.beginPath();
        c.ellipse(p.x, p.y, 3.2, 3.2, 0, 0, 7);
        c.fill();
        c.globalAlpha = 1;
      }
      if (p.preso) {
        c.strokeStyle = `rgba(255,59,59,${0.5 + 0.5 * Math.sin(u * 20)})`;
        c.lineWidth = 0.5;
        c.beginPath();
        c.arc(p.x, p.y, 3.4, 0, 7);
        c.stroke();
      }
      this.pessoa(c, p.x, p.y, p.dir, p.o);
    }

    // O anel que fecha na porca da roda da vez.
    if (parado && this.dados.jogavel) {
      for (let k = this.prox; k <= Math.min(3, this.prox + 1); k += 1) {
        const r = this.rodas[ORDEM_DAS_PORCAS[k] ?? 0];
        if (!r) continue;
        const r0 = r.h * 0.62;
        const alvo = this.alvos[k] ?? 0;
        const kk = (u - (alvo - this.janela)) / this.janela;
        if (kk < 0) continue;
        const raio = Math.max(r0 * 0.6, lerp(r0 + 9, r0, kk));
        const vez = k === this.prox;
        const perto = vez && Math.abs(u - alvo) < 0.11;
        c.strokeStyle = 'rgba(255,255,255,0.55)';
        c.lineWidth = 0.35;
        c.beginPath();
        c.arc(r.x, r.y, r0, 0, 7);
        c.stroke();
        c.strokeStyle = perto ? '#22c55e' : '#ffffff';
        c.globalAlpha =
          cl(kk * 3) * (kk > 1 ? Math.max(0, 1 - (kk - 1) * 2) : 1) * (vez ? 1 : 0.25);
        c.lineWidth = perto ? 1.1 : 0.8;
        c.beginPath();
        c.arc(r.x, r.y, raio, 0, 7);
        c.stroke();
        c.globalAlpha = 1;
      }
    }
    // O "clique" em volta da roda na cor da nota.
    for (const rotulo of this.rotulos) {
      const d = u - rotulo.u;
      const r = this.rodas[rotulo.roda];
      if (!r || d < 0 || d >= 0.3 || rotulo.nota === 'espanou') continue;
      c.strokeStyle = COR_DA_NOTA[rotulo.nota];
      c.globalAlpha = 1 - d / 0.3;
      c.lineWidth = 0.9;
      c.beginPath();
      c.arc(r.x, r.y, r.h * 0.6 + d * 30, 0, 7);
      c.stroke();
      c.globalAlpha = 1;
    }
    // O semáforo do box.
    const verde = saindo || (parado && this.desce !== undefined && u > this.desce + 0.15);
    c.fillStyle = '#0c0c0e';
    c.beginPath();
    c.roundRect(COMP / 2 + 6, -30, 9, 4.4, 1.2);
    c.fill();
    c.fillStyle = verde ? '#3a1010' : '#ff2a2a';
    c.beginPath();
    c.arc(COMP / 2 + 8.3, -27.8, 1.3, 0, 7);
    c.fill();
    c.fillStyle = verde ? '#22ff66' : '#0f2a17';
    c.beginPath();
    c.arc(COMP / 2 + 12.7, -27.8, 1.3, 0, 7);
    c.fill();
    void vel;
  }

  private carro(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    a: number,
    rodas: readonly ({ composto: Composto; gasto: number } | null)[],
    esterco: number,
    ergue: number,
    limitador: boolean,
    u: number,
  ) {
    const alt = this.altura;
    // Sombra para o lado do sol (direção fixa) e a de contato bem embaixo.
    c.save();
    c.translate(x + SOMBRA[0] * 0.8 + ergue * 1.2, y + SOMBRA[1] * 0.8 + ergue * 1.6);
    c.rotate(a);
    c.fillStyle = 'rgba(0,0,0,0.24)';
    c.beginPath();
    c.roundRect(-COMP * 0.46, -alt * 0.4, COMP * 0.92, alt * 0.8, alt * 0.3);
    c.fill();
    c.restore();
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = `rgba(0,0,0,${0.4 - ergue * 0.15})`;
    c.beginPath();
    c.ellipse(0, 0, COMP * 0.42, alt * 0.3, 0, 0, 7);
    c.fill();
    if (ergue) c.scale(1 + ergue * 0.015, 1 + ergue * 0.015);
    const foto = this.dados.foto.imagem;
    if (foto?.complete && foto.naturalWidth > 0) {
      c.drawImage(foto, -COMP / 2, -alt / 2, COMP, alt);
      desenharCapacete(c, this.dados.foto.capacete, COMP);
    } else {
      // A foto ainda não chegou: o desenho do carro na cor da equipe.
      c.fillStyle = this.dados.cor;
      c.beginPath();
      c.roundRect(-COMP * 0.42, -alt * 0.18, COMP * 0.84, alt * 0.36, alt * 0.12);
      c.fill();
      c.fillStyle = '#1b1b20';
      c.fillRect(-COMP / 2, -alt * 0.32, COMP * 0.08, alt * 0.64);
      c.fillRect(COMP * 0.42, -alt * 0.45, COMP * 0.08, alt * 0.9);
    }
    this.rodas.forEach((r, i) => {
      const estado = rodas[i];
      if (!estado) return;
      this.pneu(
        c,
        r.x,
        r.y,
        r.w,
        r.h,
        this.giro,
        a + (r.frente ? esterco : 0),
        estado.composto,
        r.frente ? esterco : 0,
        estado.gasto,
      );
    });
    this.rodas.forEach((r, i) => {
      if (rodas[i]) return;
      c.fillStyle = '#5b5c63';
      c.beginPath();
      c.arc(r.x, r.y, r.h * 0.22, 0, 7);
      c.fill();
      c.fillStyle = '#c9a227';
      c.beginPath();
      c.arc(r.x, r.y, r.h * 0.1, 0, 7);
      c.fill();
    });
    if (limitador && Math.floor(u * 8) % 2 === 0) {
      c.fillStyle = '#ff2a2a';
      c.beginPath();
      c.arc(-COMP / 2 - 0.5, 0, 1.4, 0, 7);
      c.fill();
    }
    c.restore();
  }
}

interface Pessoa {
  ajoelha?: boolean;
  inclina?: number;
  capacete?: string;
  maos?: readonly [readonly [number, number], readonly [number, number]];
  ferramenta?: (c: CanvasRenderingContext2D) => void;
}

function escurecer(hex: string, f: number) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) * f;
  const g = ((n >> 8) & 255) * f;
  const b = (n & 255) * f;
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

function capsula(
  c: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: number,
  cor: string,
) {
  c.strokeStyle = cor;
  c.lineWidth = r * 2;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
}

function braco(
  c: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  hx: number,
  hy: number,
  lado: number,
  cor: string,
) {
  const L = 1.45;
  const dx = hx - sx;
  const dy = hy - sy;
  const d = Math.min(Math.hypot(dx, dy), L * 2 - 0.01);
  const a = Math.atan2(dy, dx);
  const b = Math.acos(d / (2 * L)) * lado;
  const ex = sx + Math.cos(a + b) * L;
  const ey = sy + Math.sin(a + b) * L;
  const fx = sx + Math.cos(a) * d;
  const fy = sy + Math.sin(a) * d;
  capsula(c, sx, sy, ex, ey, 0.36, escurecer(cor, 0.85));
  capsula(c, ex, ey, fx, fy, 0.31, cor);
  c.fillStyle = '#111114';
  c.beginPath();
  c.arc(fx, fy, 0.36, 0, 7);
  c.fill();
}

function pistola(c: CanvasRenderingContext2D, x: number, y: number, girando: boolean, t: number) {
  c.fillStyle = '#2a2b30';
  c.beginPath();
  c.roundRect(x - 1.2, y - 0.75, 2.6, 1.5, 0.4);
  c.fill();
  c.fillStyle = '#b9bcc4';
  c.beginPath();
  c.roundRect(x - 1.0, y - 0.55, 2.0, 1.1, 0.3);
  c.fill();
  c.fillStyle = '#e1b12c';
  c.beginPath();
  c.arc(x + 1.5, y, 0.5, 0, 7);
  c.fill();
  if (girando) {
    c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.lineWidth = 0.15;
    c.beginPath();
    c.arc(x + 1.5, y, 0.75, t * 40, t * 40 + 2);
    c.stroke();
  }
}

function caixa(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  corLado?: string,
) {
  c.fillStyle = 'rgba(10,10,11,0.88)';
  c.beginPath();
  c.roundRect(x, y, w, h, 9);
  c.fill();
  if (corLado) {
    c.fillStyle = corLado;
    c.fillRect(x, y, 5, h);
  }
}

function texto(
  c: CanvasRenderingContext2D,
  t: string,
  x: number,
  y: number,
  tamanho: number,
  cor: string,
  peso = 800,
  alinha: CanvasTextAlign = 'left',
) {
  c.font = `${peso} ${tamanho}px system-ui, sans-serif`;
  c.fillStyle = cor;
  c.textAlign = alinha;
  c.textBaseline = 'middle';
  c.fillText(t, x, y);
}

function estrela(c: CanvasRenderingContext2D, cor: string) {
  c.fillStyle = cor;
  c.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 ? 5 : 11;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath();
  c.fill();
}
