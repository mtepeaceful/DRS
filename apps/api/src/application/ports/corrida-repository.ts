import type {
  CarroMontadoDTO,
  CarroNaCorrida,
  CarroNaLargada,
  DecisaoDaVolta,
  CorridaNoHistoricoDTO,
  EscolhaDeClima,
  InventarioDTO,
  PilotoNoRankingDTO,
} from '@drs/contracts';

export type TipoDeCorridaGuardada = 'ranking' | 'desafio';

/**
 * As decisões de uma corrida da sala ao vivo (versão 5): de todos os
 * jogadores, pelo índice do carro, e quem é o piloto desta linha.
 */
export interface DecisoesDaSala {
  piloto: number;
  porCarro: (DecisaoDaVolta | null)[][];
  /** O apelido dos donos dos carros de jogadores, pelo índice (null nos oficiais). */
  donos: (string | null)[];
}

/** A largada que fica guardada para o replay: o grid da classificação e as reações às luzes. */
export interface LargadaGuardada {
  /** A ordem do grid pelo índice do carro (null = grid sem classificação). */
  grid: number[] | null;
  /** A reação às luzes de cada jogador, pelo índice do carro (null = não apertou). */
  reacoes: Record<string, number | null>;
}

/** O que refaz a corrida: pista, semente e os carros como estavam na largada. */
export interface NovaCorrida {
  tipo: TipoDeCorridaGuardada;
  /**
   * 1 = simulação de uma vez (2 carros); 2 = corrida ao vivo, com grid cheio e
   * decisões; 3 = corrida ao vivo com os pilotos de verdade e o clima;
   * 4 = com incidentes; 5 = corrida da sala ao vivo (vários jogadores).
   */
  versao: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  /** O clima escolhido (versão 3). */
  clima?: EscolhaDeClima | null;
  circuito: string;
  semente: number;
  /** Voltas da corrida ao vivo (null nas antigas, que usam as da pista). */
  voltas: number | null;
  pilotoId: string;
  adversarioId: string | null;
  carros: (CarroNaCorrida | CarroNaLargada)[];
  /** O carro do adversário em `carros` (o de quem largou é sempre o 0). */
  rival: number | null;
  /** As decisões de quem largou, uma por volta (versões 2 a 4), ou as da sala (versão 5). */
  decisoes: (DecisaoDaVolta | null)[] | DecisoesDaSala | null;
  /** 0 = quem largou chegou na frente do adversário; 1 = o adversário. */
  vencedor: number;
  pontos: number | null;
  /** O grid da classificação e as reações às luzes (corridas de 13/12 em diante). */
  largada?: LargadaGuardada | null;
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
  /** Os links antigos guardavam o carro com o plano de pneus. */
  carro: CarroNaCorrida | CarroNaLargada;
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
