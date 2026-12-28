import type { BandeiraDaCorrida, VoltaDaCorrida } from '@drs/contracts';
import { mundoDa, type Pista } from '../pista';
import { type CenarioDesenhavel, pintarGrupos } from './cenario';
import { encenar, type Encenacao } from './deslize';
import type { EfeitosDaCorrida } from './efeitos';
import { foraNoDeslize, ladoDoMotor, pesoDoLado } from './lado-da-curva';
import type { FotoDoCarro } from './pitPop';
import {
  caminhoDaLinhaIdeal,
  ladoNaLinhaIdeal,
  encolheNoLado,
  limitesDoLado,
  pontoNaLinhaIdeal,
  distanciaNaLinha,
  fracaoNaDistancia,
  pontoNoCaminho,
  rumoNoCaminho,
  voltaNaLinha,
} from './linhaIdeal';
import {
  type EstadoDosLados,
  type ObstaculoNaPista,
  arrumarCarros,
  LARGURA_DO_CARRO,
  novoEstadoDosLados,
} from './semSobrepor';
import { textura } from './texturas';
import { ladoDoPitNo2D } from './pit-lane';
import { gridDaPista, type PosicaoNaTela } from './relogio';
import type { PecasVisiveis } from './pecasVisiveis';

export interface CarroNoDesenho {
  cor: string;
  /** Texto ao lado do carro (você e o adversário); null nos outros. */
  rotulo: string | null;
  destaque: 'voce' | 'rival' | null;
  /** Usando o boost (corridas antigas) nesta volta. */
  boost: boolean;
  /** Com a asa aberta no DRS, só enquanto está na zona (rastro verde). */
  drs?: boolean;
  /** A velocidade agora (km/h): o vento em volta do seu carro cresce com ela. */
  kmh?: number;
  /** Primeiro na tela agora. */
  lider?: boolean;
  /** Sigla curta, mostrada nos outros carros quando a câmera chega perto. */
  curto?: string | null;
  /** A foto de cima do carro (feita do 3D); sem ela, o desenho na cor da equipe. */
  foto?: FotoDoCarro | null;
  /** Cor da faixa do pneu (o composto) na lateral que a câmera vê. */
  corDoPneu?: string | null;
  /** As 8 fotos com a luz do horário, o sol a cada 45° (sem elas, a foto única). */
  sol?: readonly HTMLImageElement[] | null;
  /** As peças que aparecem no desenho: tamanho das asas e do sidepod (proposta 4). */
  pecas?: PecasVisiveis | null;
  /** A asa ativa aberta na reta: borda verde na asa de trás. */
  asaAberta?: boolean;
  /** Transparência (classificação: o carro some aos poucos depois da volta rápida). */
  alfa?: number;
}

/**
 * O carro na mesma proporção do 3D (e da F1 real): lá o modelo tem 5,86 m numa
 * pista de 13 m (45% da largura). Aqui o carro (44 no desenho) fica com 18
 * unidades numa pista de 40. A câmera que segue chega mais perto
 * (cameraCalma.ts) para ele continuar do mesmo tamanho na tela.
 */
export const ESCALA_DO_CARRO = 0.41;
/** Comprimento do carro no desenho, antes da escala. */
const COMPRIMENTO_DO_CARRO = 44;

const MARGEM = 60;

/** Metade do entre-eixos de um F1 (m). */
const METADE_DO_ENTRE_EIXOS = 1.8;

/** Abaixo deste tamanho na tela (px) o carro vira ficha de TV (bolinha com a cor da equipe). */
const FICHA_ABAIXO_DE = 11;

/** ~1 num monitor comum, 2 numa tela de alta densidade (o canvas é desenhado em pixels reais). */
const densidadeDaTela = (largura: number) => Math.max(1, Math.min(2, largura / 1400));

/**
 * Desenha a pista e os carros no canvas. Chamado a cada quadro, então não
 * cria nada caro: o traçado fica num Path2D guardado por pista.
 */
const TRACADOS = new WeakMap<Pista, Path2D>();
const COMPRIMENTOS = new WeakMap<Pista, number>();

/** O comprimento do traçado no mundo (para as rodas girarem na velocidade certa). */
function comprimentoDaPista(pista: Pista) {
  let total = COMPRIMENTOS.get(pista);
  if (total === undefined) {
    total = 0;
    const { pontos } = pista;
    for (let i = 0; i < pontos.length; i += 1) {
      const a = pontos[i] ?? [0, 0];
      const b = pontos[(i + 1) % pontos.length] ?? [0, 0];
      total += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    COMPRIMENTOS.set(pista, total);
  }
  return total;
}

/** O comprimento da volta de verdade (m), o mesmo do 3D. */
function metrosDaPista(pista: Pista) {
  const t = pista.tracado;
  return t ? t.N * t.PASSO : 5000;
}

function tracado(pista: Pista) {
  let caminho = TRACADOS.get(pista);
  if (!caminho) {
    caminho = new Path2D();
    pista.pontos.forEach(([x, y], indice) =>
      indice === 0 ? caminho?.moveTo(x, y) : caminho?.lineTo(x, y),
    );
    caminho.closePath();
    TRACADOS.set(pista, caminho);
  }
  return caminho;
}

/** O que não muda de um quadro para o outro: o chão, o asfalto, as faixas, as placas. */
function pintarFundo(
  contexto: CanvasRenderingContext2D,
  pista: Pista,
  cenario: CenarioDesenhavel,
  chuva: boolean,
  zoom: number,
  letra: number,
) {
  contexto.lineJoin = 'round';
  contexto.lineCap = 'round';
  pintarGrupos(contexto, cenario.embaixo, cenario.leve);
  const caminho = tracado(pista);
  // A borda escura do asfalto, o asfalto e o grão dele (molhado: mais escuro).
  contexto.strokeStyle = 'rgba(0,0,0,0.28)';
  contexto.lineWidth = pista.largura + 3;
  contexto.stroke(caminho);
  contexto.strokeStyle = chuva ? '#20262d' : cenario.hora === 'noite' ? '#34343b' : '#2d2e32';
  contexto.lineWidth = pista.largura;
  contexto.stroke(caminho);
  const grao = cenario.leve ? null : textura(contexto, 'asfalto');
  if (grao) {
    contexto.strokeStyle = grao;
    contexto.stroke(caminho);
  }
  pintarGrupos(contexto, cenario.naPista, cenario.leve);
  desenharPlacasENomes(contexto, cenario, zoom, letra);
}

/** A luz do horário no mundo (multiplica tudo): fim de tarde quente, noite azulada. */
export const LUZ_DO_HORARIO: Record<CenarioDesenhavel['hora'], string | null> = {
  dia: null,
  entardecer: '#f6dcc4',
  noite: '#8f9cc2',
};
/** A mesma luz nos carros (a foto foi tirada de dia: escurece mais que a pista). */
const LUZ_NO_CARRO: Record<CenarioDesenhavel['hora'], string | null> = {
  dia: null,
  entardecer: '#f2d2b4',
  noite: '#5c6890',
};

/**
 * Passa a luz do horário por cima do que já está pintado (num retângulo do
 * mundo) e acende os postes depois, para clarearem de verdade.
 */
function luzDoHorario(
  contexto: CanvasRenderingContext2D,
  cenario: CenarioDesenhavel,
  x: number,
  y: number,
  largura: number,
  altura: number,
) {
  const luz = LUZ_DO_HORARIO[cenario.hora];
  if (!luz) return;
  contexto.save();
  contexto.globalCompositeOperation = 'multiply';
  contexto.fillStyle = luz;
  contexto.fillRect(x, y, largura, altura);
  if (cenario.luzesDaNoite) {
    // Cada poste clareia um pouco o chão em volta, sumindo devagar (quase invisível).
    contexto.globalCompositeOperation = 'screen';
    for (const [px, py] of cenario.luzesDaNoite) {
      if (px < x - 30 || py < y - 30 || px > x + largura + 30 || py > y + altura + 30) continue;
      const brilho = contexto.createRadialGradient(px, py, 0, px, py, 26);
      brilho.addColorStop(0, 'rgba(255, 232, 190, 0.12)');
      brilho.addColorStop(1, 'rgba(255, 232, 190, 0)');
      contexto.fillStyle = brilho;
      contexto.fillRect(px - 26, py - 26, 52, 52);
    }
  }
  contexto.restore();
}

const TOM_DO_HORARIO: Record<CenarioDesenhavel['hora'], string> = {
  dia: 'rgba(255, 225, 180, 0.10)',
  entardecer: 'rgba(255, 170, 90, 0.14)',
  noite: 'rgba(120, 140, 200, 0.10)',
};
const GRAOS = new WeakMap<CanvasRenderingContext2D, CanvasPattern | null>();

function acabamento(
  contexto: CanvasRenderingContext2D,
  hora: CenarioDesenhavel['hora'],
  largura: number,
  altura: number,
) {
  contexto.save();
  contexto.setTransform(1, 0, 0, 1, 0, 0);
  contexto.globalCompositeOperation = 'soft-light';
  contexto.fillStyle = TOM_DO_HORARIO[hora];
  contexto.fillRect(0, 0, largura, altura);
  // Grão de filme (5%), preso ao chão da imagem guardada.
  let grao = GRAOS.get(contexto);
  if (grao === undefined && typeof document !== 'undefined') {
    const tela = document.createElement('canvas');
    tela.width = 128;
    tela.height = 128;
    const pincel = tela.getContext('2d');
    if (pincel) {
      const imagem = pincel.createImageData(128, 128);
      let semente = 11;
      for (let i = 0; i < imagem.data.length; i += 4) {
        semente = (semente * 16807) % 2147483647;
        const v = (semente / 2147483647) * 255;
        imagem.data[i] = v;
        imagem.data[i + 1] = v;
        imagem.data[i + 2] = v;
        imagem.data[i + 3] = 255;
      }
      pincel.putImageData(imagem, 0, 0);
    }
    grao = pincel ? contexto.createPattern(tela, 'repeat') : null;
    GRAOS.set(contexto, grao);
  }
  if (grao) {
    contexto.globalCompositeOperation = 'overlay';
    contexto.globalAlpha = 0.05;
    contexto.fillStyle = grao;
    contexto.fillRect(0, 0, largura, altura);
    contexto.globalAlpha = 1;
  }
  contexto.restore();
}

/** As fotos dos carros com a luz do horário (feitas uma vez por foto e horário). */
const FOTOS_NA_LUZ = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement>>();
function fotoNaLuz(imagem: HTMLImageElement, hora: CenarioDesenhavel['hora'] | undefined) {
  const luz = hora ? LUZ_NO_CARRO[hora] : null;
  if (!luz || typeof document === 'undefined') return imagem;
  let daFoto = FOTOS_NA_LUZ.get(imagem);
  if (!daFoto) {
    daFoto = new Map();
    FOTOS_NA_LUZ.set(imagem, daFoto);
  }
  let pronta = daFoto.get(luz);
  if (!pronta) {
    pronta = document.createElement('canvas');
    pronta.width = imagem.naturalWidth;
    pronta.height = imagem.naturalHeight;
    const pincel = pronta.getContext('2d');
    if (!pincel) return imagem;
    pincel.drawImage(imagem, 0, 0);
    pincel.globalCompositeOperation = 'multiply';
    pincel.fillStyle = luz;
    pincel.fillRect(0, 0, pronta.width, pronta.height);
    pincel.globalCompositeOperation = 'destination-in';
    pincel.drawImage(imagem, 0, 0);
    daFoto.set(luz, pronta);
  }
  return pronta;
}

interface FundoGuardado {
  imagem: HTMLCanvasElement;
  pista: Pista;
  cenario: CenarioDesenhavel;
  chuva: boolean;
  escala: number;
  /** Grande demais para a nitidez da tela: guardada com menos pixels. */
  reduzida: boolean;
  /** O pedaço do mundo guardado. */
  x0: number;
  y0: number;
  largura: number;
  altura: number;
}

const FUNDOS = new WeakMap<CanvasRenderingContext2D, FundoGuardado>();
/** A imagem guardada serve enquanto a escala dela fica entre 0,8× e 1,3× a da tela. */
const ESCALA_MENOR = 0.8;
const ESCALA_MAIOR = 1.3;
/** Teto de pixels da imagem guardada (acima disso ela fica com menos resolução). */
const PIXELS_DO_FUNDO = 14_000_000;

function fundoGuardado(
  contexto: CanvasRenderingContext2D,
  vista: {
    pista: Pista;
    cenario: CenarioDesenhavel;
    chuva: boolean;
    escala: number;
    centroX: number;
    centroY: number;
    largura: number;
    altura: number;
    zoom: number;
    letra: number;
    giro: boolean;
  },
): FundoGuardado | null {
  if (typeof document === 'undefined') return null;
  const { pista, cenario, chuva, escala, centroX, centroY, largura, altura } = vista;
  // Metade da vista no mundo (com a câmera inclinada, a diagonal).
  const meiaL = (vista.giro ? Math.hypot(largura, altura) : largura) / (2 * escala);
  const meiaA = (vista.giro ? Math.hypot(largura, altura) : altura) / (2 * escala);
  const atual = FUNDOS.get(contexto);
  if (
    atual &&
    atual.pista === pista &&
    atual.cenario === cenario &&
    atual.chuva === chuva &&
    atual.escala >= escala * (atual.reduzida ? 0.5 : ESCALA_MENOR) &&
    atual.escala <= escala * ESCALA_MAIOR &&
    centroX - meiaL >= atual.x0 &&
    centroY - meiaA >= atual.y0 &&
    centroX + meiaL <= atual.x0 + atual.largura &&
    centroY + meiaA <= atual.y0 + atual.altura
  ) {
    return atual;
  }
  // Guarda a vista com uma margem de 60% para cada lado (a câmera anda sem
  // refazer), um pouco mais nítida que a tela (a câmera chega perto na curva).
  const x0 = centroX - meiaL * 1.6;
  const y0 = centroY - meiaA * 1.6;
  const w = meiaL * 3.2;
  const h = meiaA * 3.2;
  let escalaGuardada = escala * 1.15;
  const reduzida = w * h * escalaGuardada * escalaGuardada > PIXELS_DO_FUNDO;
  if (reduzida) escalaGuardada = Math.sqrt(PIXELS_DO_FUNDO / (w * h));
  const px = Math.ceil(w * escalaGuardada);
  const py = Math.ceil(h * escalaGuardada);
  const imagem = atual?.imagem ?? document.createElement('canvas');
  if (imagem.width !== px) imagem.width = px;
  if (imagem.height !== py) imagem.height = py;
  const pincel = imagem.getContext('2d');
  if (!pincel) return null;
  pincel.setTransform(1, 0, 0, 1, 0, 0);
  pincel.fillStyle = cenario.chao;
  pincel.fillRect(0, 0, px, py);
  // O grão do chão (grama com faixas de corte ou areia), preso ao mundo.
  const grao =
    cenario.texturaDoChao && !cenario.leve ? textura(pincel, cenario.texturaDoChao) : null;
  pincel.setTransform(
    escalaGuardada,
    0,
    0,
    escalaGuardada,
    -x0 * escalaGuardada,
    -y0 * escalaGuardada,
  );
  if (grao) {
    pincel.fillStyle = grao;
    pincel.fillRect(x0, y0, w, h);
  }
  pintarFundo(pincel, pista, cenario, chuva, vista.zoom, vista.letra);
  luzDoHorario(pincel, cenario, x0, y0, w, h);
  if (!cenario.leve) acabamento(pincel, cenario.hora, px, py);
  const novo = {
    imagem,
    pista,
    cenario,
    chuva,
    escala: escalaGuardada,
    reduzida,
    x0,
    y0,
    largura: w,
    altura: h,
  };
  FUNDOS.set(contexto, novo);
  return novo;
}

/** A bandeira na pista: muda a cor do traçado e põe o safety car à frente do líder. */
export interface EstadoDaProva {
  bandeira?: BandeiraDaCorrida | undefined;
  /** Onde foi o incidente da amarela (0 a 1). */
  trecho?: number | undefined;
  /** Progresso do líder (para o safety car). */
  lider?: number | undefined;
  /**
   * Em que volta do safety car estamos: a primeira (ele sai do pit lane e o
   * pelotão alcança), as do meio ou a última (apaga as luzes e entra no box).
   */
  safetyCar?: FaseDoSafetyCar | undefined;
  /** Agora (ms), para as animações. */
  agora?: number | undefined;
  /** O relógio da corrida (s): os carros trocam de faixa nele, igual em 1× e em 8×. */
  relogio?: number | undefined;
  /** De quem é a memória do quadro anterior (o replay tem a dele; sem isto, a da pista). */
  memoria?: object | undefined;
  /** Ultrapassagens, faíscas, fumaça e confete. */
  efeitos?: EfeitosDaCorrida | undefined;
  /** Sem animação (prefers-reduced-motion). */
  parado?: boolean | undefined;
  /** Câmera: o centro (no mundo de 0 a 1000) e o zoom; sem ela, a pista inteira. */
  camera?: CameraDaCorrida | undefined;
  /** A zona do DRS (Duelo de DRS): desenhada quando há; `ativa` = liberado agora. */
  drs?: { deteccao: number; inicio: number; fim: number; ativa: boolean } | undefined;
  /** O cenário da pista (zebras, brita, arquibancadas, hora do dia); sem ele, a pista lisa. */
  cenario?: CenarioDesenhavel | undefined;
  /** Quem está no pit lane agora, pelo índice do carro (box.ts). */
  pit?: ReadonlyMap<number, CarroNoPit> | undefined;
  /** Mostra a linha ideal tracejada. */
  linhaIdeal?: boolean | undefined;
}

/** Um carro no pit lane: onde, para onde aponta e o que a equipe está fazendo. */
export interface CarroNoPit {
  x: number;
  y: number;
  direcao: number;
  /** A direção do lado das garagens. */
  lado: number;
  /** A equipe trabalhando: de 0 a 1 da parada (null fora dela). */
  trabalho: number | null;
  parado: boolean;
  /** Entre as duas linhas do pit lane (a luz do limitador pisca). */
  limitador?: boolean;
  /** A cor do pneu novo e se travou (pneu preso). */
  pneuNovo: string;
  lenta: boolean;
}

export type FaseDoSafetyCar = 'entra' | 'na-pista' | 'sai';

export interface CameraDaCorrida {
  x: number;
  y: number;
  zoom: number;
  /** Inclinação da câmera nas curvas (radianos). */
  giro?: number;
  /** Tremida em alta velocidade (no mundo). */
  tremor?: readonly [number, number];
  /** O tamanho do mundo (pista.mundo): 1000 no traçado cru, maior na escala real. */
  mundo?: number;
}

/** A câmera da pista inteira. */
export const CAMERA_DA_PISTA: CameraDaCorrida = { x: 500, y: 500, zoom: 1 };

/** A câmera da pista inteira num mundo deste tamanho. */
export const cameraDaPista = (mundo = 1000): CameraDaCorrida => ({
  x: mundo / 2,
  y: mundo / 2,
  zoom: 1,
  mundo,
});

/** Centro que mantém a vista dentro da pista (com a margem), num eixo. */
function centroNoLimite(centro: number, metade: number, mundo: number, margem: number) {
  const minimo = -margem + metade;
  const maximo = mundo + margem - metade;
  return minimo >= maximo ? mundo / 2 : Math.min(maximo, Math.max(minimo, centro));
}

/**
 * O que a câmera mostra numa tela deste tamanho: o zoom de verdade, a escala
 * (pixels por unidade do mundo) e o centro já preso dentro da pista.
 * A câmera livre (cameraLivre.ts) usa a mesma conta para arrastar e dar zoom.
 */
export function vistaDaCamera(largura: number, altura: number, camera: CameraDaCorrida) {
  const zoom = Math.max(1, camera.zoom);
  const mundo = camera.mundo ?? 1000;
  const margem = (MARGEM * mundo) / 1000;
  const escala = (Math.min(largura, altura) / (mundo + margem * 2)) * zoom;
  return {
    zoom,
    escala,
    centroX: centroNoLimite(camera.x, largura / (2 * escala), mundo, margem),
    centroY: centroNoLimite(camera.y, altura / (2 * escala), mundo, margem),
  };
}

const AMBAR = '#f5c400';

/** Quanto a vaga do grid fica para o lado do centro da pista (a pista tem 40 de largura). */
const LADO_DA_VAGA = 8;

/**
 * A linha ideal com o lado que o motor em tempo real mandou (−1 a 1): na
 * ultrapassagem o atacante sai para o lado e o defensor fecha a porta.
 */
function ladoComOMotor(pista: Pista, posicao: PosicaoNaTela) {
  const ideal = ladoNaLinhaIdeal(pista, posicao.progresso);
  if (!posicao.lado || !pista.tracado) return ideal;
  const [menor, maior] = limitesDoLado(pista, posicao.progresso);
  const metade = Math.max(0, pista.largura / 2 - LARGURA_DO_CARRO / 2 - 0.8);
  // Entra e sai da manobra a partir da linha ideal (sem passar pelo meio da pista).
  const peso = pesoDoLado(posicao.lado);
  const alvo = ideal * (1 - peso) - ladoDoMotor(pista.tracado, posicao) * metade * peso;
  return Math.max(Math.max(-metade, menor), Math.min(Math.min(metade, maior), alvo));
}

/** O lado e a fila de cada carro, de um quadro para o outro (mola sem teletransporte). */
const LADOS = new WeakMap<object, EstadoDosLados>();
/** O que cada carro lembra do quadro anterior: lado (para a velocidade de lado) e rumo. */
interface RumoGuardado {
  lado: number;
  rumo: number;
  quando: number;
  /** O "ficar atrás" da fila (fração da volta), para a câmera achar o carro onde ele está. */
  recuo: number;
}
const RUMOS = new WeakMap<object, Map<number, RumoGuardado>>();

/**
 * Onde este carro aparece na tela (a mesma conta do desenho): a câmera segue
 * isto, não o meio da pista, para o carro ficar parado no mesmo lugar da tela.
 */
export function ondeOCarroAparece(pista: Pista, indice: number, progresso: number) {
  const guardado = RUMOS.get(pista)?.get(indice);
  if (!guardado) return pontoNaLinhaIdeal(pista, progresso);
  return pontoNoCaminho(pista, progresso - guardado.recuo, guardado.lado);
}

export function desenharCorrida(
  contexto: CanvasRenderingContext2D,
  largura: number,
  altura: number,
  pista: Pista,
  carros: readonly CarroNoDesenho[],
  posicoes: readonly PosicaoNaTela[],
  chuva: boolean,
  prova: EstadoDaProva = {},
) {
  const mundo = mundoDa(pista);
  // Quantas vezes o mundo é maior que o quadro de 1000 (escala real: 3× a 9×).
  const real = mundo / 1000;
  const camera = { ...(prova.camera ?? cameraDaPista(mundo)), mundo };
  const { zoom, escala, centroX, centroY } = vistaDaCamera(largura, altura, camera);
  // Os textos crescem menos que a pista no zoom, para não tapar os carros; de
  // perto (zoom acima de 3) ficam do mesmo tamanho na tela.
  const letra = (zoom <= 3 ? 1 / Math.sqrt(zoom) : Math.sqrt(3) / zoom) * real;

  const { cenario } = prova;
  contexto.setTransform(1, 0, 0, 1, 0, 0);
  // Fundo opaco (o canvas da corrida não é transparente: fica mais leve de compor).
  contexto.fillStyle = cenario?.chao ?? '#0a0a0b';
  contexto.fillRect(0, 0, largura, altura);
  const [tremorX, tremorY] = camera.tremor ?? [0, 0];
  contexto.translate(largura / 2, altura / 2);
  if (camera.giro) contexto.rotate(camera.giro);
  contexto.scale(escala, escala);
  contexto.translate(-centroX + tremorX, -centroY + tremorY);

  const caminho = tracado(pista);
  contexto.lineJoin = 'round';
  contexto.lineCap = 'round';
  if (cenario) {
    // O cenário não muda de um quadro para o outro: vem pronto de uma imagem
    // guardada (refeita só quando a câmera sai dela ou o zoom muda bastante).
    // Pintar tudo a cada quadro derrubava o PC fraco para ~24 quadros/s.
    const fundo = fundoGuardado(contexto, {
      pista,
      cenario,
      chuva,
      escala,
      centroX,
      centroY,
      largura,
      altura,
      zoom,
      letra,
      giro: Boolean(camera.giro),
    });
    if (fundo) {
      // Só o pedaço que aparece (a imagem guardada é bem maior que a tela).
      const meia =
        (camera.giro ? Math.hypot(largura, altura) : Math.max(largura, altura)) / (2 * escala);
      const x0 = Math.max(fundo.x0, centroX - meia - 2);
      const y0 = Math.max(fundo.y0, centroY - meia - 2);
      const x1 = Math.min(fundo.x0 + fundo.largura, centroX + meia + 2);
      const y1 = Math.min(fundo.y0 + fundo.altura, centroY + meia + 2);
      const k = fundo.imagem.width / fundo.largura;
      contexto.imageSmoothingQuality = 'low';
      contexto.drawImage(
        fundo.imagem,
        (x0 - fundo.x0) * k,
        (y0 - fundo.y0) * k,
        (x1 - x0) * k,
        (y1 - y0) * k,
        x0,
        y0,
        x1 - x0,
        y1 - y0,
      );
    } else {
      pintarFundo(contexto, pista, cenario, chuva, zoom, letra);
      luzDoHorario(contexto, cenario, -2000 * real, -2000 * real, 5000 * real, 5000 * real);
    }
  } else {
    contexto.strokeStyle = chuva ? '#24303a' : '#2b2b30';
    contexto.lineWidth = pista.largura;
    contexto.stroke(caminho);
  }
  // A linha do meio mostra a bandeira: âmbar no safety car (tracejada no VSC), vermelha na vermelha.
  const { bandeira } = prova;
  const linhaDaBandeira = bandeira === 'sc' || bandeira === 'vsc' || bandeira === 'vermelha';
  // Com o cenário, a pista já tem as faixas: a linha do meio só aparece na bandeira.
  if (!cenario || linhaDaBandeira) {
    contexto.strokeStyle =
      bandeira === 'sc' || bandeira === 'vsc'
        ? AMBAR
        : bandeira === 'vermelha'
          ? '#e10600'
          : 'rgba(255,255,255,0.5)';
    contexto.lineWidth = linhaDaBandeira ? 5 : 3;
    if (bandeira === 'vsc') contexto.setLineDash([22, 16]);
    contexto.stroke(caminho);
    contexto.setLineDash([]);
  }

  // A linha ideal tracejada (tecla T; na classificação, ligada).
  if (prova.linhaIdeal) {
    const ideal = caminhoDaLinhaIdeal(pista);
    if (ideal) {
      contexto.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      contexto.lineWidth = 1.2;
      contexto.setLineDash([6, 6]);
      contexto.stroke(ideal);
      contexto.setLineDash([]);
    }
  }

  // Amarela: só o trecho do incidente.
  if (bandeira === 'amarela' && prova.trecho !== undefined) {
    contexto.beginPath();
    for (let passo = 0; passo <= 12; passo += 1) {
      const [x, y] = pista.pontoEm(prova.trecho - 0.05 + passo * (0.1 / 12));
      if (passo === 0) contexto.moveTo(x, y);
      else contexto.lineTo(x, y);
    }
    contexto.strokeStyle = 'rgba(245, 196, 0, 0.85)';
    contexto.lineWidth = 14;
    contexto.stroke();
  }

  // A zona do DRS: faixa verde na reta (apagada quando desabilitado) e a linha da detecção.
  if (prova.drs) {
    const { deteccao, inicio, fim, ativa } = prova.drs;
    const tamanho = (((fim - inicio) % 1) + 1) % 1 || 0.1;
    contexto.beginPath();
    for (let passo = 0; passo <= 24; passo += 1) {
      const [x, y] = pista.pontoEm(inicio + (passo / 24) * tamanho);
      if (passo === 0) contexto.moveTo(x, y);
      else contexto.lineTo(x, y);
    }
    contexto.strokeStyle = ativa ? 'rgba(0, 210, 120, 0.55)' : 'rgba(255, 255, 255, 0.12)';
    contexto.lineWidth = 30;
    contexto.stroke();
    const [dx, dy] = pista.pontoEm(deteccao);
    const [ex, ey] = pista.pontoEm(deteccao + 0.004);
    contexto.save();
    contexto.translate(dx, dy);
    contexto.rotate(Math.atan2(ey - dy, ex - dx) + Math.PI / 2);
    contexto.fillStyle = ativa ? '#00d278' : 'rgba(255,255,255,0.3)';
    contexto.fillRect(-24, -2.5, 48, 5);
    contexto.restore();
    const [tx, ty] = pista.pontoEm(inicio + tamanho / 2);
    contexto.font = `bold ${Math.round((22 * real) / Math.sqrt(zoom))}px system-ui, sans-serif`;
    contexto.textAlign = 'center';
    contexto.textBaseline = 'middle';
    contexto.fillStyle = ativa ? '#00d278' : 'rgba(255,255,255,0.35)';
    contexto.fillText('DRS', tx, ty - (34 * real) / Math.sqrt(zoom));
  }

  // Linha de chegada: quadriculado curto sobre o primeiro ponto.
  const [lx, ly] = pista.pontoEm(0);
  const [px, py] = pista.pontoEm(0.004);
  const angulo = Math.atan2(py - ly, px - lx) + Math.PI / 2;
  contexto.save();
  contexto.translate(lx, ly);
  contexto.rotate(angulo);
  for (let i = -3; i < 3; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      contexto.fillStyle = (i + j) % 2 === 0 ? '#fff' : '#111';
      contexto.fillRect(i * 7, j * 7 - 7, 7, 7);
    }
  }
  contexto.restore();

  const agora = prova.parado ? 0 : (prova.agora ?? 0);
  const onda = (periodo: number) => (prova.parado ? 0 : Math.sin((agora / periodo) * Math.PI * 2));

  // Lado na pista e fila: ninguém se desenha dentro do outro (semSobrepor.ts).
  // Colado no da frente, vai para uma faixa livre; sem faixa, fica atrás dele.
  const naPista = posicoes
    .map((posicao, indice) => ({ indice, posicao }))
    .filter(
      ({ indice, posicao }) =>
        // Os carros no grid ficam nas vagas deles (relogio.ts), fora da fila.
        posicao.ativo && !posicao.noBox && !prova.pit?.has(indice) && !posicao.noGrid,
    );
  const memoria = prova.memoria ?? pista;
  /** O relógio das molas (ms): o da corrida, para o 8× andar igual ao 1×. */
  const relogioDasMolas = prova.relogio === undefined ? prova.agora : prova.relogio * 1000;
  let estadoDosLados = LADOS.get(memoria);
  if (!estadoDosLados) {
    estadoDosLados = novoEstadoDosLados();
    LADOS.set(memoria, estadoDosLados);
  }
  const obstaculos: ObstaculoNaPista[] = [];
  if (prova.bandeira === 'sc' && prova.lider !== undefined) {
    const sc = posicaoDoSafetyCar(prova.lider, prova.safetyCar ?? 'na-pista');
    if (sc.alfa > 0.5 && sc.box < 0.3) obstaculos.push({ progresso: sc.progresso, lado: 0 });
  }
  const arrumados = arrumarCarros(
    naPista.map(({ indice, posicao }) => ({
      indice,
      // Em voltas medidas pela linha ideal: a fila e o espaço são os da tela.
      progresso: distanciaNaLinha(pista, posicao.progresso) / voltaNaLinha(pista),
      // Motor em tempo real: o lado do ataque e da defesa vem do motor, por cima da linha ideal.
      ideal: ladoComOMotor(pista, posicao),
      limites: limitesDoLado(pista, posicao.progresso),
      encolhe: (lado: number) => encolheNoLado(pista, posicao.progresso, lado),
      atras: (recuo: number) => {
        const onde = fracaoNaDistancia(pista, distanciaNaLinha(pista, posicao.progresso) - recuo);
        return {
          limites: limitesDoLado(pista, onde),
          encolhe: (lado: number) => encolheNoLado(pista, onde, lado),
        };
      },
    })),
    {
      volta: voltaNaLinha(pista),
      largura: pista.largura,
      estado: estadoDosLados,
      agora: relogioDasMolas,
      parado: prova.parado,
      obstaculos,
    },
  );
  /** Onde o carro é desenhado na volta (com o "ficar atrás" da fila). */
  const progressoNaTela = (indice: number, progresso: number) => {
    const recuo = arrumados.get(indice)?.recuo ?? 0;
    if (!recuo) return progresso;
    return fracaoNaDistancia(
      pista,
      distanciaNaLinha(pista, progresso) - recuo * voltaNaLinha(pista),
    );
  };

  // Rastro de velocidade atrás de quem está andando (verde e mais longo no DRS).
  // O boost não pisca mais: o brilho ciano aparecia do nada e confundia.
  contexto.lineCap = 'round';
  for (const [indice, posicao] of posicoes.entries()) {
    const carro = carros[indice];
    if (!carro || !posicao.ativo || posicao.noBox || posicao.progresso <= 0) continue;
    if (prova.pit?.has(indice)) continue;
    // Só com a asa aberta: o rastro colorido de sempre deixava a pista poluída.
    if (carro.drs) {
      const forte = carro.drs === true;
      const comprimento = forte ? 0.026 : 0.016;
      const naTela = progressoNaTela(indice, posicao.progresso);
      const [ax, ay] = pontoNaLinhaIdeal(pista, naTela - comprimento);
      const [bx, by] = pontoNaLinhaIdeal(pista, naTela - 0.004);
      const gradiente = contexto.createLinearGradient(ax, ay, bx, by);
      const cor = carro.drs ? '0, 210, 120' : rgb(carro.cor);
      gradiente.addColorStop(0, `rgba(${cor}, 0)`);
      gradiente.addColorStop(1, `rgba(${cor}, ${forte ? 0.7 : 0.35})`);
      contexto.beginPath();
      for (let passo = 0; passo <= 6; passo += 1) {
        const [x, y] = pontoNaLinhaIdeal(
          pista,
          naTela - comprimento + (passo * (comprimento - 0.004)) / 6,
        );
        if (passo === 0) contexto.moveTo(x, y);
        else contexto.lineTo(x, y);
      }
      contexto.strokeStyle = gradiente;
      contexto.lineWidth = (carro.drs ? 13 : 10) * ESCALA_DO_CARRO;
      contexto.stroke();
    }

    // Vento: riscos passando pelo seu carro, mais fortes perto da velocidade máxima.
    const vento = carro.destaque === 'voce' ? Math.min(1, ((carro.kmh ?? 0) - 200) / 130) : 0;
    if (vento > 0 && !prova.parado) {
      const naTela = progressoNaTela(indice, posicao.progresso);
      const [cx, cy] = pontoNaLinhaIdeal(pista, naTela);
      const [fx, fy] = pontoNaLinhaIdeal(pista, naTela + 0.003);
      const angulo = Math.atan2(fy - cy, fx - cx);
      const [ux, uy] = [Math.cos(angulo), Math.sin(angulo)];
      contexto.save();
      contexto.lineWidth = 1.6;
      for (let risco = 0; risco < 7; risco += 1) {
        // Cada risco corre de frente para trás, num lado do carro.
        const fase = (((agora / (260 - vento * 120) + risco * 0.37) % 1) + 1) % 1;
        const lado = (risco % 2 === 0 ? 1 : -1) * (14 + ((risco * 7) % 13));
        const longe = 60 - fase * 120;
        const comprimentoDoRisco = 18 + vento * 26;
        const ox = cx + ux * longe - uy * lado;
        const oy = cy + uy * longe + ux * lado;
        contexto.strokeStyle = `rgba(255, 255, 255, ${0.35 * vento * Math.sin(fase * Math.PI)})`;
        contexto.beginPath();
        contexto.moveTo(ox, oy);
        contexto.lineTo(ox - ux * comprimentoDoRisco, oy - uy * comprimentoDoRisco);
        contexto.stroke();
      }
      contexto.restore();
    }
  }

  // Mesmo lado do grid a duas vagas: o carro (o seu, o maior) cabe com 2 de folga.
  const doMesmoLado = 2 * gridDaPista(pista).vaga * comprimentoDaPista(pista);
  const fatorDoGrid = Math.min(1, Math.max(0.5, (doMesmoLado - 2) / (44 * 1.1 * ESCALA_DO_CARRO)));

  // Os de trás primeiro; você e o adversário por cima de todos.
  const ordem = posicoes
    .map((posicao, indice) => ({ indice, posicao }))
    .sort((a, b) => {
      const pa = carros[a.indice]?.destaque ? 1 : 0;
      const pb = carros[b.indice]?.destaque ? 1 : 0;
      return pa - pb || a.posicao.progresso - b.posicao.progresso;
    });

  contexto.textBaseline = 'middle';
  // As siglas não se atropelam: num bolo de carros, só a do primeiro aparece.
  const siglas: [number, number][] = [];

  for (const { indice, posicao } of ordem) {
    const carro = carros[indice];
    if (!carro) continue;
    // Bateu ou quebrou: fica à mostra um tempo e os fiscais tiram.
    const parado = Boolean(posicao.parado);
    if (!posicao.ativo && !parado && posicao.deslize) continue;
    const naPistaOuParado = posicao.ativo || parado;

    // Cada carro anda no caminho do 3D (linhaIdeal.ts): linha ideal, faixa livre do
    // semSobrepor e o lado de dentro limitado nas curvas fechadas (o caminho não dobra).
    const progresso = progressoNaTela(indice, posicao.progresso);
    const arrumado = arrumados.get(indice);
    const ideal = ladoNaLinhaIdeal(pista, progresso);
    // No grid: a vaga de um lado da pista, entrando aos poucos na linha ideal depois da largada.
    const noGrid = posicao.noGrid ?? 0;
    // O grid tem 8 a 16 m por vaga (cabe na reta) e o carro do 2D é desenhado ~5× maior
    // que a pista: parado na vaga ele encolhe para não encostar no da frente do mesmo lado.
    const tamanho =
      (carro.destaque === 'voce' ? 1.1 : carro.destaque ? 1.05 : 1) *
      ESCALA_DO_CARRO *
      (1 - Math.abs(noGrid) * (1 - fatorDoGrid));
    const lado = noGrid
      ? ideal + Math.abs(noGrid) * (Math.sign(noGrid) * LADO_DA_VAGA - ideal)
      : (arrumado?.lado ?? ideal);
    // Como um carro de verdade: as rodas de trás e as da frente (3,6 m de entre-eixos)
    // andam no caminho e o chassi fica entre elas, apontando de uma para a outra.
    const eixo = METADE_DO_ENTRE_EIXOS / metrosDaPista(pista);
    const [tx0, ty0] = pontoNoCaminho(pista, progresso - eixo, lado);
    const [fx0, fy0] = pontoNoCaminho(pista, progresso + eixo, lado);
    let x = (tx0 + fx0) / 2;
    let y = (ty0 + fy0) / 2;
    // Rumo como no 3D: a frente pelo caminho + o tanto que o carro anda de lado.
    let rumos = RUMOS.get(memoria);
    if (!rumos) {
      rumos = new Map();
      RUMOS.set(memoria, rumos);
    }
    const guardado = rumos.get(indice);
    const dt =
      guardado && relogioDasMolas !== undefined ? (relogioDasMolas - guardado.quando) / 1000 : 0;
    const valeDt = dt > 0 && dt < 0.6 && !prova.parado;
    const velocidade =
      ((carro.kmh ?? 0) / 3.6) * (comprimentoDaPista(pista) / metrosDaPista(pista));
    const deLado = valeDt && guardado ? (lado - guardado.lado) / dt : 0;
    let direcao =
      Math.atan2(fy0 - ty0, fx0 - tx0) +
      (velocidade > 1 ? Math.atan(Math.max(-0.35, Math.min(0.35, deLado / velocidade))) : 0);
    if (guardado && !prova.parado) {
      // Sem tremer: o chassi segue o rumo com uma mola curta (~0,1 s).
      let giro = direcao - guardado.rumo;
      while (giro > Math.PI) giro -= Math.PI * 2;
      while (giro < -Math.PI) giro += Math.PI * 2;
      if (valeDt && Math.abs(giro) < 1.2)
        direcao = guardado.rumo + giro * (1 - Math.exp(-dt / 0.1));
    } else if (guardado && prova.parado) {
      direcao = guardado.rumo;
    }
    if (relogioDasMolas !== undefined) {
      rumos.set(indice, {
        lado,
        rumo: direcao,
        quando: relogioDasMolas,
        recuo: posicao.progresso - progresso,
      });
    }
    // O volante: quanto o caminho vira logo à frente.
    let virada =
      rumoNoCaminho(pista, progresso + 0.004, lado) - rumoNoCaminho(pista, progresso, lado);
    if (virada > Math.PI) virada -= Math.PI * 2;
    if (virada < -Math.PI) virada += Math.PI * 2;
    let esterco = Math.max(-0.35, Math.min(0.35, virada * 1.5));
    const noPit = prova.pit?.get(indice);
    // Erro de pilotagem: zebra, travada, saída larga, rodada, muro (deslize.ts).
    let cena: Encenacao | null = null;
    if (posicao.deslize && pista.tracado && !noPit && !posicao.noBox) {
      const fora = -foraNoDeslize(pista.tracado, posicao.deslize);
      cena = encenar(posicao.deslize);
      const { MEIA, N } = pista.tracado;
      const amostra = Math.floor((((progresso % 1) + 1) % 1) * N) % N;
      const metro = pista.largura / 2 / (MEIA[amostra] ?? 6.5);
      const comprimento = Math.hypot(fx0 - tx0, fy0 - ty0) || 1;
      const alvo = fora * (pista.largura / 2 + cena.borda * metro);
      const anda = (alvo - lado) * cena.peso;
      x += (-(fy0 - ty0) / comprimento) * anda;
      y += ((fx0 - tx0) / comprimento) * anda;
      direcao += fora * cena.giro;
    }
    if (noPit) {
      // No pit lane: anda pela faixa, para no box da equipe e volta (box.ts).
      x = noPit.x;
      y = noPit.y;
      direcao = noPit.direcao;
      esterco = 0;
    } else if (posicao.noBox) {
      // No box: um pouco para dentro da pista, perto da linha, de lado.
      const doPit = ladoDoPitNo2D(pista) * (38 + (pista.largura - 40) / 2);
      x += Math.cos(angulo) * doPit;
      y += Math.sin(angulo) * doPit;
      direcao = angulo - Math.PI / 2;
    }

    if (cena) desenharCena(contexto, cena, x, y, direcao, tamanho, agora, indice);

    contexto.globalAlpha = naPistaOuParado ? (carro.alfa ?? 1) : 0.45;

    // Chuva: o reflexo do carro no asfalto molhado e o spray atrás de quem anda.
    if (chuva && posicao.ativo && !posicao.noBox && !cenario?.leve) {
      contexto.save();
      contexto.translate(x, y);
      contexto.rotate(direcao);
      contexto.scale(tamanho, tamanho);
      contexto.fillStyle = 'rgba(200, 220, 255, 0.10)';
      contexto.beginPath();
      contexto.ellipse(-4, 0, 26, 9, 0, 0, Math.PI * 2);
      contexto.fill();
      if (!prova.parado) {
        // Spray fraco: 4 nuvens pequenas coladas atrás do carro.
        for (let gota = 0; gota < 4; gota += 1) {
          const fase = (agora / 420 + gota / 4 + indice * 0.13) % 1;
          contexto.fillStyle = `rgba(210, 215, 225, ${0.09 * (1 - fase)})`;
          contexto.beginPath();
          contexto.arc(
            -20 - fase * 22,
            (gota % 2 ? 1 : -1) * fase * 5,
            4 + fase * 6,
            0,
            Math.PI * 2,
          );
          contexto.fill();
        }
      }
      contexto.restore();
    }

    // Brilho embaixo: pulsando no seu carro, dourado no líder, ciano fixo no rival.
    if (posicao.ativo) {
      const brilhos: [string, number][] = [];
      if (carro.destaque === 'rival') brilhos.push(['0, 210, 255', 0.2]);
      if (carro.lider) brilhos.push(['255, 200, 40', 0.28 + onda(2000) * 0.08]);
      for (const [cor, forca] of brilhos) {
        const raio = (40 + (carro.destaque === 'voce' ? onda(1400) * 5 : 0)) * tamanho;
        const luz = contexto.createRadialGradient(x, y, 4, x, y, raio);
        luz.addColorStop(0, `rgba(${cor}, ${forca})`);
        luz.addColorStop(1, `rgba(${cor}, 0)`);
        contexto.fillStyle = luz;
        contexto.beginPath();
        contexto.arc(x, y, raio, 0, Math.PI * 2);
        contexto.fill();
      }
    }

    // A equipe de box em volta do carro parado (de perto), ou bolinhas (PC fraco e de longe).
    if (noPit?.parado && posicao.ativo) {
      // A equipe vem depois do carro (por cima), mais abaixo.
    } else if (posicao.noBox && posicao.ativo && !noPit) {
      // Box sem o caminho do pit lane (sem dados): anel girando enquanto os mecânicos trabalham.
      contexto.save();
      contexto.translate(x, y);
      contexto.rotate(agora / 160);
      contexto.setLineDash([10, 8]);
      contexto.strokeStyle = '#f5c400';
      contexto.lineWidth = 4;
      contexto.beginPath();
      contexto.arc(0, 0, 30 * tamanho, 0, Math.PI * 2);
      contexto.stroke();
      contexto.restore();
    }

    const foto = naPistaOuParado ? carro.foto?.imagem : null;
    // De longe (escala real: o carro com poucos pixels) vira uma ficha de TV, sempre legível.
    const pixelsDoCarro = COMPRIMENTO_DO_CARRO * tamanho * escala;
    if (pixelsDoCarro < FICHA_ABAIXO_DE) {
      const raio = ((carro.destaque === 'voce' ? 7 : 5) * densidadeDaTela(largura)) / escala;
      contexto.fillStyle = naPistaOuParado ? carro.cor : '#5a5a60';
      contexto.strokeStyle = carro.destaque === 'voce' ? '#f5c400' : 'rgba(255,255,255,0.9)';
      contexto.lineWidth = (1.6 * densidadeDaTela(largura)) / escala;
      contexto.beginPath();
      contexto.arc(x, y, raio, 0, Math.PI * 2);
      contexto.fill();
      contexto.stroke();
    } else if (carro.foto && foto?.complete && foto.naturalWidth > 0) {
      desenharCarroComFoto(contexto, {
        x,
        y,
        direcao,
        tamanho,
        foto: carro.foto,
        destaque: carro.destaque,
        esterco,
        // Quanto o carro andou (no mundo): as rodas giram com ele.
        andou: progresso * comprimentoDaPista(pista),
        kmh: posicao.noBox || noPit?.parado ? 0 : (carro.kmh ?? 0),
        corDoPneu: carro.corDoPneu ?? null,
        giroDaCamera: camera.giro ?? 0,
        leve: Boolean(cenario?.leve),
        freio:
          posicao.noBox || noPit
            ? 0
            : Math.min(
                1,
                Math.max(
                  0,
                  (pista.velocidadeEm(posicao.progresso) -
                    pista.velocidadeEm(posicao.progresso + 0.006)) /
                    50,
                ),
              ),
        hora: cenario?.hora,
        sol: carro.sol ?? null,
        pecas: carro.pecas ?? null,
        asaAberta: Boolean(carro.asaAberta),
        cor: carro.cor,
      });
    } else {
      desenharCarro(
        contexto,
        x,
        y,
        direcao,
        tamanho,
        naPistaOuParado ? carro.cor : '#5a5a60',
        carro.destaque,
        naPistaOuParado ? (carro.pecas ?? null) : null,
        posicao.ativo && Boolean(carro.asaAberta),
      );
    }
    if (noPit?.parado && posicao.ativo) {
      desenharEquipeDoBox(contexto, noPit, carro.cor, zoom, Boolean(cenario?.leve), agora, tamanho);
    }
    // No pit lane, a luz de trás pisca (limitador de velocidade).
    if (noPit?.limitador && posicao.ativo && Math.floor(agora / 125) % 2 === 0) {
      const atras = 20 * tamanho;
      contexto.fillStyle = 'rgba(255, 42, 42, 0.95)';
      contexto.beginPath();
      contexto.arc(
        x - Math.cos(direcao) * atras,
        y - Math.sin(direcao) * atras,
        1.6,
        0,
        Math.PI * 2,
      );
      contexto.fill();
    }
    // Luz de trás: piscando na chuva, acesa de noite.
    if (posicao.ativo && (chuva || cenario?.hora === 'noite')) {
      const acesa = !chuva || prova.parado || Math.floor(agora / 220) % 2 === 0;
      if (acesa) {
        const atras = 17 * tamanho;
        contexto.fillStyle = 'rgba(255, 40, 40, 0.95)';
        contexto.beginPath();
        contexto.arc(
          x - Math.cos(direcao) * atras,
          y - Math.sin(direcao) * atras,
          1,
          0,
          Math.PI * 2,
        );
        contexto.fill();
      }
    }

    if (carro.rotulo && carro.destaque === 'voce') {
      // O seu carro: só o rótulo em cima, com uma setinha apontando (sem aura).
      const texto = posicao.noBox || noPit?.parado ? `${carro.rotulo} · BOX` : carro.rotulo;
      contexto.save();
      contexto.translate(x, y - 16 * tamanho);
      contexto.scale(letra, letra);
      contexto.font = '800 22px system-ui, sans-serif';
      const largo = contexto.measureText(texto).width;
      const esquerda = -(largo + 22) / 2;
      contexto.fillStyle = 'rgba(10,10,11,0.88)';
      contexto.beginPath();
      contexto.roundRect(esquerda, -44, largo + 22, 32, 8);
      contexto.moveTo(-7, -12);
      contexto.lineTo(0, -3);
      contexto.lineTo(7, -12);
      contexto.fill();
      contexto.fillStyle = carro.cor;
      contexto.beginPath();
      contexto.roundRect(esquerda, -44, 5, 32, [8, 0, 0, 8]);
      contexto.fill();
      contexto.fillStyle = '#ffffff';
      contexto.textAlign = 'center';
      contexto.fillText(texto, 3, -27);
      contexto.textAlign = 'start';
      contexto.restore();
    } else if (carro.rotulo) {
      const texto = posicao.noBox || noPit?.parado ? `${carro.rotulo} · BOX` : carro.rotulo;
      contexto.save();
      contexto.translate(x + 30 * tamanho * letra, y - 26 * letra);
      contexto.scale(letra, letra);
      contexto.font = '800 24px system-ui, sans-serif';
      const largo = contexto.measureText(texto).width;
      contexto.fillStyle = 'rgba(10,10,11,0.88)';
      contexto.beginPath();
      contexto.roundRect(-4, -17, largo + 22, 34, 10);
      contexto.fill();
      contexto.fillStyle = carro.destaque === 'rival' ? '#00d2ff' : carro.cor;
      contexto.beginPath();
      contexto.roundRect(-4, -17, 6, 34, [10, 0, 0, 10]);
      contexto.fill();
      contexto.fillStyle = carro.destaque === 'rival' ? '#7fe9ff' : '#ffffff';
      contexto.fillText(texto, 10, 1);
      contexto.restore();
    } else if (
      carro.curto &&
      zoom > 1.2 &&
      posicao.ativo &&
      !siglas.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 20)
    ) {
      siglas.push([x, y]);
      // De perto, os outros também ganham nome (a sigla, pequena).
      contexto.save();
      contexto.translate(x, y + 24 * tamanho);
      contexto.scale(letra, letra);
      contexto.font = '800 17px system-ui, sans-serif';
      contexto.textAlign = 'center';
      contexto.lineWidth = 4;
      contexto.strokeStyle = 'rgba(10,10,11,0.85)';
      contexto.strokeText(carro.curto, 0, 8);
      contexto.fillStyle = 'rgba(255,255,255,0.88)';
      contexto.fillText(carro.curto, 0, 8);
      contexto.restore();
    }
  }

  contexto.globalAlpha = 1;
  prova.efeitos?.desenhar(contexto, pista, posicoes, agora);

  // O safety car: um carro de verdade à frente do líder, com o pelotão atrás.
  if (bandeira === 'sc' && prova.lider !== undefined) {
    const sc = posicaoDoSafetyCar(prova.lider, prova.safetyCar ?? 'na-pista');
    if (sc.alfa > 0) {
      let [x, y] = pista.pontoEm(sc.progresso);
      const [fx, fy] = pista.pontoEm(sc.progresso + 0.003);
      // No fim, ele sai da pista para o pit lane, do lado do box.
      const doPit = ladoDoPitNo2D(pista) * (38 + (pista.largura - 40) / 2) * sc.box;
      x += Math.cos(angulo) * doPit;
      y += Math.sin(angulo) * doPit;
      const direcao = Math.atan2(fy - y, fx - x) + sc.box * 0.25 * ladoDoPitNo2D(pista);
      const piscando = prova.parado ? true : Math.floor(agora / 260) % 2 === 0;
      contexto.globalAlpha = sc.alfa;
      if (sc.luzes) {
        const luz = contexto.createRadialGradient(x, y, 4, x, y, 46);
        luz.addColorStop(0, `rgba(245, 196, 0, ${piscando ? 0.45 : 0.2})`);
        luz.addColorStop(1, 'rgba(245, 196, 0, 0)');
        contexto.fillStyle = luz;
        contexto.beginPath();
        contexto.arc(x, y, 46, 0, Math.PI * 2);
        contexto.fill();
      }
      desenharSafetyCar(contexto, x, y, direcao, sc.luzes, piscando);
      contexto.font = `800 ${Math.round(15 * letra)}px system-ui, sans-serif`;
      contexto.lineWidth = 4 * letra;
      contexto.strokeStyle = 'rgba(10,10,11,0.85)';
      contexto.strokeText('SAFETY CAR', x + 26, y - 18);
      contexto.fillStyle = AMBAR;
      contexto.fillText('SAFETY CAR', x + 26, y - 18);
      contexto.globalAlpha = 1;
    }
  }

  // Túnel e prédio sobre a pista passam por cima dos carros.
  if (cenario) pintarGrupos(contexto, cenario.porCima, cenario.leve);

  // O acabamento (tom do horário e grão) já vem na imagem guardada do fundo;
  // a vinheta é do CSS. Pintar a tela inteira de novo a cada quadro pesava no PC fraco.
  contexto.setTransform(1, 0, 0, 1, 0, 0);
  if (chuva && cenario && !cenario.leve && !prova.parado) {
    contexto.strokeStyle = 'rgba(190, 205, 230, 0.28)';
    contexto.lineWidth = Math.max(1, largura / 1400);
    contexto.beginPath();
    for (let gota = 0; gota < 90; gota += 1) {
      const gx = (((gota * 7919) % largura) + agora * 0.35) % largura;
      const gy = (((gota * 3301) % altura) + agora * 1.4) % altura;
      contexto.moveTo(gx, gy);
      contexto.lineTo(gx - largura * 0.006, gy + altura * 0.03);
    }
    contexto.stroke();
  }
}

/**
 * A fumaça do pneu travado, a poeira de quem sai da pista e as faíscas do muro:
 * nuvens que nascem atrás do carro e se abrem.
 */
function desenharCena(
  contexto: CanvasRenderingContext2D,
  cena: Encenacao,
  x: number,
  y: number,
  direcao: number,
  tamanho: number,
  agora: number,
  indice: number,
) {
  if (!cena.fumaca && !cena.poeira && !cena.faisca) return;
  contexto.save();
  contexto.translate(x, y);
  contexto.rotate(direcao);
  contexto.scale(tamanho, tamanho);
  for (const [forca, cor] of [
    [cena.poeira, '176, 150, 110'],
    [cena.fumaca, '225, 225, 230'],
  ] as const) {
    if (forca < 0.05) continue;
    for (let nuvem = 0; nuvem < 9; nuvem += 1) {
      const fase = (agora / 900 + nuvem / 9 + indice * 0.17) % 1;
      contexto.fillStyle = `rgba(${cor}, ${0.42 * forca * (1 - fase)})`;
      contexto.beginPath();
      contexto.arc(
        -10 - fase * 46,
        (nuvem % 2 ? 1 : -1) * (5 + fase * 9),
        4 + fase * 13,
        0,
        Math.PI * 2,
      );
      contexto.fill();
    }
  }
  if (cena.faisca) {
    contexto.strokeStyle = 'rgba(255, 190, 70, 0.95)';
    contexto.lineWidth = 1.2;
    contexto.beginPath();
    for (let k = 0; k < 10; k += 1) {
      const angulo = ((k * 97 + Math.floor(agora / 40) * 31) % 360) * (Math.PI / 180);
      contexto.moveTo(14 + Math.cos(angulo) * 4, Math.sin(angulo) * 4);
      contexto.lineTo(14 + Math.cos(angulo) * 15, Math.sin(angulo) * 15);
    }
    contexto.stroke();
  }
  contexto.restore();
}

/** As placas de freada (3, 2, 1 = 300, 200, 100 m) e os nomes das curvas famosas. */
function desenharPlacasENomes(
  contexto: CanvasRenderingContext2D,
  cenario: CenarioDesenhavel,
  zoom: number,
  letra: number,
) {
  for (const placa of cenario.placas) {
    contexto.save();
    contexto.translate(placa.x, placa.y);
    contexto.rotate(placa.angulo);
    contexto.fillStyle = '#f2f2f2';
    contexto.fillRect(-3.2, -3.2, 6.4, 6.4);
    contexto.fillStyle = '#111';
    contexto.font = '800 5.5px system-ui, sans-serif';
    contexto.textAlign = 'center';
    contexto.textBaseline = 'middle';
    contexto.rotate(Math.PI / 2);
    contexto.fillText(placa.texto, 0, 0.4);
    contexto.restore();
  }
  if (zoom < 1.3) return;
  contexto.save();
  contexto.font = `700 ${Math.round(15 * letra)}px system-ui, sans-serif`;
  contexto.textAlign = 'center';
  contexto.textBaseline = 'middle';
  contexto.lineWidth = 4 * letra;
  contexto.strokeStyle = 'rgba(10,10,11,0.8)';
  contexto.fillStyle = 'rgba(255,255,255,0.78)';
  for (const curva of cenario.curvas) {
    const texto = curva.nome.toUpperCase();
    contexto.strokeText(texto, curva.x, curva.y);
    contexto.fillText(texto, curva.x, curva.y);
  }
  contexto.restore();
}

/**
 * A fase do safety car na volta que o líder está correndo: a primeira volta
 * com ele, as do meio ou a última (a que tem o aviso de que ele entra).
 */
export function faseDoSafetyCar(
  voltas: readonly VoltaDaCorrida[],
  volta: number,
): FaseDoSafetyCar | undefined {
  const atual = voltas[volta];
  if (atual?.bandeira !== 'sc') return undefined;
  if (atual.eventos.some((evento) => evento.tipo === 'safety-car-sai')) return 'sai';
  return voltas[volta - 1]?.bandeira === 'sc' ? 'na-pista' : 'entra';
}

const suave = (t: number) => {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
};

/**
 * Onde o safety car aparece, pelo progresso do líder. Na primeira volta ele
 * já está na pista (saiu do pit lane quando a direção de prova chamou) e o
 * líder o alcança; nas do meio vai logo à frente; na última apaga as luzes,
 * abre distância e entra no pit lane antes da linha.
 */
export function posicaoDoSafetyCar(lider: number, fase: FaseDoSafetyCar) {
  const volta = lider - Math.floor(lider);
  let frente = 0.014;
  let alfa = 1;
  let box = 0;
  let luzes = true;
  if (fase === 'entra') {
    frente += 0.16 * (1 - suave(volta / 0.4));
    alfa = suave(volta / 0.06);
  } else if (fase === 'sai') {
    luzes = volta < 0.6;
    frente += 0.05 * suave((volta - 0.6) / 0.25);
    box = suave((volta - 0.82) / 0.1);
    alfa = 1 - suave((volta - 0.9) / 0.07);
  }
  return { progresso: lider + frente, alfa, box, luzes };
}

/** O carro de segurança visto de cima: carro esportivo prata, vidros escuros e a barra de luzes. */
function desenharSafetyCar(
  contexto: CanvasRenderingContext2D,
  x: number,
  y: number,
  direcao: number,
  luzes: boolean,
  piscando: boolean,
) {
  contexto.save();
  contexto.translate(x, y);
  contexto.rotate(direcao);
  contexto.scale(1.25 * ESCALA_DO_CARRO, 1.25 * ESCALA_DO_CARRO);
  // Sombra.
  contexto.fillStyle = 'rgba(0,0,0,0.5)';
  contexto.beginPath();
  contexto.ellipse(1, 3, 22, 12, 0, 0, Math.PI * 2);
  contexto.fill();
  // Carroceria.
  contexto.fillStyle = '#c9ccd2';
  contexto.strokeStyle = '#0a0a0b';
  contexto.lineWidth = 2;
  contexto.beginPath();
  contexto.roundRect(-20, -10, 40, 20, 7);
  contexto.fill();
  contexto.stroke();
  // Faixas âmbar nas laterais.
  contexto.fillStyle = AMBAR;
  contexto.fillRect(-16, -10, 30, 2.5);
  contexto.fillRect(-16, 7.5, 30, 2.5);
  // Para-brisa e vidro de trás.
  contexto.fillStyle = '#1b1e24';
  contexto.beginPath();
  contexto.roundRect(2, -7, 8, 14, 3);
  contexto.fill();
  contexto.beginPath();
  contexto.roundRect(-14, -6, 6, 12, 3);
  contexto.fill();
  // Barra de luzes no teto: alternando âmbar.
  contexto.fillStyle = '#2a2d33';
  contexto.fillRect(-5, -8, 5, 16);
  contexto.fillStyle = luzes ? (piscando ? AMBAR : '#6b5600') : '#4a4a4f';
  contexto.fillRect(-4.5, -7.5, 4, 6.5);
  contexto.fillStyle = luzes ? (piscando ? '#6b5600' : AMBAR) : '#4a4a4f';
  contexto.fillRect(-4.5, 1, 4, 6.5);
  // Faróis.
  contexto.fillStyle = '#fffbe0';
  contexto.fillRect(18, -8, 2, 4);
  contexto.fillRect(18, 4, 2, 4);
  contexto.restore();
}

function rgb(cor: string) {
  const hex = /^#([0-9a-f]{6})$/i.exec(cor)?.[1] ?? 'ffffff';
  return [0, 2, 4].map((inicio) => Number.parseInt(hex.slice(inicio, inicio + 2), 16)).join(', ');
}

interface CarroComFoto {
  x: number;
  y: number;
  direcao: number;
  tamanho: number;
  foto: FotoDoCarro;
  destaque: CarroNoDesenho['destaque'];
  esterco: number;
  andou: number;
  kmh: number;
  corDoPneu: string | null;
  giroDaCamera: number;
  leve: boolean;
  /** Freando forte (0 a 1): o disco da frente brilha de leve. */
  freio: number;
  hora: CenarioDesenhavel['hora'] | undefined;
  sol: readonly HTMLImageElement[] | null;
  pecas: PecasVisiveis | null;
  asaAberta: boolean;
  /** A cor da equipe (sidepod largo e borda das asas). */
  cor: string;
}

/** Verde da asa ativa aberta (o mesmo da zona do DRS antiga). */
const VERDE_DA_ASA = '#00d278';

/**
 * As asas por cima da foto (proposta 4): a asa de trás e a da frente ganham
 * elementos mais grossos com mais carga (Mônaco) e ficam finas com pouca
 * (Monza). Na reta, a asa ativa aberta ganha a borda verde. `comprimento` e
 * `altura` são o tamanho do carro no desenho, com o bico para +x.
 */
function desenharAsas(
  contexto: CanvasRenderingContext2D,
  comprimento: number,
  altura: number,
  pecas: PecasVisiveis | null,
  asaAberta: boolean,
  cor: string,
) {
  const tras = pecas?.asaTraseira ?? 0;
  const frente = pecas?.asaDianteira ?? 0;
  // Asa de trás: um flap claro, mais grosso e mais largo com mais carga.
  const fundo = -comprimento / 2 + comprimento * 0.015;
  const corda = comprimento * (0.03 + 0.022 * (tras + 1));
  const envergadura = altura * (0.66 + 0.05 * tras);
  contexto.fillStyle = 'rgba(16,16,20,0.92)';
  contexto.beginPath();
  contexto.roundRect(fundo, -envergadura / 2, corda, envergadura, 0.6);
  contexto.fill();
  contexto.fillStyle = 'rgba(245,245,245,0.9)';
  const flap = corda * (tras > 0.25 ? 0.34 : 0.45);
  contexto.fillRect(fundo + corda - flap, -envergadura / 2 + 0.6, flap, envergadura - 1.2);
  if (tras > 0.25) {
    // Asa alta: um segundo elemento na cor da equipe.
    contexto.fillStyle = cor;
    contexto.fillRect(fundo + corda * 0.12, -envergadura / 2 + 0.6, corda * 0.3, envergadura - 1.2);
  }
  if (asaAberta) {
    contexto.strokeStyle = VERDE_DA_ASA;
    contexto.lineWidth = 1.2;
    contexto.beginPath();
    contexto.roundRect(fundo - 0.4, -envergadura / 2 - 0.4, corda + 0.8, envergadura + 0.8, 0.8);
    contexto.stroke();
  }
  // Asa da frente: a faixa na cor da equipe engrossa com a carga.
  const bico = comprimento / 2 - comprimento * 0.05;
  const faixa = comprimento * (0.012 + 0.012 * (frente + 1));
  const larguraDaFrente = altura * (0.86 + 0.04 * frente);
  contexto.fillStyle = cor;
  contexto.globalAlpha = 0.9;
  contexto.fillRect(bico - faixa, -larguraDaFrente / 2, faixa, larguraDaFrente);
  contexto.globalAlpha = 1;
}

/**
 * O sidepod (proposta 4): largo (refrigeração) salta para fora da foto na cor
 * da equipe; fino (rebaixo) ganha uma sombra funda nas laterais.
 */
function desenharSidepod(
  contexto: CanvasRenderingContext2D,
  comprimento: number,
  altura: number,
  sidepod: PecasVisiveis['sidepod'],
  cor: string,
  porBaixo: boolean,
) {
  if (sidepod === 1 && porBaixo) {
    contexto.fillStyle = cor;
    for (const lado of [-1, 1]) {
      contexto.beginPath();
      contexto.ellipse(
        -comprimento * 0.04,
        lado * altura * 0.27,
        comprimento * 0.17,
        altura * 0.12,
        0,
        0,
        Math.PI * 2,
      );
      contexto.fill();
    }
  } else if (sidepod === -1 && !porBaixo) {
    contexto.fillStyle = 'rgba(0,0,0,0.38)';
    for (const lado of [-1, 1]) {
      contexto.beginPath();
      contexto.ellipse(
        -comprimento * 0.02,
        lado * altura * 0.2,
        comprimento * 0.13,
        altura * 0.05,
        0,
        0,
        Math.PI * 2,
      );
      contexto.fill();
    }
  }
}

/** De onde vem o sol no mundo (a sombra cai para o outro lado). */
const ANGULO_DO_SOL = Math.atan2(-4, -3);
const carregada = (imagem: HTMLImageElement | undefined): imagem is HTMLImageElement =>
  Boolean(imagem?.complete && imagem.naturalWidth > 0);

/** As 2 fotos do sol mais perto do ângulo entre o carro e o sol, e quanto da 2ª. */
function fotosNoSol(sol: readonly HTMLImageElement[], direcao: number) {
  const volta = Math.PI * 2;
  const relativo = (((ANGULO_DO_SOL - direcao) % volta) + volta) % volta;
  const f = relativo / (volta / 8);
  const k0 = Math.floor(f) % 8;
  const a = sol[k0];
  const b = sol[(k0 + 1) % 8];
  if (!carregada(a) || !carregada(b)) return null;
  return { a, b, t: f - Math.floor(f) };
}

/** A sombra do carro vai sempre para o mesmo lado do mundo (o sol), mais longa no fim de tarde. */
const SOMBRA_DO_SOL: Record<CenarioDesenhavel['hora'], readonly [number, number]> = {
  dia: [3, 4],
  entardecer: [9, 12],
  noite: [0.6, 0.8],
};

/** Riscos na banda de rodagem e letras na lateral por volta do pneu. */
const RISCOS_DO_PNEU = 4;

/**
 * O carro de verdade: a foto de cima (feita do 3D com a luz da pista), com as
 * rodas girando por cima. A câmera é tratada como um drone um pouco atrás e
 * acima: de cada pneu só aparece a lateral virada para ela (a de baixo da
 * tela), mais larga quanto mais o pneu está de frente para a câmera. Rápido,
 * os riscos viram borrão, como numa foto de verdade.
 */
function desenharCarroComFoto(contexto: CanvasRenderingContext2D, carro: CarroComFoto) {
  const { foto, tamanho } = carro;
  if (!foto.imagem) return;
  // Com as fotos do sol, o brilho anda pela pintura quando o carro vira.
  const noSol = carro.sol ? fotosNoSol(carro.sol, carro.direcao) : null;
  const imagem = noSol ? noSol.a : fotoNaLuz(foto.imagem, carro.hora);
  const comprimento = COMPRIMENTO_DO_CARRO;
  const altura = comprimento * foto.proporcao;

  // Sombra para o lado do sol (direção fixa do mundo) e a de contato embaixo.
  const [sx, sy] = SOMBRA_DO_SOL[carro.hora ?? 'dia'];
  contexto.save();
  contexto.translate(carro.x + sx * tamanho * 0.6, carro.y + sy * tamanho * 0.6);
  contexto.rotate(carro.direcao);
  contexto.scale(tamanho, tamanho);
  contexto.fillStyle = carro.hora === 'noite' ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.26)';
  contexto.beginPath();
  contexto.roundRect(
    -comprimento * 0.46,
    -altura * 0.4,
    comprimento * 0.92,
    altura * 0.8,
    altura * 0.3,
  );
  contexto.fill();
  contexto.restore();

  contexto.save();
  contexto.translate(carro.x, carro.y);
  contexto.rotate(carro.direcao);
  contexto.scale(tamanho, tamanho);
  contexto.fillStyle = 'rgba(0,0,0,0.4)';
  contexto.beginPath();
  contexto.ellipse(0, 0, comprimento * 0.42, altura * 0.3, 0, 0, Math.PI * 2);
  contexto.fill();

  // Desfoque de velocidade: 3 cópias fracas atrás, entrando aos poucos.
  const desfoque = carro.leve ? 0 : Math.min(1, Math.max(0, (carro.kmh - 230) / 70));
  if (desfoque > 0) {
    for (let k = 3; k >= 1; k -= 1) {
      contexto.globalAlpha = 0.16 * desfoque;
      contexto.drawImage(imagem, -comprimento / 2 - k * 2.2, -altura / 2, comprimento, altura);
    }
    contexto.globalAlpha = 1;
  }
  if (carro.pecas)
    desenharSidepod(contexto, comprimento, altura, carro.pecas.sidepod, carro.cor, true);
  contexto.drawImage(imagem, -comprimento / 2, -altura / 2, comprimento, altura);
  if (noSol && noSol.t > 0.02) {
    contexto.globalAlpha = noSol.t;
    contexto.drawImage(noSol.b, -comprimento / 2, -altura / 2, comprimento, altura);
    contexto.globalAlpha = 1;
  }
  if (carro.pecas || carro.asaAberta) {
    if (carro.pecas) {
      desenharSidepod(contexto, comprimento, altura, carro.pecas.sidepod, carro.cor, false);
    }
    desenharAsas(contexto, comprimento, altura, carro.pecas, carro.asaAberta, carro.cor);
  }

  // O borrão: acima de ~120 km/h os riscos somem num cinza liso.
  const borrao = Math.min(1, Math.max(0, (carro.kmh - 60) / 120));
  // Para que lado fica "baixo da tela" no desenho do carro.
  const baixo = Math.PI / 2 - carro.giroDaCamera;
  for (const [x0, x1, y0, y1] of foto.rodas) {
    const rx = ((x0 + x1) / 2) * comprimento - comprimento / 2;
    const ry = ((y0 + y1) / 2) * altura - altura / 2;
    const w = (x1 - x0) * comprimento * 1.04;
    const h = (y1 - y0) * altura * 1.06;
    const frente = x0 > 0.5;
    const giro = frente ? carro.esterco : 0;
    // Diâmetro do pneu = o comprimento dele visto de cima.
    const voltas = carro.andou / (Math.PI * w * tamanho);
    contexto.save();
    contexto.translate(rx, ry);
    contexto.rotate(giro);
    // A foto vem sem os pneus: o pneu é desenhado aqui (e vira com o volante).
    contexto.fillStyle = carro.hora === 'noite' ? '#0e0e11' : '#151518';
    contexto.beginPath();
    contexto.roundRect(-w / 2, -h / 2, w, h, h * 0.28);
    contexto.fill();
    contexto.beginPath();
    contexto.roundRect(-w / 2, -h / 2, w, h, h * 0.28);
    contexto.save();
    contexto.clip();
    if (!carro.leve && borrao < 1) {
      // Riscos da banda de rodagem andando para trás.
      const fase = (((voltas * RISCOS_DO_PNEU) % 1) + 1) % 1;
      contexto.fillStyle = `rgba(255,255,255,${0.16 * (1 - borrao)})`;
      for (let k = -1; k <= RISCOS_DO_PNEU; k += 1) {
        const px = w / 2 - ((k + fase) / RISCOS_DO_PNEU) * w;
        contexto.fillRect(px - w * 0.05, -h / 2, w * 0.1, h);
      }
    } else if (borrao >= 1) {
      contexto.fillStyle = 'rgba(255,255,255,0.05)';
      contexto.fillRect(-w / 2, -h / 2, w, h);
    }
    // A lateral virada para a câmera: só a de fora, e só se olha para baixo.
    const fora = ry > 0 ? 1 : -1;
    const vis = Math.cos(carro.direcao + giro + (fora > 0 ? Math.PI / 2 : -Math.PI / 2) - baixo);
    if (vis > 0.1) {
      // Aparece aos poucos (de 10% a 30% de frente para a câmera), sem estalo.
      contexto.globalAlpha = Math.min(1, (vis - 0.1) / 0.2);
      const sw = h * 0.32 * vis;
      const sy = fora > 0 ? h / 2 - sw : -h / 2;
      contexto.fillStyle = '#202024';
      contexto.fillRect(-w / 2, sy, w, sw);
      if (carro.corDoPneu) {
        contexto.fillStyle = carro.corDoPneu;
        contexto.fillRect(-w / 2, sy + sw * 0.35, w, sw * 0.3);
      }
      if (!carro.leve) {
        // As letras da lateral passam com o giro; rápido, viram um risco claro.
        const fase = (((voltas * 2) % 1) + 1) % 1;
        if (borrao < 1) {
          contexto.fillStyle = `rgba(245,245,245,${0.75 * (1 - borrao)})`;
          for (let k = -1; k <= 1; k += 1) {
            const px = w / 2 - (k + fase) * w;
            contexto.fillRect(px - w * 0.22, sy + sw * 0.4, w * 0.44, Math.max(0.25, sw * 0.2));
          }
        }
        if (borrao > 0) {
          contexto.fillStyle = `rgba(245,245,245,${0.22 * borrao})`;
          contexto.fillRect(-w / 2, sy + sw * 0.4, w, Math.max(0.25, sw * 0.2));
        }
      }
      contexto.globalAlpha = 1;
    }
    contexto.restore();
    contexto.restore();
  }

  // Freada forte: o disco da frente brilha de leve por dentro da roda (pequeno e borrado).
  if (carro.freio > 0.05 && !carro.leve) {
    for (const [x0, x1, y0, y1] of foto.rodas) {
      if (x0 <= 0.5) continue;
      const rx = ((x0 + x1) / 2) * comprimento - comprimento / 2;
      const ry = ((y0 + y1) / 2) * altura - altura / 2;
      const dentro = ry - Math.sign(ry) * (y1 - y0) * altura * 0.55;
      const brilho = contexto.createRadialGradient(rx, dentro, 0, rx, dentro, 2.6);
      brilho.addColorStop(0, `rgba(255, 120, 40, ${0.55 * carro.freio})`);
      brilho.addColorStop(1, 'rgba(255, 120, 40, 0)');
      contexto.fillStyle = brilho;
      contexto.fillRect(rx - 3, dentro - 3, 6, 6);
    }
  }
  contexto.restore();
}

/**
 * Um F1 visto de cima, apontando para a frente da pista: asas, rodas, corpo
 * na cor da equipe, cockpit e uma faixa de brilho.
 */
function desenharCarro(
  contexto: CanvasRenderingContext2D,
  x: number,
  y: number,
  direcao: number,
  tamanho: number,
  cor: string,
  destaque: CarroNoDesenho['destaque'],
  pecas: PecasVisiveis | null = null,
  asaAberta = false,
) {
  contexto.save();
  contexto.translate(x, y);
  contexto.rotate(direcao);
  contexto.scale(tamanho, tamanho);
  const tras = pecas?.asaTraseira ?? 0;
  const frente = pecas?.asaDianteira ?? 0;

  // Sombra.
  contexto.fillStyle = 'rgba(0,0,0,0.45)';
  contexto.beginPath();
  contexto.ellipse(1, 3, 22, 11, 0, 0, Math.PI * 2);
  contexto.fill();

  // Rodas.
  contexto.fillStyle = '#0d0d10';
  for (const [rx, ry] of [
    [-12, -10],
    [-12, 10],
    [10, -9],
    [10, 9],
  ] as const) {
    contexto.beginPath();
    contexto.roundRect(rx - 5, ry - 3.5, 10, 7, 2.5);
    contexto.fill();
  }

  // Sidepod largo (refrigeração): sai para fora do corpo.
  if (pecas?.sidepod === 1) {
    contexto.fillStyle = cor;
    contexto.beginPath();
    contexto.ellipse(-3, -6.5, 8, 3.2, 0, 0, Math.PI * 2);
    contexto.ellipse(-3, 6.5, 8, 3.2, 0, 0, Math.PI * 2);
    contexto.fill();
  }

  // Asa traseira e dianteira: mais grossas com mais carga (proposta 4).
  const cordaTras = 6 + 2 * tras;
  const cordaFrente = 5 + 1.5 * frente;
  contexto.fillStyle = '#1b1b20';
  contexto.beginPath();
  contexto.roundRect(-22, -10, cordaTras, 20, 2);
  contexto.roundRect(22 - cordaFrente, -12, cordaFrente, 24, 2);
  contexto.fill();
  contexto.fillStyle = cor;
  contexto.fillRect(-21, -10, 2 + Math.max(0, tras) * 2, 20);
  contexto.fillRect(19 - Math.max(0, frente) * 1.5, -12, 2 + Math.max(0, frente) * 1.5, 24);
  if (asaAberta) {
    contexto.strokeStyle = VERDE_DA_ASA;
    contexto.lineWidth = 1.4;
    contexto.beginPath();
    contexto.roundRect(-22.5, -10.5, cordaTras + 1, 21, 2);
    contexto.stroke();
  }

  // Corpo: largo atrás, afinando até o bico.
  contexto.beginPath();
  contexto.moveTo(-18, -5);
  contexto.quadraticCurveTo(-6, -9, 4, -6);
  contexto.lineTo(19, -2);
  contexto.quadraticCurveTo(22, 0, 19, 2);
  contexto.lineTo(4, 6);
  contexto.quadraticCurveTo(-6, 9, -18, 5);
  contexto.closePath();
  contexto.fillStyle = cor;
  contexto.fill();
  contexto.lineWidth = destaque === 'voce' ? 2.5 : 1.5;
  contexto.strokeStyle =
    destaque === 'voce' ? '#ffffff' : destaque === 'rival' ? '#00d2ff' : 'rgba(0,0,0,0.55)';
  contexto.stroke();

  // Faixa de brilho no meio e cockpit com o halo.
  contexto.fillStyle = 'rgba(255,255,255,0.28)';
  contexto.fillRect(-14, -1.2, 30, 2.4);
  contexto.fillStyle = '#0a0a0b';
  contexto.beginPath();
  contexto.ellipse(-3, 0, 4.5, 3.2, 0, 0, Math.PI * 2);
  contexto.fill();
  contexto.strokeStyle = 'rgba(255,255,255,0.6)';
  contexto.lineWidth = 1.2;
  contexto.beginPath();
  contexto.arc(-3, 0, 3.4, -Math.PI * 0.6, Math.PI * 0.6);
  contexto.stroke();

  contexto.restore();
}

/**
 * A equipe de box vista de longe (a de perto é o Pit Pop): 2 macacos e 4
 * pistolas na cor da equipe, os pneus novos chegando e o semáforo. No PC
 * fraco ou com a câmera longe, só bolinhas.
 */
function desenharEquipeDoBox(
  contexto: CanvasRenderingContext2D,
  noPit: CarroNoPit,
  cor: string,
  zoom: number,
  leve: boolean,
  agora: number,
  tamanho: number,
) {
  const { x, y, direcao, trabalho } = noPit;
  const andamento = trabalho ?? 0;
  const perto = !leve && zoom >= 2;
  contexto.save();
  contexto.translate(x, y);
  contexto.rotate(direcao);
  contexto.scale(tamanho, tamanho);
  // Antes de começar (na fila), a equipe espera ao lado; depois, cola no carro.
  const dentro = trabalho === null ? 0 : Math.min(1, andamento / 0.08);
  const sai = trabalho !== null && andamento > 0.9 ? (andamento - 0.9) / 0.1 : 0;
  const junto = dentro * (1 - sai);
  const lugares: [number, number, number][] = [
    [31 - 4 * junto, 0, Math.PI],
    [-31 + 4 * junto, 0, 0],
    [10, -20 + 4 * junto, Math.PI / 2],
    [-12, -21 + 4 * junto, Math.PI / 2],
    [10, 20 - 4 * junto, -Math.PI / 2],
    [-12, 21 - 4 * junto, -Math.PI / 2],
  ];
  lugares.forEach(([px, py, olhar], k) => {
    if (perto) {
      contexto.save();
      contexto.translate(px, py);
      contexto.rotate(olhar);
      contexto.fillStyle = '#1b1b20';
      contexto.beginPath();
      contexto.ellipse(-0.6, 0, 2.6, 4, 0, 0, Math.PI * 2);
      contexto.fill();
      // Pistola pronta: capacete verde (preso: vermelho piscando).
      const pronta = k >= 2 && andamento > 0.62 + (k - 2) * 0.06;
      const presa = noPit.lenta && k === 5 && andamento < 0.95;
      contexto.fillStyle = presa
        ? Math.floor(agora / 150) % 2 === 0
          ? '#ff3b3b'
          : cor
        : pronta
          ? '#22c55e'
          : cor;
      contexto.beginPath();
      contexto.arc(0.8, 0, 2.3, 0, Math.PI * 2);
      contexto.fill();
      contexto.restore();
    } else {
      contexto.fillStyle = cor;
      contexto.beginPath();
      contexto.arc(px, py, 2.4, 0, Math.PI * 2);
      contexto.fill();
    }
  });
  // Os pneus novos, na cor do composto, chegando nas rodas.
  if (perto && trabalho !== null) {
    const chega = Math.min(1, Math.max(0, (andamento - 0.2) / 0.3));
    contexto.fillStyle = noPit.pneuNovo;
    for (const [rx, ry] of [
      [-12, -10],
      [-12, 10],
      [10, -9],
      [10, 9],
    ] as const) {
      contexto.globalAlpha = chega < 1 ? 0.9 : 0;
      contexto.fillRect(rx - 4, ry + Math.sign(ry) * 8 * (1 - chega) - 1, 8, 2);
    }
    contexto.globalAlpha = 1;
  }
  // O semáforo do box: vermelho trabalhando, verde liberado.
  const verde = trabalho !== null && andamento > 0.94;
  contexto.fillStyle = '#0c0c0e';
  contexto.beginPath();
  contexto.roundRect(30, -28, 10, 5, 1.5);
  contexto.fill();
  contexto.fillStyle = verde ? '#3a1010' : '#ff2a2a';
  contexto.beginPath();
  contexto.arc(32.6, -25.5, 1.6, 0, Math.PI * 2);
  contexto.fill();
  contexto.fillStyle = verde ? '#22ff66' : '#0f2a17';
  contexto.beginPath();
  contexto.arc(37.4, -25.5, 1.6, 0, Math.PI * 2);
  contexto.fill();
  contexto.restore();
}
export const __LADOS = LADOS;
