import type { CorridaRepository, ProgressoGuardado } from '../ports/corrida-repository.js';

export const SEM_PROGRESSO: ProgressoGuardado = {
  xp: 0,
  sequencia: 0,
  ultimoDia: null,
  missoes: {},
  creditosDoDia: 0,
};

/** Soma o XP que se ganha fora da pista (o prêmio de uma missão) e diz quanto havia antes. */
export async function somarXp(guardadas: CorridaRepository, usuarioId: string, xp: number) {
  const progresso = (await guardadas.progresso(usuarioId)) ?? SEM_PROGRESSO;
  if (xp > 0) await guardadas.guardarProgresso(usuarioId, { ...progresso, xp: progresso.xp + xp });
  return { antes: progresso.xp, agora: progresso.xp + xp };
}
