import { randomBytes } from 'node:crypto';
import {
  type CarroMontadoDTO,
  type CarroNaCorrida,
  type CarroNaLargada,
  type CarroNaTela,
  animacaoDaSessao,
  type CircuitoDaCorrida,
  type AcaoNaVolta,
  Classificacao,
  type ResultadoDaSessao,
  type Composto,
  type ConfiguracaoDaSalaDTO,
  CorridaAoVivo,
  carroDoMontado,
  carroNaTela,
  divisaoDaCategoria,
  nomeDaCategoria,
  circuitoDaCorrida,
  climasDaCorrida,
  type DecisaoDaClassificacao,
  type DecisaoDaVolta,
  efeitoDaReacao,
  esperaDasLuzes,
  ESPERA_DA_VOLTA_NA_SALA,
  ESPERA_DE_QUEM_CAIU,
  esperaDoFimNaSala,
  type EstadoDaSalaDTO,
  type FaseDaSala,
  type FimDaCorridaDTO,
  type InventarioDTO,
  JANELA_DA_REACAO,
  juntarDecisao,
  semAParada,
  MAXIMO_DE_JOGADORES_NA_SALA,
  MINUTOS_DA_SALA_PARADA,
  type MensagemDaSala,
  type MensagemParaASala,
  type MudancaDaVoltaDTO,
  type ModoDoMotor,
  novaSemente,
  paraLargada,
  type PedidoDaCorridaAoVivo,
  refazerCorridaDaSala,
  TEMPO_PARA_DECIDIR,
  type ResumoDaSalaDTO,
  voltasDaCorrida,
} from '@drs/contracts';
import { ErroDaGaragem } from '../garagem/erro-da-garagem.js';
import type { LargadaGuardada } from '../ports/corrida-repository.js';
import { comOPiloto, type Corridas, type Relogio } from './corridas.js';

/** Os tempos da classificação e das luzes na sala, em ms (menores nos testes). */
export interface TemposDaSala {
  /** A espera pelas escolhas antes de cada sessão. */
  decidir: number;
  /** A animação de cada sessão na tela, pelo número de carros nela. */
  sessao: (carros: number) => number;
  /** Quanto as luzes ficam acesas antes de apagar (sorteado). */
  luzes: (sortear: () => number) => number;
  /** A espera pelas reações depois de apagar. */
  reacao: number;
}

const TEMPOS_DA_SALA: TemposDaSala = {
  decidir: (TEMPO_PARA_DECIDIR + 1) * 1000,
  sessao: (carros) => animacaoDaSessao(carros) + 500,
  luzes: esperaDasLuzes,
  reacao: JANELA_DA_REACAO,
};

/** A preparação da corrida da sala: classificação, luzes e a largada. */
interface Preparo {
  etapa: 'classificacao' | 'luzes' | 'corrida';
  classificacao: Classificacao;
  /** As escolhas que chegaram para a sessão da vez, pelo índice do carro. */
  decisoes: Map<number, DecisaoDaClassificacao>;
  respondidas: Set<number>;
  apagouEm: number | null;
  /** As escolhas da sessão da vez estão abertas (esperando o prazo). */
  decidindo: boolean;
  largada: LargadaGuardada;
  espera: ReturnType<typeof setTimeout> | null;
}

/** Uma conexão aberta com a sala (um WebSocket, ou um dublê nos testes). */
export interface ConexaoDaSala {
  enviar(mensagem: MensagemDaSala): void;
  fechar(): void;
}

/** Um erro da sala que fala de alguém (o navegador monta a frase no idioma do site). */
export class ErroDaSala extends ErroDaGaragem {
  constructor(
    status: ErroDaGaragem['status'],
    codigo: string,
    mensagem: string,
    readonly apelido: string,
  ) {
    super(status, codigo, mensagem);
  }
}

/** O bilhete vale por pouco tempo e uma vez só. */
const VALIDADE_DO_BILHETE = 60_000;

/** Salas abertas ao mesmo tempo, no máximo (a memória do servidor é pequena). */
const MAXIMO_DE_SALAS = 300;

interface Jogador {
  usuarioId: string;
  apelido: string;
  pronto: boolean;
  vaga: number | null;
  pneu: Composto;
  motor: ModoDoMotor;
  carro: CarroMontadoDTO | null;
  nota: number | null;
  problema: string | null;
  largada: CarroNaCorrida | null;
  perfil: { pontos: number; vitorias: number; corridas: number } | null;
  conexoes: Set<ConexaoDaSala>;
  /** Quando caiu a última conexão (null se está conectado). */
  caiuEm: number | null;
}

interface CorridaDaSala {
  circuito: CircuitoDaCorrida;
  semente: number;
  clima: ConfiguracaoDaSalaDTO['clima'];
  carros: CarroNaLargada[];
  tela: CarroNaTela[];
  motor: CorridaAoVivo;
  /** O índice do carro de cada jogador (pelo usuário). */
  indices: Map<string, number>;
  apelidos: Map<string, string>;
  porCarro: (DecisaoDaVolta | null)[][];
  /** Decisões que já chegaram para a próxima volta, pelo índice do carro. */
  pedidos: Map<number, DecisaoDaVolta>;
  espera: ReturnType<typeof setTimeout> | null;
  fins: Map<string, FimDaCorridaDTO> | null;
  andando: boolean;
  /** A espera do resultado depois da última volta (até as telas chegarem ao fim). */
  fechamento: ReturnType<typeof setTimeout> | null;
  preparo: Preparo;
}

interface Sala {
  codigo: string;
  anfitriaoId: string;
  configuracao: ConfiguracaoDaSalaDTO;
  jogadores: Jogador[];
  corrida: CorridaDaSala | null;
  tocadaEm: number;
  /** Placar entre duas pessoas: chave "a|b" (ids em ordem), vitórias de a e de b. */
  placares: Map<string, { a: number; b: number }>;
}

/**
 * As salas ao vivo: lobby, corrida compartilhada e resultado. Tudo na memória
 * (uma instância só no Render); quem chega pelo WebSocket entra com um bilhete
 * pedido pela conta.
 */
export class Salas {
  private readonly salas = new Map<string, Sala>();
  private readonly bilhetes = new Map<
    string,
    { codigo: string; usuarioId: string; apelido: string; expira: number }
  >();

  constructor(
    private readonly corridas: Corridas,
    private readonly relogio: Pick<Relogio, 'agora' | 'sortear'> = {
      agora: () => new Date(),
      sortear: Math.random,
    },
    /** A espera pela próxima volta (menor nos testes). */
    private readonly esperaDaVolta = ESPERA_DA_VOLTA_NA_SALA,
    /** Quanto o resultado espera depois da última volta (ms), pelo tempo da volta. */
    private readonly esperaDoFim: number | ((tempoDaVolta: number) => number) = esperaDoFimNaSala,
    tempos: Partial<TemposDaSala> = {},
  ) {
    this.tempos = { ...TEMPOS_DA_SALA, ...tempos };
  }

  private readonly tempos: TemposDaSala;

  private agora() {
    return this.relogio.agora().getTime();
  }

  private circuito(id: string) {
    const circuito = circuitoDaCorrida(id);
    if (!circuito) {
      throw new ErroDaGaragem(404, 'CIRCUITO_DESCONHECIDO', 'Essa pista não existe.');
    }
    return circuito;
  }

  private sala(codigo: string) {
    const sala = this.salas.get(codigo);
    if (!sala) {
      throw new ErroDaGaragem(404, 'SALA_NAO_EXISTE', 'Essa sala não existe ou já fechou.');
    }
    return sala;
  }

  /** Cria uma sala com quem pediu como anfitrião. */
  criar(usuarioId: string, configuracao: ConfiguracaoDaSalaDTO) {
    this.varrer();
    this.circuito(configuracao.circuito);
    if (this.salas.size >= MAXIMO_DE_SALAS) {
      throw new ErroDaGaragem(
        429,
        'MUITAS_SALAS',
        'Muitas salas abertas agora. Tente daqui a pouco.',
      );
    }

    // Uma sala por anfitrião: a anterior, se ainda está no lobby, fecha.
    for (const sala of [...this.salas.values()]) {
      if (sala.anfitriaoId === usuarioId && !sala.corrida) this.fecharSala(sala);
    }

    const codigo = randomBytes(6).toString('base64url');
    this.salas.set(codigo, {
      codigo,
      anfitriaoId: usuarioId,
      configuracao,
      jogadores: [],
      corrida: null,
      tocadaEm: this.agora(),
      placares: new Map(),
    });
    return { codigo };
  }

  /** O resumo do link, para quem ainda não entrou. */
  resumo(codigo: string): ResumoDaSalaDTO | null {
    const sala = this.salas.get(codigo);
    if (!sala) return null;
    const anfitriao = sala.jogadores.find((jogador) => jogador.usuarioId === sala.anfitriaoId);
    return {
      codigo,
      anfitriao: anfitriao?.apelido ?? '',
      configuracao: sala.configuracao,
      jogadores: sala.jogadores.length,
      fase: this.fase(sala),
    };
  }

  /** Um bilhete de uso único para abrir o WebSocket desta sala. */
  bilhete(codigo: string, usuarioId: string, apelido: string) {
    const sala = this.sala(codigo);
    const membro = sala.jogadores.some((jogador) => jogador.usuarioId === usuarioId);
    if (!membro) this.conferirEntrada(sala);

    const bilhete = randomBytes(24).toString('base64url');
    const agora = this.agora();
    for (const [chave, item] of this.bilhetes) {
      if (item.expira < agora) this.bilhetes.delete(chave);
    }
    this.bilhetes.set(bilhete, {
      codigo,
      usuarioId,
      apelido,
      expira: agora + VALIDADE_DO_BILHETE,
    });
    return { bilhete };
  }

  private conferirEntrada(sala: Sala) {
    if (sala.corrida) {
      throw new ErroDaGaragem(409, 'SALA_CORRENDO', 'A corrida dessa sala já começou.');
    }
    if (sala.jogadores.length >= MAXIMO_DE_JOGADORES_NA_SALA) {
      throw new ErroDaGaragem(
        409,
        'SALA_CHEIA',
        `A sala está cheia (máximo de ${MAXIMO_DE_JOGADORES_NA_SALA}).`,
      );
    }
  }

  /**
   * Abre a conexão de quem trouxe o bilhete: entra na sala (ou volta, se caiu)
   * e recebe a sala e, se a corrida está andando, tudo o que já aconteceu.
   */
  async conectar(codigo: string, bilhete: string, conexao: ConexaoDaSala) {
    const dono = this.bilhetes.get(bilhete);
    this.bilhetes.delete(bilhete);
    if (!dono || dono.codigo !== codigo || dono.expira < this.agora()) {
      throw new ErroDaGaragem(401, 'BILHETE_INVALIDO', 'Entre na sala de novo pelo link.');
    }

    const sala = this.sala(codigo);
    let jogador = sala.jogadores.find((item) => item.usuarioId === dono.usuarioId);

    if (!jogador) {
      this.conferirEntrada(sala);
      jogador = {
        usuarioId: dono.usuarioId,
        apelido: dono.apelido,
        pronto: false,
        vaga: null,
        pneu: 'medio',
        motor: 'normal',
        carro: null,
        nota: null,
        problema: 'VAGA_VAZIA',
        largada: null,
        perfil: null,
        conexoes: new Set(),
        caiuEm: null,
      };
      // Quem criou fica sempre em primeiro.
      if (dono.usuarioId === sala.anfitriaoId) sala.jogadores.unshift(jogador);
      else sala.jogadores.push(jogador);

      const novo = jogador;
      const [vaga, perfil] = await Promise.all([
        this.corridas.primeiraVaga(novo.usuarioId).catch(() => null),
        this.corridas.perfilDaSala(novo.apelido),
      ]);
      novo.perfil = perfil;
      if (vaga !== null) await this.trocarCarro(sala, novo, vaga);
      await this.carregarPlacares(sala);
    }

    jogador.conexoes.add(conexao);
    jogador.caiuEm = null;
    sala.tocadaEm = this.agora();

    const corrida = sala.corrida;
    if (corrida) {
      const indice = corrida.indices.get(jogador.usuarioId);
      if (indice !== undefined) {
        conexao.enviar({ tipo: 'largada', corrida: this.corridaParaTela(corrida, indice) });
        // No meio da preparação: o que está aberto agora (a escolha ou as luzes).
        const { preparo } = corrida;
        if (preparo.etapa === 'classificacao' && preparo.decidindo) {
          conexao.enviar(this.horaDeDecidir(preparo.classificacao, indice));
        } else if (preparo.etapa === 'luzes') {
          conexao.enviar({ tipo: 'luzes' });
          if (preparo.apagouEm !== null) conexao.enviar({ tipo: 'apagar' });
        }
      }
    }
    this.avisarTodos(sala);

    return jogador.usuarioId;
  }

  /** A conexão caiu: o jogador fica, e o carro segue no automático se a corrida anda. */
  desconectar(codigo: string, usuarioId: string, conexao: ConexaoDaSala) {
    const sala = this.salas.get(codigo);
    const jogador = sala?.jogadores.find((item) => item.usuarioId === usuarioId);
    if (!sala || !jogador) return;

    jogador.conexoes.delete(conexao);
    if (jogador.conexoes.size === 0) {
      jogador.caiuEm = this.agora();
      jogador.pronto = false;
    }
    this.conferirVolta(sala);
    this.avisarTodos(sala);
  }

  /** Uma mensagem do navegador. Erros voltam só para quem mandou. */
  async receber(codigo: string, usuarioId: string, mensagem: MensagemParaASala) {
    const sala = this.sala(codigo);
    const jogador = sala.jogadores.find((item) => item.usuarioId === usuarioId);
    if (!jogador) {
      throw new ErroDaGaragem(403, 'FORA_DA_SALA', 'Você não está nessa sala.');
    }
    sala.tocadaEm = this.agora();
    const anfitriao = usuarioId === sala.anfitriaoId;

    switch (mensagem.tipo) {
      case 'configuracao': {
        if (!anfitriao) {
          throw new ErroDaGaragem(403, 'SO_O_ANFITRIAO', 'Só quem criou a sala muda a corrida.');
        }
        if (sala.corrida) return;
        this.circuito(mensagem.configuracao.circuito);
        sala.configuracao = mensagem.configuracao;
        for (const item of sala.jogadores) item.pronto = false;
        break;
      }
      case 'carro': {
        if (sala.corrida) return;
        jogador.pneu = mensagem.pneu;
        jogador.motor = mensagem.motor;
        if (mensagem.vaga !== jogador.vaga) {
          jogador.pronto = false;
          await this.trocarCarro(sala, jogador, mensagem.vaga);
        }
        break;
      }
      case 'pronto': {
        if (sala.corrida) return;
        if (mensagem.pronto && (!jogador.carro || jogador.problema)) {
          throw new ErroDaGaragem(
            422,
            'CARRO_NAO_PODE_CORRER',
            'Escolha um carro que possa correr antes de ficar pronto.',
          );
        }
        jogador.pronto = mensagem.pronto;
        break;
      }
      case 'largar': {
        if (!anfitriao) {
          throw new ErroDaGaragem(403, 'SO_O_ANFITRIAO', 'Só quem criou a sala dá a largada.');
        }
        await this.largar(sala);
        return;
      }
      case 'volta': {
        // O Pit Pop é só da corrida sozinho (o servidor não confere a jogada na sala).
        const decisao = semAParada(mensagem.decisao);
        this.pedirVolta(sala, jogador, mensagem.numero, decisao);
        return;
      }
      case 'decisao': {
        const decisao = semAParada(mensagem.decisao);
        this.mudarDecisao(sala, jogador, { ...mensagem, decisao });
        return;
      }
      case 'sair': {
        this.sair(sala, jogador);
        return;
      }
      case 'classificacao': {
        this.escolherNaClassificacao(sala, jogador, mensagem.passo, mensagem.decisao);
        return;
      }
      case 'acao': {
        this.agirNaVolta(sala, jogador, mensagem.passo, mensagem.acao);
        return;
      }
      case 'reacao': {
        this.reagir(sala, jogador, mensagem.reacao, mensagem.queimou);
        return;
      }
    }

    this.avisarTodos(sala);
  }

  /** A categoria do carro do jogador (sem carro ainda, nenhuma). */
  private categoriaDe(jogador?: Jogador) {
    return jogador?.carro ? (carroDoMontado(jogador.carro)?.categoria ?? 'F1') : undefined;
  }

  /** Troca o carro. A sala corre com a categoria de quem criou: os outros acompanham. */
  private async trocarCarro(sala: Sala, jogador: Jogador, vaga: number) {
    jogador.vaga = vaga;
    const anfitriao = sala.jogadores.find((item) => item.usuarioId === sala.anfitriaoId);
    const ehAnfitriao = anfitriao === jogador;
    const antes = this.categoriaDe(anfitriao);
    const escolhido = await this.corridas.carroDaSala(
      jogador.usuarioId,
      vaga,
      ehAnfitriao ? undefined : antes,
    );
    if (jogador.vaga !== vaga) return;
    jogador.carro = escolhido.carro;
    jogador.nota = escolhido.nota;
    jogador.problema = escolhido.problema;
    jogador.largada = escolhido.largada;

    if (ehAnfitriao && this.categoriaDe(jogador) !== antes) {
      for (const outro of sala.jogadores) {
        if (outro === jogador || outro.vaga === null) continue;
        outro.pronto = false;
        await this.trocarCarro(sala, outro, outro.vaga);
      }
    }
  }

  private chaveDoPlacar(a: string, b: string) {
    return a < b ? `${a}|${b}` : `${b}|${a}`;
  }

  /** Busca o placar das duplas que ainda não estão na memória da sala. */
  private async carregarPlacares(sala: Sala, deNovo = false) {
    for (const [i, a] of sala.jogadores.entries()) {
      for (const b of sala.jogadores.slice(i + 1)) {
        const chave = this.chaveDoPlacar(a.usuarioId, b.usuarioId);
        if (!deNovo && sala.placares.has(chave)) continue;
        const [x, y] = a.usuarioId < b.usuarioId ? [a, b] : [b, a];
        sala.placares.set(chave, await this.corridas.placarDaSala(x.usuarioId, y.usuarioId));
      }
    }
  }

  private sair(sala: Sala, jogador: Jogador) {
    for (const conexao of jogador.conexoes) conexao.fechar();
    jogador.conexoes.clear();

    if (sala.corrida) {
      // Na corrida, o carro segue no automático até o fim.
      jogador.caiuEm = this.agora();
      this.conferirVolta(sala);
      this.avisarTodos(sala);
      return;
    }

    sala.jogadores = sala.jogadores.filter((item) => item !== jogador);
    this.passarAnfitriao(sala);
  }

  /** Se quem criou saiu, o próximo vira anfitrião; sala vazia fecha. */
  private passarAnfitriao(sala: Sala) {
    if (sala.jogadores.length === 0) {
      this.fecharSala(sala);
      return;
    }
    if (!sala.jogadores.some((item) => item.usuarioId === sala.anfitriaoId)) {
      sala.anfitriaoId = (sala.jogadores[0] as Jogador).usuarioId;
    }
    this.avisarTodos(sala);
  }

  private fecharSala(sala: Sala) {
    if (sala.corrida?.espera) clearTimeout(sala.corrida.espera);
    for (const jogador of sala.jogadores) {
      for (const conexao of jogador.conexoes) conexao.fechar();
    }
    this.salas.delete(sala.codigo);
  }

  private conectado(jogador: Jogador) {
    return jogador.conexoes.size > 0;
  }

  private async largar(sala: Sala) {
    if (sala.corrida) return;

    // Quem caiu e não voltou fica de fora.
    const limite = this.agora() - ESPERA_DE_QUEM_CAIU;
    sala.jogadores = sala.jogadores.filter(
      (item) => this.conectado(item) || (item.caiuEm ?? 0) > limite,
    );

    const outros = sala.jogadores.filter((item) => item.usuarioId !== sala.anfitriaoId);
    if (outros.length === 0) {
      throw new ErroDaGaragem(
        409,
        'SALA_SEM_AMIGOS',
        'Chame pelo menos um amigo para a sala antes de largar.',
      );
    }
    const semCarro = sala.jogadores.find((item) => !item.largada || item.problema);
    if (semCarro) {
      throw new ErroDaSala(
        409,
        'CARRO_NAO_PODE_CORRER',
        `@${semCarro.apelido} ainda não escolheu um carro que possa correr.`,
        semCarro.apelido,
      );
    }
    const naoPronto = outros.find((item) => !item.pronto);
    if (naoPronto) {
      throw new ErroDaSala(
        409,
        'FALTA_FICAR_PRONTO',
        `Falta @${naoPronto.apelido} ficar pronto.`,
        naoPronto.apelido,
      );
    }
    const inventarios = new Map<string, InventarioDTO>();
    for (const jogador of sala.jogadores) {
      inventarios.set(jogador.usuarioId, await this.corridas.inventarioDe(jogador.usuarioId));
      try {
        await this.corridas.conferirLimiteDoDia(jogador.usuarioId);
      } catch {
        throw new ErroDaSala(
          429,
          'LIMITE_DO_DIA',
          `@${jogador.apelido} já correu bastante hoje e só volta amanhã.`,
          jogador.apelido,
        );
      }
    }

    // Um kart não divide a pista com um F1: todos com a categoria de quem criou.
    const anfitriao = sala.jogadores.find((item) => item.usuarioId === sala.anfitriaoId);
    const categoria = this.categoriaDe(anfitriao) ?? 'F1';
    const deOutra = sala.jogadores.find((item) => this.categoriaDe(item) !== categoria);
    if (deOutra) {
      throw new ErroDaSala(
        409,
        'OUTRA_CATEGORIA',
        `@${deOutra.apelido} está com um carro de outra categoria. A sala corre de ${nomeDaCategoria(categoria)}.`,
        deOutra.apelido,
      );
    }

    const circuito = this.circuito(sala.configuracao.circuito);
    const semente = novaSemente(this.relogio.sortear);
    const voltas = voltasDaCorrida(sala.configuracao.circuito, sala.configuracao.tamanho);
    const clima = sala.configuracao.clima;
    const climas = climasDaCorrida(semente, circuito, voltas, clima);
    const climaDaLargada = climas[0] ?? 'seco';
    const chove = climas.some((daVolta) => daVolta !== 'seco');

    const carros: CarroNaLargada[] = [];
    const tela: CarroNaTela[] = [];
    const indices = new Map<string, number>();
    const apelidos = new Map<string, string>();
    for (const jogador of sala.jogadores) {
      const carro = paraLargada(
        comOPiloto(
          jogador.largada as CarroNaCorrida,
          inventarios.get(jogador.usuarioId) ?? null,
          chove,
        ),
        jogador.pneu,
        jogador.motor,
      );
      indices.set(jogador.usuarioId, carros.length);
      apelidos.set(jogador.usuarioId, jogador.apelido);
      carros.push(carro);
      tela.push(carroNaTela(carro, jogador.apelido));
    }
    for (const oficial of this.corridas.oficiaisDaPista(
      divisaoDaCategoria(categoria),
      circuito,
      semente,
      climaDaLargada,
      carros.length,
    )) {
      carros.push(oficial.carro);
      tela.push(oficial.tela);
    }

    const largada: LargadaGuardada = { grid: null, reacoes: {}, facil: true };
    const jogadores = [...indices.values()];
    const pedido = { semente, circuito, voltas, carros, clima, jogadores };
    const motor = new CorridaAoVivo(pedido);
    motor.largada();
    const corrida: CorridaDaSala = {
      circuito,
      semente,
      clima,
      carros,
      tela,
      motor,
      indices,
      apelidos,
      porCarro: sala.jogadores.map(() => []),
      pedidos: new Map(),
      espera: null,
      fins: null,
      andando: false,
      fechamento: null,
      preparo: {
        etapa: 'classificacao',
        classificacao: new Classificacao(pedido),
        decisoes: new Map(),
        respondidas: new Set(),
        apagouEm: null,
        decidindo: false,
        largada,
        espera: null,
      },
    };
    sala.corrida = corrida;
    for (const jogador of sala.jogadores) jogador.pronto = false;

    for (const jogador of sala.jogadores) {
      const indice = indices.get(jogador.usuarioId) as number;
      const mensagem: MensagemDaSala = {
        tipo: 'largada',
        corrida: this.corridaParaTela(corrida, indice),
      };
      for (const conexao of jogador.conexoes) conexao.enviar(mensagem);
    }
    this.avisarTodos(sala);
    this.abrirSessao(sala, corrida);
  }

  /** O pedido do motor com o grid da classificação e as reações que já chegaram. */
  private pedidoDa(corrida: CorridaDaSala): PedidoDaCorridaAoVivo {
    const { largada } = corrida.preparo;
    return {
      semente: corrida.semente,
      circuito: corrida.circuito,
      voltas: corrida.motor.voltas,
      carros: corrida.carros,
      clima: corrida.clima,
      ...(largada.grid ? { grid: largada.grid } : {}),
      ...(largada.jogos ? { jogosGuardados: largada.jogos } : {}),
      luzes: { reacoes: largada.reacoes, facil: largada.facil },
      jogadores: [...corrida.indices.values()],
    };
  }

  private paraTodos(sala: Sala, mensagem: MensagemDaSala) {
    for (const jogador of sala.jogadores) {
      for (const conexao of jogador.conexoes) conexao.enviar(mensagem);
    }
  }

  private esperar(sala: Sala, corrida: CorridaDaSala, ms: number, passo: () => void) {
    const { preparo } = corrida;
    if (preparo.espera) clearTimeout(preparo.espera);
    preparo.espera = setTimeout(() => {
      preparo.espera = null;
      if (sala.corrida === corrida && !corrida.andando) passo();
    }, ms);
    preparo.espera.unref?.();
  }

  /** Abre a escolha da próxima sessão da classificação para todos. */
  private abrirSessao(sala: Sala, corrida: CorridaDaSala) {
    const { preparo } = corrida;
    preparo.decisoes.clear();
    preparo.respondidas.clear();
    preparo.decidindo = true;
    for (const jogador of sala.jogadores) {
      const mensagem = this.horaDeDecidir(
        preparo.classificacao,
        corrida.indices.get(jogador.usuarioId) ?? -1,
      );
      for (const conexao of jogador.conexoes) conexao.enviar(mensagem);
    }
    // Com todos os jogadores fora da disputa, ninguém tem o que escolher.
    const espera = this.quemDecide(sala, corrida).length > 0 ? this.tempos.decidir : 0;
    this.esperar(sala, corrida, espera, () => this.correrSessao(sala, corrida));
  }

  private horaDeDecidir(classificacao: Classificacao, indice: number): MensagemDaSala {
    return {
      tipo: 'decidir',
      passo: classificacao.passo,
      prazo: TEMPO_PARA_DECIDIR,
      previa: classificacao.previa(indice),
    };
  }

  /** Quem ainda disputa a sessão e está conectado (as escolhas que a sessão espera). */
  private quemDecide(sala: Sala, corrida: CorridaDaSala) {
    const naDisputa = new Set(corrida.preparo.classificacao.naDisputa);
    return sala.jogadores
      .filter((item) => this.conectado(item))
      .map((item) => corrida.indices.get(item.usuarioId) ?? -1)
      .filter((indice) => naDisputa.has(indice));
  }

  private escolherNaClassificacao(
    sala: Sala,
    jogador: Jogador,
    passo: number,
    decisao: DecisaoDaClassificacao | null,
  ) {
    const corrida = sala.corrida;
    if (!corrida || corrida.preparo.etapa !== 'classificacao') return;
    const { preparo } = corrida;
    const indice = corrida.indices.get(jogador.usuarioId);
    if (indice === undefined || passo !== preparo.classificacao.passo) return;
    if (!preparo.decidindo) return;

    preparo.respondidas.add(indice);
    if (decisao) preparo.decisoes.set(indice, decisao);
    if (this.quemDecide(sala, corrida).every((item) => preparo.respondidas.has(item))) {
      this.correrSessao(sala, corrida);
    }
  }

  /** Corre a sessão com as escolhas que chegaram e manda o resultado. */
  private correrSessao(sala: Sala, corrida: CorridaDaSala) {
    const { preparo } = corrida;
    if (preparo.etapa !== 'classificacao') return;
    if (preparo.espera) clearTimeout(preparo.espera);
    preparo.espera = null;
    preparo.decidindo = false;

    const resultado = preparo.classificacao.proximaSessao(new Map(preparo.decisoes));
    this.mandarAChance(sala, corrida, resultado);

    const terminou = preparo.classificacao.terminou;
    const naPista = resultado.tempos.filter((item) => item.volta !== null).length;
    this.esperar(sala, corrida, this.tempos.sessao(naPista), () =>
      terminou ? this.acenderAsLuzes(sala, corrida) : this.abrirSessao(sala, corrida),
    );
  }

  /** O resultado da chance para todos (de novo quando a ação de alguém muda os tempos). */
  private mandarAChance(sala: Sala, corrida: CorridaDaSala, resultado: ResultadoDaSessao) {
    const { classificacao } = corrida.preparo;
    let largada = null;
    if (classificacao.terminou) {
      this.gridDaClassificacao(corrida);
      corrida.motor = new CorridaAoVivo(this.pedidoDa(corrida));
      largada = corrida.motor.largada();
    }
    const passo = classificacao.passo - 1;
    this.paraTodos(sala, { tipo: 'sessao', passo, sessao: resultado, largada });
  }

  private gridDaClassificacao({ preparo }: CorridaDaSala) {
    preparo.largada.grid = preparo.classificacao.grid();
    preparo.largada.jogos = preparo.classificacao.jogosGuardados();
  }

  /** A bateria e a freada de um jogador, com a volta dele ainda na pista. */
  private agirNaVolta(sala: Sala, jogador: Jogador, passo: number, acao: AcaoNaVolta) {
    const corrida = sala.corrida;
    if (!corrida || corrida.preparo.etapa !== 'classificacao') return;
    const { decidindo, classificacao } = corrida.preparo;
    const indice = corrida.indices.get(jogador.usuarioId);
    if (indice === undefined || decidindo || passo !== classificacao.passo - 1) return;
    const resultado = classificacao.agir(indice, acao);
    if (resultado) this.mandarAChance(sala, corrida, resultado);
  }

  /** As luzes acendem na tela de todos e apagam num tempo sorteado aqui. */
  private acenderAsLuzes(sala: Sala, corrida: CorridaDaSala) {
    const { preparo } = corrida;
    preparo.etapa = 'luzes';
    preparo.apagouEm = null;
    this.paraTodos(sala, { tipo: 'luzes' });
    this.esperar(sala, corrida, this.tempos.luzes(this.relogio.sortear), () => {
      preparo.apagouEm = this.agora();
      this.paraTodos(sala, { tipo: 'apagar' });
      this.esperar(sala, corrida, this.tempos.reacao, () => this.fecharLargada(sala, corrida));
    });
  }

  /** A reação de um jogador: antes de apagar (ou abaixo de 0,1 s) é largada queimada. */
  private reagir(sala: Sala, jogador: Jogador, reacao: number | null, queimou: boolean) {
    const corrida = sala.corrida;
    if (!corrida || corrida.preparo.etapa !== 'luzes') return;
    const { preparo } = corrida;
    const indice = corrida.indices.get(jogador.usuarioId);
    if (indice === undefined || String(indice) in preparo.largada.reacoes) return;

    const { apagouEm } = preparo;
    let valeu: number | null;
    if (queimou || (apagouEm === null && reacao !== null)) {
      valeu = -1;
    } else if (reacao === null || apagouEm === null) {
      valeu = null;
    } else {
      const passou = (this.agora() - apagouEm) / 1000;
      valeu = Math.round(Math.max(passou - 0.5, Math.min(reacao, passou + 0.05)) * 1000) / 1000;
    }
    preparo.largada.reacoes[indice] = valeu;

    const conectados = sala.jogadores
      .filter((item) => this.conectado(item))
      .map((item) => corrida.indices.get(item.usuarioId) ?? -1);
    if (apagouEm !== null && conectados.every((item) => String(item) in preparo.largada.reacoes)) {
      this.fecharLargada(sala, corrida);
    }
  }

  /** Fecha a largada com as reações de todos e manda para todos: a corrida começa. */
  private fecharLargada(sala: Sala, corrida: CorridaDaSala) {
    const { preparo } = corrida;
    if (preparo.etapa === 'corrida') return;
    if (preparo.espera) clearTimeout(preparo.espera);
    preparo.espera = null;
    if (!preparo.classificacao.terminou) this.gridDaClassificacao(corrida);
    for (const indice of corrida.indices.values()) {
      if (!(String(indice) in preparo.largada.reacoes)) preparo.largada.reacoes[indice] = null;
    }
    preparo.etapa = 'corrida';
    corrida.motor = new CorridaAoVivo(this.pedidoDa(corrida));
    const largada = corrida.motor.largada();
    const reacoes = [...corrida.indices.values()].map((carro) => {
      const reacao = preparo.largada.reacoes[carro] ?? null;
      return {
        carro,
        reacao: reacao !== null && reacao < 0 ? null : reacao,
        ...efeitoDaReacao(reacao, preparo.largada.facil ?? false),
      };
    });
    this.paraTodos(sala, { tipo: 'reacoes', reacoes, largada });
  }

  private corridaParaTela(corrida: CorridaDaSala, indice: number) {
    const jogadores = [...corrida.indices.values()];
    const outros = jogadores.filter((item) => item !== indice);
    return {
      circuito: corrida.circuito.id,
      voltas: corrida.motor.voltas,
      tempoDaVolta: corrida.circuito.tempoDaVolta,
      pitCompleto: corrida.motor.pitCompleto,
      clima: corrida.clima,
      carros: corrida.tela,
      voce: indice,
      rival: outros.length === 1 ? (outros[0] as number) : null,
      jogadores,
      voltasDaCorrida: [...corrida.motor.historico],
      preparacao: {
        classificacao: corrida.preparo.etapa === 'classificacao',
        luzes: corrida.preparo.etapa !== 'corrida',
        passo: corrida.preparo.classificacao.passo,
      },
    };
  }

  /**
   * Um jogador pediu a volta `numero` com a sua decisão. A volta anda quando
   * todos os conectados pedirem, ou depois da espera (quem não pediu vai no
   * automático): assim as telas andam juntas.
   */
  private pedirVolta(sala: Sala, jogador: Jogador, numero: number, decisao: DecisaoDaVolta) {
    const corrida = sala.corrida;
    if (!corrida || corrida.preparo.etapa !== 'corrida') return;
    const indice = corrida.indices.get(jogador.usuarioId);
    if (indice === undefined) return;

    // Uma volta que já andou: manda de novo só para ele (voltou de uma queda).
    if (numero <= corrida.motor.volta) {
      const volta = corrida.motor.historico[numero];
      if (volta) {
        const mensagem: MensagemDaSala = {
          tipo: 'volta',
          volta,
          fim: corrida.motor.terminou ? (corrida.fins?.get(jogador.usuarioId) ?? null) : null,
        };
        for (const conexao of jogador.conexoes) conexao.enviar(mensagem);
      }
      return;
    }
    if (numero !== corrida.motor.volta + 1) return;

    corrida.pedidos.set(indice, decisao);
    this.conferirVolta(sala);
  }

  private conferirVolta(sala: Sala) {
    const corrida = sala.corrida;
    if (!corrida || corrida.andando || corrida.motor.terminou) return;
    if (corrida.preparo.etapa !== 'corrida') {
      // Quem caiu não segura a classificação nem as luzes.
      if (corrida.preparo.etapa === 'classificacao' && corrida.preparo.decidindo) {
        const { respondidas } = corrida.preparo;
        const faltam = this.quemDecide(sala, corrida).filter((item) => !respondidas.has(item));
        if (faltam.length === 0 && respondidas.size > 0) this.correrSessao(sala, corrida);
      }
      return;
    }
    if (corrida.pedidos.size === 0) return;

    const esperando = sala.jogadores.filter((item) => this.conectado(item));
    const todos = esperando.every((item) =>
      corrida.pedidos.has(corrida.indices.get(item.usuarioId) ?? -1),
    );

    if (todos) {
      void this.andar(sala);
    } else if (!corrida.espera) {
      corrida.espera = setTimeout(() => void this.andar(sala), this.esperaDaVolta);
      corrida.espera.unref?.();
    }
  }

  /** Anda uma volta com as decisões que chegaram e manda para todos. */
  private async andar(sala: Sala) {
    const corrida = sala.corrida;
    if (!corrida || corrida.andando || corrida.motor.terminou) return;
    corrida.andando = true;
    if (corrida.espera) clearTimeout(corrida.espera);
    corrida.espera = null;

    const decisoes = new Map(corrida.pedidos);
    corrida.pedidos.clear();
    for (const indice of corrida.indices.values()) {
      corrida.porCarro[indice]?.push(decisoes.get(indice) ?? null);
    }
    const volta = corrida.motor.proximaVolta(decisoes);

    for (const jogador of sala.jogadores) {
      const mensagem: MensagemDaSala = { tipo: 'volta', volta, fim: null };
      for (const conexao of jogador.conexoes) conexao.enviar(mensagem);
    }
    corrida.andando = false;

    if (corrida.motor.terminou) {
      // O resultado espera as telas chegarem ao fim: até lá vale o boost na última volta.
      corrida.fechamento = setTimeout(
        () => void this.fecharCorrida(sala, corrida),
        typeof this.esperaDoFim === 'number'
          ? this.esperaDoFim
          : this.esperaDoFim(corrida.circuito.tempoDaVolta),
      );
      corrida.fechamento.unref?.();
    } else {
      this.conferirVolta(sala);
    }
  }

  /** Fecha a corrida, manda o resultado de cada um e volta para o lobby. */
  private async fecharCorrida(sala: Sala, corrida: CorridaDaSala) {
    if (sala.corrida !== corrida || corrida.andando || corrida.fins) return;
    corrida.andando = true;
    corrida.fechamento = null;
    await this.terminarCorrida(sala, corrida);
    const fins = corrida.fins as Map<string, FimDaCorridaDTO> | null;
    for (const jogador of sala.jogadores) {
      const mensagem: MensagemDaSala = { tipo: 'fim', fim: fins?.get(jogador.usuarioId) ?? null };
      for (const conexao of jogador.conexoes) conexao.enviar(mensagem);
    }
    corrida.andando = false;
    this.voltarParaOLobby(sala);
  }

  /**
   * Um jogador mudou a decisão de uma das duas últimas voltas que já andaram
   * (o boost na hora, o box ou o motor da volta seguinte). A corrida é refeita
   * dali com a mesma semente e todos recebem as voltas refeitas.
   */
  private mudarDecisao(sala: Sala, jogador: Jogador, mudanca: MudancaDaVoltaDTO) {
    const corrida = sala.corrida;
    if (!corrida || corrida.andando || corrida.fins || corrida.preparo.etapa !== 'corrida') return;
    const indice = corrida.indices.get(jogador.usuarioId);
    const doCarro = indice === undefined ? undefined : corrida.porCarro[indice];
    const andadas = corrida.motor.volta;
    if (!doCarro || mudanca.volta > andadas || mudanca.volta < Math.max(1, andadas - 1)) return;

    doCarro[mudanca.volta - 1] = juntarDecisao(doCarro[mudanca.volta - 1], mudanca.decisao);
    corrida.motor = refazerCorridaDaSala(this.pedidoDa(corrida), corrida.porCarro, andadas);

    const mensagem: MensagemDaSala = {
      tipo: 'refeitas',
      voltas: corrida.motor.historico.slice(mudanca.volta),
    };
    for (const outro of sala.jogadores) {
      for (const conexao of outro.conexoes) conexao.enviar(mensagem);
    }
  }

  private async terminarCorrida(sala: Sala, corrida: CorridaDaSala) {
    const jogadores = [...corrida.indices.entries()].map(([usuarioId, indice]) => ({
      usuarioId,
      indice,
      apelido: corrida.apelidos.get(usuarioId) ?? '',
    }));
    corrida.fins = await this.corridas
      .fecharSala({
        circuito: corrida.circuito.id,
        semente: corrida.semente,
        clima: corrida.clima,
        voltas: corrida.motor.voltas,
        carros: corrida.carros,
        jogadores,
        porCarro: corrida.porCarro,
        chegada: corrida.motor.chegada,
        historico: corrida.motor.historico,
        largada: corrida.preparo.largada,
      })
      .catch(() => new Map<string, FimDaCorridaDTO>());
    sala.placares.clear();
  }

  /** Depois da chegada, a sala volta ao lobby para correr de novo. */
  private voltarParaOLobby(sala: Sala) {
    sala.corrida = null;
    // Quem saiu durante a corrida e não voltou deixa a sala.
    sala.jogadores = sala.jogadores.filter((item) => this.conectado(item));
    if (sala.jogadores.length === 0) {
      this.fecharSala(sala);
      return;
    }
    void Promise.all(
      sala.jogadores.map(async (jogador) => {
        jogador.perfil = await this.corridas.perfilDaSala(jogador.apelido);
        if (jogador.vaga !== null) await this.trocarCarro(sala, jogador, jogador.vaga);
      }),
    )
      .then(() => this.carregarPlacares(sala, true))
      .catch(() => undefined)
      .finally(() => {
        if (this.salas.has(sala.codigo)) this.passarAnfitriao(sala);
      });
  }

  /**
   * Limpa: corridas sem ninguém conectado terminam no automático; lobbies
   * parados fecham; quem caiu no lobby e não voltou sai.
   */
  varrer() {
    const agora = this.agora();
    for (const sala of [...this.salas.values()]) {
      const alguem = sala.jogadores.some((item) => this.conectado(item));
      const corrida = sala.corrida;

      if (corrida && !alguem && !corrida.andando) {
        const caiu = Math.max(...sala.jogadores.map((item) => item.caiuEm ?? 0));
        if (agora - caiu > ESPERA_DE_QUEM_CAIU) {
          void this.terminarNoAutomatico(sala, corrida);
        }
        continue;
      }

      if (!corrida) {
        const antes = sala.jogadores.length;
        sala.jogadores = sala.jogadores.filter(
          (item) =>
            this.conectado(item) ||
            item.usuarioId === sala.anfitriaoId ||
            agora - (item.caiuEm ?? agora) < ESPERA_DE_QUEM_CAIU,
        );
        if (agora - sala.tocadaEm > MINUTOS_DA_SALA_PARADA * 60_000 && !alguem) {
          this.fecharSala(sala);
        } else if (sala.jogadores.length !== antes) {
          this.passarAnfitriao(sala);
        }
      }
    }
  }

  private async terminarNoAutomatico(sala: Sala, corrida: CorridaDaSala) {
    corrida.andando = true;
    if (corrida.espera) clearTimeout(corrida.espera);
    if (corrida.fechamento) clearTimeout(corrida.fechamento);
    if (corrida.preparo.etapa !== 'corrida') this.fecharLargada(sala, corrida);
    while (!corrida.motor.terminou) {
      for (const indice of corrida.indices.values()) corrida.porCarro[indice]?.push(null);
      corrida.motor.proximaVolta();
    }
    await this.terminarCorrida(sala, corrida);
    this.fecharSala(sala);
  }

  private fase(sala: Sala): FaseDaSala {
    return sala.corrida ? 'correndo' : 'lobby';
  }

  /** A sala do jeito que um jogador vê. */
  estado(sala: Sala, usuarioId: string): EstadoDaSalaDTO {
    const placar: EstadoDaSalaDTO['placar'] = {};
    for (const outro of sala.jogadores) {
      if (outro.usuarioId === usuarioId) continue;
      const dupla = sala.placares.get(this.chaveDoPlacar(usuarioId, outro.usuarioId));
      if (!dupla) continue;
      const souA = usuarioId < outro.usuarioId;
      placar[outro.apelido] = { voce: souA ? dupla.a : dupla.b, ele: souA ? dupla.b : dupla.a };
    }

    return {
      codigo: sala.codigo,
      fase: this.fase(sala),
      configuracao: sala.configuracao,
      eu: sala.jogadores.findIndex((item) => item.usuarioId === usuarioId),
      placar,
      jogadores: sala.jogadores.map((item) => ({
        apelido: item.apelido,
        anfitriao: item.usuarioId === sala.anfitriaoId,
        pronto: item.pronto,
        conectado: this.conectado(item),
        vaga: item.vaga,
        pneu: item.pneu,
        motor: item.motor,
        carro: item.carro,
        nota: item.nota,
        problema: item.problema,
        perfil: item.perfil,
      })),
    };
  }

  private avisarTodos(sala: Sala) {
    for (const jogador of sala.jogadores) {
      if (jogador.conexoes.size === 0) continue;
      const mensagem: MensagemDaSala = { tipo: 'sala', sala: this.estado(sala, jogador.usuarioId) };
      for (const conexao of jogador.conexoes) conexao.enviar(mensagem);
    }
  }
}
