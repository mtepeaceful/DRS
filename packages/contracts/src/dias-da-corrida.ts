/**
 * O dia e a semana do jogo, no fuso de Brasília. Fica à parte de propósito:
 * as páginas que só precisam disto não baixam o motor da corrida inteiro.
 */

/** Um número de um texto (para a semente da semana sair do segredo do servidor). */
export function numeroDoTexto(texto: string) {
  let estado = 0x811c9dc5;
  for (const letra of texto) {
    estado = Math.imul(estado ^ (letra.codePointAt(0) ?? 0), 0x01000193) >>> 0;
  }
  return estado >>> 0;
}

const UM_DIA = 24 * 60 * 60 * 1000;

/** A segunda-feira (meia-noite em Brasília) da semana de `agora`, em UTC. */
function segundaDaSemana(agora: Date) {
  const brasilia = new Date(agora.getTime() - 3 * 60 * 60 * 1000);
  const diaDaSemana = (brasilia.getUTCDay() + 6) % 7;
  const segunda = Date.UTC(
    brasilia.getUTCFullYear(),
    brasilia.getUTCMonth(),
    brasilia.getUTCDate() - diaDaSemana,
  );
  return new Date(segunda + 3 * 60 * 60 * 1000);
}

/**
 * A semana do desafio (AAAA-MM-DD da segunda-feira, em Brasília). Começa toda
 * segunda à meia-noite.
 */
export function semanaDoDesafio(agora: Date) {
  return new Date(segundaDaSemana(agora).getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Quando a semana termina (a segunda seguinte, meia-noite em Brasília). */
export function fimDaSemana(semana: string) {
  return new Date(new Date(`${semana}T03:00:00.000Z`).getTime() + 7 * UM_DIA);
}

/** A semana anterior. */
export function semanaAnterior(semana: string) {
  return new Date(new Date(`${semana}T12:00:00.000Z`).getTime() - 7 * UM_DIA)
    .toISOString()
    .slice(0, 10);
}

/** O dia da conta de corridas, no fuso de Brasília (AAAA-MM-DD). */
export function diaDaCorrida(agora: Date) {
  return new Date(agora.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
