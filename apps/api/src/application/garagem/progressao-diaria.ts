import {
  type AberturaDTO,
  abrirBauDaLiga,
  type Bau,
  type BauDaHora,
  type Categoria,
  chaveDaPeca,
  contratosDoDia,
  diaDaCorrida,
  diaDoSenna,
  diarioVazio,
  bausDaCorrida,
  type BauNaVagaDTO,
  girarCaixa,
  type PedidoDeGiroDTO,
  REGRAS_DOS_GIROS,
  tirarBauGuardado,
  type AtributoDoPiloto,
  equiparToken,
  subirAtributo,
  tirarToken,
  girarRoleta,
  type GiroDTO,
  type IdDaCategoria,
  type InventarioDTO,
  NIVEL_MAXIMO_DA_PECA,
  MISSOES_CUMPRIDAS,
  nivelDoXp,
  comOsItensDoVip,
  comBonusDoVip,
  visualDoVip,
  nivelQueLibera,
  oficinaDe,
  painelDiario,
  type PainelDiarioDTO,
  type PedidoDeBauDTO,
  pegarPremioDoEvento,
  pilotoDe,
  PRECO_DO_DIAMANTE,
  PRECOS_DO_VIP,
  type PremioDoCheckIn,
  type RecebidoDTO,
  receberPremios,
  TROFEUS_POR_NIVEL,
  type PremioDoEvento,
  podeUsarVisual,
  proximoBauGratis,
  rankDosPontos,
  reivindicarRecompensaDiaria,
  TROFEUS_DO_DIAMANTE,
  type VisualDoPerfilDTO,
  visualDoPerfil,
} from '@drs/contracts';
import { somarXp } from '../corrida/progresso.js';
import type { Carteira } from '../ports/carteira-repository.js';
import type { CorridaRepository } from '../ports/corrida-repository.js';
import { ErroDaGaragem } from './erro-da-garagem.js';
import {
  comTrofeus,
  type CarteiraNaHora,
  conferirEspaco,
  temEspaco,
  type Loja,
  receberAbertura,
  semCreditos,
  sorteSegura,
} from './loja.js';

/** O que uma ação muda: a carteira nova e, se for o caso, o baú aberto e o prêmio. */
export interface Resultado {
  carteira: Carteira;
  abertura: AberturaDTO | null;
  premio: PremioDoCheckIn | PremioDoEvento | null;
  giro: GiroDTO | null;
  recebido?: RecebidoDTO;
}

type Mudanca = (
  atual: CarteiraNaHora,
  agora: number,
  /** Para tudo se o inventário está cheio. */
  precisaDeEspaco: () => void,
) => Partial<Resultado> & { carteira: Carteira };

/** Quantos baús abrem num toque em Abrir todos. */
const BAUS_POR_VEZ = 10;

interface Opcoes {
  godMode: boolean;
}

function erro(codigo: string, mensagem: string) {
  return new ErroDaGaragem(409, codigo, mensagem);
}

function comFragmentos(inventario: InventarioDTO, quantos: number): InventarioDTO {
  const oficina = oficinaDe(inventario);
  return {
    ...inventario,
    oficina: { ...oficina, fragmentos: oficina.fragmentos + quantos },
  };
}

/**
 * A progressão diária na conta. A hora e a sorte são as do servidor, e cada
 * ação roda com a carteira travada: dois cliques juntos não pagam duas vezes.
 */
export class ProgressaoDiaria {
  constructor(
    private readonly loja: Loja,
    private readonly corridas: CorridaRepository | null = null,
    private readonly sortear: () => number = sorteSegura,
  ) {}

  /** O que já foi feito hoje na pista, por contrato. */
  private async naPista(usuarioId: string): Promise<Readonly<Record<string, number>>> {
    if (await this.loja.emGodMode(usuarioId)) return MISSOES_CUMPRIDAS;
    const missoes = (await this.corridas?.progresso(usuarioId))?.missoes;

    return missoes?.dia === diaDaCorrida(new Date(this.loja.agora())) ? (missoes.feito ?? {}) : {};
  }

  async painel(usuarioId: string): Promise<PainelDiarioDTO> {
    const [{ inventario }, naPista] = await Promise.all([
      this.loja.guardada(usuarioId),
      this.naPista(usuarioId),
    ]);

    return painelDiario(inventario, naPista, { usuario: usuarioId, agora: this.loja.agora() });
  }

  /** Muda a carteira (o que não põe peça no inventário). */
  private agir(usuarioId: string, mudar: Mudanca, opcoes?: { comTudo?: boolean }) {
    return this.receber(usuarioId, false, mudar, opcoes);
  }

  /** Muda a carteira com algo que ocupa o inventário: um baú só abre com espaço. */
  private async receber(
    usuarioId: string,
    godMode: boolean,
    mudar: Mudanca,
    opcoes?: { comTudo?: boolean },
  ): Promise<Resultado> {
    const vagas = await this.loja.vagas(usuarioId);

    return this.loja.alterar<Resultado>(
      usuarioId,
      (atual) => {
        const precisaDeEspaco = () => conferirEspaco(atual.inventario, vagas, godMode);
        const {
          carteira,
          abertura = null,
          premio = null,
          giro = null,
        } = mudar(atual, this.loja.agora(), precisaDeEspaco);
        if (!abertura) return { carteira, resultado: { carteira, abertura, premio, giro } };

        precisaDeEspaco();
        const recebida = receberAbertura(vagas, carteira, abertura);
        return { carteira: recebida.carteira, resultado: { ...recebida, premio, giro } };
      },
      opcoes,
    );
  }

  /** Abre o baú com a carta bônus da liga em que ele foi ganho (ou da liga de agora). */
  private abrir(
    { pontos }: Carteira,
    inventario: InventarioDTO,
    bau: Bau,
    { liga, sorteDoDia = false }: { liga?: Categoria | undefined; sorteDoDia?: boolean } = {},
  ) {
    return abrirBauDaLiga(inventario, bau, this.sortear, {
      liga: liga ?? rankDosPontos(pontos),
      sorteDoDia,
      pronto: this.loja.pronto,
    });
  }

  /** O check-in de hoje: créditos, fragmentos ou um baú que abre na hora. */
  reivindicarRecompensaDiaria(usuarioId: string, godMode = false) {
    return this.receber(usuarioId, godMode, (atual, agora) => {
      const { diario } = atual.inventario;
      const resgate = reivindicarRecompensaDiaria(diario.checkIn, agora);
      if (!resgate) throw erro('JA_RESGATOU_HOJE', 'O prêmio de hoje já é seu. Volte amanhã!');

      const { premio } = resgate;
      const inventario = { ...atual.inventario, diario: { ...diario, checkIn: resgate.checkIn } };

      if (premio.tipo === 'bau') {
        const aberto = this.abrir(atual, inventario, premio.bau);
        return {
          carteira: { ...atual, inventario: aberto.inventario },
          abertura: aberto.abertura,
          premio,
        };
      }
      if (premio.tipo === 'fragmentos') {
        return {
          carteira: { ...atual, inventario: comFragmentos(inventario, premio.quantos) },
          premio,
        };
      }
      return {
        carteira: { ...atual, creditos: atual.creditos + premio.quantos, inventario },
        premio,
      };
    });
  }

  /** Abre um baú: o grátis, o do patrocinador, um guardado, um da corrida ou todos. */
  async abrirBau(usuarioId: string, pedido: PedidoDeBauDTO, opcoes: Opcoes): Promise<Resultado> {
    if (pedido.tipo === 'vaga') return this.abrirVaga(usuarioId, pedido, opcoes);
    if (pedido.tipo === 'todos') return this.abrirTodos(usuarioId, opcoes);
    if (pedido.tipo === 'guardado') {
      return {
        ...(await this.loja.abrirBau(usuarioId, this.sortear, opcoes.godMode)),
        premio: null,
        giro: null,
      };
    }
    if (pedido.tipo === 'diamante') return this.abrirDiamante(usuarioId, opcoes);

    const { tipo } = pedido;
    const naPista = await this.naPista(usuarioId);

    return this.receber(usuarioId, opcoes.godMode, (atual, agora) => {
      const aberto = this.abrir(
        atual,
        this.usarBauDaHora(tipo, atual.inventario, naPista, agora),
        tipo,
        // Nos dias do Senna, o baú grátis tem mais chance de carro lendário.
        { sorteDoDia: tipo === 'diario' && diaDoSenna(diaDaCorrida(new Date(agora))) },
      );
      return { carteira: { ...atual, inventario: aberto.inventario }, abertura: aberto.abertura };
    });
  }

  /** Confere se o baú está liberado e marca que foi usado. */
  private usarBauDaHora(
    tipo: Exclude<BauDaHora, 'guardado' | 'diamante'>,
    inventario: CarteiraNaHora['inventario'],
    naPista: Readonly<Record<string, number>>,
    agora: number,
  ): InventarioDTO {
    const { diario } = inventario;

    if (tipo === 'diario') {
      if (agora < proximoBauGratis(diario)) {
        throw erro('BAU_AINDA_NAO', 'O próximo baú grátis ainda não chegou.');
      }
      return { ...inventario, diario: { ...diario, bauGratis: agora } };
    }

    const { contratos } = diario;
    if (contratos.patrocinador) {
      throw erro('JA_RESGATOU_HOJE', 'O Baú do Patrocinador de hoje já é seu. Volte amanhã!');
    }
    if (!contratosDoDia(contratos.dia, naPista, diario).every(({ cumprida }) => cumprida)) {
      throw erro('FALTA_CONTRATO', 'Cumpra os 3 contratos de hoje para abrir este baú.');
    }
    return {
      ...inventario,
      diario: { ...diario, contratos: { ...contratos, patrocinador: true } },
    };
  }

  /** Compra e abre o baú diamante, que também traz um troféu. */
  private abrirDiamante(usuarioId: string, { godMode }: Opcoes) {
    return this.receber(usuarioId, godMode, (atual) => {
      const preco = godMode ? 0 : PRECO_DO_DIAMANTE;
      if (atual.creditos < preco) throw semCreditos();

      const { inventario, abertura } = this.abrir(atual, atual.inventario, 'diamante');
      return {
        carteira: {
          ...atual,
          creditos: atual.creditos - preco,
          inventario: comTrofeus(inventario, TROFEUS_DO_DIAMANTE),
        },
        abertura,
      };
    });
  }

  /**
   * Recebe um prêmio de missão ou contrato (sem `id`, todos): os créditos
   * entram com a carteira travada e só depois vem o XP. No god mode o XP não
   * entra, porque os prêmios de teste voltam sempre.
   */
  async receberPremios(
    usuarioId: string,
    id: string | undefined,
    { godMode }: Opcoes,
  ): Promise<Resultado> {
    const { resultado, ganho } = await this.loja.alterar(usuarioId, (atual) => {
      const pego = receberPremios(atual.inventario.diario, this.loja.agora(), id);
      if (!pego) throw erro('JA_RECEBEU', 'Esse prêmio já é seu.');

      const creditos = comBonusDoVip(pego.creditos, atual.inventario.vip);

      const carteira: Carteira = {
        ...atual,
        creditos: atual.creditos + creditos,
        inventario: { ...atual.inventario, diario: pego.diario },
      };
      const resultado: Resultado = { carteira, abertura: null, premio: null, giro: null };
      return { carteira, resultado: { resultado, ganho: { ...pego, creditos } } };
    });

    const xp = this.corridas
      ? await somarXp(this.corridas, usuarioId, godMode ? 0 : ganho.xp)
      : { antes: 0, agora: 0 };
    const nivelAntes = nivelDoXp(xp.antes).nivel;
    const nivel = nivelDoXp(xp.agora);
    const trofeus = (nivel.nivel - nivelAntes) * TROFEUS_POR_NIVEL;
    const { carteira } =
      trofeus > 0
        ? await this.agir(usuarioId, (atual) => ({
            carteira: { ...atual, inventario: comTrofeus(atual.inventario, trofeus) },
          }))
        : resultado;

    return {
      ...resultado,
      carteira,
      recebido: {
        quantos: ganho.quantos,
        creditos: ganho.creditos,
        xp: ganho.xp,
        nivelAntes,
        ...nivel,
        trofeus,
      },
    };
  }

  /** Pega o próximo prêmio do evento da semana. */
  pegarEvento(usuarioId: string, godMode = false) {
    return this.receber(usuarioId, godMode, (atual, agora) => {
      const pego = pegarPremioDoEvento(atual.inventario.diario, agora);
      if (!pego) throw erro('EVENTO_AINDA_NAO', 'Falta correr mais para pegar este prêmio.');

      const { premio } = pego;
      const inventario = { ...atual.inventario, diario: pego.diario };

      if (premio.tipo === 'bau') {
        const aberto = this.abrir(atual, inventario, premio.bau);
        return {
          carteira: { ...atual, inventario: aberto.inventario },
          abertura: aberto.abertura,
          premio,
        };
      }
      return {
        carteira: {
          ...atual,
          inventario:
            premio.tipo === 'trofeus'
              ? comTrofeus(inventario, premio.quantos)
              : comFragmentos(inventario, premio.quantos),
        },
        premio,
      };
    });
  }

  /** Gira a roleta dos pilotos com um troféu. */
  girar(usuarioId: string, { godMode }: Opcoes) {
    return this.agir(usuarioId, (atual) => {
      const antes = pilotoDe(atual.inventario);
      const girou = girarRoleta(
        godMode ? { ...antes, trofeus: antes.trofeus + 1 } : antes,
        this.sortear,
      );
      if (!girou) throw erro('SEM_TROFEU', 'Você não tem troféu. Eles saem no evento da semana.');

      const { piloto, giro } = girou;
      return {
        carteira: {
          ...atual,
          inventario: comFragmentos({ ...atual.inventario, piloto }, giro.fragmentos),
        },
        giro,
      };
    });
  }

  private async nivel(usuarioId: string) {
    const [progresso, godMode] = await Promise.all([
      this.corridas?.progresso(usuarioId),
      this.loja.emGodMode(usuarioId),
    ]);
    return nivelQueLibera(godMode, nivelDoXp(progresso?.xp ?? 0).nivel);
  }

  /** Põe um token num slot ou tira o que está nele (token null). */
  async usarToken(usuarioId: string, token: string | null, slot?: number) {
    const nivel = await this.nivel(usuarioId);

    return this.agir(
      usuarioId,
      (atual) => {
        const antes = pilotoDe(atual.inventario);
        if (token !== null && !Object.hasOwn(antes.tokens, token)) {
          throw erro('NAO_TEM_O_TOKEN', 'Você ainda não tem esse token.');
        }

        const piloto =
          token === null ? tirarToken(antes, slot) : equiparToken(antes, nivel, token, slot);
        if (!piloto) throw erro('SLOT_FECHADO', 'Esse lugar abre num nível mais alto.');
        return { carteira: { ...atual, inventario: { ...atual.inventario, piloto } } };
      },
      { comTudo: true },
    );
  }

  /** Gasta pontos para subir 1 num atributo do piloto (null: devolve todos os pontos). */
  async subirAtributo(usuarioId: string, atributo: AtributoDoPiloto | null, quantos = 1) {
    const nivel = await this.nivel(usuarioId);

    return this.agir(usuarioId, (atual) => {
      const antes = pilotoDe(atual.inventario);
      const pontos =
        atributo === null ? {} : subirAtributo(nivel, antes.pontos ?? {}, atributo, quantos);
      if (!pontos) throw erro('FALTAM_PONTOS', 'Faltam pontos. Suba de nível para ganhar mais.');
      const piloto = { ...antes, pontos };
      return { carteira: { ...atual, inventario: { ...atual.inventario, piloto } } };
    });
  }

  /** Sobe um nível do VIP com créditos; o visual do nível já sai equipado. */
  comprarVip(usuarioId: string, { godMode }: Opcoes) {
    return this.agir(usuarioId, (atual) => {
      const nivel = atual.inventario.vip ?? 0;
      const valor = PRECOS_DO_VIP[nivel];
      if (valor === undefined) throw erro('VIP_NO_MAXIMO', 'Seu VIP já está no nível máximo.');
      const preco = godMode ? 0 : valor;
      if (atual.creditos < preco) throw semCreditos();

      return {
        carteira: {
          ...atual,
          creditos: atual.creditos - preco,
          inventario: {
            ...atual.inventario,
            vip: nivel + 1,
            colecao: comOsItensDoVip(atual.inventario.colecao, nivel + 1),
            visual: visualDoVip(nivel + 1),
          },
        },
      };
    });
  }

  /** Escolhe o título e a borda do perfil. */
  async usarVisual(usuarioId: string, visual: VisualDoPerfilDTO) {
    const [nivel, godMode] = await Promise.all([
      this.nivel(usuarioId),
      this.loja.emGodMode(usuarioId),
    ]);

    return this.agir(usuarioId, (atual) => {
      if (!godMode && !podeUsarVisual(visual, nivel, atual.inventario)) {
        throw erro('VISUAL_NAO_GANHO', 'Você ainda não liberou esse título ou essa borda.');
      }
      return { carteira: { ...atual, inventario: { ...atual.inventario, visual } } };
    });
  }

  /** O título e a borda que o perfil desta pessoa mostra. */
  async visual(usuarioId: string): Promise<VisualDoPerfilDTO> {
    const [{ inventario }, progresso] = await Promise.all([
      this.loja.carteira(usuarioId),
      this.corridas?.progresso(usuarioId),
    ]);

    return visualDoPerfil(inventario, nivelDoXp(progresso?.xp ?? 0).nivel);
  }

  private abrirVaga(usuarioId: string, { id }: PedidoDeBauDTO, { godMode }: Opcoes) {
    return this.receber(usuarioId, godMode, (atual) => {
      const vaga = bausDaCorrida(atual.inventario.diario).find((bau) => bau.id === id);
      if (!vaga) throw erro('SEM_BAU', 'Esse baú já foi aberto.');

      const aberto = this.abrirDaCorrida(atual, vaga);
      return { carteira: { ...atual, inventario: aberto.inventario }, abertura: aberto.abertura };
    });
  }

  private abrirDaCorrida(carteira: Carteira, { id, tipo, liga }: BauNaVagaDTO) {
    const { inventario } = carteira;
    const diario = inventario.diario ?? diarioVazio();
    const vagas = diario.vagas.filter((bau) => bau?.id !== id);
    return this.abrir(carteira, { ...inventario, diario: { ...diario, vagas } }, tipo, { liga });
  }

  /**
   * Abre de uma vez os baús da corrida e os guardados, até o inventário encher
   * ou chegar a `BAUS_POR_VEZ`. Os que sobram ficam para o próximo toque.
   */
  private async abrirTodos(usuarioId: string, { godMode }: Opcoes): Promise<Resultado> {
    const vagas = await this.loja.vagas(usuarioId);

    return this.loja.alterar<Resultado>(usuarioId, (atual) => {
      let carteira: Carteira = atual;
      const abertos: AberturaDTO[] = [];

      for (let vez = 0; vez < BAUS_POR_VEZ; vez += 1) {
        const [daCorrida] = bausDaCorrida(carteira.inventario.diario);
        const semOGuardado = daCorrida ? null : tirarBauGuardado(carteira.inventario);
        if (!daCorrida && !semOGuardado) break;
        if (vez === 0) conferirEspaco(carteira.inventario, vagas, godMode);
        else if (!temEspaco(carteira.inventario, vagas, godMode)) break;

        const aberto = semOGuardado
          ? this.abrir(carteira, semOGuardado, 'guardado')
          : this.abrirDaCorrida(carteira, daCorrida as BauNaVagaDTO);
        const recebida = receberAbertura(
          vagas,
          { ...carteira, inventario: aberto.inventario },
          aberto.abertura,
        );
        carteira = recebida.carteira;
        abertos.push(recebida.abertura);
      }

      const [primeiro] = abertos;
      if (!primeiro) throw erro('SEM_BAU', 'Você não tem baú fechado. Corra para ganhar mais.');
      const abertura = { ...primeiro, cartas: abertos.flatMap(({ cartas }) => cartas) };
      return { carteira, resultado: { carteira, abertura, premio: null, giro: null } };
    });
  }

  /** Gira 1, 10 ou 50 vezes: um item por giro, na hora. No god mode é grátis. */
  girarCaixa(usuarioId: string, pedido: PedidoDeGiroDTO, { godMode }: Opcoes) {
    return this.receber(usuarioId, godMode, (atual) => {
      const preco = godMode ? 0 : REGRAS_DOS_GIROS[pedido.nivel].levas[pedido.quantos];
      if (atual.creditos < preco) throw semCreditos();

      const { inventario, abertura, trofeus } = girarCaixa(atual.inventario, pedido, this.sortear, {
        pronto: this.loja.pronto,
      });
      return {
        carteira: {
          ...atual,
          creditos: atual.creditos - preco,
          inventario: trofeus > 0 ? comTrofeus(inventario, trofeus) : inventario,
        },
        abertura,
      };
    });
  }

  /** Compra uma oferta da loja do dia: uma carta avulsa, ou a peça nova com desconto. */
  async comprarOfertaDiaria(usuarioId: string, ofertaId: string, { godMode }: Opcoes) {
    return this.receber(usuarioId, godMode, (atual, _agora, precisaDeEspaco) => {
      const { diario, pecas } = atual.inventario;
      const oferta = diario.loja?.ofertas.find(({ id }) => id === ofertaId);
      if (!diario.loja || !oferta) {
        throw erro('OFERTA_EXPIRADA', 'A loja do dia mudou. Veja as ofertas novas.');
      }
      if (oferta.compradas >= oferta.estoque) throw erro('OFERTA_ESGOTADA', 'Essa oferta acabou.');

      const chave = chaveDaPeca(oferta.categoria as IdDaCategoria, oferta.peca);
      const nivel = pecas[chave];
      if (oferta.tipo === 'peca' && nivel !== undefined) {
        throw erro('JA_TEM_A_PECA', 'Você já tem essa peça.');
      }
      if (oferta.tipo === 'cartas' && nivel === undefined) {
        throw erro('NAO_TEM_A_PECA', 'Você não tem essa peça.');
      }
      if (oferta.tipo === 'cartas' && nivel === NIVEL_MAXIMO_DA_PECA) {
        throw erro('NIVEL_MAXIMO', 'A peça já está no nível máximo.');
      }

      precisaDeEspaco();

      const preco = godMode ? 0 : oferta.preco;
      if (atual.creditos < preco) throw semCreditos();

      const oficina = oficinaDe(atual.inventario);
      const ofertas = diario.loja.ofertas.map((item) =>
        item.id === ofertaId ? { ...item, compradas: item.compradas + 1 } : item,
      );
      const comprada: Carteira = {
        ...atual,
        creditos: atual.creditos - preco,
        inventario: {
          ...atual.inventario,
          diario: { ...diario, loja: { ...diario.loja, ofertas } },
          ...(oferta.tipo === 'peca'
            ? { pecas: { ...pecas, [chave]: 1 } }
            : {
                oficina: {
                  ...oficina,
                  cartas: { ...oficina.cartas, [chave]: (oficina.cartas?.[chave] ?? 0) + 1 },
                },
              }),
        },
      };

      return { carteira: this.loja.contarMelhoria(comprada) };
    });
  }
}
