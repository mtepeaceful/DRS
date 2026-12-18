/**
 * Os segredos do Ayrton Senna no site: a pintura "Tributo" fica escondida até
 * alguém achar um dos easter eggs (digitar "senna", 3 cliques no logo ou abrir
 * /senna). Fica guardado no navegador.
 */
const CHAVE = 'drs:tributo';

export function tributoLiberado() {
  try {
    return localStorage.getItem(CHAVE) === '1';
  } catch {
    return false;
  }
}

export function liberarTributo() {
  try {
    localStorage.setItem(CHAVE, '1');
  } catch {
    // Sem armazenamento: o link ?pintura=senna continua valendo.
  }
}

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
