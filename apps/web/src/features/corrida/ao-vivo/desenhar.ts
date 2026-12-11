import type { BandeiraDaCorrida } from '@drs/contracts';
import type { Pista } from '../pista';
import type { PosicaoNaTela } from './relogio';

export interface CarroNoDesenho {
  cor: string;
  /** Texto ao lado do carro (você e o adversário); null nos outros. */
  rotulo: string | null;
  destaque: 'voce' | 'rival' | null;
  /** Usando o boost nesta volta. */
  boost: boolean;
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
  const escala = Math.min(largura, altura) / (1000 + MARGEM * 2);
  const sobraX = (largura - (1000 + MARGEM * 2) * escala) / 2;
  const sobraY = (altura - (1000 + MARGEM * 2) * escala) / 2;

  contexto.setTransform(1, 0, 0, 1, 0, 0);
  contexto.clearRect(0, 0, largura, altura);
  contexto.setTransform(escala, 0, 0, escala, sobraX + MARGEM * escala, sobraY + MARGEM * escala);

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

  // Os de trás primeiro; você e o adversário por cima de todos.
  const ordem = posicoes
    .map((posicao, indice) => ({ indice, posicao }))
    .sort((a, b) => {
      const pa = carros[a.indice]?.destaque ? 1 : 0;
      const pb = carros[b.indice]?.destaque ? 1 : 0;
      return pa - pb || a.posicao.progresso - b.posicao.progresso;
    });

  contexto.font = '700 26px system-ui, sans-serif';
  contexto.textBaseline = 'middle';

  for (const { indice, posicao } of ordem) {
    const carro = carros[indice];
    if (!carro) continue;

    let [x, y] = pista.pontoEm(posicao.progresso);
    if (posicao.noBox) {
      // No box: um pouco para dentro da pista, perto da linha.
      x += Math.cos(angulo) * 34;
      y += Math.sin(angulo) * 34;
    }

    contexto.globalAlpha = posicao.ativo ? (posicao.noBox ? 0.7 : 1) : 0.3;

    if (carro.boost && posicao.ativo && !posicao.noBox) {
      contexto.beginPath();
      contexto.arc(x, y, 34, 0, Math.PI * 2);
      contexto.fillStyle = 'rgba(0, 210, 255, 0.28)';
      contexto.fill();
    }

    const raio = carro.destaque === 'voce' ? 20 : carro.destaque ? 18 : 15;
    contexto.beginPath();
    contexto.arc(x, y, raio, 0, Math.PI * 2);
    contexto.fillStyle = carro.cor;
    contexto.fill();
    contexto.lineWidth = carro.destaque ? 6 : 4;
    contexto.strokeStyle =
      carro.destaque === 'voce' ? '#ffffff' : carro.destaque === 'rival' ? '#00d2ff' : '#0a0a0b';
    contexto.stroke();

    if (carro.rotulo) {
      const texto = posicao.noBox ? `${carro.rotulo} · BOX` : carro.rotulo;
      const largo = contexto.measureText(texto).width;
      const tx = x + raio + 10;
      contexto.fillStyle = 'rgba(10,10,11,0.85)';
      contexto.beginPath();
      contexto.roundRect(tx - 8, y - 18, largo + 16, 36, 10);
      contexto.fill();
      contexto.fillStyle = carro.destaque === 'rival' ? '#7fe9ff' : '#ffffff';
      contexto.fillText(texto, tx, y + 1);
    }
  }

  contexto.globalAlpha = 1;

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
