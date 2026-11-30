import {
  type CampeoesDaTemporada,
  campeoesDaTemporada,
} from '../campeonato/campeoes-da-temporada.js';
import type { Campeonato, FonteDoCampeonato } from '../ports/fonte-do-campeonato.js';
import type { FonteDeNoticias, Noticia } from '../ports/fonte-de-noticias.js';

export interface Painel {
  campeonato: (Campeonato & { campeoes: CampeoesDaTemporada }) | null;
  noticias: Noticia[];
}

const LIMITE_DE_NOTICIAS = 6;

export class MontarPainel {
  constructor(
    private readonly campeonato: FonteDoCampeonato,
    private readonly noticias: FonteDeNoticias,
  ) {}

  async executar(agora: Date): Promise<Painel> {
    const [campeonato, noticias] = await Promise.allSettled([
      this.campeonato.buscarCampeonato(agora),
      this.noticias.buscarNoticias(),
    ]);

    return {
      campeonato:
        campeonato.status === 'fulfilled'
          ? { ...campeonato.value, campeoes: campeoesDaTemporada(campeonato.value) }
          : null,
      noticias:
        noticias.status === 'fulfilled'
          ? noticias.value
              .toSorted((a, b) => b.publicadaEm.getTime() - a.publicadaEm.getTime())
              .slice(0, LIMITE_DE_NOTICIAS)
          : [],
    };
  }
}
