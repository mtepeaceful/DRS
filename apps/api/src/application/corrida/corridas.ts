import { randomBytes, randomUUID } from 'node:crypto';
import {
  type CarroMontadoDTO,
  type CarroNaCorrida,
  type CarroNaLargada,
  type CarroNaTela,
  type CircuitoDaCorrida,
  Classificacao,
  type Composto,
  type DecisaoDaClassificacao,
  efeitoDaReacao,
  esperaDasLuzes,
  type PedidoDaCorridaAoVivo,
  type PedidoDaReacaoDTO,
  CorridaAoVivo,
  type CorridaAoVivoDTO,
  carroNaTela,
  carroParaCorrida,
  carrosOficiais,
  climasDaCorrida,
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
  pontosDaCorrida,
  premioDaCorrida,
  problemaNoInventario,
  refazerCorridaAoVivo,
  juntarDecisao,
  type MudancaDaVoltaDTO,
  refazerCorridaAoVivoV2,
  refazerCorridaDaSala,
  simularCorrida,
  TAMANHOS_DA_CORRIDA,
  TIPO_DO_MODO,
  type TipoDeCorrida,
  voltasDaCorridaAntiga,
} from '@drs/contracts';
import { ErroDaGaragem } from '../garagem/erro-da-garagem.js';
import type { Loja } from '../garagem/loja.js';
import type {
  Candidato,
  CorridaGuardada,
  CorridaRepository,
  DecisoesDaSala,
  LargadaGuardada,
} from '../ports/corrida-repository.js';
import type { GaragemRepository } from '../ports/garagem-repository.js';
import { GridDaCorrida } from './grid-da-corrida.js';

export interface Relogio {
  agora: () => Date;
  sortear: () => number;
}

const RELOGIO_DE_VERDADE: Relogio = { agora: () => new Date(), sortear: Math.random };

/** Sem pedir volta por este tempo, a corrida termina sozinha no piloto automático. */
export const MINUTOS_PARADA = 10;

/** Confere o carro antes da largada: peças compradas, base liberada e teto. */
export function conferirCarroParaCorrer(carro: CarroMontadoDTO, inventario: InventarioDTO) {
  const problema = problemaNoInventario(carro, inventario);

  if (problema) {
    const codigos = {
      base: 'BASE_NAO_LIBERADA',
      peca: 'PECA_NAO_COMPRADA',
      teto: 'PASSA_DO_TETO',
    } as const;

    throw new ErroDaGaragem(
      422,
      codigos[problema.tipo],
      `O carro "${carro.nome}" não pode correr assim: confira peças, base e teto na garagem.`,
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
    ...(largada ? { luzes: { reacoes: largada.reacoes } } : {}),
  };
}

/** Uma corrida acontecendo: fica na memória do servidor, com a semente em segredo. */
interface Sessao {
  id: string;
  usuarioId: string;
  tipo: TipoDeCorrida;
  circuito: CircuitoDaCorrida;
  semente: number;
  clima: EscolhaDeClima;
  voltas: number;
  carros: CarroNaLargada[];
  /** A classificação (null no treino sem classificação). */
  classificacao: Classificacao | null;
  decisoesDaClassificacao: (DecisaoDaClassificacao | null)[];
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
  tocadaEm: number;
  fim: Promise<FimDaCorridaDTO> | null;
}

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
      luzes: { reacoes: sessao.largada.reacoes },
    };
  }

  protected circuito(id: string) {
    const circuito = circuitoDaCorrida(id);

    if (!circuito) {
      throw new ErroDaGaragem(404, 'CIRCUITO_DESCONHECIDO', 'Essa pista não existe.');
    }

    return circuito;
  }

  /** O carro da vaga, conferido e pronto para correr, com o inventário do dono. */
  protected async carroDaVaga(usuarioId: string, vaga: number) {
    const garagem = await this.garagens.buscar(usuarioId);
    const carro = garagem?.vagas[vaga] ?? null;

    if (!carro) {
      throw new ErroDaGaragem(422, 'VAGA_VAZIA', 'Guarde um carro nessa vaga antes de correr.');
    }

    const { inventario } = await this.loja.carteira(usuarioId);
    conferirCarroParaCorrer(carro, inventario);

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

  /** Um carro de outra pessoa que pode correr: base existe e cabe nas regras do dono. */
  private podeCorrer({ carro, inventario }: Candidato) {
    return carro.godMode || !inventario || !problemaNoInventario(carro, inventario);
  }

  /**
   * Sorteia o adversário entre quem tem pontos e nota parecidos. Se não houver,
   * abre a faixa aos poucos, até qualquer carro exposto.
   */
  private async sortearAdversario(usuarioId: string, pontos: number, nota: number) {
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
      const parecidos = candidatos.filter((candidato) => {
        const ficha = fichaComInventario(candidato.carro, candidato.inventario);
        return ficha && this.podeCorrer(candidato) && Math.abs(ficha.nota - nota) <= faixa.nota;
      });

      if (parecidos.length > 0) {
        return parecidos[Math.floor(this.relogio.sortear() * parecidos.length)] ?? null;
      }
    }

    return null;
  }

  /** O carro exposto no perfil do amigo, pronto para correr. */
  private async carroDoAmigo(usuarioId: string, apelido: string | undefined) {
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

    const carro =
      amigo && this.podeCorrer(amigo)
        ? carroParaCorrida(amigo.usuarioId, amigo.carro, amigo.inventario, ESTRATEGIA_PADRAO)
        : null;

    if (!amigo || !carro) {
      throw new ErroDaGaragem(
        404,
        'SEM_CARRO_EXPOSTO',
        'Esse perfil não tem carro exposto para correr.',
      );
    }

    return { usuarioId: amigo.usuarioId, apelido: amigo.apelido, carro };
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
        this.fecharClassificacao(sessao);
        sessao.corrida.terminar();
        await this.finalizar(sessao).catch(() => undefined);
      }
    }
  }

  /** Larga uma corrida ao vivo: o seu carro, os 22 pilotos oficiais e, se houver, outro usuário. */
  async largar(usuarioId: string, pedido: PedidoDeLargadaDTO): Promise<LargadaDTO> {
    await this.varrer();

    // Uma corrida por vez: a anterior termina no piloto automático.
    for (const sessao of this.sessoes.values()) {
      if (sessao.usuarioId === usuarioId && !sessao.fim) {
        this.fecharClassificacao(sessao);
        sessao.corrida.terminar();
        await this.finalizar(sessao);
      }
    }

    const tipo = TIPO_DO_MODO[pedido.modo];
    let circuito = this.circuito(pedido.circuito);
    let rival: { usuarioId: string; apelido: string | null; carro: CarroNaLargada } | null = null;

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

    if (pedido.modo === 'amigo') {
      const amigo = await this.carroDoAmigo(usuarioId, pedido.apelido);
      rival = { ...amigo, carro: paraLargada(amigo.carro, 'medio', 'normal') };
    }

    const { carro, inventario } = await this.carroDaVaga(usuarioId, pedido.vaga);
    await this.conferirLimite(usuarioId);
    const meu = carroParaCorrida(usuarioId, carro, inventario, ESTRATEGIA_PADRAO);
    if (!meu) {
      throw new ErroDaGaragem(422, 'BASE_NAO_LIBERADA', 'A base desse carro não existe.');
    }

    if (pedido.modo === 'valendo') {
      const { pontos } = await this.loja.carteira(usuarioId);
      const nota = fichaComInventario(carro, inventario)?.nota ?? 0;
      const sorteado = await this.sortearAdversario(usuarioId, pontos, nota);
      const carroDele =
        sorteado &&
        carroParaCorrida(
          sorteado.usuarioId,
          sorteado.carro,
          sorteado.inventario,
          ESTRATEGIA_PADRAO,
        );
      if (!sorteado || !carroDele) {
        throw new ErroDaGaragem(
          404,
          'SEM_ADVERSARIO',
          'Ainda não há outro carro exposto para correr. Chame um amigo!',
        );
      }
      rival = {
        usuarioId: sorteado.usuarioId,
        apelido: sorteado.apelido,
        carro: paraLargada(carroDele, 'medio', 'normal'),
      };
    }

    const semente = novaSemente(this.relogio.sortear);
    const voltas = TAMANHOS_DA_CORRIDA[pedido.tamanho];
    const clima = pedido.clima ?? 'pista';
    const climaDaLargada = climasDaCorrida(semente, circuito, voltas, clima)[0] ?? 'seco';

    const carros: CarroNaLargada[] = [paraLargada(meu, pedido.pneu, pedido.motor)];
    const tela: CarroNaTela[] = [carroNaTela(carros[0] as CarroNaLargada, null)];

    if (rival) {
      // O adversário larga com o pneu certo para o clima da largada.
      const certo = pneuDoClima(climaDaLargada);
      if (certo) rival.carro = { ...rival.carro, pneu: certo };
      carros.push(rival.carro);
      tela.push(carroNaTela(rival.carro, rival.apelido));
    }

    for (const oficial of carrosOficiais(
      this.grid.atual(),
      circuito,
      semente,
      climaDaLargada,
      carros.length,
    )) {
      carros.push(oficial);
      tela.push(carroNaTela(oficial, null));
    }

    const id = randomUUID();
    // Só o treino pode largar sem classificação.
    const classificar = pedido.modo === 'treino' ? pedido.classificacao !== false : true;
    const sessao: Sessao = {
      id,
      usuarioId,
      tipo,
      circuito,
      semente,
      clima,
      voltas,
      carros,
      classificacao: null,
      decisoesDaClassificacao: [],
      // Quem joga começa sem reação (largada média); os outros reagem pela sorte.
      largada: { grid: null, reacoes: { 0: null } },
      luzes: { pedidas: false, apagouEm: null, feita: false },
      tela,
      corrida: null as unknown as CorridaAoVivo,
      rival: rival ? 1 : null,
      rivalId: rival?.usuarioId ?? null,
      rivalApelido: rival?.apelido ?? null,
      decisoes: [],
      tocadaEm: this.relogio.agora().getTime(),
      fim: null,
    };
    if (classificar) sessao.classificacao = new Classificacao(this.pedidoDa(sessao));
    sessao.corrida = new CorridaAoVivo(this.pedidoDa(sessao));
    const largada = sessao.corrida.largada();
    this.sessoes.set(id, sessao);

    return {
      id,
      circuito: circuito.id,
      voltas,
      tempoDaVolta: circuito.tempoDaVolta,
      clima,
      carros: tela,
      voce: 0,
      rival: rival ? 1 : null,
      voltasDaCorrida: [largada],
      preparacao: { classificacao: classificar, luzes: true },
    };
  }

  /**
   * Corre a próxima sessão da classificação com a sua escolha (null: a equipe
   * decide). Depois do Q3, o grid muda e a largada volta nova.
   */
  async classificar(usuarioId: string, id: string, decisao: DecisaoDaClassificacao | null) {
    const sessao = this.sessao(usuarioId, id);
    const classificacao = sessao.classificacao;

    if (!classificacao || classificacao.terminou || sessao.decisoes.length > 0) {
      throw new ErroDaGaragem(
        409,
        'CLASSIFICACAO_ENCERRADA',
        'A classificação desta corrida já acabou.',
      );
    }

    const resultado = classificacao.proximaSessao(decisao ? new Map([[0, decisao]]) : new Map());
    sessao.decisoesDaClassificacao.push(decisao);
    let largada = null;
    if (classificacao.terminou) {
      sessao.largada.grid = classificacao.grid();
      sessao.corrida = new CorridaAoVivo(this.pedidoDa(sessao));
      largada = sessao.corrida.largada();
    }

    return { sessao: resultado, largada };
  }

  /** A classificação que ficou pela metade termina no automático (o grid muda). */
  private fecharClassificacao(sessao: Sessao) {
    const classificacao = sessao.classificacao;
    if (!classificacao || classificacao.terminou) return;
    classificacao.terminar();
    sessao.largada.grid = classificacao.grid();
    if (sessao.decisoes.length === 0) sessao.corrida = new CorridaAoVivo(this.pedidoDa(sessao));
  }

  /**
   * Acende as luzes: a resposta só sai quando elas apagam, num tempo sorteado
   * aqui (a tela não sabe antes). A reação é medida a partir daí.
   */
  async acenderAsLuzes(usuarioId: string, id: string) {
    const sessao = this.sessao(usuarioId, id);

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
    const sessao = this.sessao(usuarioId, id);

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
    const efeito = efeitoDaReacao(reacao);
    return { reacao: reacao !== null && reacao < 0 ? null : reacao, ...efeito };
  }

  private sessao(usuarioId: string, id: string) {
    const sessao = this.sessoes.get(id);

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

  /** Anda uma volta com a sua decisão. Na última, devolve também o resultado. */
  async volta(usuarioId: string, id: string, decisao: DecisaoDaVolta) {
    const sessao = this.sessao(usuarioId, id);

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
    sessao.decisoes.push(decisao);
    const volta = sessao.corrida.proximaVolta(new Map([[0, decisao]]));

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
    const sessao = this.sessao(usuarioId, id);
    const andadas = sessao.decisoes.length;

    if (sessao.fim || mudanca.volta > andadas || mudanca.volta < Math.max(1, andadas - 1)) {
      throw new ErroDaGaragem(
        409,
        'VOLTA_JA_PASSOU',
        'Essa volta já passou. A decisão vale para a próxima.',
      );
    }

    const decisoes = [...sessao.decisoes];
    decisoes[mudanca.volta - 1] = juntarDecisao(decisoes[mudanca.volta - 1], mudanca.decisao);

    sessao.corrida = refazerCorridaAoVivo(this.pedidoDa(sessao), 0, decisoes, andadas);
    sessao.decisoes = decisoes;

    return { voltas: sessao.corrida.historico.slice(mudanca.volta) };
  }

  /** Pula para o fim: as voltas que faltam andam no piloto automático. */
  async terminar(usuarioId: string, id: string) {
    const sessao = this.sessao(usuarioId, id);
    this.fecharClassificacao(sessao);
    sessao.luzes.feita = true;
    const voltas = sessao.corrida.terminar();
    return { voltas, fim: await this.finalizar(sessao) };
  }

  /** Fecha a corrida uma vez só: prêmio, pontos, placar e replay guardado. */
  private finalizar(sessao: Sessao) {
    sessao.fim ??= this.fechar(sessao).finally(() => {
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
    const premiada = !dupla || dupla.recentes < DESAFIOS_PREMIADOS_POR_DUPLA;

    const premio = await this.loja.alterar(usuarioId, (atual) => {
      const corridasHoje = atual.dia === hoje ? atual.corridasHoje : 0;
      const ganho = premiada ? premioDaCorrida(tipo, posicao, total, corridasHoje) : 0;
      const pontosGanhos = tipo === 'ranking' ? pontosDaCorrida(atual.pontos, venceu) : null;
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

      return { carteira, resultado: { ganho, creditos: carteira.creditos, pontosGanhos } };
    });

    if (tipo === 'desafio' && rivalId && premiada) {
      await this.loja.alterar(rivalId, (atual) => ({
        carteira: { ...atual, creditos: atual.creditos + premioDaCorrida('desafio', 1, 1, 0) },
        resultado: null,
      }));
    }

    let id: string | null = null;
    if (tipo !== 'treino' && rival !== null) {
      ({ id } = await this.repositorio().guardar({
        tipo,
        versao: 8,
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

    return {
      id,
      tipo,
      posicao,
      total,
      venceu,
      creditosGanhos: premio.ganho,
      creditos: premio.creditos,
      pontosGanhos: premio.pontosGanhos,
      adversario: sessao.rivalApelido,
      placar: dupla
        ? {
            voce: dupla.vitoriasDeA + (venceu ? 1 : 0),
            adversario: dupla.vitoriasDeB + (venceu ? 0 : 1),
          }
        : null,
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
    if (guardada.versao === 5 || guardada.versao === 7 || guardada.versao === 9) {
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
      guardada.versao === 8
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
                boostQueRecarrega: guardada.versao === 6 || guardada.versao === 8,
                bandeirasPeloRegulamento: guardada.versao === 8,
                ...largadaDoReplay(guardada.largada),
              },
              0,
              Array.isArray(guardada.decisoes) ? guardada.decisoes : [],
            );
      return {
        circuito: circuito.id,
        voltas: corrida.voltas,
        tempoDaVolta: circuito.tempoDaVolta,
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

  /** O grid oficial de agora (para a sala largar com os mesmos pilotos). */
  gridAtual() {
    return this.grid.atual();
  }

  /** Para a sala: dá erro se o usuário já correu demais hoje. */
  async conferirLimiteDoDia(usuarioId: string) {
    await this.conferirLimite(usuarioId);
  }

  /**
   * O carro de uma vaga para o lobby da sala: o carro, a nota e, se não pode
   * correr, o motivo (sem dar erro, para aparecer no cartão).
   */
  async carroDaSala(usuarioId: string, vaga: number) {
    const garagem = await this.garagens.buscar(usuarioId);
    const carro = garagem?.vagas[vaga] ?? null;
    if (!carro) {
      return { carro: null, nota: null, problema: 'VAGA_VAZIA', largada: null };
    }

    const { inventario } = await this.loja.carteira(usuarioId);
    const problema = problemaNoInventario(carro, inventario);
    const largada = problema
      ? null
      : carroParaCorrida(usuarioId, carro, inventario, ESTRATEGIA_PADRAO);

    return {
      carro,
      nota: fichaComInventario(carro, inventario)?.nota ?? null,
      problema: problema ? problema.tipo : largada ? null : 'BASE_NAO_LIBERADA',
      largada,
    };
  }

  /** A primeira vaga com carro na garagem (para o lobby já começar com um). */
  async primeiraVaga(usuarioId: string) {
    const garagem = await this.garagens.buscar(usuarioId);
    const vaga = garagem?.vagas.findIndex(Boolean) ?? -1;
    return vaga >= 0 ? vaga : null;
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
            versao: 9,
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
        const ganho = premiada ? premioDaCorrida('desafio', posicao, total, corridasHoje) : 0;
        const carteira = {
          ...atual,
          creditos: atual.creditos + ganho,
          dia: hoje,
          corridasHoje: corridasHoje + 1,
        };
        return { carteira, resultado: { ganho, creditos: carteira.creditos } };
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
        creditos: premio.creditos,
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
    const corrida = refazerCorridaDaSala(
      {
        semente: guardada.semente,
        circuito,
        voltas: guardada.voltas ?? 12,
        carros,
        clima,
        boostQueRecarrega: guardada.versao === 7 || guardada.versao === 9,
        bandeirasPeloRegulamento: guardada.versao === 9,
        ...largadaDoReplay(guardada.largada),
      },
      sala.porCarro,
    );
    const jogadores = sala.donos.flatMap((dono, indice) => (dono === null ? [] : [indice]));

    return {
      circuito: circuito.id,
      voltas: corrida.voltas,
      tempoDaVolta: circuito.tempoDaVolta,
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
      carro: paraLargada(meu, pedido.pneu as Composto, pedido.motor),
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
        expiraEm: desafio.expiraEm.toISOString(),
      }
    );
  }
}
