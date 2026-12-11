import type { DadosDaTemporada } from '@drs/contracts';

/** Os resultados da temporada que viram as notas do grid oficial da corrida. */
export interface FonteDoGrid {
  buscarDadosDaTemporada(): Promise<DadosDaTemporada>;
}
