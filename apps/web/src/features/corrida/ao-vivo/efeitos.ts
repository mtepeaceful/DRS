import type { Pista } from '../pista';
import type { PosicaoNaTela } from './relogio';

/**
 * As animações em cima da corrida: brilho e "+1" de quem ganha posição,
 * faíscas e fumaça de quem abandona, e confete para o vencedor. Guarda a
 * ordem da tela do quadro anterior para perceber o que mudou.
 */

type Tipo = 'subiu' | 'caiu' | 'faisca' | 'fumaca' | 'confete';

interface Efeito {
  tipo: Tipo;
  carro: number;
  inicio: number;
  /** Onde ficou (fumaça e faíscas ficam no lugar; o resto segue o carro). */
  progresso?: number;
  texto?: string;
}

const DURACAO: Record<Tipo, number> = {
  subiu: 1100,
  caiu: 1100,
  faisca: 800,
  fumaca: 4500,
  confete: 3500,
};

const CORES_DO_CONFETE = ['#e10600', '#f5c400', '#00d2ff', '#2ee59d', '#ffffff', '#ff8000'];

/** Os efeitos em volta do carro acompanham a escala nova dele. */
const ESCALA_DOS_EFEITOS = 0.6;

export class EfeitosDaCorrida {
  private anterior: number[] = [];
  private naPista = new Set<number>();
  private ativos: Efeito[] = [];

  /** Começa de novo (replay do começo, pulo para o fim). */
  limpar(ordem: readonly number[] = [], posicoes: readonly PosicaoNaTela[] = []) {
    this.anterior = [...ordem];
    this.naPista = new Set(posicoes.flatMap((posicao, indice) => (posicao.ativo ? [indice] : [])));
    this.ativos = [];
  }

  /** Compara com o quadro anterior e cria os efeitos do que mudou. */
  atualizar(
    ordem: readonly number[],
    posicoes: readonly PosicaoNaTela[],
    agora: number,
    destaques: ReadonlySet<number>,
  ) {
    this.ativos = this.ativos.filter((efeito) => agora - efeito.inicio < DURACAO[efeito.tipo]);

    if (this.anterior.length === ordem.length) {
      const antes = new Map(this.anterior.map((indice, posicao) => [indice, posicao]));
      const mudancas = ordem.filter((indice, posicao) => antes.get(indice) !== posicao).length;
      // Muita troca de uma vez é pulo no relógio, não ultrapassagem.
      if (mudancas <= 6) {
        for (const [posicao, indice] of ordem.entries()) {
          const era = antes.get(indice);
          const aqui = posicoes[indice];
          if (era === undefined || era === posicao || !aqui?.ativo || aqui.noBox) continue;
          const passado = ordem[posicao + 1];
          const caiuPorBox = passado !== undefined && posicoes[passado]?.noBox;
          if (era > posicao && !caiuPorBox) {
            this.ativos.push({
              tipo: 'subiu',
              carro: indice,
              inicio: agora,
              ...(destaques.has(indice) ? { texto: `+${era - posicao}` } : {}),
            });
          } else if (era < posicao && destaques.has(indice)) {
            this.ativos.push({
              tipo: 'caiu',
              carro: indice,
              inicio: agora,
              texto: `−${posicao - era}`,
            });
          }
        }
      }
    }

    for (const [indice, posicao] of posicoes.entries()) {
      if (posicao.ativo) {
        this.naPista.add(indice);
      } else if (this.naPista.has(indice)) {
        this.naPista.delete(indice);
        this.ativos.push({
          tipo: 'faisca',
          carro: indice,
          inicio: agora,
          progresso: posicao.progresso,
        });
        this.ativos.push({
          tipo: 'fumaca',
          carro: indice,
          inicio: agora,
          progresso: posicao.progresso,
        });
      }
    }
    this.anterior = [...ordem];
  }

  /** Confete em cima do vencedor. */
  confete(carro: number, agora: number) {
    this.ativos.push({ tipo: 'confete', carro, inicio: agora });
  }

  desenhar(
    contexto: CanvasRenderingContext2D,
    pista: Pista,
    posicoes: readonly PosicaoNaTela[],
    agora: number,
  ) {
    if (agora === 0) return;
    for (const efeito of this.ativos) {
      const t = Math.min(1, (agora - efeito.inicio) / DURACAO[efeito.tipo]);
      const [x, y] = pista.pontoEm(efeito.progresso ?? posicoes[efeito.carro]?.progresso ?? 0);
      contexto.save();
      // Na escala do carro novo (menor na pista), os efeitos encolhem junto.
      contexto.translate(x, y);
      contexto.scale(ESCALA_DOS_EFEITOS, ESCALA_DOS_EFEITOS);
      contexto.translate(-x, -y);
      switch (efeito.tipo) {
        case 'subiu':
        case 'caiu': {
          const cor = efeito.tipo === 'subiu' ? '46, 229, 157' : '255, 69, 58';
          if (efeito.tipo === 'subiu') {
            contexto.strokeStyle = `rgba(${cor}, ${1 - t})`;
            contexto.lineWidth = 5 * (1 - t) + 1;
            contexto.beginPath();
            contexto.arc(x, y, 22 + t * 40, 0, Math.PI * 2);
            contexto.stroke();
          }
          if (efeito.texto) {
            contexto.globalAlpha = 1 - t * t;
            contexto.font = '900 34px system-ui, sans-serif';
            contexto.textAlign = 'center';
            contexto.lineWidth = 6;
            contexto.strokeStyle = 'rgba(10,10,11,0.9)';
            contexto.strokeText(efeito.texto, x, y - 44 - t * 40);
            contexto.fillStyle = `rgb(${cor})`;
            contexto.fillText(efeito.texto, x, y - 44 - t * 40);
          }
          break;
        }
        case 'faisca':
          for (let i = 0; i < 14; i += 1) {
            const angulo = (i / 14) * Math.PI * 2 + i;
            const distancia = 10 + t * (40 + (i % 4) * 12);
            contexto.fillStyle =
              i % 3 === 0 ? `rgba(255,255,255,${1 - t})` : `rgba(255,140,0,${1 - t})`;
            contexto.beginPath();
            contexto.arc(
              x + Math.cos(angulo) * distancia,
              y + Math.sin(angulo) * distancia,
              4 * (1 - t) + 1,
              0,
              Math.PI * 2,
            );
            contexto.fill();
          }
          break;
        case 'fumaca':
          for (let i = 0; i < 5; i += 1) {
            const fase = ((agora - efeito.inicio) / 1400 + i / 5) % 1;
            contexto.fillStyle = `rgba(160,160,170,${0.35 * (1 - fase) * (1 - t)})`;
            contexto.beginPath();
            contexto.arc(x + Math.sin(i * 2.1) * 8, y - fase * 60, 8 + fase * 18, 0, Math.PI * 2);
            contexto.fill();
          }
          break;
        case 'confete':
          for (let i = 0; i < 48; i += 1) {
            const angulo = (i / 48) * Math.PI * 2 + i * 0.37;
            const velocidade = 60 + (i % 7) * 22;
            const px = x + Math.cos(angulo) * velocidade * t * 2.2;
            const py = y + Math.sin(angulo) * velocidade * t * 2.2 - 80 * t + 240 * t * t;
            contexto.globalAlpha = 1 - t * t;
            contexto.fillStyle = CORES_DO_CONFETE[i % CORES_DO_CONFETE.length] ?? '#fff';
            contexto.save();
            contexto.translate(px, py);
            contexto.rotate(i + t * 12);
            contexto.fillRect(-5, -2.5, 10, 5);
            contexto.restore();
          }
          break;
      }
      contexto.restore();
    }
  }
}
