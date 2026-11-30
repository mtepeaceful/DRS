import type {
  Campeonato,
  PosicaoDeConstrutor,
  PosicaoDePiloto,
} from '../ports/fonte-do-campeonato.js';

/**
 * O máximo de pontos que um piloto ainda soma num fim de semana: vitória na
 * corrida (25) e na sprint (8). Contar sprint em todos os fins de semana deixa
 * a conta conservadora: o título só aparece quando não há mais dúvida.
 */
const MAXIMO_DO_PILOTO_POR_ETAPA = 25 + 8;

/** O mesmo para uma equipe: 1º e 2º na corrida (25 + 18) e na sprint (8 + 7). */
const MAXIMO_DA_EQUIPE_POR_ETAPA = 25 + 18 + 8 + 7;

export interface CampeoesDaTemporada {
  piloto: PosicaoDePiloto | null;
  construtor: PosicaoDeConstrutor | null;
}

type Campeonatos = Pick<
  Campeonato,
  'ano' | 'totalDeRodadas' | 'rodadasDisputadas' | 'proximaCorrida' | 'pilotos' | 'construtores'
>;

/**
 * Quantas etapas ainda valem pontos. A próxima corrida entra na conta mesmo
 * quando a classificação já traz a rodada dela (depois da sprint, por exemplo).
 * Uma próxima corrida de outro ano é a abertura da temporada seguinte e não conta.
 */
function etapasRestantes({ ano, totalDeRodadas, rodadasDisputadas, proximaCorrida }: Campeonatos) {
  const pelaClassificacao = totalDeRodadas - rodadasDisputadas;
  const proximaDaTemporada =
    proximaCorrida && proximaCorrida.inicio.getUTCFullYear() === ano ? proximaCorrida : null;
  const pelaAgenda = proximaDaTemporada ? totalDeRodadas - proximaDaTemporada.rodada + 1 : 0;

  return Math.max(0, pelaClassificacao, pelaAgenda);
}

function garantido<T extends { posicao: number; pontos: number }>(
  tabela: T[],
  restantes: number,
  maximoPorEtapa: number,
): T | null {
  const [lider, segundo] = tabela;

  if (!lider || lider.posicao !== 1) {
    return null;
  }

  if (restantes === 0) {
    return lider;
  }

  return lider.pontos - (segundo?.pontos ?? 0) > restantes * maximoPorEtapa ? lider : null;
}

/**
 * Os campeões da temporada, quando já estão decididos: a temporada acabou ou o
 * líder abriu mais pontos do que ainda estão em disputa. Nada fica fixo no
 * código, então vale para qualquer ano.
 */
export function campeoesDaTemporada(campeonato: Campeonatos): CampeoesDaTemporada {
  if (campeonato.rodadasDisputadas === 0) {
    return { piloto: null, construtor: null };
  }

  const restantes = etapasRestantes(campeonato);

  return {
    piloto: garantido(campeonato.pilotos, restantes, MAXIMO_DO_PILOTO_POR_ETAPA),
    construtor: garantido(campeonato.construtores, restantes, MAXIMO_DA_EQUIPE_POR_ETAPA),
  };
}
