// 1ª pessoa: o sistema de ambiente. Cada parte do visual (céu, pista, chuva, lente…) se
// registra aqui com o que faz a cada quadro e o que solta quando a pista vai embora. Não
// importa nada da cena: qualquer módulo pode usar sem criar volta de importação.
import type * as THREE from 'three';

/** O que o motor da corrida conta ao visual a cada quadro. Só leitura: o visual não responde. */
export interface QuadroVisual {
  /** Segundos deste quadro e desde o começo. */
  dt: number;
  decorrido: number;
  camera: THREE.PerspectiveCamera;
  /** O carro em foco: onde está, para onde aponta e a velocidade dele (km/h). */
  foco: THREE.Object3D;
  kmhDoFoco: number;
  /** O carro em foco está dentro de um túnel. */
  noTunel: boolean;
  /** Exposição do modo foto (1 = normal). */
  exposicao: number;
  /** Borrão de velocidade da lente (0 = sem). */
  borrao: number;
  /** Quanto o fundo anda na tela enquanto a lente está aberta (0..1): o panning do drone e da beira. */
  arrasto: THREE.Vector2;
}

export type FaseDoQuadro =
  /** Antes da câmera: clima, luz, materiais e o que se mexe no mundo. */
  | 'mundo'
  /** A câmera já está no lugar: lente e o que depende da tela. */
  | 'camera'
  /** Logo antes de desenhar: sombra, reflexo e partículas do carro. */
  | 'desenho';

export interface ParteVisual {
  nome: string;
  fase?: FaseDoQuadro;
  animar?: (quadro: QuadroVisual) => void;
  /** Solta o que é só desta pista e a limpeza geral não alcança. */
  limpar?: () => void;
}

export interface EnvironmentSystem {
  /** Entra no fim da fila da fase (a ordem de registro é a ordem do quadro). */
  registrar: (parte: ParteVisual) => void;
  /** Um recurso solto (fora da cena) para soltar na troca de pista; devolve ele mesmo. */
  guardar: <T extends { dispose: () => void }>(recurso: T) => T;
  /** Solta antes da hora um recurso guardado (foi trocado por outro). */
  soltar: (recurso: { dispose: () => void } | null | undefined) => void;
  animar: (fase: FaseDoQuadro, quadro: QuadroVisual) => void;
  limpar: () => void;
  readonly limpo: boolean;
}

export function criarAmbiente(): EnvironmentSystem {
  const fases: Record<FaseDoQuadro, ParteVisual[]> = { mundo: [], camera: [], desenho: [] };
  const partes: ParteVisual[] = [];
  const guardados = new Set<{ dispose: () => void }>();
  let limpo = false;
  return {
    registrar(parte) {
      if (partes.some((p) => p.nome === parte.nome))
        throw new Error(`A parte "${parte.nome}" do ambiente já existe.`);
      partes.push(parte);
      if (parte.animar) fases[parte.fase ?? 'mundo'].push(parte);
    },
    guardar(recurso) {
      // Chegou depois da troca de pista (arquivo que ainda baixava): nem entra.
      if (limpo) recurso.dispose();
      else guardados.add(recurso);
      return recurso;
    },
    soltar(recurso) {
      if (recurso && guardados.delete(recurso)) recurso.dispose();
    },
    animar(fase, quadro) {
      for (const parte of fases[fase]) parte.animar?.(quadro);
    },
    limpar() {
      if (limpo) return;
      limpo = true;
      // De trás para a frente: quem veio depois usa o que veio antes.
      for (const parte of partes.reverse()) parte.limpar?.();
      for (const recurso of guardados) recurso.dispose();
      guardados.clear();
      partes.length = 0;
      for (const fila of Object.values(fases)) fila.length = 0;
    },
    get limpo() {
      return limpo;
    },
  };
}

/** O ambiente desta pista (uma página = uma pista). */
export const AMBIENTE = criarAmbiente();
