import { calcularGridOficial, type GridOficialDTO, gridDeReserva } from '@drs/contracts';
import type { FonteDoGrid } from '../ports/fonte-do-grid.js';

/** De quanto em quanto tempo as notas são recalculadas. */
const VALIDADE_EM_MS = 12 * 60 * 60 * 1000;
/** Depois de uma falha, espera um pouco antes de tentar de novo. */
const ESPERA_DEPOIS_DA_FALHA_EM_MS = 15 * 60 * 1000;

/**
 * O grid oficial das corridas, com as notas calculadas dos resultados da
 * temporada. Nunca faz a largada esperar: enquanto o cálculo não fica pronto
 * (ou se a Jolpica falhar), vale o último grid calculado ou a reserva.
 */
export class GridDaCorrida {
  private grid: GridOficialDTO | null = null;
  private calculadoEm = 0;
  private falhouEm = 0;
  private calculando: Promise<GridOficialDTO> | null = null;

  constructor(
    private readonly fonte: FonteDoGrid | null,
    private readonly agora: () => number = Date.now,
  ) {}

  /** O grid de agora (e, se estiver velho, começa a recalcular em segundo plano). */
  atual(): GridOficialDTO {
    const velho = this.agora() - this.calculadoEm > VALIDADE_EM_MS;
    const pode = this.agora() - this.falhouEm > ESPERA_DEPOIS_DA_FALHA_EM_MS;
    if (this.fonte && velho && pode && !this.calculando) {
      void this.recalcular().catch(() => undefined);
    }
    return this.grid ?? gridDeReserva();
  }

  /** Calcula de novo (e espera). */
  recalcular(): Promise<GridOficialDTO> {
    if (!this.fonte) return Promise.resolve(gridDeReserva());
    this.calculando ??= this.fonte
      .buscarDadosDaTemporada()
      .then((dados) => {
        const grid = calcularGridOficial(dados);
        if (grid.fonte === 'dados') {
          this.grid = grid;
          this.calculadoEm = this.agora();
        }
        return grid;
      })
      .catch((erro: unknown) => {
        this.falhouEm = this.agora();
        throw erro;
      })
      .finally(() => {
        this.calculando = null;
      });
    return this.calculando;
  }
}
