import type { BandeiraDaCorrida } from '@drs/contracts';
import type { Pista } from '../pista';
import type { EfeitosDaCorrida } from './efeitos';
import type { PosicaoNaTela } from './relogio';

export interface CarroNoDesenho {
  cor: string;
  /** Texto ao lado do carro (você e o adversário); null nos outros. */
  rotulo: string | null;
  destaque: 'voce' | 'rival' | null;
  /** Usando o boost nesta volta. */
  boost: boolean;
  /** Primeiro na tela agora. */
  lider?: boolean;
  /** Sigla curta, mostrada nos outros carros quando a câmera chega perto. */
  curto?: string | null;
}

const MARGEM = 60;

/**
 * Desenha a pista e os carros no canvas. Chamado a cada quadro, então não
 * cria nada caro: o traçado fica num Path2D guardado por pista.
 */
const TRACADOS = new WeakMap<Pista, Path2D>();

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

/** A bandeira na pista: muda a cor do traçado e põe o safety car à frente do líder. */
export interface EstadoDaProva {
  bandeira?: BandeiraDaCorrida | undefined;
  /** Onde foi o incidente da amarela (0 a 1). */
  trecho?: number | undefined;
  /** Progresso do líder (para o safety car). */
  lider?: number | undefined;
  /** Agora (ms), para as animações. */
  agora?: number | undefined;
  /** Ultrapassagens, faíscas, fumaça e confete. */
  efeitos?: EfeitosDaCorrida | undefined;
  /** Sem animação (prefers-reduced-motion). */
  parado?: boolean | undefined;
  /** Câmera: o centro (no mundo de 0 a 1000) e o zoom; sem ela, a pista inteira. */
  camera?: CameraDaCorrida | undefined;
}

export interface CameraDaCorrida {
  x: number;
  y: number;
  zoom: number;
}

/** A câmera da pista inteira. */
export const CAMERA_DA_PISTA: CameraDaCorrida = { x: 500, y: 500, zoom: 1 };

/** Centro que mantém a vista dentro da pista (com a margem), num eixo. */
function centroNoLimite(centro: number, metade: number) {
  const minimo = -MARGEM + metade;
  const maximo = 1000 + MARGEM - metade;
  return minimo >= maximo ? 500 : Math.min(maximo, Math.max(minimo, centro));
}

const AMBAR = '#f5c400';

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
  const camera = prova.camera ?? CAMERA_DA_PISTA;
  const zoom = Math.max(1, camera.zoom);
  const escala = (Math.min(largura, altura) / (1000 + MARGEM * 2)) * zoom;
  const centroX = centroNoLimite(camera.x, largura / (2 * escala));
  const centroY = centroNoLimite(camera.y, altura / (2 * escala));
  // Os textos crescem menos que a pista no zoom, para não tapar os carros.
  const letra = 1 / Math.sqrt(zoom);

  contexto.setTransform(1, 0, 0, 1, 0, 0);
  contexto.clearRect(0, 0, largura, altura);
  contexto.setTransform(
    escala,
    0,
    0,
    escala,
    largura / 2 - centroX * escala,
    altura / 2 - centroY * escala,
  );

  const caminho = tracado(pista);
  contexto.lineJoin = 'round';
  contexto.lineCap = 'round';
  contexto.strokeStyle = chuva ? '#24303a' : '#2b2b30';
  contexto.lineWidth = 40;
  contexto.stroke(caminho);
  // A linha do meio mostra a bandeira: âmbar no safety car (tracejada no VSC), vermelha na vermelha.
  const { bandeira } = prova;
  contexto.strokeStyle =
    bandeira === 'sc' || bandeira === 'vsc'
      ? AMBAR
      : bandeira === 'vermelha'
        ? '#e10600'
        : 'rgba(255,255,255,0.5)';
  contexto.lineWidth = bandeira && bandeira !== 'verde' && bandeira !== 'amarela' ? 5 : 3;
  if (bandeira === 'vsc') contexto.setLineDash([22, 16]);
  contexto.stroke(caminho);
  contexto.setLineDash([]);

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

  // Rastro de velocidade atrás de quem está andando (ciano e mais longo no boost).
  contexto.lineCap = 'round';
  for (const [indice, posicao] of posicoes.entries()) {
    const carro = carros[indice];
    if (!carro || !posicao.ativo || posicao.noBox || posicao.progresso <= 0) continue;
    const comprimento = carro.boost ? 0.03 : 0.016;
    const [ax, ay] = pista.pontoEm(posicao.progresso - comprimento);
    const [bx, by] = pista.pontoEm(posicao.progresso - 0.004);
    const gradiente = contexto.createLinearGradient(ax, ay, bx, by);
    const cor = carro.boost ? '0, 210, 255' : rgb(carro.cor);
    gradiente.addColorStop(0, `rgba(${cor}, 0)`);
    gradiente.addColorStop(1, `rgba(${cor}, ${carro.boost ? 0.75 : 0.35})`);
    contexto.beginPath();
    for (let passo = 0; passo <= 6; passo += 1) {
      const [x, y] = pista.pontoEm(
        posicao.progresso - comprimento + (passo * (comprimento - 0.004)) / 6,
      );
      if (passo === 0) contexto.moveTo(x, y);
      else contexto.lineTo(x, y);
    }
    contexto.strokeStyle = gradiente;
    contexto.lineWidth = carro.boost ? 16 + onda(180) * 3 : 10;
    contexto.stroke();
  }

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

    let [x, y] = pista.pontoEm(posicao.progresso);
    const [fx, fy] = pista.pontoEm(posicao.progresso + 0.003);
    let direcao = Math.atan2(fy - y, fx - x);
    if (posicao.noBox) {
      // No box: um pouco para dentro da pista, perto da linha, de lado.
      x += Math.cos(angulo) * 38;
      y += Math.sin(angulo) * 38;
      direcao = angulo - Math.PI / 2;
    }

    contexto.globalAlpha = posicao.ativo ? 1 : 0.45;

    // Brilho embaixo: pulsando no seu carro, dourado no líder, ciano no boost.
    if (posicao.ativo) {
      const brilhos: [string, number][] = [];
      if (carro.destaque === 'voce') brilhos.push(['255, 255, 255', 0.22 + onda(1400) * 0.08]);
      if (carro.destaque === 'rival') brilhos.push(['0, 210, 255', 0.2]);
      if (carro.lider) brilhos.push(['255, 200, 40', 0.28 + onda(2000) * 0.08]);
      if (carro.boost && !posicao.noBox) brilhos.push(['0, 210, 255', 0.35 + onda(250) * 0.1]);
      for (const [cor, forca] of brilhos) {
        const raio = 40 + (carro.destaque === 'voce' ? onda(1400) * 5 : 0);
        const luz = contexto.createRadialGradient(x, y, 4, x, y, raio);
        luz.addColorStop(0, `rgba(${cor}, ${forca})`);
        luz.addColorStop(1, `rgba(${cor}, 0)`);
        contexto.fillStyle = luz;
        contexto.beginPath();
        contexto.arc(x, y, raio, 0, Math.PI * 2);
        contexto.fill();
      }
    }

    // Box: anel girando enquanto os mecânicos trabalham.
    if (posicao.noBox && posicao.ativo) {
      contexto.save();
      contexto.translate(x, y);
      contexto.rotate(agora / 160);
      contexto.setLineDash([10, 8]);
      contexto.strokeStyle = '#f5c400';
      contexto.lineWidth = 4;
      contexto.beginPath();
      contexto.arc(0, 0, 30, 0, Math.PI * 2);
      contexto.stroke();
      contexto.restore();
    }

    const tamanho = carro.destaque === 'voce' ? 1.35 : carro.destaque ? 1.2 : 1;
    desenharCarro(
      contexto,
      x,
      y,
      direcao,
      tamanho,
      posicao.ativo ? carro.cor : '#5a5a60',
      carro.destaque,
    );

    if (carro.rotulo) {
      const texto = posicao.noBox ? `${carro.rotulo} · BOX` : carro.rotulo;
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
      !siglas.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 34)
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

  // O safety car, logo à frente do líder.
  if (bandeira === 'sc' && prova.lider !== undefined) {
    const [x, y] = pista.pontoEm(prova.lider + 0.012);
    contexto.fillStyle = AMBAR;
    contexto.beginPath();
    contexto.roundRect(x - 26, y - 17, 52, 34, 8);
    contexto.fill();
    contexto.lineWidth = 4;
    contexto.strokeStyle = '#0a0a0b';
    contexto.stroke();
    contexto.fillStyle = '#0a0a0b';
    contexto.font = '900 22px system-ui, sans-serif';
    contexto.textAlign = 'center';
    contexto.fillText('SC', x, y + 1);
    contexto.textAlign = 'start';
  }
}

function rgb(cor: string) {
  const hex = /^#([0-9a-f]{6})$/i.exec(cor)?.[1] ?? 'ffffff';
  return [0, 2, 4].map((inicio) => Number.parseInt(hex.slice(inicio, inicio + 2), 16)).join(', ');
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
) {
  contexto.save();
  contexto.translate(x, y);
  contexto.rotate(direcao);
  contexto.scale(tamanho, tamanho);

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

  // Asa traseira e dianteira.
  contexto.fillStyle = '#1b1b20';
  contexto.beginPath();
  contexto.roundRect(-22, -10, 6, 20, 2);
  contexto.roundRect(17, -12, 5, 24, 2);
  contexto.fill();
  contexto.fillStyle = cor;
  contexto.fillRect(-21, -10, 2, 20);
  contexto.fillRect(19, -12, 2, 24);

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
