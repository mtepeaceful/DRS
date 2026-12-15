import {
  conquistasDaCorrida,
  type TipoDeConquista,
  VALOR_DA_CONQUISTA,
  type VoltaDaCorrida,
} from '@drs/contracts';

/** Um estouro na tela: os acertos de uma volta, com o combo e o XP. */
export interface Estouro {
  chave: number;
  tipos: TipoDeConquista[];
  combo: number;
  xp: number;
}

/**
 * Os acertos do carro na volta `volta` (pelas mesmas regras do servidor,
 * combo incluído). Os do fim (volta mais rápida, posições) ficam para o resultado.
 */
export function estouroDaVolta(
  voltas: readonly VoltaDaCorrida[],
  carro: number,
  volta: number,
): Estouro | null {
  const daVolta = conquistasDaCorrida(voltas.slice(0, volta + 1), carro).filter(
    (item) => item.volta === volta && item.tipo !== 'volta-mais-rapida' && item.tipo !== 'posicoes',
  );
  if (daVolta.length === 0) return null;
  return {
    chave: volta,
    tipos: daVolta.map((item) => item.tipo),
    combo: Math.max(...daVolta.map((item) => item.combo)),
    xp: daVolta.reduce((soma, item) => soma + VALOR_DA_CONQUISTA[item.tipo].xp * item.combo, 0),
  };
}

let contexto: AudioContext | null = null;

/** Um "plim" curto, mais agudo a cada combo. Sem áudio (ou bloqueado), fica quieto. */
export function tocarPlim(combo: number) {
  try {
    if (typeof AudioContext === 'undefined') return;
    contexto ??= new AudioContext();
    const agora = contexto.currentTime;
    const oscilador = contexto.createOscillator();
    const volume = contexto.createGain();
    oscilador.type = 'triangle';
    oscilador.frequency.setValueAtTime(660 * (1 + 0.25 * (combo - 1)), agora);
    oscilador.frequency.exponentialRampToValueAtTime(1320 * (1 + 0.25 * (combo - 1)), agora + 0.12);
    volume.gain.setValueAtTime(0.0001, agora);
    volume.gain.exponentialRampToValueAtTime(0.08, agora + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, agora + 0.35);
    oscilador.connect(volume).connect(contexto.destination);
    oscilador.start(agora);
    oscilador.stop(agora + 0.4);
  } catch {
    // Sem som: o estouro na tela continua.
  }
}
