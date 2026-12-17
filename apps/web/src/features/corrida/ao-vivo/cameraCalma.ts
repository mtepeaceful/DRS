/**
 * A câmera que segue um carro (corrida e classificação), calma: sem tremor,
 * sem giro, e um zoom que muda pouco e devagar.
 */

/** Zoom mais longe (reta rápida) e mais perto (curva lenta). Faixa estreita. */
export const ZOOM_LONGE = 5.2;
export const ZOOM_PERTO = 6.2;
/** Abaixo disso (km/h) a câmera está no mais perto; acima de RETA, no mais longe. */
const KMH_DA_CURVA = 110;
const KMH_DA_RETA = 290;
/** O zoom anda no máximo isto por segundo (fora das trocas de vista). */
export const ZOOM_POR_SEGUNDO = 0.6;

/** O zoom alvo pela velocidade, já ajustado pelo tamanho da pista e preso na faixa. */
export function zoomPelaVelocidade(kmh: number, zoomDaPista = 1): number {
  const t = Math.min(1, Math.max(0, (kmh - KMH_DA_CURVA) / (KMH_DA_RETA - KMH_DA_CURVA)));
  const zoom = (ZOOM_PERTO + (ZOOM_LONGE - ZOOM_PERTO) * t) * zoomDaPista;
  return Math.min(ZOOM_PERTO, Math.max(ZOOM_LONGE, zoom));
}

/**
 * Um passo do zoom rumo ao alvo: suave e com limite de velocidade enquanto
 * segue o carro; na troca de vista (pista inteira ↔ seguir) vai sem limite.
 */
export function passoDoZoom(atual: number, alvo: number, segundos: number): number {
  const suave = atual + (alvo - atual) * (1 - Math.exp(-segundos * 1.2));
  const seguindo = atual >= ZOOM_LONGE * 0.9 && alvo >= ZOOM_LONGE * 0.9;
  if (!seguindo) return suave;
  const limite = ZOOM_POR_SEGUNDO * segundos;
  return atual + Math.max(-limite, Math.min(limite, suave - atual));
}
