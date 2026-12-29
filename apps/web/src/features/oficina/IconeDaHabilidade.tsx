import type { IdDaHabilidade } from '@drs/contracts';
import { HABILIDADES_NA_TELA } from './habilidades';

export function IconeDaHabilidade({ id }: { id: IdDaHabilidade }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d={HABILIDADES_NA_TELA[id].icone} />
    </svg>
  );
}
