import { randomBytes, randomUUID } from 'node:crypto';
import {
  comBonusDoVip,
  type CarroMontadoDTO,
  type CarroNaCorrida,
  type CarroNaLargada,
  type CarroNaTela,
  type CircuitoDaCorrida,
  type AcaoNaVolta,
  BONUS_DO_RIVAL_DO_DIA,
  Classificacao,
  type ResultadoDaSessao,
  type Composto,
  type DecisaoDaClassificacao,
  efeitoDaReacao,
  semAParada,
  duracaoMinimaDasPorcas,
  tempoParado,
  esperaDasLuzes,
  type PedidoDaCorridaAoVivo,
  type PedidoDaReacaoDTO,
  CorridaAoVivo,
  type CorridaAoVivoDTO,
  carroNaTela,
  carroParaCorrida,
  carrosOficiais,
  climasDaCorrida,
  bonusDoToken,
  CORRIDAS_PREMIADAS_POR_DIA,
  type Dificuldade,
  parteDaDificuldade,
  pilotoDe,
  pilotoDoJogador,
  pontosDoNivel,
  slotsDoNivel,
  trofeusDaCorrida,
  TROFEUS_POR_NIVEL,
  voltasLimpas,
  xpDasVoltasLimpas,
  xpDoResultado,
  circuitoDaCorrida,
  type DecisaoDaVolta,
  DESAFIOS_PREMIADOS_POR_DUPLA,
  type DesafioDTO,
  type EscolhaDeClima,
  diaDaCorrida,
  DIAS_DO_LINK_DE_DESAFIO,
  ESTRATEGIA_PADRAO,
  FAIXA_DE_NOTA,
  FAIXA_DE_PONTOS,
  type FimDaCorridaDTO,
  fichaComInventario,
  type InventarioDTO,
  type LargadaDTO,
  LIMITE_DE_CORRIDAS_POR_DIA,
  novaSemente,
  type PedidoDeDesafioDTO,
  type PedidoDeLargadaDTO,
  PLANOS_DE_PNEUS,
  paraLargada,
  pneuDoClima,
  pontosDepoisDaCorrida,
  avisoDoCarro,
  type Categoria,
  garagemVazia,
  pilotosDaLiga,
  quemCorre,
  sementeDoGridDoMes,
  categoriaNaPista,
  carroDoMontado,
  carroEscalado,
  carroPorId,
  divisaoDaCategoria,
  divisaoDosPontos,
  type ModoDaCorrida,
  type Rank,
  rankDosPontos,
  parteDoTamanho,
  premioDaCorrida,
  problemaNoInventario,
  refazerCorridaAoVivo,
  juntarDecisao,
  type MudancaDaVoltaDTO,
  refazerCorridaAoVivoV2,
  refazerCorridaDaSala,
  simularCorrida,
  voltasDaCorrida,
  TIPO_DO_MODO,
  type TipoDeCorrida,
  voltasDaCorridaAntiga,
  BONUS_DO_OBJETIVO,
  BONUS_DO_TITULO,
  type CampeaoDaCarreiraDTO,
  type CarreiraDoJogoDTO,
  compararTentativas,
  cumpriuObjetivo,
  desafioDaSemana,
  type DesafioDaSemanaDTO,
  fimDaSemana,
  GPS_DA_CARREIRA,
  calendarioDaCarreira,
  type GpNaTelaDTO,
  type ObjetivoDTO,
  objetivoDoGp,
  type PedidoDeCarreiraDTO,
  pontosDoGp,
  PREMIOS_DA_SEMANA,
  semanaAnterior,
  semanaDoDesafio,
  BONUS_DA_SEQUENCIA,
  conquistasDaCorrida,
  construtoresDoCampeonato,
  bauDaCorrida,
  contagemDaCorrida,
  contratosDoDia,
  type DiarioDTO,
  MISSOES,
  missoesDoDia,
  nivelDoXp,
  premioDaMissao,
  premioDoContrato,
  type ProgressoDTO,
  type RecompensasDaCorridaDTO,
  TETO_DE_CREDITOS_DAS_CONQUISTAS,
  type TipoDeConquista,
  valorDasConquistas,
  TENTATIVAS_DA_SEMANA,
  type VoltaDaCorrida,
  BONUS_DA_PROMOCAO,
  SEGUNDOS_POR_PONTO,
  bonusDaMaestria,
  comMaestria,
  DADOS_DAS_DIVISOES,
  type DivisaoDaCarreira,
  DIVISOES_DA_CARREIRA,
  gridDaDivisao,
  type JornadaDTO,
  type JornadaNaCorridaDTO,
  maestriaDaPeca,
  pecasComMaestria,
  POSICAO_DA_PROMOCAO,
  proximaDivisaoDaCarreira,
  type RivalDTO,
  temporadaDoRival,
  CIRCUITOS_DA_CORRIDA,
} from '@drs/contracts';
import { ErroDaGaragem } from '../garagem/erro-da-garagem.js';
import type { Loja } from '../garagem/loja.js';
import type {
  Candidato,
  CarreiraGuardada,
  CorridaGuardada,
  CorridaRepository,
  DecisoesDaSala,
  JornadaGuardada,
  LargadaGuardada,
  ProgressoGuardado,
} from '../ports/corrida-repository.js';
import type { GaragemRepository } from '../ports/garagem-repository.js';
import { GridDaCorrida } from './grid-da-corrida.js';
import {
  conferirContratos,
  jornadaNova,
  resultadoParaContrato,
  rivalNovo,
  somarDuelo,
  trocarContrato,
  trocasRestantes,
  virarMesDoRival,
} from './jornada.js';
import { SEM_PROGRESSO } from './progresso.js';

export interface Relogio {
  agora: () => Date;
  sortear: () => number;
}

const RELOGIO_DE_VERDADE: Relogio = { agora: () => new Date(), sortear: Math.random };

/** Sem pedir volta por este tempo, a corrida termina sozinha no piloto automático. */
export const MINUTOS_PARADA = 10;

/**
 * O carro com o piloto de quem joga: os pontos dos tokens no carro (o do Senna só
 * vale com chuva na corrida) e os atributos e habilidades já resolvidos.
 */
export function comOPiloto<C extends Pick<CarroNaCorrida, 'atributos'>>(
  carro: C,
  inventario: InventarioDTO | null,
  chove: boolean,
): C {
  if (!inventario) return carro;
  const piloto = pilotoDe(inventario);
  const bonus = bonusDoToken(piloto, chove);
  return {
    ...carro,
    atributos: comMaestria(carro.atributos, bonus) as C['atributos'],
    modificadores: pilotoDoJogador(piloto),
  };
}

/** Confere o carro antes da largada: peças compradas e base liberada. */
export function conferirCarroParaCorrer(carro: CarroMontadoDTO, inventario: InventarioDTO) {
  const problema = problemaNoInventario(carro, inventario);

  if (problema) {
    const codigos = {
      base: 'BASE_NAO_LIBERADA',
      peca: 'PECA_NAO_COMPRADA',
    } as const;

    throw new ErroDaGaragem(
      422,
      codigos[problema.tipo],
      `O carro "${carro.nome}" não pode correr assim: confira as peças e a base na garagem.`,
    );
  }
}

/** O carro de um link de desafio: os novos já vêm prontos; os antigos tinham um plano de pneus. */
export function largadaDoLink(carro: CarroNaCorrida | CarroNaLargada): CarroNaLargada {
  if ('pneu' in carro) {
    return carro;
  }

  return paraLargada(carro, PLANOS_DE_PNEUS[carro.estrategia.pneus][0], carro.estrategia.motor);
}

/** O grid e as reações guardados, no formato do pedido da corrida. */
function largadaDoReplay(largada: LargadaGuardada | null | undefined) {
  return {
    ...(largada?.grid ? { grid: largada.grid } : {}),
    ...(largada?.jogos ? { jogosGuardados: largada.jogos } : {}),
    ...(largada ? { luzes: { reacoes: largada.reacoes, facil: largada.facil } } : {}),
  };
}

/** Uma corrida acontecendo: fica na memória do servidor, com a semente em segredo. */
/** O motor das corridas novas, sozinho (ver NovaCorrida.versao). */
const VERSAO_SOZINHO = 34;

interface Sessao {
  id: string;
  /** O motor com que largou: a corrida pausada antes de uma atualização continua no dela. */
  versao: 28 | 30 | 32 | typeof VERSAO_SOZINHO;
  usuarioId: string;
  tipo: TipoDeCorrida;
  circuito: CircuitoDaCorrida;
  semente: number;
  clima: EscolhaDeClima;
  voltas: number;
  carros: CarroNaLargada[];
  /** A classificação (null no treino sem classificação). */
  classificacao: Classificacao | null;
  largada: LargadaGuardada;
  /** As luzes: quando apagaram (no relógio do servidor) e se a reação já chegou. */
  luzes: { pedidas: boolean; apagouEm: number | null; feita: boolean };
  tela: CarroNaTela[];
  corrida: CorridaAoVivo;
  /** O outro carro de usuário (valendo ou amigo), pelo índice. */
  rival: number | null;
  rivalId: string | null;
  rivalApelido: string | null;
  decisoes: (DecisaoDaVolta | null)[];
  /** Pit Pop: quando cada volta saiu daqui (relógio do servidor), para conferir a jogada. */
  entregues?: Map<number, number>;
  tocadaEm: number;
  fim: Promise<FimDaCorridaDTO> | null;
  /** No desafio da semana: a semana. */
  semana: string | null;
  /** Na carreira: a carreira, o objetivo do GP e o carro do rival. */
  carreira: {
    id: string;
    gp: number;
    objetivo: ObjetivoDTO;
    rival: number;
    /** GPs da temporada (7 com a corrida de promoção), a divisão e se é a promoção. */
    total?: number;
    divisao?: DivisaoDaCarreira;
    promocao?: boolean;
  } | null;
  /** A parte do prêmio pela dificuldade do treino (sem: tudo). */
  parte?: number | undefined;
}

/** O que fica guardado da corrida em andamento para ela voltar de onde parou. */
interface SessaoGuardada {
  id: string;
  /** As guardadas antes da chuva que para não têm: são da 28. */
  versao?: Sessao['versao'];
  tipo: TipoDeCorrida;
  circuito: string;
  semente: number;
  clima: EscolhaDeClima;
  voltas: number;
  carros: CarroNaLargada[];
  largada: LargadaGuardada;
  tela: CarroNaTela[];
  rival: number | null;
  rivalId: string | null;
  rivalApelido: string | null;
  decisoes: (DecisaoDaVolta | null)[];
  semana: string | null;
  carreira: Sessao['carreira'];
  parte?: number | undefined;
}

/** A categoria de quem guiou este veículo; os F1 da garagem não estão na lista de carros. */
function categoriaDoVeiculo(veiculo: string | undefined): Categoria {
  return carroPorId(`carro:${veiculo}`)?.categoria ?? 'F1';
}

/** O dia antes de `dia` (AAAA-MM-DD). */
function diaAnterior(dia: string) {
  return new Date(new Date(`${dia}T12:00:00.000Z`).getTime() - 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

/**
 * A pista da corrida de promoção: uma que não estava no calendário da
 * temporada (sempre a mesma para a mesma carreira).
 */
function pistaDaPromocao(carreira: Pick<CarreiraGuardada, 'calendario' | 'semente'>) {
  const fora = CIRCUITOS_DA_CORRIDA.filter((pista) => !carreira.calendario.includes(pista.id));
  const lista = fora.length > 0 ? fora : CIRCUITOS_DA_CORRIDA;
  return lista[carreira.semente % lista.length]?.id ?? 'interlagos';
}

/** Quantas linhas do ranking da semana aparecem. */
const TAMANHO_DO_RANKING_DA_SEMANA = 50;

/** O que a sala manda para fechar a corrida. */
export interface CorridaDaSalaParaFechar {
  circuito: string;
  semente: number;
  clima: EscolhaDeClima;
  voltas: number;
  carros: CarroNaLargada[];
  /** Os jogadores e o índice do carro de cada um. */
  jogadores: { usuarioId: string; apelido: string; indice: number }[];
  porCarro: (DecisaoDaVolta | null)[][];
  chegada: number[];
  /** Todas as voltas, para o XP e os troféus de cada jogador. */
  historico: readonly VoltaDaCorrida[];
  /** O grid da classificação e as reações às luzes. */
  largada: LargadaGuardada;
}

/** As corridas da garagem: ao vivo, volta a volta, contra o grid oficial e outros usuários. */
export class Corridas {
  private readonly sessoes = new Map<string, Sessao>();

  constructor(
    protected readonly garagens: GaragemRepository,
    protected readonly loja: Loja,
    protected readonly guardadas: CorridaRepository | null = null,
    protected readonly relogio: Relogio = RELOGIO_DE_VERDADE,
    protected readonly grid: GridDaCorrida = new GridDaCorrida(null),
    /** Quanto as luzes ficam acesas antes de apagar, em ms (fixo nos testes). */
    protected readonly tempoDasLuzes: (sortear: () => number) => number = esperaDasLuzes,
    /** O segredo de onde sai a corrida da semana (ninguém sabe a semente antes). */
    protected readonly segredo = 'drs-semana',
  ) {}

  /** O pedido do motor com o grid e as reações que a sessão já tem. */
  private pedidoDa(sessao: Sessao): PedidoDaCorridaAoVivo {
    return {
      semente: sessao.semente,
      circuito: sessao.circuito,
      voltas: sessao.voltas,
      carros: sessao.carros,
      clima: sessao.clima,
      grid: sessao.largada.grid ?? undefined,
      jogosGuardados: sessao.largada.jogos,
      luzes: { reacoes: sessao.largada.reacoes, facil: sessao.largada.facil },
      jogadores: [0],
      chuvaQuePara: sessao.versao >= 30,
      pitCompleto: sessao.versao >= 32,
      combustivel: sessao.versao >= 34,
    };
  }

  protected circuito(id: string) {
    const circuito = circuitoDaCorrida(id);

    if (!circuito) {
      throw new ErroDaGaragem(404, 'CIRCUITO_DESCONHECIDO', 'Essa pista não existe.');
    }

    return circuito;
  }

  /**
   * O rank da pessoa. É um só: quem subiu pela carreira ganha os pontos da liga,
   * e quem chegou nos pontos abre a divisão da carreira.
   */
  private async rankDe(usuarioId: string): Promise<Rank> {
    const jornada = await this.guardadas?.jornada(usuarioId);
    const pontos = jornada
      ? await this.loja.acompanharACarreira(usuarioId, jornada.divisao)
      : (await this.loja.carteira(usuarioId)).pontos;
    const { id: divisao } = divisaoDosPontos(pontos);
    if (this.guardadas && divisao !== DIVISOES_DA_CARREIRA[0]) {
      await this.liberarDivisao(usuarioId, divisao);
    }
    return rankDosPontos(pontos);
  }

  /**
   * O carro da vaga, conferido e pronto para correr, com o inventário do dono.
   * Carro de rank mais alto não corre. Numa corrida de outra liga (ou contra um
   * carro de outra `categoria`), quem corre é o escalado dela.
   */
  protected async carroDaVaga(
    usuarioId: string,
    vaga: number,
    modo: ModoDaCorrida = 'treino',
    { divisao, categoria }: { divisao?: DivisaoDaCarreira; categoria?: Categoria } = {},
  ) {
    // Sem carro guardado, corre o da liga (quemCorre).
    const garagem = (await this.garagens.buscar(usuarioId)) ?? garagemVazia();

    const [{ inventario, pontos }, livre] = await Promise.all([
      this.loja.carteira(usuarioId),
      this.loja.emGodMode(usuarioId),
    ]);
    const rank = rankDosPontos(pontos);
    const { pronto } = this.loja;
    const escolha = quemCorre(garagem, vaga, rank, modo, {
      ...(divisao ? { divisao } : {}),
      ...(categoria ? { categoria } : {}),
      inventario,
      livre,
      pronto,
    });
    if (!escolha.carro) {
      throw new ErroDaGaragem(409, 'RANK_BAIXO', avisoDoCarro(escolha.situacao));
    }
    const { carro } = escolha;
    // No god mode o carro corre como está, sem olhar o nível.
    if (!livre) conferirCarroParaCorrer(carro, inventario);

    return { carro, inventario };
  }

  /** Recusa quem já correu demais hoje. */
  protected async conferirLimite(usuarioId: string) {
    const { dia, corridasHoje } = await this.loja.carteira(usuarioId);

    if (dia === diaDaCorrida(this.relogio.agora()) && corridasHoje >= LIMITE_DE_CORRIDAS_POR_DIA) {
      throw new ErroDaGaragem(429, 'LIMITE_DO_DIA', 'Você já correu bastante hoje. Volte amanhã.');
    }
  }

  protected repositorio() {
    if (!this.guardadas) {
      throw new ErroDaGaragem(404, 'SEM_CORRIDAS', 'As corridas entre usuários estão desligadas.');
    }

    return this.guardadas;
  }

  /**
   * O carro com que outra pessoa corre nesta categoria: o escalado dela, nunca o
   * exposto por ser exposto. Null se ela não tem um que caiba nas regras.
   */
  private carroDoOutro({ garagem, pontos, inventario }: Candidato, categoria: Categoria) {
    const carro = carroEscalado(garagem, rankDosPontos(pontos), {
      liga: categoria,
      pronto: this.loja.pronto,
    });
    if (!carro) return null;
    // O carro da liga vem de graça: ele pode ainda não estar na coleção guardada.
    const gratis = carroDoMontado(carro)?.origem === 'liga';
    return carro.godMode || gratis || !inventario || !problemaNoInventario(carro, inventario)
      ? carro
      : null;
  }

  /** Os pilotos do grid na categoria: os da F1 de verdade ou os da liga de base. */
  oficiaisDaPista(
    divisao: DivisaoDaCarreira,
    circuito: CircuitoDaCorrida,
    semente: number,
    clima: Parameters<typeof carrosOficiais>[3],
    jaNaPista: number,
    sementeDoGrid = this.gridDoMes(),
    dificuldade?: Dificuldade,
  ): { carro: CarroNaLargada; tela: CarroNaTela }[] {
    return pilotosDaLiga(
      { divisao, grid: this.grid.atual(), sementeDoGrid, dificuldade },
      { circuito, semente, clima, jaNaPista },
      this.loja.pronto,
    );
  }

  /**
   * Sorteia o adversário entre quem tem pontos e nota parecidos. Se não houver,
   * abre a faixa aos poucos. Só entra quem corre com a mesma categoria.
   */
  private async sortearAdversario(
    usuarioId: string,
    pontos: number,
    nota: number,
    categoria: Categoria,
  ) {
    const repositorio = this.repositorio();
    const faixas = [
      { pontos: FAIXA_DE_PONTOS, nota: FAIXA_DE_NOTA },
      { pontos: FAIXA_DE_PONTOS * 3, nota: FAIXA_DE_NOTA * 2 },
      { pontos: Number.MAX_SAFE_INTEGER, nota: Number.POSITIVE_INFINITY },
    ];

    for (const faixa of faixas) {
      const candidatos = await repositorio.candidatos({
        excluir: usuarioId,
        pontosMinimos: Math.max(0, pontos - faixa.pontos),
        pontosMaximos: pontos + faixa.pontos,
        limite: 50,
      });
      const parecidos = candidatos.flatMap((candidato) => {
        const naPista = categoriaNaPista(rankDosPontos(candidato.pontos), this.loja.pronto);
        const carro = naPista === categoria ? this.carroDoOutro(candidato, categoria) : null;
        const ficha = carro && fichaComInventario(carro, candidato.inventario);
        return ficha && Math.abs(ficha.nota - nota) <= faixa.nota ? [{ ...candidato, carro }] : [];
      });

      if (parecidos.length > 0) {
        return parecidos[Math.floor(this.relogio.sortear() * parecidos.length)] ?? null;
      }
    }

    return null;
  }

  /** O carro com que o amigo corre nesta categoria. */
  private async carroDoAmigo(
    usuarioId: string,
    apelido: string | undefined,
    categoria: Categoria = 'F1',
  ) {
    const amigo = apelido
      ? await this.repositorio().candidatoDoPerfil(apelido.replace(/^@/, ''))
      : null;

    if (amigo?.usuarioId === usuarioId) {
      throw new ErroDaGaragem(
        409,
        'DESAFIO_PROPRIO',
        'Você não pode desafiar o seu próprio carro.',
      );
    }

    const montado = amigo && this.carroDoOutro(amigo, categoria);
    const carro =
      montado && carroParaCorrida(amigo.usuarioId, montado, amigo.inventario, ESTRATEGIA_PADRAO);

    if (!amigo || !carro) {
      throw new ErroDaGaragem(
        404,
        'SEM_CARRO_EXPOSTO',
        'Esse perfil ainda não tem um carro para correr contra o seu.',
      );
    }

    const { inventario } = amigo;
    return { usuarioId: amigo.usuarioId, apelido: amigo.apelido, carro, inventario };
  }

  /** O começo do dia das corridas (meia-noite em Brasília). */
  private comecoDoDia() {
    return new Date(`${diaDaCorrida(this.relogio.agora())}T03:00:00.000Z`);
  }

  /** Termina no piloto automático as corridas paradas há muito tempo. */
  async varrer() {
    const limite = this.relogio.agora().getTime() - MINUTOS_PARADA * 60 * 1000;

    for (const sessao of [...this.sessoes.values()]) {
      if (sessao.tocadaEm < limite && !sessao.fim) {
        // Com o banco, a corrida fica guardada e volta de onde parou quando a
        // pessoa voltar; só sai da memória. Sem ele, termina no automático.
        if (this.guardadas && sessao.decisoes.length > 0) {
          await this.guardarAndamento(sessao).catch(() => undefined);
          this.sessoes.delete(sessao.id);
          continue;
        }
        this.fecharClassificacao(sessao);
        sessao.corrida.terminar();
        await this.finalizar(sessao).catch(() => undefined);
      }
    }
  }

  /** Larga uma corrida ao vivo: o seu carro, os 22 pilotos oficiais e, se houver, outro usuário. */
  async largar(usuarioId: string, pedido: PedidoDeLargadaDTO): Promise<LargadaDTO> {
    await this.varrer();
    if (pedido.modo !== 'treino') await this.rankDe(usuarioId);

    // Uma corrida por vez: a anterior (na memória ou guardada) termina no piloto automático.
    await this.restaurar(usuarioId);
    for (const sessao of this.sessoes.values()) {
      if (sessao.usuarioId === usuarioId && !sessao.fim) {
        this.fecharClassificacao(sessao);
        sessao.corrida.terminar();
        await this.finalizar(sessao);
      }
    }

    const tipo = TIPO_DO_MODO[pedido.modo];
    let circuito = this.circuito(
      pedido.modo === 'semana' || pedido.modo === 'carreira' ? 'interlagos' : pedido.circuito,
    );
    let semana: ReturnType<typeof desafioDaSemana> | null = null;
    let carreira: CarreiraGuardada | null = null;
    let vaga = pedido.vaga;

    if (pedido.modo === 'semana') {
      semana = desafioDaSemana(semanaDoDesafio(this.relogio.agora()), this.segredo);
      const feitas = await this.repositorio().tentativas(semana.semana, usuarioId);
      // O god mode corre de novo para testar (essas corridas não entram no ranking).
      if (feitas.length >= TENTATIVAS_DA_SEMANA && !(await this.loja.emGodMode(usuarioId))) {
        throw new ErroDaGaragem(
          409,
          'SEM_TENTATIVAS',
          'Você já usou as 3 tentativas desta semana. Volte na segunda-feira.',
        );
      }
      circuito = this.circuito(semana.circuito);
    }

    if (pedido.modo === 'carreira') {
      carreira = await this.repositorio().carreiraAtiva(usuarioId);
      const pista = carreira?.calendario[carreira.gp];
      if (!carreira || !pista) {
        throw new ErroDaGaragem(404, 'SEM_CARREIRA', 'Comece uma carreira antes de largar.');
      }
      circuito = this.circuito(pista);
      vaga = carreira.vaga;
    }
    let rival: { usuarioId: string; apelido: string | null; carro: CarroNaLargada } | null = null;
    let inventarioDoRival: InventarioDTO | null = null;

    if (pedido.modo === 'link') {
      const desafio = await this.desafioValido(pedido.codigo ?? '');
      const pista = desafio && circuitoDaCorrida(desafio.circuito);
      if (!desafio || !pista) {
        throw new ErroDaGaragem(
          404,
          'DESAFIO_EXPIRADO',
          'Esse link de desafio não existe ou já expirou.',
        );
      }
      if (desafio.criadorId === usuarioId) {
        throw new ErroDaGaragem(
          409,
          'DESAFIO_PROPRIO',
          'Mande o link para um amigo: você não pode aceitar o seu próprio desafio.',
        );
      }
      circuito = pista;
      rival = {
        usuarioId: desafio.criadorId,
        apelido: desafio.criador,
        carro: largadaDoLink(desafio.carro),
      };
    }

    // Na carreira corre sempre o carro travado quando ela começou.
    const { carro, inventario } = carreira?.carroGuardado
      ? {
          carro: carreira.carroGuardado,
          inventario: (await this.loja.carteira(usuarioId)).inventario,
        }
      : await this.carroDaVaga(usuarioId, vaga, pedido.modo, {
          ...(carreira ? { divisao: carreira.divisao } : {}),
          // No link, o carro do amigo já está escolhido: o seu acompanha.
          ...(rival ? { categoria: categoriaDoVeiculo(rival.carro.veiculo) } : {}),
        });
    const categoria = carroDoMontado(carro)?.categoria ?? 'F1';
    if (pedido.modo === 'amigo') {
      const amigo = await this.carroDoAmigo(usuarioId, pedido.apelido, categoria);
      rival = {
        usuarioId: amigo.usuarioId,
        apelido: amigo.apelido,
        carro: paraLargada(amigo.carro, 'medio', 'normal'),
      };
      inventarioDoRival = amigo.inventario;
    }
    await this.conferirLimite(usuarioId);
    const semMaestria = carroParaCorrida(usuarioId, carro, inventario, ESTRATEGIA_PADRAO);
    if (!semMaestria) {
      throw new ErroDaGaragem(422, 'BASE_NAO_LIBERADA', 'A base desse carro não existe.');
    }
    // A maestria das peças soma no atributo forte de cada uma (o dobro na pista que combina).
    const semToken = this.comAMaestria(semMaestria, inventario, circuito);

    if (pedido.modo === 'valendo') {
      const { pontos } = await this.loja.carteira(usuarioId);
      const nota = fichaComInventario(carro, inventario)?.nota ?? 0;
      const sorteado = await this.sortearAdversario(usuarioId, pontos, nota, categoria);
      const doSorteado =
        sorteado &&
        carroParaCorrida(
          sorteado.usuarioId,
          sorteado.carro,
          sorteado.inventario,
          ESTRATEGIA_PADRAO,
        );
      const carroDele =
        sorteado && doSorteado && this.comAMaestria(doSorteado, sorteado.inventario, circuito);
      // Sem ninguém na liga, o adversário sai do grid (mais abaixo).
      if (sorteado && carroDele) {
        inventarioDoRival = sorteado.inventario;
        rival = {
          usuarioId: sorteado.usuarioId,
          apelido: sorteado.apelido,
          carro: paraLargada(carroDele, 'medio', 'normal'),
        };
      }
    }

    const semente = semana?.semente ?? novaSemente(this.relogio.sortear);
    const voltas =
      semana?.voltas ?? voltasDaCorrida(circuito.id, carreira ? 'normal' : pedido.tamanho);
    const clima = semana?.clima ?? (carreira ? 'pista' : (pedido.clima ?? 'pista'));
    const climas = climasDaCorrida(semente, circuito, voltas, clima);
    const climaDaLargada = climas[0] ?? 'seco';
    const chove = climas.some((daVolta) => daVolta !== 'seco');
    const meu = comOPiloto(semToken, inventario, chove);

    const carros: CarroNaLargada[] = [
      {
        ...paraLargada(meu, pedido.pneu, pedido.motor),
        ...(pedido.acerto ? { acerto: pedido.acerto } : {}),
      },
    ];
    const tela: CarroNaTela[] = [carroNaTela(carros[0] as CarroNaLargada, null)];

    if (rival) {
      // O adversário larga com o pneu certo para o clima da largada.
      const certo = pneuDoClima(climaDaLargada);
      if (certo) rival.carro = { ...rival.carro, pneu: certo };
      rival.carro = comOPiloto(rival.carro, inventarioDoRival, chove);
      carros.push(rival.carro);
      tela.push(carroNaTela(rival.carro, rival.apelido));
    }

    // Na carreira, o grid é o da divisão; nas outras corridas, ele acompanha o carro.
    const divisao = carreira?.divisao ?? divisaoDaCategoria(categoria);
    // Só o treino deixa escolher a força dos rivais.
    const dificuldade = pedido.modo === 'treino' ? pedido.dificuldade : undefined;
    for (const oficial of this.oficiaisDaPista(
      divisao,
      circuito,
      semente,
      climaDaLargada,
      carros.length,
      carreira?.semente,
      dificuldade,
    )) {
      carros.push(oficial.carro);
      tela.push(oficial.tela);
    }
    const adversario = rival
      ? 1
      : pedido.modo === 'valendo'
        ? this.maisParecido(carros, semente, circuito)
        : null;

    const gp = carreira
      ? {
          ...this.gpDaCarreira(carreira, carros, semente, circuito),
          total: carreira.calendario.length,
          divisao: carreira.divisao,
          ...(carreira.promocao === 'pendente' ? { promocao: true } : {}),
        }
      : null;

    const id = randomUUID();
    // Só o treino pode largar sem classificação.
    const classificar = pedido.modo === 'treino' ? pedido.classificacao !== false : true;
    const sessao: Sessao = {
      id,
      versao: VERSAO_SOZINHO,
      usuarioId,
      tipo,
      circuito,
      semente,
      clima,
      voltas,
      carros,
      classificacao: null,
      // Quem joga começa sem reação (largada média); os outros reagem pela sorte.
      largada: { grid: null, reacoes: { 0: null }, facil: true },
      luzes: { pedidas: false, apagouEm: null, feita: false },
      tela,
      corrida: null as unknown as CorridaAoVivo,
      rival: adversario,
      rivalId: rival?.usuarioId ?? null,
      rivalApelido: rival?.apelido ?? null,
      decisoes: [],
      tocadaEm: this.relogio.agora().getTime(),
      fim: null,
      semana: semana?.semana ?? null,
      carreira: carreira && gp ? { id: carreira.id, ...gp } : null,
      parte: parteDaDificuldade(dificuldade, divisao),
    };
    if (classificar) {
      sessao.classificacao = new Classificacao(this.pedidoDa(sessao));
      const rivalDoDia = sessao.carreira?.rival ?? adversario ?? sessao.classificacao.rivalDe(0);
      if (rivalDoDia !== null) sessao.largada.rivalDoDia = rivalDoDia;
      sessao.largada.bonusDoRival = await this.bonusDoRival(sessao);
    }
    sessao.corrida = new CorridaAoVivo(this.pedidoDa(sessao));
    const largada = sessao.corrida.largada();
    this.sessoes.set(id, sessao);

    return {
      id,
      circuito: circuito.id,
      voltas,
      tempoDaVolta: circuito.tempoDaVolta,
      pitCompleto: sessao.corrida.pitCompleto,
      clima,
      carros: tela,
      voce: 0,
      rival: adversario,
      voltasDaCorrida: [largada],
      preparacao: { classificacao: classificar, luzes: true },
      ...(classificar ? { previa: this.previaDa(sessao) } : {}),
      ...(gp ? { carreira: gp satisfies GpNaTelaDTO } : {}),
    };
  }

  /** O carro com o bônus da maestria das peças nesta pista (as voltas vêm da Oficina). */
  private comAMaestria(
    carro: CarroNaCorrida,
    inventario: InventarioDTO | null | undefined,
    circuito: CircuitoDaCorrida,
  ): CarroNaCorrida {
    const voltas = inventario?.oficina?.maestria ?? {};
    if (!carro.montagem || Object.keys(voltas).length === 0) return carro;
    const bonus = bonusDaMaestria(carro.montagem, voltas, circuito);
    if (Object.keys(bonus).length === 0) return carro;
    return {
      ...carro,
      atributos: comMaestria(carro.atributos, bonus) as CarroNaCorrida['atributos'],
    };
  }

  /** O carro do grid com o ritmo mais perto do seu (o de índice 0). */
  private maisParecido(carros: CarroNaLargada[], semente: number, circuito: CircuitoDaCorrida) {
    const motor = new CorridaAoVivo({ semente, circuito, voltas: 12, carros });
    const meu = motor.ritmoNaLargada(0);
    return (
      carros
        .map((_, indice) => ({ indice, distancia: Math.abs(motor.ritmoNaLargada(indice) - meu) }))
        .filter(({ indice }) => indice > 0)
        .sort((a, b) => a.distancia - b.distancia)[0]?.indice ?? null
    );
  }

  /**
   * O GP da carreira: o carro do rival na corrida e o objetivo do chefe de
   * equipe, pelo nível do carro (a posição esperada pelo ritmo nesta pista).
   */
  private gpDaCarreira(
    carreira: CarreiraGuardada,
    carros: CarroNaLargada[],
    semente: number,
    circuito: CircuitoDaCorrida,
  ) {
    const indiceDoRival = carros.findIndex((carro) => carro.id === `oficial:${carreira.rival.id}`);
    const motor = new CorridaAoVivo({ semente, circuito, voltas: 12, carros });
    const ritmos = carros.map((_, indice) => motor.ritmoNaLargada(indice));
    const meu = ritmos[0] ?? 0;
    const esperada = 1 + ritmos.filter((ritmo) => ritmo > meu).length;
    const rival =
      indiceDoRival > 0
        ? indiceDoRival
        : (ritmos
            .map((ritmo, indice) => ({ indice, distancia: Math.abs(ritmo - meu) }))
            .filter(({ indice }) => indice > 0)
            .sort((a, b) => a.distancia - b.distancia)[0]?.indice ?? 1);
    return {
      gp: carreira.gp,
      objetivo: objetivoDoGp(carreira.semente, carreira.gp, esperada),
      rival,
    };
  }

  /**
   * Corre a próxima sessão da classificação com a sua escolha (null: a equipe
   * decide). Depois do Q3, o grid muda e a largada volta nova.
   */
  async classificar(usuarioId: string, id: string, decisao: DecisaoDaClassificacao | null) {
    const sessao = await this.sessao(usuarioId, id);
    const classificacao = sessao.classificacao;

    if (!classificacao || classificacao.terminou || sessao.decisoes.length > 0) {
      throw new ErroDaGaragem(
        409,
        'CLASSIFICACAO_ENCERRADA',
        'A classificação desta corrida já acabou.',
      );
    }

    const resultado = classificacao.proximaSessao(decisao ? new Map([[0, decisao]]) : new Map());
    return this.respostaDaChance(sessao, classificacao, resultado);
  }

  /** A bateria e a freada da sua volta: o tempo (e o grid, na última chance) muda. */
  async agirNaVolta(usuarioId: string, id: string, acao: AcaoNaVolta) {
    const sessao = await this.sessao(usuarioId, id);
    const { classificacao } = sessao;
    // Depois que as luzes acendem, o grid não muda mais.
    const aberta = !sessao.luzes.pedidas && sessao.decisoes.length === 0;
    const resultado = aberta ? classificacao?.agir(0, acao) : null;

    if (!classificacao || !resultado) {
      throw new ErroDaGaragem(409, 'VOLTA_ENCERRADA', 'Essa volta da classificação já acabou.');
    }
    return this.respostaDaChance(sessao, classificacao, resultado);
  }

  private respostaDaChance(
    sessao: Sessao,
    classificacao: Classificacao,
    resultado: ResultadoDaSessao,
  ) {
    let largada = null;
    if (classificacao.terminou) {
      this.gridDaClassificacao(sessao, classificacao);
      sessao.corrida = new CorridaAoVivo(this.pedidoDa(sessao));
      largada = sessao.corrida.largada();
    }
    return { sessao: resultado, previa: this.previaDa(sessao), largada };
  }

  private gridDaClassificacao(sessao: Sessao, classificacao: Classificacao) {
    sessao.largada.grid = classificacao.grid();
    sessao.largada.jogos = classificacao.jogosGuardados();
  }

  private previaDa(sessao: Sessao) {
    const rival = sessao.largada.rivalDoDia ?? null;
    return (
      sessao.classificacao?.previa(0, { rival, bonus: sessao.largada.bonusDoRival ?? 0 }) ?? null
    );
  }

  /** O bônus acompanha o tamanho da corrida; contra amigo ou depois do limite do dia, só a honra. */
  private async bonusDoRival({ tipo, usuarioId, voltas, circuito, parte }: Sessao) {
    if (tipo === 'desafio') return 0;
    const { dia, corridasHoje } = await this.loja.carteira(usuarioId);
    if (dia === diaDaCorrida(this.relogio.agora()) && corridasHoje >= CORRIDAS_PREMIADAS_POR_DIA)
      return 0;
    const cheio = parteDoTamanho(voltas, voltasDaCorrida(circuito.id, 'normal')) * (parte ?? 1);
    return Math.max(1, Math.round(BONUS_DO_RIVAL_DO_DIA * Math.min(1, cheio)));
  }

  /** Largou na frente do rival do dia? */
  private venceuORivalDoDia({ largada: { grid, rivalDoDia } }: Sessao) {
    return Boolean(grid && rivalDoDia !== undefined && grid.indexOf(0) < grid.indexOf(rivalDoDia));
  }

  /** A classificação que ficou pela metade termina no automático (o grid muda). */
  private fecharClassificacao(sessao: Sessao) {
    const classificacao = sessao.classificacao;
    if (!classificacao || classificacao.terminou) return;
    this.gridDaClassificacao(sessao, classificacao);
    if (sessao.decisoes.length === 0) sessao.corrida = new CorridaAoVivo(this.pedidoDa(sessao));
  }

  /**
   * Acende as luzes: a resposta só sai quando elas apagam, num tempo sorteado
   * aqui (a tela não sabe antes). A reação é medida a partir daí.
   */
  async acenderAsLuzes(usuarioId: string, id: string) {
    const sessao = await this.sessao(usuarioId, id);

    if (sessao.decisoes.length > 0 || sessao.luzes.pedidas) {
      throw new ErroDaGaragem(409, 'LARGADA_JA_FOI', 'As luzes desta largada já apagaram.');
    }
    if (sessao.classificacao && !sessao.classificacao.terminou) {
      throw new ErroDaGaragem(
        409,
        'FALTA_A_CLASSIFICACAO',
        'Termine a classificação antes da largada.',
      );
    }

    sessao.luzes.pedidas = true;
    await new Promise((resolver) => {
      setTimeout(resolver, this.tempoDasLuzes(this.relogio.sortear)).unref?.();
    });
    if (!sessao.luzes.feita) sessao.luzes.apagouEm = this.relogio.agora().getTime();
    return { apagou: true as const };
  }

  /**
   * A sua reação às luzes. Apertar antes de apagar (ou abaixo de 0,1 s) é
   * largada queimada. A reação nunca vale menos do que o tempo que o servidor
   * viu passar desde que as luzes apagaram.
   */
  async reagir(usuarioId: string, id: string, pedido: PedidoDaReacaoDTO) {
    const sessao = await this.sessao(usuarioId, id);

    if (sessao.decisoes.length > 0) {
      throw new ErroDaGaragem(409, 'LARGADA_JA_FOI', 'As luzes desta largada já apagaram.');
    }

    if (!sessao.luzes.feita && sessao.classificacao && !sessao.classificacao.terminou) {
      throw new ErroDaGaragem(
        409,
        'FALTA_A_CLASSIFICACAO',
        'Termine a classificação antes da largada.',
      );
    }

    if (!sessao.luzes.feita) {
      const { apagouEm } = sessao.luzes;
      let reacao: number | null;
      if (pedido.queimou || (apagouEm === null && pedido.reacao !== null)) {
        reacao = -1;
      } else if (pedido.reacao === null || apagouEm === null) {
        reacao = null;
      } else {
        const passou = (this.relogio.agora().getTime() - apagouEm) / 1000;
        // A tela mede melhor (sem a ida e volta da rede), mas não pode se afastar
        // muito do que o servidor viu passar.
        const medida = Math.max(passou - 0.5, Math.min(pedido.reacao, passou + 0.05));
        reacao = Math.round(medida * 1000) / 1000;
      }
      sessao.largada.reacoes = { ...sessao.largada.reacoes, 0: reacao };
      sessao.luzes.feita = true;
      sessao.corrida = new CorridaAoVivo(this.pedidoDa(sessao));
      sessao.corrida.largada();
    }

    const reacao = sessao.largada.reacoes[0] ?? null;
    const efeito = efeitoDaReacao(reacao, sessao.largada.facil ?? false);
    return { reacao: reacao !== null && reacao < 0 ? null : reacao, ...efeito };
  }

  private async sessao(usuarioId: string, id: string) {
    const sessao = this.sessoes.get(id) ?? (await this.restaurar(usuarioId, id));

    if (!sessao || sessao.usuarioId !== usuarioId) {
      throw new ErroDaGaragem(
        404,
        'CORRIDA_ENCERRADA',
        'Essa corrida já terminou ou não existe mais. Largue de novo.',
      );
    }

    sessao.tocadaEm = this.relogio.agora().getTime();
    return sessao;
  }

  /** Guarda a corrida em andamento (sem banco, não guarda: ela vive só na memória). */
  private async guardarAndamento(sessao: Sessao) {
    if (!this.guardadas || sessao.fim) return;
    const dados: SessaoGuardada = {
      id: sessao.id,
      versao: sessao.versao,
      tipo: sessao.tipo,
      circuito: sessao.circuito.id,
      semente: sessao.semente,
      clima: sessao.clima,
      voltas: sessao.voltas,
      carros: sessao.carros,
      largada: sessao.largada,
      tela: sessao.tela,
      rival: sessao.rival,
      rivalId: sessao.rivalId,
      rivalApelido: sessao.rivalApelido,
      decisoes: sessao.decisoes,
      semana: sessao.semana,
      carreira: sessao.carreira,
      parte: sessao.parte,
    };
    await this.guardadas.guardarEmAndamento(sessao.usuarioId, sessao.id, dados);
  }

  /**
   * Traz de volta a corrida guardada do usuário (depois de um F5, de sair ou
   * de o servidor reiniciar): refaz pela semente e pelas decisões até a volta
   * em que estava. Com `id`, só se for essa corrida.
   */
  private async restaurar(usuarioId: string, id?: string) {
    if (!this.guardadas) return undefined;
    const guardada = await this.guardadas.emAndamento(usuarioId);
    if (!guardada || (id && guardada.id !== id) || this.sessoes.has(guardada.id)) {
      return id ? this.sessoes.get(id) : undefined;
    }
    const dados = guardada.dados as SessaoGuardada;
    const circuito = circuitoDaCorrida(dados.circuito);
    if (!circuito) return undefined;
    const sessao: Sessao = {
      ...dados,
      versao: dados.versao ?? 28,
      usuarioId,
      circuito,
      classificacao: null,
      luzes: { pedidas: true, apagouEm: null, feita: true },
      corrida: null as unknown as CorridaAoVivo,
      tocadaEm: this.relogio.agora().getTime(),
      fim: null,
    };
    sessao.corrida = refazerCorridaAoVivo(
      this.pedidoDa(sessao),
      0,
      sessao.decisoes,
      sessao.decisoes.length,
    );
    this.sessoes.set(sessao.id, sessao);
    return sessao;
  }

  /**
   * A corrida que a pessoa deixou no meio (null se não há): tudo para a tela
   * continuar da volta em que estava, sem classificação nem luzes.
   */
  async retomar(usuarioId: string): Promise<LargadaDTO | null> {
    await this.restaurar(usuarioId);
    const sessao = [...this.sessoes.values()].find(
      (item) => item.usuarioId === usuarioId && !item.fim && !item.corrida.terminou,
    );
    if (!sessao) return null;
    sessao.tocadaEm = this.relogio.agora().getTime();
    // A classificação e as luzes que ficaram pela metade terminam no automático.
    this.fecharClassificacao(sessao);
    if (!sessao.luzes.feita) {
      sessao.luzes.feita = true;
      sessao.corrida = new CorridaAoVivo(this.pedidoDa(sessao));
      sessao.corrida.largada();
    }
    const gp = sessao.carreira;
    return {
      id: sessao.id,
      tipo: sessao.tipo,
      circuito: sessao.circuito.id,
      voltas: sessao.voltas,
      tempoDaVolta: sessao.circuito.tempoDaVolta,
      pitCompleto: sessao.corrida.pitCompleto,
      clima: sessao.clima,
      carros: sessao.tela,
      voce: 0,
      rival: sessao.rival,
      voltasDaCorrida: [...sessao.corrida.historico],
      ...(gp
        ? {
            carreira: {
              gp: gp.gp,
              objetivo: gp.objetivo,
              rival: gp.rival,
              total: gp.total ?? GPS_DA_CARREIRA,
              ...(gp.divisao ? { divisao: gp.divisao } : {}),
              ...(gp.promocao ? { promocao: true } : {}),
            } satisfies GpNaTelaDTO,
          }
        : {}),
    };
  }

  /** Anda uma volta com a sua decisão. Na última, devolve também o resultado. */
  async volta(usuarioId: string, id: string, decisao: DecisaoDaVolta) {
    const sessao = await this.sessao(usuarioId, id);

    if (sessao.corrida.terminou) {
      return {
        volta: sessao.corrida.historico.at(-1) ?? sessao.corrida.largada(),
        fim: await this.finalizar(sessao),
      };
    }

    if (sessao.classificacao && !sessao.classificacao.terminou) {
      throw new ErroDaGaragem(
        409,
        'FALTA_A_CLASSIFICACAO',
        'Termine a classificação antes da largada.',
      );
    }
    sessao.luzes.feita = true;
    // A parada jogada só vale depois de a volta chegar na tela (pelo /decisao).
    const semParada = semAParada(decisao);
    sessao.decisoes.push(semParada);
    const volta = sessao.corrida.proximaVolta(new Map([[0, semParada]]));
    this.entregue(sessao, [volta]);
    await this.guardarAndamento(sessao);

    // A última volta não fecha a corrida: até ela acabar na tela ainda dá para
    // usar o boost nela. O resultado vem no /fim, quando a tela chega ao fim.
    return { volta, fim: null };
  }

  /**
   * Muda a decisão de uma das duas últimas voltas que já andaram (o boost na
   * hora, ou o box e o motor da volta seguinte) e refaz a corrida dali. A
   * semente e as outras decisões são as mesmas, então só muda o que a decisão
   * nova muda.
   */
  async mudar(usuarioId: string, id: string, mudanca: MudancaDaVoltaDTO) {
    const sessao = await this.sessao(usuarioId, id);
    const andadas = sessao.decisoes.length;

    if (sessao.fim || mudanca.volta > andadas || mudanca.volta < Math.max(1, andadas - 1)) {
      throw new ErroDaGaragem(
        409,
        'VOLTA_JA_PASSOU',
        'Essa volta já passou. A decisão vale para a próxima.',
      );
    }

    if (mudanca.decisao.parada) this.conferirParada(sessao, mudanca.volta);

    const decisoes = [...sessao.decisoes];
    decisoes[mudanca.volta - 1] = juntarDecisao(decisoes[mudanca.volta - 1], mudanca.decisao);

    sessao.corrida = refazerCorridaAoVivo(this.pedidoDa(sessao), 0, decisoes, andadas);
    sessao.decisoes = decisoes;
    await this.guardarAndamento(sessao);

    const voltas = sessao.corrida.historico.slice(mudanca.volta);
    // Uma parada nova (box na hora) chega agora: o relógio do Pit Pop começa daqui.
    if (mudanca.decisao.box !== undefined) this.entregue(sessao, voltas);
    return { voltas };
  }

  /**
   * Pit Pop: a jogada das porcas só vale uma vez por parada, numa volta em que
   * você parou mesmo, e não antes de dar tempo de jogar (como a reação da
   * largada, o servidor confere o que viu passar).
   */
  private conferirParada(sessao: Sessao, volta: number) {
    if (sessao.decisoes[volta - 1]?.parada) {
      throw new ErroDaGaragem(409, 'PARADA_JA_FOI', 'Essa parada já foi jogada.');
    }
    const parou = sessao.corrida.historico[volta]?.eventos.some(
      (evento) => evento.tipo === 'parada' && evento.carro === 0 && (evento.parado ?? 0) > 0,
    );
    if (!parou) {
      throw new ErroDaGaragem(409, 'SEM_PARADA', 'Seu carro não parou no box nessa volta.');
    }
    const chegou = sessao.entregues?.get(volta);
    const minimo = duracaoMinimaDasPorcas(tempoParado(sessao.carros[0]?.mecanicos ?? 50));
    if (chegou !== undefined && this.relogio.agora().getTime() - chegou < minimo * 1000) {
      throw new ErroDaGaragem(409, 'PARADA_CEDO_DEMAIS', 'A parada ainda nem começou.');
    }
  }

  /** Marca quando as voltas saíram para a tela. */
  private entregue(sessao: Sessao, voltas: readonly VoltaDaCorrida[]) {
    sessao.entregues ??= new Map();
    const agora = this.relogio.agora().getTime();
    for (const volta of voltas) sessao.entregues.set(volta.volta, agora);
  }

  /** Pula para o fim: as voltas que faltam andam no piloto automático. */
  async terminar(usuarioId: string, id: string) {
    const sessao = await this.sessao(usuarioId, id);
    this.fecharClassificacao(sessao);
    sessao.luzes.feita = true;
    const voltas = sessao.corrida.terminar();
    return { voltas, fim: await this.finalizar(sessao) };
  }

  /** Fecha a corrida uma vez só: prêmio, pontos, placar e replay guardado. */
  private finalizar(sessao: Sessao) {
    sessao.fim ??= this.fechar(sessao).finally(() => {
      void this.guardadas?.apagarEmAndamento(sessao.usuarioId, sessao.id).catch(() => undefined);
      setTimeout(() => this.sessoes.delete(sessao.id), 60_000).unref?.();
    });
    return sessao.fim;
  }

  private async fechar(sessao: Sessao): Promise<FimDaCorridaDTO> {
    const { corrida, tipo, usuarioId, rival, rivalId } = sessao;
    const chegada = corrida.chegada;
    const posicao = chegada.indexOf(0) + 1;
    const total = chegada.length;
    const venceu = rival === null ? posicao === 1 : chegada.indexOf(0) < chegada.indexOf(rival);
    const hoje = diaDaCorrida(this.relogio.agora());

    const dupla =
      tipo === 'desafio' && rivalId
        ? await this.repositorio().dupla(usuarioId, rivalId, this.comecoDoDia())
        : null;
    const rankAntes = await this.rankDe(usuarioId);
    const premiada = !dupla || dupla.recentes < DESAFIOS_PREMIADOS_POR_DUPLA;
    const gp = sessao.carreira ? await this.fecharGp(sessao) : null;
    const extra = gp?.bonus ?? 0;

    // O prêmio acompanha o tamanho: a curta paga ~1/3 da padrão.
    const parte =
      parteDoTamanho(sessao.voltas, voltasDaCorrida(sessao.circuito.id, 'normal')) *
      (sessao.parte ?? 1);
    const premio = await this.loja.alterar(usuarioId, (atual) => {
      const corridasHoje = atual.dia === hoje ? atual.corridasHoje : 0;
      const daCorrida = premiada ? premioDaCorrida(tipo, posicao, total, corridasHoje, parte) : 0;
      const doRival = this.venceuORivalDoDia(sessao) ? (sessao.largada.bonusDoRival ?? 0) : 0;
      const ganho = comBonusDoVip(daCorrida + doRival + extra, atual.inventario.vip);
      const pontosGanhos =
        tipo === 'ranking'
          ? // Contra um piloto do computador, a corrida vale metade.
            pontosDepoisDaCorrida(atual.pontos, venceu, rivalId === null) - atual.pontos
          : null;
      const carteira = {
        ...atual,
        creditos: atual.creditos + ganho,
        dia: hoje,
        corridasHoje: corridasHoje + 1,
        ...(pontosGanhos === null
          ? {}
          : {
              pontos: atual.pontos + pontosGanhos,
              vitorias: atual.vitorias + (venceu ? 1 : 0),
              corridasValendo: atual.corridasValendo + 1,
            }),
      };

      return {
        carteira,
        resultado: { ganho, creditos: carteira.creditos, pontosGanhos, corridasHoje },
      };
    });

    if (tipo === 'desafio' && rivalId && premiada) {
      await this.loja.alterar(rivalId, (atual) => ({
        carteira: {
          ...atual,
          creditos:
            atual.creditos +
            comBonusDoVip(premioDaCorrida('desafio', 1, 1, 0, parte), atual.inventario.vip),
        },
        resultado: null,
      }));
    }

    let id: string | null = null;
    if ((tipo === 'ranking' || tipo === 'desafio') && rival !== null) {
      ({ id } = await this.repositorio().guardar({
        tipo,
        versao: sessao.versao,
        clima: sessao.clima,
        circuito: sessao.circuito.id,
        semente: sessao.semente,
        voltas: corrida.voltas,
        pilotoId: usuarioId,
        adversarioId: rivalId,
        carros: sessao.carros,
        rival,
        decisoes: sessao.decisoes,
        largada: sessao.largada,
        vencedor: venceu ? 0 : 1,
        pontos: premio.pontosGanhos,
      }));
    }

    const semana = sessao.semana ? await this.guardarTentativa(sessao, posicao) : null;
    const recompensas = await this.recompensar(usuarioId, corrida.historico, posicao, {
      parte: sessao.parte ?? 1,
      premiada: premio.corridasHoje < CORRIDAS_PREMIADAS_POR_DIA,
    });
    const oficina = await this.oficinaDaCorrida(sessao, posicao, gp?.fim.cumpriu ?? false);
    const jornada = await this.fecharJornada(sessao).catch(() => null);
    const rank = await this.rankDe(usuarioId);
    const subiuDeLiga =
      rank === rankAntes
        ? null
        : await this.loja.festejarLiga(usuarioId, rank, this.relogio.sortear);
    const piloto =
      tipo === 'ranking' && rivalId === null && rival !== null
        ? sessao.carros[rival]?.piloto?.nome
        : undefined;

    return {
      id,
      tipo,
      ...(recompensas ? { recompensas } : {}),
      oficina,
      posicao,
      total,
      venceu,
      ...(semana ? { semana } : {}),
      ...(gp ? { carreira: gp.fim } : {}),
      creditosGanhos: premio.ganho,
      creditos: premio.creditos + (recompensas?.creditos ?? 0) + (jornada?.premioDoRival ?? 0),
      ...(jornada ? { jornada } : {}),
      pontosGanhos: premio.pontosGanhos,
      adversario: sessao.rivalApelido,
      ...(piloto ? { piloto } : {}),
      ...(subiuDeLiga ? { subiuDeLiga } : {}),
      placar: dupla
        ? {
            voce: dupla.vitoriasDeA + (venceu ? 1 : 0),
            adversario: dupla.vitoriasDeB + (venceu ? 0 : 1),
          }
        : null,
    };
  }

  /**
   * O baú da corrida (pelo resultado; quem abandona só ganha o comum, e se passou da metade) vai para uma das
   * 4 vagas, e as peças do carro ganham rodagem pelas voltas que ele correu.
   */
  private oficinaDaCorrida(sessao: Sessao, posicao: number, cumpriuOGp: boolean) {
    const { historico } = sessao.corrida;
    const voltas = historico
      .slice(1)
      .filter((volta) => volta.carros[0]?.tempo !== null && volta.carros[0] !== undefined).length;
    const abandonou = (historico.at(-1)?.carros[0]?.tempo ?? null) === null;

    return this.loja.registrarCorrida(sessao.usuarioId, {
      bau: bauDaCorrida(
        { posicao, abandonou, cumpriuOGp, andou: voltas / sessao.corrida.voltas },
        this.relogio.sortear(),
      ),
      montagem: sessao.carros[0]?.montagem,
      voltas,
      pesos: sessao.circuito.pesos,
    });
  }

  /** O progresso como aparece na tela (nível, missões do dia, sequência). */
  private progressoParaTela(
    guardado: ProgressoGuardado,
    hoje: string,
    diario: DiarioDTO | undefined,
  ): ProgressoDTO {
    const doDia = guardado.missoes.dia === hoje ? guardado.missoes : { feito: {}, cumpridas: [] };
    const sequenciaViva = guardado.ultimoDia === hoje || guardado.ultimoDia === diaAnterior(hoje);
    return {
      xp: guardado.xp,
      ...nivelDoXp(guardado.xp),
      sequencia: sequenciaViva ? guardado.sequencia : 0,
      missoes: contratosDoDia(hoje, doDia.feito ?? {}, diario),
      creditosDeHoje: guardado.ultimoDia === hoje ? guardado.creditosDoDia : 0,
    };
  }

  /** O nível, as missões do dia e a sequência de quem entrou. */
  async progresso(usuarioId: string): Promise<ProgressoDTO> {
    const hoje = diaDaCorrida(this.relogio.agora());
    const guardado = (await this.guardadas?.progresso(usuarioId)) ?? null;
    return this.progressoParaTela(
      guardado ?? SEM_PROGRESSO,
      hoje,
      (await this.loja.carteira(usuarioId)).inventario.diario,
    );
  }

  /**
   * As recompensas pequenas da corrida: os acertos (com combo, créditos com
   * teto por dia), as missões do dia que se cumpriram e o bônus da sequência
   * na primeira corrida do dia. Soma XP e créditos na conta.
   */
  private async recompensar(
    usuarioId: string,
    historico: readonly VoltaDaCorrida[],
    posicao: number,
    {
      parte = 1,
      premiada,
      carro = 0,
    }: { parte?: number; premiada: boolean; /** O índice do carro da pessoa. */ carro?: number },
  ): Promise<RecompensasDaCorridaDTO | null> {
    const repositorio = this.guardadas;
    if (!repositorio) return null;
    const hoje = diaDaCorrida(this.relogio.agora());
    const guardado = (await repositorio.progresso(usuarioId)) ?? SEM_PROGRESSO;

    const conquistas = conquistasDaCorrida(historico, carro);
    const valor = valorDasConquistas(conquistas);
    const novoDia = guardado.ultimoDia !== hoje;
    const creditosDoDia = novoDia ? 0 : guardado.creditosDoDia;
    const creditosDasConquistas = Math.max(
      0,
      Math.min(valor.creditos, TETO_DE_CREDITOS_DAS_CONQUISTAS - creditosDoDia),
    );

    let sequencia = guardado.sequencia;
    let bonusDaSequencia: { dias: number; creditos: number } | null = null;
    if (novoDia) {
      sequencia = guardado.ultimoDia === diaAnterior(hoje) ? sequencia + 1 : 1;
      bonusDaSequencia = { dias: sequencia, creditos: BONUS_DA_SEQUENCIA * Math.min(7, sequencia) };
    }

    const estado =
      guardado.missoes.dia === hoje
        ? {
            dia: hoje,
            feito: { ...guardado.missoes.feito },
            cumpridas: [...(guardado.missoes.cumpridas ?? [])],
          }
        : { dia: hoje, feito: {} as Record<string, number>, cumpridas: [] as string[] };
    const paradas = historico
      .flatMap((volta) => volta.eventos)
      .filter((evento) => evento.tipo === 'parada' && evento.carro === carro).length;
    const contagem = contagemDaCorrida(conquistas, posicao, paradas);
    const cumpridasAgora: (keyof typeof MISSOES)[] = [];
    for (const missao of missoesDoDia(hoje)) {
      const { meta, conta } = MISSOES[missao];
      const feito = Math.min(meta, (estado.feito[missao] ?? 0) + (contagem[conta] ?? 0));
      estado.feito[missao] = feito;
      if (feito >= meta && !estado.cumpridas.includes(missao)) {
        estado.cumpridas.push(missao);
        cumpridasAgora.push(missao);
      }
    }

    const final = historico.at(-1);
    const abandonou = (final?.carros[carro]?.tempo ?? null) === null;
    const resultado = Math.round(
      xpDoResultado(posicao, final?.carros.length ?? 1, abandonou) * parte,
    );
    const semErro = voltasLimpas(historico, carro);
    const limpas = { voltas: semErro, xp: Math.round(xpDasVoltasLimpas(semErro) * parte) };
    const xp = valor.xp + resultado + limpas.xp;
    const creditos = creditosDasConquistas + (bonusDaSequencia?.creditos ?? 0);
    const novo: ProgressoGuardado = {
      xp: guardado.xp + xp,
      sequencia,
      ultimoDia: hoje,
      missoes: estado,
      creditosDoDia: creditosDoDia + creditosDasConquistas,
    };
    await repositorio.guardarProgresso(usuarioId, novo);
    const antes = nivelDoXp(guardado.xp).nivel;
    const agora = nivelDoXp(novo.xp).nivel;
    // Rival fácil não paga troféu, nem quem já correu as corridas premiadas do dia.
    const trofeus =
      (premiada && parte === 1 ? trofeusDaCorrida(posicao, abandonou) : 0) +
      (agora - antes) * TROFEUS_POR_NIVEL;
    const instante = this.relogio.agora().getTime();
    const pagos = await this.loja.somarCorrida(usuarioId, {
      creditos,
      contagem,
      trofeus,
      premios: cumpridasAgora.map((missao) => premioDaMissao(hoje, missao, instante)),
    });

    const porTipo = new Map<TipoDeConquista, { quantas: number; xp: number; creditos: number }>();
    for (const conquista of conquistas) {
      const um = valorDasConquistas([conquista]);
      const atual = porTipo.get(conquista.tipo) ?? { quantas: 0, xp: 0, creditos: 0 };
      porTipo.set(conquista.tipo, {
        quantas: atual.quantas + 1,
        xp: atual.xp + um.xp,
        creditos: atual.creditos + um.creditos,
      });
    }

    return {
      conquistas: [...porTipo.entries()].map(([tipo, valores]) => ({ tipo, ...valores })),
      combo: Math.max(1, ...conquistas.map((conquista) => conquista.combo)),
      xp,
      creditos: pagos,
      resultado: { xp: resultado },
      limpas,
      piloto: {
        pontos: pontosDoNivel(agora) - pontosDoNivel(antes),
        slots: slotsDoNivel(agora) - slotsDoNivel(antes),
        trofeus,
      },
      missoes: cumpridasAgora,
      sequencia: bonusDaSequencia,
      nivelAntes: antes,
      progresso: this.progressoParaTela(
        novo,
        hoje,
        (await this.loja.carteira(usuarioId)).inventario.diario,
      ),
    };
  }

  /** Guarda a tentativa da semana e diz como ficou (a melhor e a posição no ranking). */
  private async guardarTentativa(sessao: Sessao, posicao: number) {
    const semana = sessao.semana as string;
    const repositorio = this.repositorio();
    const ultima = sessao.corrida.historico.at(-1);
    const meu = ultima?.carros[0]?.tempo ?? null;
    const vencedor = ultima?.carros[sessao.corrida.chegada[0] ?? 0]?.tempo ?? 0;
    const diferenca = meu === null ? 999 : Math.round((meu - vencedor) * 1000) / 1000;
    // Só as 3 primeiras valem: as do god mode depois disso não mexem no ranking nem nos prêmios.
    const contou =
      (await repositorio.tentativas(semana, sessao.usuarioId)).length < TENTATIVAS_DA_SEMANA;
    if (contou) {
      await repositorio.guardarTentativa({
        semana,
        usuarioId: sessao.usuarioId,
        posicao,
        diferenca,
        carro: sessao.carros[0]?.nome ?? '',
      });
    }
    const feitas = await repositorio.tentativas(semana, sessao.usuarioId);
    const melhor = [...feitas].sort(compararTentativas)[0] ?? { posicao, diferenca };
    const ranking = await repositorio.rankingDaSemana(semana, 1000);
    const noRanking = ranking.findIndex((linha) => linha.usuarioId === sessao.usuarioId) + 1;
    return {
      tentativa: feitas.length,
      restantes: Math.max(0, TENTATIVAS_DA_SEMANA - feitas.length),
      melhor: { posicao: melhor.posicao, diferenca: melhor.diferenca },
      noRanking: Math.max(1, noRanking),
      ...(contou ? {} : { contou }),
    };
  }

  /**
   * Fecha o GP da carreira: pontos da F1 para todos (menos quem abandonou), o
   * objetivo do chefe de equipe e, no último GP, o campeonato.
   */
  private async fecharGp(sessao: Sessao) {
    const repositorio = this.repositorio();
    const dados = sessao.carreira as NonNullable<Sessao['carreira']>;
    const carreira = await repositorio.carreiraAtiva(sessao.usuarioId);
    if (!carreira || carreira.id !== dados.id || carreira.gp !== dados.gp) return null;

    const { corrida } = sessao;
    const chegada = corrida.chegada;
    const ultima = corrida.historico.at(-1);
    const abandonou = (indice: number) => (ultima?.carros[indice]?.tempo ?? null) === null;
    const chave = (indice: number) =>
      indice === 0 ? 'voce' : (sessao.carros[indice]?.id ?? '').replace(/^oficial:/, '');

    for (const [lugar, indice] of chegada.entries()) {
      const pontos = pontosDoGp(lugar + 1, abandonou(indice));
      const id = chave(indice);
      if (pontos === 0 && id !== 'voce' && indice !== dados.rival) continue;
      carreira.pontos[id] = (carreira.pontos[id] ?? 0) + pontos;
      const tela = sessao.tela[indice];
      carreira.nomes[id] = {
        nome:
          indice === 0 ? (sessao.carros[0]?.nome ?? '') : (tela?.piloto?.nome ?? tela?.nome ?? id),
        equipe: tela?.nomeDaEquipe ?? tela?.equipe ?? '',
      };
    }

    const posicao = chegada.indexOf(0) + 1;
    const grid = sessao.largada.grid ?? corrida.historico[0]?.ordem ?? [];
    const resultado = {
      posicao,
      posicaoDoRival: chegada.indexOf(dados.rival) + 1,
      largou: grid.indexOf(0) + 1,
      paradas: corrida.historico
        .flatMap((volta) => volta.eventos)
        .filter((evento) => evento.tipo === 'parada' && evento.carro === 0).length,
      abandonou: abandonou(0),
    };
    const cumpriu = cumpriuObjetivo(dados.objetivo, resultado);
    const pontos = pontosDoGp(posicao, resultado.abandonou);
    let bonus = cumpriu ? BONUS_DO_OBJETIVO : 0;

    carreira.gp += 1;
    carreira.objetivo = null;
    const tabela = this.campeonato(carreira);
    const posicaoNoCampeonato = tabela.findIndex((linha) => linha.voce) + 1;

    // Divisões de base: bateu a meta de pontos, ganha a corrida de promoção
    // (mais um GP); pódio nela sobe para a divisão seguinte.
    const proxima = proximaDivisaoDaCarreira(carreira.divisao);
    let subiuPara: DivisaoDaCarreira | null = null;
    let terminada = false;
    if (carreira.promocao === 'pendente') {
      const subiu = proxima !== null && posicao <= POSICAO_DA_PROMOCAO && !resultado.abandonou;
      carreira.promocao = subiu ? 'promovido' : 'falhou';
      terminada = true;
      if (subiu && proxima) {
        subiuPara = proxima;
        bonus += BONUS_DA_PROMOCAO;
        await this.liberarDivisao(sessao.usuarioId, proxima);
      }
    } else if (carreira.gp >= carreira.calendario.length) {
      const meta = DADOS_DAS_DIVISOES[carreira.divisao].metaDePontos;
      if (proxima && (carreira.pontos.voce ?? 0) >= meta) {
        carreira.promocao = 'pendente';
        carreira.calendario = [...carreira.calendario, pistaDaPromocao(carreira)];
      } else {
        if (proxima) carreira.promocao = 'falhou';
        terminada = true;
      }
    }
    if (terminada) {
      carreira.terminada = true;
      carreira.posicaoFinal = posicaoNoCampeonato;
      carreira.terminadaEm = this.relogio.agora();
      if (posicaoNoCampeonato === 1) bonus += BONUS_DO_TITULO;
    }
    carreira.resultados.push({
      circuito: sessao.circuito.id,
      posicao,
      largou: resultado.largou,
      pontos,
      objetivo: dados.objetivo,
      cumpriu,
      creditos: bonus,
      posicaoDoRival: resultado.posicaoDoRival,
    });
    await repositorio.atualizarCarreira(carreira);
    const posicaoDaEquipe = this.construtores(carreira).findIndex((linha) => linha.sua) + 1;

    return {
      bonus,
      fim: {
        gp: dados.gp,
        pontos,
        cumpriu,
        objetivo: dados.objetivo,
        posicaoNoCampeonato,
        pontosNoCampeonato: carreira.pontos.voce ?? 0,
        ...(posicaoDaEquipe > 0 ? { posicaoDaEquipe } : {}),
        terminada,
        campeao: terminada && posicaoNoCampeonato === 1,
        ...(carreira.promocao === 'nenhuma' ? {} : { promocao: carreira.promocao }),
        ...(subiuPara ? { subiuPara } : {}),
      },
    };
  }

  /** Libera a divisão na jornada (só sobe, nunca desce). */
  private async liberarDivisao(usuarioId: string, divisao: DivisaoDaCarreira) {
    const repositorio = this.repositorio();
    const hoje = diaDaCorrida(this.relogio.agora());
    const jornada = (await repositorio.jornada(usuarioId)) ?? jornadaNova(usuarioId, hoje);
    if (DIVISOES_DA_CARREIRA.indexOf(divisao) <= DIVISOES_DA_CARREIRA.indexOf(jornada.divisao)) {
      return;
    }
    await repositorio.guardarJornada(usuarioId, { ...jornada, divisao });
  }

  /** A tabela do campeonato da carreira (mais pontos primeiro; no empate, mais vitórias). */
  private campeonato(carreira: CarreiraGuardada) {
    const ids = new Set(['voce', carreira.rival.id, ...Object.keys(carreira.pontos)]);
    const vitorias = (id: string) =>
      id === 'voce' ? carreira.resultados.filter((gp) => gp.posicao === 1).length : 0;
    return [...ids]
      .map((id) => ({
        id,
        nome:
          id === 'voce'
            ? carreira.carro
            : (carreira.nomes[id]?.nome ?? (id === carreira.rival.id ? carreira.rival.nome : id)),
        equipe:
          id === 'voce'
            ? ((carreira.carroGuardado?.carro
                ? carreira.carroGuardado.nome
                : carreira.carroGuardado?.base.equipe) ?? '')
            : (carreira.nomes[id]?.equipe ??
              (id === carreira.rival.id ? carreira.rival.equipe : '')),
        pontos: carreira.pontos[id] ?? 0,
        voce: id === 'voce',
        rival: id === carreira.rival.id,
      }))
      .sort(
        (a, b) =>
          b.pontos - a.pontos || vitorias(b.id) - vitorias(a.id) || Number(b.voce) - Number(a.voce),
      );
  }

  /** Os construtores da carreira: as equipes, com os seus pontos na equipe do seu carro. */
  private construtores(carreira: CarreiraGuardada) {
    return construtoresDoCampeonato(
      this.campeonato(carreira).filter((linha) => linha.equipe !== ''),
    );
  }

  private carreiraParaTela(carreira: CarreiraGuardada): CarreiraDoJogoDTO {
    return {
      id: carreira.id,
      divisao: carreira.divisao,
      metaDePontos:
        carreira.divisao === 'f1' ? 0 : DADOS_DAS_DIVISOES[carreira.divisao].metaDePontos,
      promocao: carreira.promocao,
      vaga: carreira.vaga,
      carro: carreira.carro,
      calendario: carreira.calendario,
      gp: carreira.gp,
      rival: carreira.rival,
      objetivo: carreira.terminada ? null : carreira.objetivo,
      resultados: carreira.resultados,
      campeonato: this.campeonato(carreira),
      construtores: this.construtores(carreira),
      carroTravado: Boolean(carreira.carroGuardado),
      ...(carreira.carroGuardado ? { carroMontado: carreira.carroGuardado } : {}),
      terminada: carreira.terminada,
      posicaoFinal: carreira.posicaoFinal,
    };
  }

  /** A carreira em andamento (null se não há). */
  async carreira(usuarioId: string) {
    const carreira = await this.repositorio().carreiraAtiva(usuarioId);
    return carreira ? this.carreiraParaTela(carreira) : null;
  }

  /**
   * Começa uma carreira com o carro da vaga: 6 GPs sorteados e o rival, o
   * piloto oficial com o ritmo mais parecido com o do seu carro.
   */
  async criarCarreira(
    usuarioId: string,
    pedido: PedidoDeCarreiraDTO,
    { godMode = false }: { godMode?: boolean } = {},
  ) {
    const repositorio = this.repositorio();
    const ativa = await repositorio.carreiraAtiva(usuarioId);
    await this.rankDe(usuarioId);
    const liberada = (await this.jornadaGuardada(usuarioId)).divisao;
    const divisao = pedido.divisao ?? liberada;
    if (
      !godMode &&
      DIVISOES_DA_CARREIRA.indexOf(divisao) > DIVISOES_DA_CARREIRA.indexOf(liberada)
    ) {
      throw new ErroDaGaragem(
        403,
        'DIVISAO_BLOQUEADA',
        'Essa divisão ainda está fechada: suba pela corrida de promoção.',
      );
    }
    if (ativa && !pedido.recomecar) {
      throw new ErroDaGaragem(
        409,
        'CARREIRA_EM_ANDAMENTO',
        'Você já tem uma carreira em andamento. Termine ou recomece.',
      );
    }
    const { carro, inventario } = await this.carroDaVaga(usuarioId, pedido.vaga, 'carreira', {
      divisao,
    });
    const meu = carroParaCorrida(usuarioId, carro, inventario, ESTRATEGIA_PADRAO);
    if (!meu) {
      throw new ErroDaGaragem(422, 'BASE_NAO_LIBERADA', 'A base desse carro não existe.');
    }
    if (ativa) {
      await repositorio.atualizarCarreira({
        ...ativa,
        terminada: true,
        terminadaEm: this.relogio.agora(),
      });
    }

    const semente = novaSemente(this.relogio.sortear);
    const calendario = calendarioDaCarreira(semente);
    const circuito = this.circuito(calendario[0] ?? 'interlagos');
    const daDivisao = divisao === 'f1' ? null : gridDaDivisao(divisao, semente);
    const oficiais = carrosOficiais(
      daDivisao?.grid ?? this.grid.atual(),
      circuito,
      semente,
      'seco',
      1,
    );
    const carros = [paraLargada(meu, 'medio', 'normal'), ...oficiais];
    const motor = new CorridaAoVivo({ semente, circuito, voltas: 12, carros });
    const minha = motor.ritmoNaLargada(0);
    const rival = oficiais
      .map((oficial, indice) => ({
        oficial,
        distancia: Math.abs(motor.ritmoNaLargada(indice + 1) - minha),
      }))
      .sort((a, b) => a.distancia - b.distancia)[0]?.oficial;
    if (!rival?.piloto) {
      throw new ErroDaGaragem(404, 'SEM_GRID', 'O grid oficial não está disponível agora.');
    }

    const criada = await repositorio.criarCarreira({
      usuarioId,
      vaga: pedido.vaga,
      carro: carro.nome,
      semente,
      calendario,
      divisao,
      rival: {
        id: rival.piloto.id,
        nome: rival.piloto.nome,
        equipe: daDivisao?.nomesDasEquipes[rival.equipe] ?? rival.equipe,
      },
      // O carro fica travado: os GPs correm com ele, mesmo que a vaga mude.
      carroGuardado: carro,
    });
    return this.carreiraParaTela(criada);
  }

  /**
   * A jornada guardada (ou a de quem nunca correu). Quem já tinha carreira na
   * F1 antes das divisões continua com a F1 liberada.
   */
  private async jornadaGuardada(usuarioId: string): Promise<JornadaGuardada> {
    const repositorio = this.repositorio();
    const guardada = await repositorio.jornada(usuarioId);
    if (guardada) return guardada;
    const nova = jornadaNova(usuarioId, diaDaCorrida(this.relogio.agora()));
    const ativa = await repositorio.carreiraAtiva(usuarioId);
    return ativa?.divisao === 'f1' ? { ...nova, divisao: 'f1' } : nova;
  }

  /**
   * O piloto da sua liga com o ritmo mais parecido com o do carro (o rival do mês
   * quando você não escolheu um amigo). Null sem carro ou sem grid.
   */
  private rivalDoGrid(
    carro: CarroNaLargada,
    divisao: DivisaoDaCarreira,
    temporada: string,
    anteriores: RivalDTO['anteriores'],
  ) {
    const circuito = this.circuito('interlagos');
    const semente = 1 + (Number(temporada.replace('-', '')) % 1000);
    const oficiais = this.oficiaisDaPista(divisao, circuito, semente, 'seco', 1);
    const carros = [carro, ...oficiais.map((oficial) => oficial.carro)];
    const motor = new CorridaAoVivo({ semente, circuito, voltas: 12, carros });
    const minha = motor.ritmoNaLargada(0);
    const perto = oficiais
      .map((oficial, indice) => ({
        oficial,
        distancia: Math.abs(motor.ritmoNaLargada(indice + 1) - minha),
      }))
      .sort((a, b) => a.distancia - b.distancia)[0]?.oficial;
    const piloto = perto?.carro.piloto;
    if (!piloto) return null;
    return rivalNovo(
      {
        id: piloto.id,
        nome: piloto.nome,
        equipe: perto.tela.nomeDaEquipe ?? perto.carro.equipe,
        tipo: 'piloto',
      },
      temporada,
      anteriores,
    );
  }

  /** O grid em que a pessoa corre fora da carreira: o da liga dela ou o da F1. */
  private async divisaoNaPista(usuarioId: string) {
    const { pontos } = await this.loja.carteira(usuarioId);
    return divisaoDaCategoria(categoriaNaPista(rankDosPontos(pontos), this.loja.pronto));
  }

  /** Se o piloto corre no grid dessa divisão neste mês. */
  private estaNoGrid(piloto: string, divisao: DivisaoDaCarreira) {
    const grid =
      divisao === 'f1' ? this.grid.atual() : gridDaDivisao(divisao, this.gridDoMes()).grid;
    return grid.pilotos.some(({ id }) => id === piloto);
  }

  /** Os pilotos das ligas de base mudam uma vez por mês, junto com o rival. */
  private gridDoMes() {
    return sementeDoGridDoMes(this.relogio.agora());
  }

  /** O carro da primeira vaga, pronto para a pista (null sem carro). */
  private async carroDaPrimeiraVaga(usuarioId: string) {
    const vaga = await this.primeiraVaga(usuarioId);
    if (vaga === null) return null;
    const { carro, inventario } = await this.carroDaVaga(usuarioId, vaga).catch(() => ({
      carro: null,
      inventario: null,
    }));
    if (!carro) return null;
    const naPista = carroParaCorrida(usuarioId, carro, inventario, ESTRATEGIA_PADRAO);
    return naPista ? { carro: naPista, inventario } : null;
  }

  /**
   * Põe a jornada em dia: vira o mês do rival (pagando o prêmio de quem
   * venceu) e sorteia o rival do grid quando não há. Guarda se mudou.
   */
  private async jornadaEmDia(usuarioId: string, carro?: CarroNaLargada | null) {
    const repositorio = this.repositorio();
    const temporada = temporadaDoRival(this.relogio.agora());
    const antes = await this.jornadaGuardada(usuarioId);
    const divisao = await this.divisaoNaPista(usuarioId);
    // Subiu de liga: o piloto antigo ficou para trás e o placar dele fecha agora.
    const ficou = antes.rival?.tipo === 'piloto' && !this.estaNoGrid(antes.rival.id, divisao);
    const virada = virarMesDoRival(antes.rival, temporada, ficou);
    let rival = virada.rival;
    if (!rival) {
      const primeiro = carro ? null : await this.carroDaPrimeiraVaga(usuarioId);
      const meu = carro ?? (primeiro ? paraLargada(primeiro.carro, 'medio', 'normal') : null);
      rival = meu ? this.rivalDoGrid(meu, divisao, temporada, virada.anteriores) : null;
    }
    const jornada = { ...antes, rival };
    if (virada.premio > 0) {
      await this.loja.alterar(usuarioId, (atual) => ({
        carteira: { ...atual, creditos: atual.creditos + virada.premio },
        resultado: null,
      }));
    }
    if (
      JSON.stringify(jornada) !== JSON.stringify(antes) ||
      !(await repositorio.jornada(usuarioId))
    ) {
      await repositorio.guardarJornada(usuarioId, jornada);
    }
    return { jornada, premio: virada.premio };
  }

  /**
   * A jornada no fim de uma corrida sozinho: o duelo contra o rival do mês
   * (se ele correu) e os contratos (os cumpridos ficam para receber e são trocados).
   */
  private async fecharJornada(sessao: Sessao): Promise<JornadaNaCorridaDTO | null> {
    if (!this.guardadas) return null;
    const { usuarioId, corrida } = sessao;
    const carro = sessao.carros[0];
    const emDia = await this.jornadaEmDia(usuarioId, carro ?? null);
    let { jornada } = emDia;
    const chegada = corrida.chegada;
    const hoje = diaDaCorrida(this.relogio.agora());

    const rival = jornada.rival;
    const indiceDoRival = !rival
      ? -1
      : rival.tipo === 'piloto'
        ? sessao.carros.findIndex((item) => item.id === `oficial:${rival.id}`)
        : sessao.rival !== null && sessao.rivalApelido?.toLowerCase() === rival.id.toLowerCase()
          ? sessao.rival
          : -1;
    let duelo: JornadaNaCorridaDTO['rival'] = null;
    if (rival && indiceDoRival > 0) {
      const atualizado = somarDuelo(rival, {
        quando: hoje,
        circuito: sessao.circuito.id,
        voce: chegada.indexOf(0) + 1,
        ele: chegada.indexOf(indiceDoRival) + 1,
      });
      jornada = { ...jornada, rival: atualizado };
      duelo = {
        nome: rival.nome,
        venceu: chegada.indexOf(0) < chegada.indexOf(indiceDoRival),
        vitorias: atualizado.vitorias,
        derrotas: atualizado.derrotas,
      };
    }

    const grid = sessao.largada.grid ?? corrida.historico[0]?.ordem ?? [];
    const resultado = resultadoParaContrato(
      corrida.historico,
      chegada,
      grid,
      sessao.circuito.id,
      indiceDoRival > 0 ? indiceDoRival : null,
    );
    const conferidos = conferirContratos(jornada, resultado, `${usuarioId}:${sessao.id}`);
    await this.repositorio().guardarJornada(usuarioId, conferidos.jornada);
    const instante = this.relogio.agora().getTime();
    await this.loja.guardarPremios(
      usuarioId,
      conferidos.cumpridos.map((contrato) => premioDoContrato(contrato, instante)),
    );
    return {
      contratos: conferidos.cumpridos,
      ...(emDia.premio > 0 ? { premioDoRival: emDia.premio } : {}),
      rival: duelo,
    };
  }

  /**
   * A jornada para a tela: a divisão liberada, a maestria das peças do carro
   * da primeira vaga (com o ganho medido no motor, em segundos por volta), os
   * contratos e o rival do mês.
   */
  async jornada(usuarioId: string): Promise<JornadaDTO> {
    await this.rankDe(usuarioId);
    const primeiro = await this.carroDaPrimeiraVaga(usuarioId);
    const { jornada } = await this.jornadaEmDia(
      usuarioId,
      primeiro ? paraLargada(primeiro.carro, 'medio', 'normal') : null,
    );
    const hoje = diaDaCorrida(this.relogio.agora());
    return {
      divisao: jornada.divisao,
      maestria: primeiro ? this.maestriaDoCarro(primeiro.carro, primeiro.inventario) : [],
      contratos: {
        ativos: jornada.contratos.ativos,
        trocasRestantes: trocasRestantes(jornada, hoje),
        cumpridos: jornada.contratos.cumpridos,
      },
      rival: jornada.rival,
    };
  }

  /** A maestria de cada peça paga, com o ganho medido numa pista que combina com ela. */
  private maestriaDoCarro(carro: CarroNaCorrida, inventario: InventarioDTO | null | undefined) {
    if (!carro.montagem) return [];
    const voltas = inventario?.oficina?.maestria ?? {};
    return pecasComMaestria(carro.montagem).map(({ categoria, peca }) => {
      const chave = `${categoria}:${peca}`;
      const barra = maestriaDaPeca(categoria, peca, voltas[chave] ?? 0);
      const pista = this.circuito(barra.pistas[0] ?? 'interlagos');
      const so = { [chave]: voltas[chave] ?? 0 };
      const bonus = bonusDaMaestria(
        carro.montagem as NonNullable<typeof carro.montagem>,
        so,
        pista,
      );
      const com = {
        ...carro,
        atributos: comMaestria(carro.atributos, bonus) as CarroNaCorrida['atributos'],
      };
      const motor = new CorridaAoVivo({
        semente: 1,
        circuito: pista,
        voltas: 12,
        carros: [paraLargada(carro, 'medio', 'normal'), paraLargada(com, 'medio', 'normal')],
      });
      const ganho = (motor.ritmoNaLargada(1) - motor.ritmoNaLargada(0)) * SEGUNDOS_POR_PONTO;
      return { ...barra, ganho: Math.round(ganho * 1000) / 1000 };
    });
  }

  /** Troca um contrato por outro (uma vez por dia). */
  async trocarContrato(usuarioId: string, id: string): Promise<JornadaDTO> {
    const hoje = diaDaCorrida(this.relogio.agora());
    const jornada = await this.jornadaGuardada(usuarioId);
    const trocada = trocarContrato(jornada, id, hoje, `${usuarioId}:troca:${hoje}:${id}`);
    if (!trocada) {
      throw new ErroDaGaragem(
        409,
        'SEM_TROCA',
        'Você já trocou um contrato hoje (ou ele não existe mais). Volte amanhã.',
      );
    }
    await this.repositorio().guardarJornada(usuarioId, trocada);
    return this.jornada(usuarioId);
  }

  /**
   * Escolhe um amigo como rival do mês (o placar do mês recomeça contra ele)
   * ou, sem apelido, volta para o piloto do grid.
   */
  async escolherRival(usuarioId: string, apelido: string | undefined): Promise<JornadaDTO> {
    const temporada = temporadaDoRival(this.relogio.agora());
    const { jornada } = await this.jornadaEmDia(usuarioId);
    const anteriores = jornada.rival?.anteriores ?? [];
    let rival: RivalDTO | null;
    if (apelido) {
      const amigo = await this.carroDoAmigo(usuarioId, apelido);
      rival = rivalNovo(
        {
          id: amigo.apelido ?? apelido.replace(/^@/, ''),
          nome: amigo.apelido ?? apelido.replace(/^@/, ''),
          equipe: amigo.carro.equipe,
          tipo: 'amigo',
        },
        temporada,
        anteriores,
      );
    } else {
      const primeiro = await this.carroDaPrimeiraVaga(usuarioId);
      rival = primeiro
        ? this.rivalDoGrid(
            paraLargada(primeiro.carro, 'medio', 'normal'),
            await this.divisaoNaPista(usuarioId),
            temporada,
            anteriores,
          )
        : null;
    }
    await this.repositorio().guardarJornada(usuarioId, { ...jornada, rival });
    return this.jornada(usuarioId);
  }

  /** As carreiras terminadas, dos campeões para baixo. */
  async campeoesDaCarreira(limite = 50): Promise<CampeaoDaCarreiraDTO[]> {
    const campeoes = await this.repositorio().campeoes(limite);
    return campeoes.map((campeao) => ({
      ...campeao,
      terminadaEm: campeao.terminadaEm.toISOString(),
    }));
  }

  /**
   * O desafio da semana: pista, clima, as suas tentativas e o ranking. Quando
   * a semana anterior acabou, paga (uma vez só) os 3 primeiros dela.
   */
  async desafioDaSemana(usuarioId: string | null): Promise<DesafioDaSemanaDTO> {
    const repositorio = this.repositorio();
    const agora = this.relogio.agora();
    const semana = semanaDoDesafio(agora);
    const desafio = desafioDaSemana(semana, this.segredo);
    const anterior = semanaAnterior(semana);
    const vencedores = await repositorio.rankingDaSemana(anterior, PREMIOS_DA_SEMANA.length);

    if (vencedores.length > 0 && agora >= fimDaSemana(anterior)) {
      if (await repositorio.premiarSemana(anterior)) {
        for (const [lugar, vencedor] of vencedores.entries()) {
          const premio = PREMIOS_DA_SEMANA[lugar] ?? 0;
          await this.loja.alterar(vencedor.usuarioId, (atual) => ({
            carteira: { ...atual, creditos: atual.creditos + premio },
            resultado: null,
          }));
        }
      }
    }

    const ranking = await repositorio.rankingDaSemana(semana, TAMANHO_DO_RANKING_DA_SEMANA);
    const feitas = usuarioId ? await repositorio.tentativas(semana, usuarioId) : [];
    const melhor = [...feitas].sort(compararTentativas)[0];
    const linha = (item: (typeof ranking)[number]) => ({
      apelido: item.apelido,
      posicao: item.posicao,
      diferenca: item.diferenca,
      carro: item.carro,
      voce: item.usuarioId === usuarioId,
    });

    return {
      semana,
      circuito: desafio.circuito,
      clima: desafio.clima,
      voltas: desafio.voltas,
      terminaEm: fimDaSemana(semana).toISOString(),
      tentativas: {
        usadas: feitas.length,
        restantes: Math.max(0, TENTATIVAS_DA_SEMANA - feitas.length),
        melhor: melhor ? { posicao: melhor.posicao, diferenca: melhor.diferenca } : null,
      },
      ranking: ranking.map(linha),
      premios: [...PREMIOS_DA_SEMANA],
      anterior:
        vencedores.length > 0 ? { semana: anterior, vencedores: vencedores.map(linha) } : null,
    };
  }

  /** Uma corrida guardada, refeita a partir da semente (e das decisões) para o replay. */
  async replay(id: string) {
    const guardada = await this.repositorio().buscar(id);
    const circuito = guardada && circuitoDaCorrida(guardada.circuito);

    if (!guardada || !circuito) {
      return null;
    }

    return {
      id: guardada.id,
      tipo: guardada.tipo,
      criadaEm: guardada.criadaEm.toISOString(),
      piloto: guardada.piloto,
      adversario: guardada.adversario,
      corrida: this.refazer(guardada, circuito),
      pontos: guardada.pontos,
    };
  }

  private refazer(guardada: CorridaGuardada, circuito: CircuitoDaCorrida): CorridaAoVivoDTO {
    if (
      guardada.versao === 5 ||
      guardada.versao === 7 ||
      guardada.versao === 9 ||
      guardada.versao === 11 ||
      guardada.versao === 13 ||
      guardada.versao === 15 ||
      guardada.versao === 17 ||
      guardada.versao === 19 ||
      guardada.versao === 21 ||
      guardada.versao === 23 ||
      guardada.versao === 25 ||
      guardada.versao === 27 ||
      guardada.versao === 29 ||
      guardada.versao === 31 ||
      guardada.versao === 33 ||
      guardada.versao === 35
    ) {
      return this.refazerDaSala(guardada, circuito);
    }

    const rival = guardada.rival ?? (guardada.versao === 1 ? 1 : null);
    const donos = (indice: number) =>
      indice === 0 ? guardada.piloto : indice === rival ? guardada.adversario : null;

    if (
      guardada.versao === 2 ||
      guardada.versao === 3 ||
      guardada.versao === 4 ||
      guardada.versao === 6 ||
      guardada.versao === 8 ||
      guardada.versao === 10 ||
      guardada.versao === 12 ||
      guardada.versao === 14 ||
      guardada.versao === 16 ||
      guardada.versao === 18 ||
      guardada.versao === 20 ||
      guardada.versao === 22 ||
      guardada.versao === 24 ||
      guardada.versao === 26 ||
      guardada.versao === 28 ||
      guardada.versao === 30 ||
      guardada.versao === 32 ||
      guardada.versao === 34
    ) {
      const carros = guardada.carros as CarroNaLargada[];
      const pedido = { semente: guardada.semente, circuito, voltas: guardada.voltas ?? 12, carros };
      const clima = guardada.clima ?? 'pista';
      // A versão 3 é o mesmo motor sem incidentes (sem batidas, safety car e bandeiras);
      // a 6 tem o boost de uma carga que recarrega; a 8, também as bandeiras pelo regulamento.
      const corrida =
        guardada.versao === 2
          ? refazerCorridaAoVivoV2(
              pedido,
              0,
              Array.isArray(guardada.decisoes) ? guardada.decisoes : [],
            )
          : refazerCorridaAoVivo(
              {
                ...pedido,
                clima,
                incidentes: guardada.versao !== 3,
                boostQueRecarrega: guardada.versao >= 6,
                bandeirasPeloRegulamento: guardada.versao >= 8,
                regras2026: guardada.versao >= 10,
                realista: guardada.versao >= 12,
                asaAtiva: guardada.versao >= 14,
                pecasComCusto: guardada.versao >= 16,
                desgasteDasPecas: guardada.versao >= 18,
                overtakeNaHora: guardada.versao >= 20,
                overtakeNaPista: guardada.versao >= 22,
                tempoReal: guardada.versao >= 24,
                errosNaPista: guardada.versao >= 26,
                defesaAutomatica: guardada.versao >= 28,
                chuvaQuePara: guardada.versao >= 30,
                pitCompleto: guardada.versao >= 32,
                combustivel: guardada.versao >= 34,
                overtakeDaquiParaFrente: guardada.versao >= 28,
                ...(guardada.versao >= 28 ? { jogadores: [0] } : {}),
                ...largadaDoReplay(guardada.largada),
              },
              0,
              Array.isArray(guardada.decisoes) ? guardada.decisoes : [],
            );
      return {
        circuito: circuito.id,
        voltas: corrida.voltas,
        tempoDaVolta: circuito.tempoDaVolta,
        pitCompleto: guardada.versao >= 32,
        ...(guardada.versao === 2 ? {} : { clima }),
        carros: carros.map((carro, indice) => carroNaTela(carro, donos(indice))),
        voce: 0,
        rival,
        voltasDaCorrida: corrida.historico,
      };
    }

    // Corridas antigas: a simulação de uma vez, só dois carros.
    const resultado = simularCorrida({
      semente: guardada.semente,
      circuito,
      carros: guardada.carros as CarroNaCorrida[],
    });
    return {
      circuito: circuito.id,
      voltas: resultado.voltas,
      tempoDaVolta: circuito.tempoDaVolta,
      carros: resultado.carros.map((carro, indice) => ({ ...carro, dono: donos(indice) })),
      voce: 0,
      rival: 1,
      voltasDaCorrida: voltasDaCorridaAntiga(resultado),
    };
  }

  /** Para a sala: dá erro se o usuário já correu demais hoje. */
  async conferirLimiteDoDia(usuarioId: string) {
    await this.conferirLimite(usuarioId);
  }

  /**
   * O carro de uma vaga para o lobby da sala: o carro, a nota e, se não pode
   * correr, o motivo (sem dar erro, para aparecer no cartão).
   */
  async carroDaSala(usuarioId: string, vaga: number, categoria?: Categoria) {
    const garagem = (await this.garagens.buscar(usuarioId)) ?? garagemVazia();
    const daVaga = garagem.vagas[vaga] ?? null;
    const [{ inventario, pontos }, livre] = await Promise.all([
      this.loja.carteira(usuarioId),
      this.loja.emGodMode(usuarioId),
    ]);
    const escolha = quemCorre(garagem, vaga, rankDosPontos(pontos), 'amigo', {
      ...(categoria ? { categoria } : {}),
      inventario,
      livre,
      pronto: this.loja.pronto,
    });
    const carro = escolha.carro ?? daVaga;
    if (!carro) return { carro: null, nota: null, problema: 'VAGA_VAZIA', largada: null };
    const problema = escolha.carro
      ? (!livre && problemaNoInventario(carro, inventario)?.tipo) || null
      : 'RANK_BAIXO';
    const largada = problema
      ? null
      : carroParaCorrida(usuarioId, carro, inventario, ESTRATEGIA_PADRAO);

    return {
      carro,
      nota: fichaComInventario(carro, inventario)?.nota ?? null,
      problema: problema ?? (largada ? null : 'BASE_NAO_LIBERADA'),
      largada,
    };
  }

  /** O inventário do jogador da sala, com o piloto dele como está na hora da largada. */
  async inventarioDe(usuarioId: string) {
    return (await this.loja.carteira(usuarioId)).inventario;
  }

  /** A vaga do carro que corre pela pessoa (para o lobby já começar com um). */
  async primeiraVaga(usuarioId: string) {
    const garagem = (await this.garagens.buscar(usuarioId)) ?? garagemVazia();
    const { pontos } = await this.loja.carteira(usuarioId);
    const escalado = carroEscalado(garagem, rankDosPontos(pontos), { pronto: this.loja.pronto });
    const vaga = garagem.vagas.findIndex((carro) => carro !== null && carro === escalado);
    const primeira = garagem.vagas.findIndex(Boolean);
    if (vaga >= 0) return vaga;
    // Garagem vazia: a primeira vaga já corre com o carro da liga.
    return Math.max(0, primeira);
  }

  /** Os números do perfil para o cartão do lobby (null sem corridas guardadas). */
  async perfilDaSala(apelido: string) {
    const perfil = await this.guardadas?.perfil(apelido, 0).catch(() => null);
    return perfil
      ? { pontos: perfil.pontos, vitorias: perfil.vitorias, corridas: perfil.corridas }
      : null;
  }

  /** As vitórias de cada um nos desafios entre os dois (desde sempre). */
  async placarDaSala(a: string, b: string) {
    const dupla = await this.guardadas?.dupla(a, b, new Date(0)).catch(() => null);
    return dupla ? { a: dupla.vitoriasDeA, b: dupla.vitoriasDeB } : { a: 0, b: 0 };
  }

  /**
   * Fecha uma corrida da sala: prêmio de cada jogador (como desafio), uma linha
   * guardada por dupla (placar e replay) e o resultado de cada um.
   */
  async fecharSala(sala: CorridaDaSalaParaFechar): Promise<Map<string, FimDaCorridaDTO>> {
    const { chegada, jogadores } = sala;
    const total = chegada.length;
    const hoje = diaDaCorrida(this.relogio.agora());
    const posicaoDe = (indice: number) => chegada.indexOf(indice) + 1;
    const ordem = [...jogadores].sort((a, b) => posicaoDe(a.indice) - posicaoDe(b.indice));
    const desde = this.comecoDoDia();
    const fins = new Map<string, FimDaCorridaDTO>();

    // As duplas: placar de antes e se ainda vale prêmio hoje.
    const duplas = new Map<string, { recentes: number; a: number; b: number }>();
    for (const [i, a] of jogadores.entries()) {
      for (const b of jogadores.slice(i + 1)) {
        const dupla = this.guardadas
          ? await this.guardadas.dupla(a.usuarioId, b.usuarioId, desde).catch(() => null)
          : null;
        duplas.set(`${a.indice}|${b.indice}`, {
          recentes: dupla?.recentes ?? 0,
          a: dupla?.vitoriasDeA ?? 0,
          b: dupla?.vitoriasDeB ?? 0,
        });
      }
    }
    const duplaDe = (x: number, y: number) =>
      duplas.get(`${Math.min(x, y)}|${Math.max(x, y)}`) ?? { recentes: 0, a: 0, b: 0 };

    // Uma linha guardada por dupla (o de índice menor larga), para o placar e o replay.
    const replays = new Map<number, string>();
    if (this.guardadas) {
      const donos = sala.carros.map(
        (_, indice) => jogadores.find((jogador) => jogador.indice === indice)?.apelido ?? null,
      );
      for (const [i, a] of jogadores.entries()) {
        for (const b of jogadores.slice(i + 1)) {
          const [piloto, adversario] = a.indice < b.indice ? [a, b] : [b, a];
          const { id } = await this.guardadas.guardar({
            tipo: 'desafio',
            versao: 35,
            clima: sala.clima,
            circuito: sala.circuito,
            semente: sala.semente,
            voltas: sala.voltas,
            pilotoId: piloto.usuarioId,
            adversarioId: adversario.usuarioId,
            carros: sala.carros,
            rival: adversario.indice,
            decisoes: { piloto: piloto.indice, porCarro: sala.porCarro, donos },
            vencedor: posicaoDe(piloto.indice) < posicaoDe(adversario.indice) ? 0 : 1,
            pontos: null,
            largada: sala.largada,
          });
          if (!replays.has(piloto.indice)) replays.set(piloto.indice, id);
          if (!replays.has(adversario.indice)) replays.set(adversario.indice, id);
        }
      }
    }

    for (const jogador of jogadores) {
      const posicao = posicaoDe(jogador.indice);
      const outros = jogadores.filter((outro) => outro.indice !== jogador.indice);
      const venceu = outros.every((outro) => posicao < posicaoDe(outro.indice));
      const premiada = outros.some(
        (outro) => duplaDe(jogador.indice, outro.indice).recentes < DESAFIOS_PREMIADOS_POR_DUPLA,
      );
      const premio = await this.loja.alterar(jogador.usuarioId, (atual) => {
        const corridasHoje = atual.dia === hoje ? atual.corridasHoje : 0;
        const parte = parteDoTamanho(sala.voltas, voltasDaCorrida(sala.circuito, 'normal'));
        const ganho = premiada
          ? comBonusDoVip(
              premioDaCorrida('desafio', posicao, total, corridasHoje, parte),
              atual.inventario.vip,
            )
          : 0;
        const carteira = {
          ...atual,
          creditos: atual.creditos + ganho,
          dia: hoje,
          corridasHoje: corridasHoje + 1,
        };
        return { carteira, resultado: { ganho, creditos: carteira.creditos, corridasHoje } };
      });
      const recompensas = await this.recompensar(jogador.usuarioId, sala.historico, posicao, {
        premiada: premiada && premio.corridasHoje < CORRIDAS_PREMIADAS_POR_DIA,
        carro: jogador.indice,
      });

      // Com duas pessoas, o placar entre vocês já com esta corrida.
      const outro = outros.length === 1 ? outros[0] : undefined;
      let placar: FimDaCorridaDTO['placar'] = null;
      if (outro) {
        const dupla = duplaDe(jogador.indice, outro.indice);
        const souA = jogador.indice < outro.indice;
        const antes = { voce: souA ? dupla.a : dupla.b, adversario: souA ? dupla.b : dupla.a };
        placar = {
          voce: antes.voce + (venceu ? 1 : 0),
          adversario: antes.adversario + (venceu ? 0 : 1),
        };
      }

      fins.set(jogador.usuarioId, {
        id: replays.get(jogador.indice) ?? null,
        tipo: 'desafio',
        posicao,
        total,
        venceu,
        creditosGanhos: premio.ganho,
        creditos: premio.creditos + (recompensas?.creditos ?? 0),
        ...(recompensas ? { recompensas } : {}),
        pontosGanhos: null,
        adversario: outro?.apelido ?? null,
        placar,
        sala: ordem.map((item) => ({
          apelido: item.apelido,
          posicao: posicaoDe(item.indice),
          voce: item.indice === jogador.indice,
        })),
      });
    }

    return fins;
  }

  /** O replay de uma corrida da sala: todos os jogadores e as decisões de cada um. */
  private refazerDaSala(guardada: CorridaGuardada, circuito: CircuitoDaCorrida): CorridaAoVivoDTO {
    const carros = guardada.carros as CarroNaLargada[];
    const sala = guardada.decisoes as DecisoesDaSala;
    const clima = guardada.clima ?? 'pista';
    const jogadores = sala.donos.flatMap((dono, indice) => (dono === null ? [] : [indice]));
    const corrida = refazerCorridaDaSala(
      {
        semente: guardada.semente,
        circuito,
        voltas: guardada.voltas ?? 12,
        carros,
        clima,
        boostQueRecarrega: guardada.versao >= 7,
        bandeirasPeloRegulamento: guardada.versao >= 9,
        regras2026: guardada.versao >= 11,
        realista: guardada.versao >= 13,
        asaAtiva: guardada.versao >= 15,
        pecasComCusto: guardada.versao >= 17,
        desgasteDasPecas: guardada.versao >= 19,
        overtakeNaHora: guardada.versao >= 21,
        overtakeNaPista: guardada.versao >= 23,
        tempoReal: guardada.versao >= 25,
        errosNaPista: guardada.versao >= 27,
        defesaAutomatica: guardada.versao >= 29,
        chuvaQuePara: guardada.versao >= 31,
        pitCompleto: guardada.versao >= 33,
        combustivel: guardada.versao >= 35,
        overtakeDaquiParaFrente: guardada.versao >= 29,
        ...(guardada.versao >= 29 ? { jogadores } : {}),
        ...largadaDoReplay(guardada.largada),
      },
      sala.porCarro,
    );
    return {
      circuito: circuito.id,
      voltas: corrida.voltas,
      tempoDaVolta: circuito.tempoDaVolta,
      pitCompleto: corrida.pitCompleto,
      clima,
      carros: carros.map((carro, indice) => carroNaTela(carro, sala.donos[indice] ?? null)),
      voce: sala.piloto,
      rival: guardada.rival,
      jogadores,
      voltasDaCorrida: corrida.historico,
    };
  }

  /** Cria um link de desafio com o carro da vaga, valendo por alguns dias. */
  async criarDesafio(usuarioId: string, pedido: PedidoDeDesafioDTO): Promise<DesafioDTO> {
    const repositorio = this.repositorio();
    const circuito = this.circuito(pedido.circuito);
    const { carro, inventario } = await this.carroDaVaga(usuarioId, pedido.vaga);
    const meu = carroParaCorrida(usuarioId, carro, inventario, ESTRATEGIA_PADRAO);
    if (!meu) {
      throw new ErroDaGaragem(422, 'BASE_NAO_LIBERADA', 'A base desse carro não existe.');
    }

    const codigo = randomBytes(6).toString('base64url');
    const expiraEm = new Date(
      this.relogio.agora().getTime() + DIAS_DO_LINK_DE_DESAFIO * 24 * 60 * 60 * 1000,
    );

    await repositorio.criarDesafio({
      codigo,
      criadorId: usuarioId,
      expiraEm,
      circuito: circuito.id,
      carro: paraLargada(comOPiloto(meu, inventario, false), pedido.pneu as Composto, pedido.motor),
      nota: fichaComInventario(carro, inventario)?.nota ?? 0,
    });

    const desafio = await this.desafio(codigo);
    if (!desafio) {
      throw new Error('O desafio não foi guardado.');
    }

    return desafio;
  }

  private async desafioValido(codigo: string) {
    const desafio = /^[\w-]{4,16}$/.test(codigo)
      ? await this.repositorio().buscarDesafio(codigo)
      : null;

    return desafio && desafio.expiraEm > this.relogio.agora() ? desafio : null;
  }

  /** O link de desafio, para quem abre (null se não existe ou expirou). */
  async desafio(codigo: string): Promise<DesafioDTO | null> {
    const desafio = await this.desafioValido(codigo);

    return (
      desafio && {
        codigo: desafio.codigo,
        criador: desafio.criador ?? '',
        circuito: desafio.circuito,
        carro: { nome: desafio.carro.nome, equipe: desafio.carro.equipe, nota: desafio.nota },
        categoria: categoriaDoVeiculo(desafio.carro.veiculo),
        expiraEm: desafio.expiraEm.toISOString(),
      }
    );
  }
}
