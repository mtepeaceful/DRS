import type {
  CarroMontadoDTO,
  CarroNaCorrida,
  CorridaNoHistoricoDTO,
  InventarioDTO,
  PilotoNoRankingDTO,
} from '@drs/contracts';

export type TipoDeCorridaGuardada = 'ranking' | 'desafio';

/** O que refaz a corrida: pista, semente e os carros como estavam na largada. */
export interface NovaCorrida {
  tipo: TipoDeCorridaGuardada;
  circuito: string;
  semente: number;
  pilotoId: string;
  adversarioId: string | null;
  carros: CarroNaCorrida[];
  /** Índice do vencedor em `carros` (0 = quem largou). */
  vencedor: number;
  pontos: number | null;
}

export interface CorridaGuardada extends NovaCorrida {
  id: string;
  criadaEm: Date;
  /** Apelidos de quem largou e do adversário (null se a conta foi excluída). */
  piloto: string | null;
  adversario: string | null;
}

/** Um carro exposto que pode ser o adversário de uma corrida valendo. */
export interface Candidato {
  usuarioId: string;
  apelido: string;
  pontos: number;
  carro: CarroMontadoDTO;
  inventario: InventarioDTO | null;
}

export interface FiltroDeCandidatos {
  excluir: string;
  pontosMinimos: number;
  pontosMaximos: number;
  limite: number;
}

export interface CorridasDoPerfil {
  pontos: number;
  vitorias: number;
  corridas: number;
  historico: CorridaNoHistoricoDTO[];
}

/** Um link de desafio, com o carro de quem desafiou como estava na hora. */
export interface NovoDesafio {
  codigo: string;
  criadorId: string;
  expiraEm: Date;
  circuito: string;
  carro: CarroNaCorrida;
  nota: number;
}

export interface DesafioGuardado extends NovoDesafio {
  criadoEm: Date;
  /** Apelido de quem desafiou (null se a conta não tem apelido). */
  criador: string | null;
}

/** Os desafios entre duas pessoas: vitórias de cada uma e quantos foram hoje. */
export interface DuplaDoDesafio {
  vitoriasDeA: number;
  vitoriasDeB: number;
  recentes: number;
}

export interface CorridaRepository {
  guardar(corrida: NovaCorrida): Promise<{ id: string; criadaEm: Date }>;
  buscar(id: string): Promise<CorridaGuardada | null>;
  /** Carros expostos de quem confirmou o email, com pontos na faixa. */
  candidatos(filtro: FiltroDeCandidatos): Promise<Candidato[]>;
  /** Quem mais tem pontos, entre quem já correu valendo. */
  ranking(limite: number): Promise<PilotoNoRankingDTO[]>;
  /** Pontos e últimas corridas de um perfil (null se o apelido não existe). */
  perfil(apelido: string, limite: number): Promise<CorridasDoPerfil | null>;
  /** O carro exposto de um perfil com email confirmado (null se não há). */
  candidatoDoPerfil(apelido: string): Promise<Candidato | null>;
  /** Desafios entre `a` e `b`: vitórias de cada um e quantos desde `desde`. */
  dupla(a: string, b: string, desde: Date): Promise<DuplaDoDesafio>;
  criarDesafio(desafio: NovoDesafio): Promise<void>;
  buscarDesafio(codigo: string): Promise<DesafioGuardado | null>;
}
