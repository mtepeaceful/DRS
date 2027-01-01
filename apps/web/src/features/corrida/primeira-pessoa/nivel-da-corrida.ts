import { nivelDo3d, placaDedicada } from '../../garagem/nivel-do-3d';
import { nomeDaPlaca } from '../../garagem/suporte';

/**
 * Os 4 níveis de gráfico da corrida 3D.
 *
 * - leve: PC sem placa de vídeo e celular simples (720p, 30 quadros).
 * - medio: notebook comum (1080p, 60 quadros).
 * - alto: placa de vídeo média (1440p, 60 quadros).
 * - ultra: placa forte (4K, 60 quadros; a resolução se ajusta sozinha).
 *
 * Fica fora de qualidade.ts para a tela da corrida (2D) escolher o nível sem
 * baixar o three.js.
 */
export type NivelDaCorrida = 'leve' | 'medio' | 'alto' | 'ultra';
export type EscolhaDaCorrida = 'automatica' | NivelDaCorrida;

export const NIVEIS_DA_CORRIDA: readonly NivelDaCorrida[] = ['leve', 'medio', 'alto', 'ultra'];
const CHAVE = 'drs:qualidade-corrida-3d';

/** Placas fortes: RTX 3060 para cima, Radeon RX 6700 para cima, Apple M Pro/Max/Ultra. */
const PLACA_FORTE =
  /rtx\s?(?:a?\d{4}|[3-5]0[6-9]0)|radeon rx\s?(?:6[7-9]|7[7-9]|9[0-9])\d\d|apple m\d (?:pro|max|ultra)/i;

export function placaForte(nome: string) {
  return PLACA_FORTE.test(nome);
}

export function ehNivel(valor: unknown): valor is NivelDaCorrida {
  return typeof valor === 'string' && (NIVEIS_DA_CORRIDA as readonly string[]).includes(valor);
}

export function escolhaDaCorrida(): EscolhaDaCorrida {
  try {
    const salva = localStorage.getItem(CHAVE);
    return ehNivel(salva) ? salva : 'automatica';
  } catch {
    return 'automatica';
  }
}

export function escolherNivelDaCorrida(escolha: EscolhaDaCorrida) {
  try {
    if (escolha === 'automatica') localStorage.removeItem(CHAVE);
    else localStorage.setItem(CHAVE, escolha);
  } catch {
    // Sem armazenamento: vale só para esta visita.
  }
}

/** O nível que o aparelho aguenta (o mesmo cuidado da garagem: queda, placa, memória). */
export function nivelAutomaticoDaCorrida(): NivelDaCorrida {
  const base = nivelDo3d();
  // Pouca memória (4 GB ou menos): o médio engasga mesmo com placa integrada boa.
  const memoria = (navigator as { deviceMemory?: number }).deviceMemory;
  if (base === 'leve' || (memoria !== undefined && memoria <= 4)) return 'leve';
  const toque = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  if (base === 'medio' || toque) return 'medio';
  const placa = nomeDaPlaca();
  if (!placaDedicada(placa)) return 'medio';
  // Ultra só por escolha da pessoa: no automático, placa dedicada fica no Alto.
  return 'alto';
}

/** O nível que a tela da corrida manda para o 3D: a escolha da pessoa ou o automático. */
export function nivelDaCorrida(): NivelDaCorrida {
  const escolha = escolhaDaCorrida();
  return escolha === 'automatica' ? nivelAutomaticoDaCorrida() : escolha;
}
