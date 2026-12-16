import type { CorridaAoVivoDTO, VoltaDaCorrida } from '@drs/contracts';

/**
 * A corrida que está na tela do 2D, guardada para a página da 1ª pessoa abrir
 * a MESMA corrida no mesmo instante (mesmas voltas, mesmo carro, mesmo relógio).
 */
export interface FotoDaCorrida {
  corrida: Pick<CorridaAoVivoDTO, 'circuito' | 'carros' | 'voltas' | 'tempoDaVolta'>;
  voltas: VoltaDaCorrida[];
  voce: number;
  relogio: number;
}

const CHAVE = 'drs:primeira-pessoa';

export function guardarFotoDaCorrida(foto: FotoDaCorrida): boolean {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(foto));
    return true;
  } catch {
    return false;
  }
}

export function lerFotoDaCorrida(): FotoDaCorrida | null {
  try {
    const texto = localStorage.getItem(CHAVE);
    if (!texto) return null;
    const foto = JSON.parse(texto) as FotoDaCorrida;
    return Array.isArray(foto.voltas) && foto.voltas.length > 0 && foto.corrida?.carros?.[foto.voce]
      ? foto
      : null;
  } catch {
    return null;
  }
}
