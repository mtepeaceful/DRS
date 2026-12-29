import type { Pista } from '../pista';
import { CORES_DOS_SETORES } from './cenario';
import { desenharMarca, type MarcaDeAcidente } from './marcas';
import type { PosicaoNaTela } from './relogio';

const TRACOS = new WeakMap<Pista, Path2D[]>();

/** O traçado em 3 pedaços (um por setor), guardado por pista. */
function tracosDosSetores(pista: Pista, setores: readonly [number, number]) {
  let tracos = TRACOS.get(pista);
  if (!tracos) {
    const limites = [0, setores[0], setores[1], 1];
    tracos = CORES_DOS_SETORES.map((_, s) => {
      const caminho = new Path2D();
      const inicio = limites[s] ?? 0;
      const fim = limites[s + 1] ?? 1;
      for (let passo = 0; passo <= 80; passo += 1) {
        const [x, y] = pista.pontoEm(inicio + ((fim - inicio) * passo) / 80);
        if (passo === 0) caminho.moveTo(x, y);
        else caminho.lineTo(x, y);
      }
      return caminho;
    });
    TRACOS.set(pista, tracos);
  }
  return tracos;
}

/**
 * O mini-mapa no canto: a pista inteira com os setores e um ponto por carro
 * (na cor da equipe); o seu, maior e com anel branco.
 */
export function desenharMiniMapa(
  contexto: CanvasRenderingContext2D,
  largura: number,
  altura: number,
  pista: Pista,
  cores: readonly string[],
  posicoes: readonly PosicaoNaTela[],
  voce: number | null,
  setores: readonly [number, number] = [1 / 3, 2 / 3],
  marcas: readonly MarcaDeAcidente[] = [],
) {
  contexto.setTransform(1, 0, 0, 1, 0, 0);
  contexto.clearRect(0, 0, largura, altura);
  contexto.fillStyle = 'rgba(10, 10, 11, 0.78)';
  contexto.beginPath();
  contexto.roundRect(0, 0, largura, altura, largura * 0.08);
  contexto.fill();

  const margem = largura * 0.08;
  const escala = (Math.min(largura, altura) - margem * 2) / 1000;
  contexto.setTransform(escala, 0, 0, escala, margem, margem);
  contexto.lineJoin = 'round';
  contexto.lineCap = 'round';
  tracosDosSetores(pista, setores).forEach((caminho, s) => {
    contexto.strokeStyle = CORES_DOS_SETORES[s] ?? '#fff';
    contexto.globalAlpha = 0.75;
    contexto.lineWidth = 16;
    contexto.stroke(caminho);
  });
  contexto.globalAlpha = 1;

  const raio = 1 / escala;
  for (const { progresso } of marcas) {
    const [x, y] = pista.pontoEm(progresso);
    desenharMarca(contexto, x, y, raio * 6);
  }
  posicoes.forEach((posicao, indice) => {
    if (!posicao.ativo || indice === voce) return;
    const [x, y] = pista.pontoEm(posicao.progresso);
    contexto.fillStyle = cores[indice] ?? '#fff';
    contexto.beginPath();
    contexto.arc(x, y, raio * 4, 0, Math.PI * 2);
    contexto.fill();
  });
  const minha = voce === null ? undefined : posicoes[voce];
  if (minha?.ativo) {
    const [x, y] = pista.pontoEm(minha.progresso);
    contexto.fillStyle = cores[voce ?? 0] ?? '#fff';
    contexto.strokeStyle = '#fff';
    contexto.lineWidth = raio * 2;
    contexto.beginPath();
    contexto.arc(x, y, raio * 6.5, 0, Math.PI * 2);
    contexto.fill();
    contexto.stroke();
  }
  contexto.setTransform(1, 0, 0, 1, 0, 0);
}
