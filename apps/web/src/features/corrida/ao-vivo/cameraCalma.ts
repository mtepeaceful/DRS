/**
 * A câmera que segue um carro (corrida e classificação), calma: sem tremor,
 * sem giro, e um zoom que muda pouco e devagar.
 */

/**
 * Zoom mais longe (reta rápida) e mais perto (curva lenta). Faixa estreita.
 * 12% mais perto desde que o carro do 2D ficou na proporção real (desenhar.ts).
 */
export const ZOOM_LONGE = 5.8;
export const ZOOM_PERTO = 6.95;
/** Abaixo disso (km/h) a câmera está no mais perto; acima de RETA, no mais longe. */
const KMH_DA_CURVA = 110;
const KMH_DA_RETA = 290;
/**
 * Na escala real (pista.mundo maior que 1000) o zoom de seguir é multiplicado
 * pelo tamanho do mundo e por isto: a câmera de helicóptero mostra ~90 m em
 * volta do carro (o carro fica com ~60% do tamanho de antes na tela; a roda e a
 * pinça chegam bem mais perto).
 */
export const ZOOM_DE_HELICOPTERO = 0.6;

/** O fator do zoom de seguir num mundo deste tamanho (1 no quadro de 1000). */
export const escalaDoZoom = (mundo = 1000) =>
  mundo > 1000 ? (mundo / 1000) * ZOOM_DE_HELICOPTERO : 1;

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
export function passoDoZoom(atual: number, alvo: number, segundos: number, escala = 1): number {
  const seguindo = atual >= ZOOM_LONGE * escala * 0.9 && alvo >= ZOOM_LONGE * escala * 0.9;
  if (!seguindo) {
    // Troca de vista: anda na escala do olho (logaritmo), não em linha reta. Em linha
    // reta, quase todo o zoom acontecia no começo e a câmera parecia pular de uma vez.
    if (atual <= 0 || alvo <= 0) return alvo;
    const k = 1 - Math.exp(-segundos * 2.4);
    return Math.exp(Math.log(atual) + (Math.log(alvo) - Math.log(atual)) * k);
  }
  const suave = atual + (alvo - atual) * (1 - Math.exp(-segundos * 1.2));
  const limite = ZOOM_POR_SEGUNDO * escala * segundos;
  return atual + Math.max(-limite, Math.min(limite, suave - atual));
}

/** Quanto a câmera olha à frente do carro (mundo), na velocidade máxima. */
const OLHAR_NA_RETA = 30;

/** O que a câmera que segue lembra de um quadro para o outro. */
export interface CameraQueSegue {
  /** O olhar à frente agora (mundo). */
  olhar: [number, number];
  /** A sobra da troca de vista (mundo): some devagar, sem puxar o carro. */
  sobra: [number, number];
  /** O centro do quadro anterior. */
  centro: [number, number] | null;
  /** O zoom do quadro anterior (para a troca de vista andar junto com o zoom). */
  zoom?: number | null;
  /** Para onde olhava e a quanto andava (mundo/s): separa carro rápido de troca de vista. */
  base?: readonly [number, number];
  ritmo?: number;
}

export function novaCameraQueSegue(): CameraQueSegue {
  return { olhar: [0, 0], sobra: [0, 0], centro: null };
}

/**
 * O centro da tela que segue um carro, sem atraso: o carro fica sempre no mesmo
 * lugar da tela e só o "olhar à frente" (para onde a pista vai) muda, devagar.
 * Antes a câmera corria atrás de um ponto do meio da pista: o carro escorregava
 * pela tela na freada, na reta e em cada curva.
 * `alvo` null = sem carro para seguir (pista inteira): vai para lá devagar.
 */
export function centroQueSegue(
  estado: CameraQueSegue,
  alvo: { carro: readonly [number, number]; frente: readonly [number, number]; kmh: number } | null,
  vazio: readonly [number, number],
  segundos: number,
  /** O zoom de agora (o do quadro anterior serve). Sem ele, a sobra some no ritmo de sempre. */
  zoom?: number,
): [number, number] {
  let k = 1 - Math.exp(-segundos * 4);
  // Aproximando (pista inteira → seguir): a sobra some na tela, não no mundo. Assim o
  // carro desliza de onde estava até o centro junto com o zoom, em vez de voar pela tela.
  const aproximando = zoom !== undefined && estado.zoom ? Math.min(1, estado.zoom / zoom) : 1;
  if (aproximando < 1) k = 1 - Math.exp(-segundos * 2.4) * aproximando;
  if (zoom !== undefined) estado.zoom = zoom;
  let base: [number, number];
  if (alvo) {
    const dx = alvo.frente[0] - alvo.carro[0];
    const dy = alvo.frente[1] - alvo.carro[1];
    const d = Math.hypot(dx, dy) || 1;
    const quanto = OLHAR_NA_RETA * Math.min(1, Math.max(0, alvo.kmh) / 300);
    const kOlhar = 1 - Math.exp(-segundos * 1.5);
    estado.olhar = [
      estado.olhar[0] + ((dx / d) * quanto - estado.olhar[0]) * kOlhar,
      estado.olhar[1] + ((dy / d) * quanto - estado.olhar[1]) * kOlhar,
    ];
    base = [alvo.carro[0] + estado.olhar[0], alvo.carro[1] + estado.olhar[1]];
  } else {
    base = [vazio[0], vazio[1]];
  }
  if (estado.centro && segundos <= 0) {
    // Primeiro quadro, parado ou pulo no tempo: vai direto.
    estado.sobra = [0, 0];
  } else if (estado.centro) {
    const antes = estado.centro;
    // Troca de vista (pista inteira ↔ seguir) ou pulo grande: guarda a diferença e a desfaz aos poucos.
    const pulo = Math.hypot(
      base[0] + estado.sobra[0] - antes[0],
      base[1] + estado.sobra[1] - antes[1],
    );
    // Em 4× ou 8× (ou com a tela engasgando) o carro anda mais que 40 num quadro só: isso não é
    // pulo. Contava como um, a câmera ficava para trás a cada quadro e o carro saía da tela.
    if (pulo > Math.max(40, 2.5 * (estado.ritmo ?? 0) * segundos))
      estado.sobra = [antes[0] - base[0], antes[1] - base[1]];
    estado.sobra = [estado.sobra[0] * (1 - k), estado.sobra[1] * (1 - k)];
  }
  if (estado.base && segundos > 0) {
    estado.ritmo = Math.hypot(base[0] - estado.base[0], base[1] - estado.base[1]) / segundos;
  }
  estado.base = base;
  const centro: [number, number] = [base[0] + estado.sobra[0], base[1] + estado.sobra[1]];
  estado.centro = centro;
  return centro;
}
