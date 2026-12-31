import type {
  ObjetivoDTO,
  GpDaCarreiraDTO,
  CarroMontadoDTO,
  CarroNaCorrida,
  CarroNaLargada,
  DecisaoDaVolta,
  CorridaNoHistoricoDTO,
  EscolhaDeClima,
  GaragemDoUsuarioDTO,
  InventarioDTO,
  PilotoNoRankingDTO,
  ContratoDTO,
  DivisaoDaCarreira,
  Promocao,
  RivalDTO,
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
  /** Os jogos novos que sobraram da classificação, pelo índice do carro. */
  jogos?: number[];
  /** O rival do dia: largar na frente dele vale um bônus. */
  rivalDoDia?: number;
  /** Os créditos desse bônus, combinados na largada. */
  bonusDoRival?: number;
  /** Largou com até 0,6 s para acertar (sem isto, a regra de antes de 29/12). */
  facil?: boolean;
}

/** O que refaz a corrida: pista, semente e os carros como estavam na largada. */
export interface NovaCorrida {
  tipo: TipoDeCorridaGuardada;
  /**
   * 1 = simulação de uma vez (2 carros); 2 = corrida ao vivo, com grid cheio e
   * decisões; 3 = corrida ao vivo com os pilotos de verdade e o clima;
   * 4 = com incidentes; 5 = corrida da sala ao vivo (vários jogadores);
   * 6/7 = boost que recarrega; 8/9 = bandeiras pelo regulamento; 10/11 =
   * regras da temporada (Duelo de DRS, bateria por volta, furo e acerto);
   * 12/13 = motor realista (bateria 2026, Overtake Mode, km/h real, ultrapassagem por setores).
   * 14/15 = asa ativa de 2026: sai o DRS, a asa abre sozinha na reta.
   * 16/17 = peças com custo: quebra pela confiabilidade mais forte, Overtake ajuda mais.
   * 18/19 = integridade das peças: 7 peças que gastam, têm defeito, se machucam e se consertam no box.
   * 20/21 = Overtake de 11 s, ligado na hora em que aperta.
   * 22/23 = Overtake pela distância na pista na linha (retardatário também conta).
   * 24/25 = motor em tempo real: passos de 0,1 s, ultrapassagem na hora em que abre, defesa.
   * 26/27 = erros com lugar e duração (zebra, travada, saída larga, rodada, muro) e disputa em etapas.
   * 28/29 = defesa automática: passar depende só da velocidade; carro sem ordens cai para o fundo.
   * 30/31 = chuva que para: a equipe avisa antes, a chuva pode parar e a pista seca aos poucos.
   * 32/33 = pit lane completo: a parada custa ~20 s e o furo vira uma volta lenta e uma parada.
   * 34/35 = combustível: tanque único para a corrida toda; o kart perde a bateria e o Overtake.
   * Os pares são da corrida sozinho; os ímpares a partir do 5, da sala.
   */
  versao:
    | 1
    | 2
    | 3
    | 4
    | 5
    | 6
    | 7
    | 8
    | 9
    | 10
    | 11
    | 12
    | 13
    | 14
    | 15
    | 16
    | 17
    | 18
    | 19
    | 20
    | 21
    | 22
    | 23
    | 24
    | 25
    | 26
    | 27
    | 28
    | 29
    | 30
    | 31
    | 32
    | 33
    | 34
    | 35;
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

/** Alguém com carro guardado, que pode ser o adversário. O carro sai da escalação dele. */
export interface Candidato {
  usuarioId: string;
  apelido: string;
  pontos: number;
  garagem: GaragemDoUsuarioDTO;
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

/** Uma tentativa do desafio da semana. */
export interface TentativaDaSemana {
  semana: string;
  usuarioId: string;
  posicao: number;
  /** Segundos atrás do vencedor da corrida (0 = venceu). */
  diferenca: number;
  carro: string;
}

export interface LinhaDaSemana {
  usuarioId: string;
  apelido: string;
  posicao: number;
  diferenca: number;
  carro: string;
}

/** Uma carreira: 6 GPs, o rival, os pontos de todos e o que já correu. */
export interface NovaCarreira {
  usuarioId: string;
  vaga: number;
  carro: string;
  semente: number;
  calendario: string[];
  rival: { id: string; nome: string; equipe: string };
  /** O carro travado da carreira (null nas carreiras antigas: vale o da vaga). */
  carroGuardado?: CarroMontadoDTO | null;
  /** A divisão da carreira (as antigas são da F1). */
  divisao?: DivisaoDaCarreira;
}

/** A jornada guardada: divisão liberada, contratos e o rival do mês. */
export interface JornadaGuardada {
  divisao: DivisaoDaCarreira;
  contratos: { ativos: ContratoDTO[]; dia: string | null; trocas: number; cumpridos: number };
  rival: RivalDTO | null;
}

/** O progresso de quem joga: XP, sequência de dias, missões do dia e créditos do dia. */
export interface ProgressoGuardado {
  xp: number;
  sequencia: number;
  ultimoDia: string | null;
  missoes: { dia?: string; feito?: Record<string, number>; cumpridas?: string[] };
  creditosDoDia: number;
}

export interface CarreiraGuardada extends NovaCarreira {
  id: string;
  gp: number;
  /** Pontos de cada um: "voce" e os ids dos pilotos oficiais. */
  pontos: Record<string, number>;
  /** Nome e equipe de quem já pontuou (para a tabela do campeonato). */
  nomes: Record<string, { nome: string; equipe: string }>;
  resultados: GpDaCarreiraDTO[];
  /** O objetivo do próximo GP, sorteado quando ele larga. */
  objetivo: ObjetivoDTO | null;
  terminada: boolean;
  posicaoFinal: number | null;
  divisao: DivisaoDaCarreira;
  promocao: Promocao;
  criadaEm: Date;
  terminadaEm: Date | null;
}

export interface CampeaoGuardado {
  apelido: string;
  carro: string;
  pontos: number;
  posicao: number;
  vitorias: number;
  terminadaEm: Date;
}

export interface CorridaRepository {
  guardarTentativa(tentativa: TentativaDaSemana): Promise<void>;
  /** As tentativas de um usuário numa semana. */
  tentativas(semana: string, usuarioId: string): Promise<TentativaDaSemana[]>;
  /** A melhor tentativa de cada um na semana, já em ordem. */
  rankingDaSemana(semana: string, limite: number): Promise<LinhaDaSemana[]>;
  /** Marca a semana como premiada; true só na primeira vez. */
  premiarSemana(semana: string): Promise<boolean>;
  /** A carreira em andamento (null se não há). */
  carreiraAtiva(usuarioId: string): Promise<CarreiraGuardada | null>;
  criarCarreira(carreira: NovaCarreira): Promise<CarreiraGuardada>;
  atualizarCarreira(carreira: CarreiraGuardada): Promise<void>;
  /** As carreiras terminadas, dos campeões para baixo. */
  campeoes(limite: number): Promise<CampeaoGuardado[]>;
  /** A jornada do piloto (null se ainda não tem). */
  jornada(usuarioId: string): Promise<JornadaGuardada | null>;
  guardarJornada(usuarioId: string, jornada: JornadaGuardada): Promise<void>;
  /** O rival do mês de quem tem esse apelido (para o perfil público). */
  rivalDoApelido(apelido: string): Promise<RivalDTO | null>;

  /** Guarda a corrida ao vivo em andamento do usuário (uma por vez). */
  guardarEmAndamento(usuarioId: string, id: string, dados: unknown): Promise<void>;
  emAndamento(usuarioId: string): Promise<{ id: string; dados: unknown } | null>;
  /** Apaga a corrida em andamento, se ainda for a `id`. */
  apagarEmAndamento(usuarioId: string, id: string): Promise<void>;
  progresso(usuarioId: string): Promise<ProgressoGuardado | null>;
  /** O XP de um perfil com email confirmado (0 para quem ainda não correu). */
  xpDoApelido(apelido: string): Promise<number>;
  guardarProgresso(usuarioId: string, progresso: ProgressoGuardado): Promise<void>;

  guardar(corrida: NovaCorrida): Promise<{ id: string; criadaEm: Date }>;
  buscar(id: string): Promise<CorridaGuardada | null>;
  /** Quem confirmou o email e tem carro, com pontos na faixa. */
  candidatos(filtro: FiltroDeCandidatos): Promise<Candidato[]>;
  /** Quem mais tem pontos, entre quem já correu valendo. */
  ranking(limite: number): Promise<PilotoNoRankingDTO[]>;
  /** Pontos e últimas corridas de um perfil (null se o apelido não existe). */
  perfil(apelido: string, limite: number): Promise<CorridasDoPerfil | null>;
  /** A garagem de um perfil com email confirmado (null se não há carro). */
  candidatoDoPerfil(apelido: string): Promise<Candidato | null>;
  /** Desafios entre `a` e `b`: vitórias de cada um e quantos desde `desde`. */
  dupla(a: string, b: string, desde: Date): Promise<DuplaDoDesafio>;
  criarDesafio(desafio: NovoDesafio): Promise<void>;
  buscarDesafio(codigo: string): Promise<DesafioGuardado | null>;
}
