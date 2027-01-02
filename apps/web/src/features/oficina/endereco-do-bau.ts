import type { Bau } from '@drs/contracts';

/** As três versões do contêiner: de aço, de ouro e de diamante. */
const VERSOES: Record<Bau, 'comum' | 'ouro' | 'diamante'> = {
  diario: 'comum',
  comum: 'comum',
  guardado: 'comum',
  ouro: 'ouro',
  lendario: 'ouro',
  patrocinador: 'ouro',
  diamante: 'diamante',
};

export function enderecoDoBau(tipo: Bau, aberto: boolean) {
  return `/baus/${VERSOES[tipo]}-${aberto ? 'aberto' : 'fechado'}.webp`;
}
