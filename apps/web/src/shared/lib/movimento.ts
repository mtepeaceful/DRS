/**
 * Os mesmos números de movimento do global.css (--mov-* e --curva-*), para o
 * que anima pelo JavaScript (Web Animations, timers e contadores).
 */
export const MOVIMENTO = {
  rapido: 160,
  medio: 260,
  momento: 600,
  curvaSai: 'cubic-bezier(0.22, 1, 0.36, 1)',
  curvaEntra: 'cubic-bezier(0.55, 0, 0.75, 0.2)',
} as const;

/** O sistema pede menos movimento: tudo vira troca direta (ou um fade curto no CSS). */
export function movimentoReduzido(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
