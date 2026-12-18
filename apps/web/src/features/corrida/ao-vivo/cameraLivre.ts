/**
 * A câmera livre da corrida 2D, como num mapa: arrastar (mouse ou dedo), zoom
 * pela roda, pinça ou botões, sempre em volta do ponto do ponteiro.
 *
 * - Seguindo o seu carro: a roda e a pinça mudam só o zoom (o carro continua
 *   no centro); arrastar solta a câmera.
 * - Solta (livre): a câmera fica onde você deixou, até voltar a seguir.
 */
import { useEffect, useRef, type RefObject } from 'react';
import { vistaDaCamera, type CameraDaCorrida } from './desenhar';

/** Zoom mínimo (pista inteira) e máximo (um carro ocupa boa parte da tela). */
export const ZOOM_MINIMO = 1;
export const ZOOM_MAXIMO = 18;
/** Quanto um clique no + ou no − (e as teclas) aproxima ou afasta. */
export const PASSO_DO_ZOOM = 1.4;
/** Abaixo disso (px da tela) o toque é clique, não arrasto. */
const FOLGA_DO_ARRASTO = 5;

export interface EstadoDaCameraLivre {
  /** A câmera solta; null = segue o carro (ou mostra a pista inteira). */
  livre: CameraDaCorrida | null;
  /** O zoom a mais (ou a menos) que você deu enquanto segue o carro. */
  zoomExtra: number;
}

export function novaCameraLivre(): EstadoDaCameraLivre {
  return { livre: null, zoomExtra: 1 };
}

const prender = (valor: number, minimo: number, maximo: number) =>
  Math.min(maximo, Math.max(minimo, valor));

/** O zoom dentro da faixa. Na escala real o mundo é maior: o máximo cresce junto (chega a ~10 m na tela). */
export const zoomPreso = (zoom: number, mundo = 1000) =>
  prender(zoom, ZOOM_MINIMO, (ZOOM_MAXIMO * mundo) / 1000);

/** A câmera com o centro já dentro da pista (arrastar além da borda não acumula). */
export function cameraPresa(
  camera: CameraDaCorrida,
  largura: number,
  altura: number,
): CameraDaCorrida {
  const zoom = zoomPreso(camera.zoom, camera.mundo);
  const mundo = camera.mundo ?? 1000;
  const vista = vistaDaCamera(largura, altura, { x: camera.x, y: camera.y, zoom, mundo });
  return { x: vista.centroX, y: vista.centroY, zoom, mundo };
}

/** Arrasta a vista: `dx`/`dy` em pixels do canvas (a pista vai junto com o dedo). */
export function arrastar(
  camera: CameraDaCorrida,
  dx: number,
  dy: number,
  largura: number,
  altura: number,
): CameraDaCorrida {
  const vista = vistaDaCamera(largura, altura, camera);
  return cameraPresa(
    {
      x: vista.centroX - dx / vista.escala,
      y: vista.centroY - dy / vista.escala,
      zoom: camera.zoom,
      mundo: camera.mundo ?? 1000,
    },
    largura,
    altura,
  );
}

/**
 * Zoom em volta de um ponto da tela (pixels do canvas): o que está embaixo do
 * ponteiro fica embaixo do ponteiro, como no mapa do celular.
 */
export function zoomNoPonto(
  camera: CameraDaCorrida,
  fator: number,
  px: number,
  py: number,
  largura: number,
  altura: number,
): CameraDaCorrida {
  const antes = vistaDaCamera(largura, altura, camera);
  const mundoX = antes.centroX + (px - largura / 2) / antes.escala;
  const mundoY = antes.centroY + (py - altura / 2) / antes.escala;
  const mundo = camera.mundo ?? 1000;
  const zoom = zoomPreso(antes.zoom * fator, mundo);
  const depois = vistaDaCamera(largura, altura, { x: 0, y: 0, zoom, mundo });
  return cameraPresa(
    {
      x: mundoX - (px - largura / 2) / depois.escala,
      y: mundoY - (py - altura / 2) / depois.escala,
      zoom,
      mundo,
    },
    largura,
    altura,
  );
}

/** O fator de zoom de um giro da roda (mouse, trackpad e pinça do trackpad). */
export function fatorDaRoda(evento: Pick<WheelEvent, 'deltaY' | 'deltaMode' | 'ctrlKey'>) {
  const linhas = evento.deltaMode === 1 ? 33 : evento.deltaMode === 2 ? 400 : 1;
  const forca = evento.ctrlKey ? 0.01 : 0.0018;
  return Math.exp(prender(-evento.deltaY * linhas * forca, -0.7, 0.7));
}

interface OpcoesDaCameraLivre {
  canvas: RefObject<HTMLCanvasElement | null>;
  estado: RefObject<EstadoDaCameraLivre>;
  /** A câmera do último quadro desenhado (para soltar sem pulo). */
  atual: RefObject<CameraDaCorrida | null>;
  /** Está seguindo o carro agora? */
  seguindo: () => boolean;
  /** A câmera acabou de ser solta (arrastou ou deu zoom na pista inteira). */
  aoSoltar: () => void;
  /** Mexeu na câmera (some a dica). */
  aoMexer?: () => void;
  /** Tocou (sem arrastar) num ponto do canvas, em pixels do canvas. */
  aoTocar?: (px: number, py: number) => void;
}

/** O zoom (botões, teclas, roda) aplicado no estado: segue = zoom extra; solta = em volta do ponto. */
export function aplicarZoom(
  opcoes: Pick<OpcoesDaCameraLivre, 'estado' | 'atual' | 'seguindo' | 'aoSoltar'>,
  fator: number,
  largura: number,
  altura: number,
  ponto?: readonly [number, number],
) {
  const estado = opcoes.estado.current;
  const atual = opcoes.atual.current;
  if (!atual) return;
  if (!estado.livre && opcoes.seguindo()) {
    // Seguindo: o carro continua no centro; só o zoom muda (preso na faixa no total).
    const zoomTotal = zoomPreso(atual.zoom * fator, atual.mundo);
    estado.zoomExtra = prender(
      (estado.zoomExtra * zoomTotal) / Math.max(1e-3, atual.zoom),
      ZOOM_MINIMO / 8 / ((atual.mundo ?? 1000) / 1000),
      ZOOM_MAXIMO,
    );
    return;
  }
  const base = estado.livre ?? cameraPresa(atual, largura, altura);
  const [px, py] = ponto ?? [largura / 2, altura / 2];
  const soltando = !estado.livre;
  estado.livre = zoomNoPonto(base, fator, px, py, largura, altura);
  if (soltando) opcoes.aoSoltar();
}

/**
 * Liga o arrastar, a roda, a pinça e o duplo clique no canvas da corrida.
 * Tudo por ref: nada disso faz a tela renderizar de novo (só soltar a câmera).
 */
export function useCameraLivre(opcoes: OpcoesDaCameraLivre) {
  const ultimas = useRef(opcoes);
  useEffect(() => {
    ultimas.current = opcoes;
  });

  useEffect(() => {
    const elemento = opcoes.canvas.current;
    if (!elemento) return;
    const ponteiros = new Map<number, { x: number; y: number }>();
    let arrastando = false;
    let inicio: { x: number; y: number } | null = null;
    let pinca: { distancia: number; meioX: number; meioY: number } | null = null;

    // Pixels da tela (CSS) → pixels do canvas (a densidade da tela).
    const escalaDoCanvas = () => {
      const caixa = elemento.getBoundingClientRect();
      return {
        caixa,
        kx: caixa.width ? elemento.width / caixa.width : 1,
        ky: caixa.height ? elemento.height / caixa.height : 1,
      };
    };
    const noCanvas = (x: number, y: number): [number, number] => {
      const { caixa, kx, ky } = escalaDoCanvas();
      return [(x - caixa.left) * kx, (y - caixa.top) * ky];
    };
    const soltarSePreciso = () => {
      const o = ultimas.current;
      const estado = o.estado.current;
      if (estado.livre || !o.atual.current) return;
      estado.livre = cameraPresa(o.atual.current, elemento.width, elemento.height);
      o.aoSoltar();
    };
    const medirPinca = () => {
      const [a, b] = [...ponteiros.values()];
      if (!a || !b) return null;
      return {
        distancia: Math.hypot(a.x - b.x, a.y - b.y),
        meioX: (a.x + b.x) / 2,
        meioY: (a.y + b.y) / 2,
      };
    };

    const aoApertar = (evento: PointerEvent) => {
      if (evento.pointerType === 'mouse' && evento.button !== 0) return;
      ponteiros.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
      try {
        elemento.setPointerCapture(evento.pointerId);
      } catch {
        // Sem captura (navegador antigo): segue só dentro do canvas.
      }
      if (ponteiros.size === 1) {
        inicio = { x: evento.clientX, y: evento.clientY };
        arrastando = false;
      } else if (ponteiros.size === 2) {
        pinca = medirPinca();
        arrastando = true;
      }
    };

    const aoMover = (evento: PointerEvent) => {
      const antes = ponteiros.get(evento.pointerId);
      if (!antes) return;
      const agora = { x: evento.clientX, y: evento.clientY };
      ponteiros.set(evento.pointerId, agora);
      const o = ultimas.current;
      const { kx, ky } = escalaDoCanvas();
      if (ponteiros.size >= 2 && pinca) {
        const nova = medirPinca();
        if (!nova) return;
        const fator = nova.distancia / Math.max(1, pinca.distancia);
        const [px, py] = noCanvas(nova.meioX, nova.meioY);
        aplicarZoom(o, fator, elemento.width, elemento.height, [px, py]);
        const estado = o.estado.current;
        if (estado.livre) {
          estado.livre = arrastar(
            estado.livre,
            (nova.meioX - pinca.meioX) * kx,
            (nova.meioY - pinca.meioY) * ky,
            elemento.width,
            elemento.height,
          );
        }
        pinca = nova;
        o.aoMexer?.();
        return;
      }
      if (!arrastando && inicio) {
        if (Math.hypot(agora.x - inicio.x, agora.y - inicio.y) < FOLGA_DO_ARRASTO) return;
        arrastando = true;
        elemento.dataset.arrastando = 'sim';
      }
      soltarSePreciso();
      const estado = o.estado.current;
      if (!estado.livre) return;
      estado.livre = arrastar(
        estado.livre,
        (agora.x - antes.x) * kx,
        (agora.y - antes.y) * ky,
        elemento.width,
        elemento.height,
      );
      o.aoMexer?.();
    };

    const aoSoltarPonteiro = (evento: PointerEvent) => {
      const eraToque =
        ponteiros.size === 1 &&
        ponteiros.has(evento.pointerId) &&
        !arrastando &&
        evento.type === 'pointerup';
      ponteiros.delete(evento.pointerId);
      if (eraToque) {
        const [px, py] = noCanvas(evento.clientX, evento.clientY);
        ultimas.current.aoTocar?.(px, py);
      }
      if (ponteiros.size < 2) pinca = null;
      if (ponteiros.size === 1) {
        // Tirou um dedo da pinça: o outro continua arrastando dali.
        const [resta] = [...ponteiros.values()];
        inicio = resta ?? null;
      }
      if (ponteiros.size === 0) {
        arrastando = false;
        inicio = null;
        delete elemento.dataset.arrastando;
      }
    };

    const aoRolar = (evento: WheelEvent) => {
      evento.preventDefault();
      const o = ultimas.current;
      const [px, py] = noCanvas(evento.clientX, evento.clientY);
      aplicarZoom(o, fatorDaRoda(evento), elemento.width, elemento.height, [px, py]);
      o.aoMexer?.();
    };

    const aoDuploClique = (evento: MouseEvent) => {
      const o = ultimas.current;
      const [px, py] = noCanvas(evento.clientX, evento.clientY);
      aplicarZoom(o, evento.shiftKey ? 1 / 2 : 2, elemento.width, elemento.height, [px, py]);
      o.aoMexer?.();
    };

    elemento.addEventListener('pointerdown', aoApertar);
    elemento.addEventListener('pointermove', aoMover);
    elemento.addEventListener('pointerup', aoSoltarPonteiro);
    elemento.addEventListener('pointercancel', aoSoltarPonteiro);
    elemento.addEventListener('wheel', aoRolar, { passive: false });
    elemento.addEventListener('dblclick', aoDuploClique);
    return () => {
      elemento.removeEventListener('pointerdown', aoApertar);
      elemento.removeEventListener('pointermove', aoMover);
      elemento.removeEventListener('pointerup', aoSoltarPonteiro);
      elemento.removeEventListener('pointercancel', aoSoltarPonteiro);
      elemento.removeEventListener('wheel', aoRolar);
      elemento.removeEventListener('dblclick', aoDuploClique);
    };
    // O canvas é o mesmo a tela toda; o resto vem de `ultimas`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
