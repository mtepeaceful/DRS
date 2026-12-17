import type { CorridaAoVivoDTO, VoltaDaCorrida } from '@drs/contracts';

/**
 * A ponte entre a tela da corrida (2D) e a 1ª pessoa (3D, num iframe da mesma
 * origem): o 3D lê daqui, a cada quadro, o MESMO relógio e as mesmas voltas do 2D.
 * Pausa, 2×, 8× e "pular" valem para os dois.
 */
export interface PonteDaPrimeiraPessoa {
  corrida: Pick<CorridaAoVivoDTO, 'circuito' | 'carros' | 'voltas' | 'tempoDaVolta'>;
  voce: number;
  voltas: () => readonly VoltaDaCorrida[];
  relogio: () => number;
  chuva: () => boolean;
  /** O 3D está na tela? Escondido, ele fica carregado e não desenha. */
  visivel?: () => boolean;
  /** O 3D avisa quando os carros carregaram. */
  aoFicarPronto?: () => void;
  /** O carro em que a câmera está (null = o seu); o mesmo do 2D. */
  foco?: () => number | null;
  /** O 3D pede para focar outro carro (setas da barra de câmeras). */
  focar?: (indice: number | null) => void;
}

export const PONTE_DA_PRIMEIRA_PESSOA = 'drsPrimeiraPessoa';

type ComPonte = Window & { [PONTE_DA_PRIMEIRA_PESSOA]?: PonteDaPrimeiraPessoa | undefined };

export function abrirPonte(ponte: PonteDaPrimeiraPessoa) {
  (window as ComPonte)[PONTE_DA_PRIMEIRA_PESSOA] = ponte;
  return () => {
    (window as ComPonte)[PONTE_DA_PRIMEIRA_PESSOA] = undefined;
  };
}

/** Do lado do 3D: a ponte da página que abriu este iframe (null fora dela). */
export function lerPonte(): PonteDaPrimeiraPessoa | null {
  try {
    if (window.parent === window) return null;
    return (window.parent as ComPonte)[PONTE_DA_PRIMEIRA_PESSOA] ?? null;
  } catch {
    return null;
  }
}
