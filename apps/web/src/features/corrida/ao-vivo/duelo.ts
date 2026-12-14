import { qualidadeDoDrs, type VoltaDaCorrida, ZONA_DO_DRS } from '@drs/contracts';
import type { Pista } from '../pista';

/**
 * O Duelo de DRS na tela: onde o seu carro está em relação à zona da pista
 * (detecção → zona), a volta que a abertura muda e quanto ela vale.
 */
export interface JanelaDoDrs {
  /** A volta em que o carro passa pela zona (a decisão vale nela). */
  volta: number;
  /**
   * Onde o carro está: 'antes' (entre a detecção e a zona), 'zona' (dentro)
   * ou 'longe' (no resto da volta).
   */
  fase: 'antes' | 'zona' | 'longe';
  /** De 0 a 1: a barra da tela (0 = detecção, 1 = fim da zona). */
  barra: number;
  /** Onde a barra começa a zona (0 a 1). */
  comecoDaZona: number;
  /** Onde termina a janela perfeita (0 a 1). */
  fimDoPerfeito: number;
  /** A qualidade se apertar agora (0 = antes da zona). */
  qualidade: number;
}

const voltaEm = (fracao: number) => ((fracao % 1) + 1) % 1;

/** A janela do DRS para o carro em `progresso` (voltas andadas, com fração). */
export function janelaDoDrs(zona: Pista['zonaDoDrs'], progresso: number): JanelaDoDrs {
  const tamanhoDaZona = voltaEm(zona.fim - zona.inicio) || 0.1;
  const antesDaZona = voltaEm(zona.inicio - zona.deteccao) || 0.06;
  const fracao = voltaEm(progresso);
  // Quanto falta (negativo) ou já passou (positivo) do começo da zona, entre −½ e ½ volta.
  let desde = fracao - zona.inicio;
  if (desde > 0.5) desde -= 1;
  if (desde < -0.5) desde += 1;
  const volta = Math.floor(progresso - desde) + 1;
  const total = antesDaZona + tamanhoDaZona;
  const fase =
    desde < -antesDaZona || desde > tamanhoDaZona ? 'longe' : desde < 0 ? 'antes' : 'zona';
  // A qualidade usa a mesma escala do motor: a zona inteira vale 10% da volta.
  const ponto = desde < 0 ? -1 : (desde / tamanhoDaZona) * ZONA_DO_DRS.fim;
  return {
    volta,
    fase,
    barra: Math.min(1, Math.max(0, (desde + antesDaZona) / total)),
    comecoDaZona: antesDaZona / total,
    fimDoPerfeito: (antesDaZona + (ZONA_DO_DRS.perfeita / ZONA_DO_DRS.fim) * tamanhoDaZona) / total,
    qualidade: fase === 'zona' ? qualidadeDoDrs(ponto) : 0,
  };
}

/** O DRS está liberado para o carro na volta `volta` (pelo fim da anterior)? */
export function drsLiberadoNa(voltas: readonly VoltaDaCorrida[], carro: number, volta: number) {
  return Boolean(voltas[volta - 1]?.carros[carro]?.drs);
}

/**
 * Quem vem atrás de você com o DRS liberado na volta `volta` (para defender):
 * o índice do carro, ou null.
 */
export function atacanteNa(voltas: readonly VoltaDaCorrida[], carro: number, volta: number) {
  const anterior = voltas[volta - 1];
  if (!anterior) return null;
  const posicao = anterior.ordem.indexOf(carro);
  const atras = anterior.ordem[posicao + 1];
  return atras !== undefined && anterior.carros[atras]?.drs ? atras : null;
}

/** As corridas com as regras da temporada (Duelo de DRS) trazem o `drs` no estado dos carros. */
export function temDueloDeDrs(voltas: readonly VoltaDaCorrida[]) {
  return voltas[0]?.carros[0]?.drs !== undefined;
}
