import type { WebGLRenderer } from 'three';

export interface EstadoDaQualidade {
  renderizador: WebGLRenderer;
  resolucao: number;
  degrau: number;
  parado: boolean;
  efeitos: boolean;
  amostras: number;
}

function placaDeVideo(renderizador: WebGLRenderer) {
  const gl = renderizador.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const nome = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  return String(nome)
    .replace(/^ANGLE \((.*)\)$/, '$1')
    .slice(0, 60);
}

/**
 * Selo de conferência (abra a página com ?qualidade): mostra no canto do
 * palco a placa de vídeo, a resolução, o degrau de qualidade, os quadros por
 * segundo e as amostras da imagem parada. Não aparece para ninguém sem o
 * parâmetro.
 */
export function seloDeQualidade(recipiente: HTMLElement, ler: () => EstadoDaQualidade) {
  const selo = document.createElement('output');
  selo.setAttribute('aria-live', 'off');
  Object.assign(selo.style, {
    position: 'absolute',
    left: '8px',
    bottom: '8px',
    zIndex: '3',
    padding: '6px 8px',
    borderRadius: '6px',
    background: 'rgba(0, 0, 0, 0.72)',
    color: '#fff',
    font: '12px/1.4 ui-monospace, monospace',
    whiteSpace: 'pre',
    pointerEvents: 'none',
  });
  if (getComputedStyle(recipiente).position === 'static') {
    recipiente.style.position = 'relative';
  }
  recipiente.append(selo);

  let placa = '';
  let ultimaEscrita = 0;
  let quadros = 0;
  let inicio = performance.now();
  let fps = 0;

  return {
    atualizar: () => {
      const agora = performance.now();
      quadros += 1;
      if (agora - inicio >= 1000) {
        fps = Math.round((quadros * 1000) / (agora - inicio));
        quadros = 0;
        inicio = agora;
      }
      if (agora - ultimaEscrita < 250) {
        return;
      }
      ultimaEscrita = agora;
      const estado = ler();
      placa ||= placaDeVideo(estado.renderizador);
      selo.textContent = [
        placa,
        `resolução ${estado.resolucao.toFixed(2)}x · degrau ${estado.degrau}`,
        `efeitos ${estado.efeitos ? 'sim' : 'não'} · ${estado.parado ? 'parado' : `${fps} qps`}`,
        `amostras ${estado.amostras}`,
      ].join('\n');
    },
    remover: () => selo.remove(),
  };
}
