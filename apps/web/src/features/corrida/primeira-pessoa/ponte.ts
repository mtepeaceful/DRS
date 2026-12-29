import type { CorridaAoVivoDTO, VoltaDaCorrida } from '@drs/contracts';
import type { LeitorDoReplay } from '../ao-vivo/leitorDoReplay';
import type { CenaDoPitPop } from '../ao-vivo/pitPop';
import type { QuadroDaSessao } from '../ao-vivo/sessao-na-pista';
import type { SimulacaoDaTela } from '../simulacao/cliente/simulacao-da-tela';

/**
 * A ponte entre a tela da corrida (2D) e a 1ª pessoa (3D, num iframe da mesma
 * origem): o 3D lê daqui, a cada quadro, o MESMO relógio e as mesmas voltas do 2D.
 * Pausa, 2×, 8× e "pular" valem para os dois.
 */
export interface PonteDaPrimeiraPessoa {
  corrida: Pick<
    CorridaAoVivoDTO,
    'circuito' | 'carros' | 'voltas' | 'tempoDaVolta' | 'pitCompleto'
  >;
  voce: number;
  voltas: () => readonly VoltaDaCorrida[];
  relogio: () => number;
  chuva: () => boolean;
  /** Parou de chover: quanto a pista ainda está molhada, de 1 a 0 (null: a chuva manda). */
  molhada?: () => number | null;
  /** Só na classificação: onde cada carro está na sessão agora (sem isto, é a corrida). */
  classificacao?: () => QuadroDaSessao;
  /** Os carros, a telemetria e os eventos: os mesmos do 2D (null enquanto não abriu). */
  simulacao?: () => SimulacaoDaTela | null;
  /** O 3D está na tela? Escondido, ele fica carregado e não desenha. */
  visivel?: () => boolean;
  /**
   * A sua parada (o minigame do box): no 3D ela acontece dentro da cena, sem o
   * corte para o 2D. `trabalho` é o relógio em que a equipe começa (u = 0).
   */
  pitPop?: () => { cena: CenaDoPitPop; trabalho: number; volta: number } | null;
  /** O aperto da porca (Espaço, clique ou toque dentro do 3D). */
  apertarPorca?: () => boolean;
  /** Uma tecla da corrida (motor, box, pausa...) apertada com o foco dentro do 3D. */
  tecla?: (evento: KeyboardEvent) => void;
  /** O 3D avisa quando os carros carregaram, e quais: no nível leve nem todo rival tem modelo. */
  aoFicarPronto?: (comModelo: readonly number[]) => void;
  /** O carro em que a câmera está (null = o seu); o mesmo do 2D. */
  foco?: () => number | null;
  /** O 3D pede para focar outro carro (setas da barra de câmeras). */
  focar?: (indice: number | null) => void;
  /** O replay: um relógio só para o 2D e o 3D. Quem anda e quem manda nele é a tela. */
  leitor?: LeitorDoReplay;
}

/** As teclas das câmeras: as outras são da corrida. Cada lado repassa as que são do outro. */
const TECLAS_DO_3D = new Set(['c', 'h', 'v', 'r', 'f', '+', '=', '-', '_', '[', ']']);

export const ehTeclaDo3D = ({ key }: Pick<KeyboardEvent, 'key'>) =>
  TECLAS_DO_3D.has(key.toLowerCase());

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
