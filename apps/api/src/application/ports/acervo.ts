import type { Circuito, VitoriaNoCircuito } from './fonte-dos-circuitos.js';
import type { CarreiraNaF1, PilotoDaF1 } from './fonte-da-historia.js';
import type { EquipeDaHistoria, NumerosDaEquipe } from './fonte-das-equipes.js';

export type Parentesco =
  | 'PARENT'
  | 'CHILD'
  | 'SIBLING'
  | 'HALF_SIBLING'
  | 'GRANDPARENT'
  | 'GRANDCHILD'
  | 'PARENTS_SIBLING'
  | 'SIBLINGS_CHILD'
  | 'PARENTS_SIBLINGS_CHILD'
  | 'GRANDPARENTS_SIBLING'
  | 'SIBLINGS_GRANDCHILD'
  | 'PARENT_IN_LAW'
  | 'CHILD_IN_LAW'
  | 'SIBLING_IN_LAW'
  | 'SIBLINGS_CHILD_IN_LAW';

/** Um piloto citado na ficha de outro; sem id, ele não tem página no site. */
interface Citado {
  id: string | null;
  nome: string;
}

export interface AcervoDoPiloto {
  voltasRapidas: number;
  grandChelem: number;
  falecimento: string | null;
  /** Prêmios de piloto do dia, do mais recente ao mais antigo (desde 2016). */
  pilotoDoDia: { ano: number; rodada: number; gp: string; votos: number | null }[];
  /** O tipo é o que a outra pessoa é deste piloto (PARENT = pai ou mãe). */
  parentes: (Citado & { tipo: Parentesco })[];
  companheiros: (Citado & { corridas: number; anos: number[] })[];
}

export interface AcervoDaEquipe {
  voltasRapidas: number;
  carros: { ano: number; chassis: string[]; motores: string[] }[];
  /** Os nomes que a mesma equipe já teve, em ordem (Tyrrell, BAR, Honda, Brawn, Mercedes). */
  linhagem: { id: string | null; nome: string; de: number; ate: number | null }[];
}

export interface AcervoDoCircuito {
  tipo: 'RACE' | 'STREET' | 'ROAD';
  sentido: 'CLOCKWISE' | 'ANTI_CLOCKWISE';
  comprimento: number;
  curvas: number;
  /** Os traçados que receberam corridas, do mais novo ao mais antigo. */
  tracados: { comprimento: number; curvas: number; corridas: number; anos: number[] }[];
}

export interface Recordista {
  id: string | null;
  nome: string;
  pais: string | null;
  valor: number;
  /** Só nas sequências: a primeira e a última corrida dela. */
  de?: { ano: number; gp: string };
  ate?: { ano: number; gp: string };
}

export type CategoriaDeRecorde =
  | 'vitorias'
  | 'poles'
  | 'voltasRapidas'
  | 'podios'
  | 'grandChelem'
  | 'vitoriasSeguidas'
  | 'polesSeguidas';

type RecordesPorCategoria = Record<CategoriaDeRecorde, Recordista[]>;

export interface Recordes {
  ate: { ano: number; gp: string };
  periodos: {
    /** Primeiro ano da década, ou null para a história toda. */
    decada: number | null;
    pilotos: RecordesPorCategoria;
    equipes: RecordesPorCategoria;
    motores: RecordesPorCategoria;
  }[];
}

/**
 * Os dados históricos que ficam no próprio repositório: enriquecem as fichas e
 * seguram as páginas quando a fonte externa não responde.
 */
export interface Acervo {
  piloto(id: string): AcervoDoPiloto | null;
  equipe(id: string): AcervoDaEquipe | null;
  circuito(id: string): AcervoDoCircuito | null;
  recordes(): Recordes;
  listarPilotos(): PilotoDaF1[];
  listarEquipes(): EquipeDaHistoria[];
  listarCircuitos(): Circuito[];
  carreira(id: string): CarreiraNaF1 | null;
  numerosDaEquipe(id: string): NumerosDaEquipe | null;
  vencedores(id: string): VitoriaNoCircuito[] | null;
}
