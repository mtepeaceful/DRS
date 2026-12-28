/** A data especial de hoje (no horário de Brasília): o aniversário ou o 1º de maio. */
export function dataDoSenna(agora: Date): 'aniversario' | 'saudade' | null {
  const brasilia = new Date(agora.getTime() - 3 * 60 * 60 * 1000);
  const dia = brasilia.getUTCDate();
  const mes = brasilia.getUTCMonth() + 1;
  if (dia === 21 && mes === 3) return 'aniversario';
  if (dia === 1 && mes === 5) return 'saudade';
  return null;
}

/** Os anos que ele faria no aniversário (nasceu em 21/3/1960). */
export function anosQueFaria(agora: Date) {
  return agora.getUTCFullYear() - 1960;
}
