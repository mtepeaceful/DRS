import { type PecaDoTraje, trajeDeTexto } from '@drs/contracts';

/** As cores do traje dos baús. Fica fora do 3D: as cartas também desenham com elas. */
export const CORES_DO_TRAJE = {
  /** O pano e o detalhe. */
  macacao: {
    vermelho: ['#c8102e', '#ffffff'],
    noturno: ['#111217', '#39ff88'],
    artico: ['#eef2f6', '#1667d9'],
    'por-do-sol': ['#ff6a13', '#2b1055'],
    carbono: ['#2b2d31', '#ff2a14'],
    ouro: ['#c9a227', '#15120a'],
    vip: ['#4b1d73', '#ffc04d'],
  },
  luva: {
    vermelha: ['#b80f22', '#ffffff'],
    azul: ['#1450c8', '#ffffff'],
    neon: ['#8bea1c', '#111217'],
    branca: ['#e8eaee', '#111217'],
    ouro: ['#b8901d', '#15120a'],
  },
  cinto: {
    vermelho: ['#c4101f', '#ffffff'],
    azul: ['#1450c8', '#ffffff'],
    amarelo: ['#f2c200', '#15120a'],
    ouro: ['#c9a227', '#15120a'],
  },
} as const satisfies Record<PecaDoTraje, Record<string, readonly [string, string]>>;

/** As cores de cada peça escolhida (sem a chave: a de sempre). */
export function coresDoTraje(texto: string | null | undefined) {
  const traje = trajeDeTexto(texto);
  const de = (peca: PecaDoTraje) =>
    (CORES_DO_TRAJE[peca] as Record<string, readonly [string, string]>)[traje[peca] ?? ''];
  return { macacao: de('macacao'), luva: de('luva'), cinto: de('cinto') };
}
