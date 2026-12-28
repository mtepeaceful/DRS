import {
  type AberturaDTO,
  abrirBauDaLiga,
  type Bau,
  type BauDaHora,
  type Categoria,
  chaveDaPeca,
  contratosDoDia,
  diaDaCorrida,
  estadoDaVaga,
  type IdDaCategoria,
  type InventarioDTO,
  NIVEL_MAXIMO_DA_PECA,
  oficinaDe,
  painelDiario,
  type PainelDiarioDTO,
  type PedidoDeBauDTO,
  precoParaAbrir,
  type PremioDoCheckIn,
  projetosDoEvento,
  proximoBauGratis,
  rankDosPontos,
  reivindicarRecompensaDiaria,
  TEMPO_DO_BAU,
} from '@drs/contracts';
import type { Carteira } from '../ports/carteira-repository.js';
import type { CorridaRepository } from '../ports/corrida-repository.js';
import { ErroDaGaragem } from './erro-da-garagem.js';
import { type CarteiraNaHora, type Loja, segurarNoTeto, semCreditos, sorteSegura } from './loja.js';

/** O que uma ação muda: a carteira nova e, se for o caso, o baú aberto e o prêmio. */
export interface Resultado {
  carteira: Carteira;
  abertura: AberturaDTO | null;
  premio: PremioDoCheckIn | null;
}

interface Opcoes {
  godMode: boolean;
}

function erro(codigo: string, mensagem: string) {
  return new ErroDaGaragem(409, codigo, mensagem);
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
  private async naPista(usuarioId: string): Promise<Record<string, number>> {
    const missoes = (await this.corridas?.progresso(usuarioId))?.missoes;

    return missoes?.dia === diaDaCorrida(new Date(this.loja.agora())) ? (missoes.feito ?? {}) : {};
  }

  async painel(usuarioId: string): Promise<PainelDiarioDTO> {
    const [{ inventario }, naPista] = await Promise.all([
      this.loja.carteira(usuarioId),
      this.naPista(usuarioId),
    ]);

    return painelDiario(inventario, naPista, { usuario: usuarioId, agora: this.loja.agora() });
  }

  /** Muda a carteira e, se a ação abrir um baú, segura no teto as raridades novas. */
  private async agir(
    usuarioId: string,
    mudar: (atual: CarteiraNaHora, agora: number) => Partial<Resultado> & { carteira: Carteira },
  ): Promise<Resultado> {
    const vagas = await this.loja.vagas(usuarioId);

    return this.loja.alterar<Resultado>(usuarioId, (atual) => {
      const { carteira, abertura = null, premio = null } = mudar(atual, this.loja.agora());
      if (!abertura) return { carteira, resultado: { carteira, abertura, premio } };

      const seguro = segurarNoTeto(vagas, atual.inventario, carteira.inventario, abertura);
      const nova = { ...carteira, inventario: seguro.inventario };
      return { carteira: nova, resultado: { carteira: nova, abertura: seguro.abertura, premio } };
    });
  }

  /** Abre o baú com a carta bônus da liga em que ele foi ganho (ou da liga de agora). */
  private abrir(
    { pontos }: Carteira,
    inventario: InventarioDTO,
    bau: Bau,
    { liga, deEvento = 0 }: { liga?: Categoria | undefined; deEvento?: number } = {},
  ) {
    return abrirBauDaLiga(inventario, bau, this.sortear, {
      liga: liga ?? rankDosPontos(pontos),
      deEvento,
      pronto: this.loja.pronto,
    });
  }

  /** O check-in de hoje: créditos, fragmentos ou um baú que abre na hora. */
  reivindicarRecompensaDiaria(usuarioId: string) {
    return this.agir(usuarioId, (atual, agora) => {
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
        const oficina = oficinaDe(inventario);
        const fragmentos = oficina.fragmentos + premio.quantos;
        return {
          carteira: {
            ...atual,
            inventario: { ...inventario, oficina: { ...oficina, fragmentos } },
          },
          premio,
        };
      }
      return {
        carteira: { ...atual, creditos: atual.creditos + premio.quantos, inventario },
        premio,
      };
    });
  }

  /** Abre um baú: o grátis, o do patrocinador, um guardado ou o de uma vaga. */
  async abrirBau(usuarioId: string, pedido: PedidoDeBauDTO, opcoes: Opcoes): Promise<Resultado> {
    if (pedido.tipo === 'vaga') return this.abrirVaga(usuarioId, pedido, opcoes);
    if (pedido.tipo === 'guardado') {
      return { ...(await this.loja.abrirBau(usuarioId, this.sortear)), premio: null };
    }

    const { tipo } = pedido;
    const naPista = await this.naPista(usuarioId);

    return this.agir(usuarioId, (atual, agora) => {
      const aberto = this.abrir(
        atual,
        this.usarBauDaHora(tipo, atual.inventario, naPista, agora),
        tipo,
        // Nos dias do Senna, o baú grátis traz projetos a mais.
        { deEvento: tipo === 'diario' ? projetosDoEvento(diaDaCorrida(new Date(agora))) : 0 },
      );
      return { carteira: { ...atual, inventario: aberto.inventario }, abertura: aberto.abertura };
    });
  }

  /** Confere se o baú está liberado e marca que foi usado. */
  private usarBauDaHora(
    tipo: Exclude<BauDaHora, 'guardado'>,
    inventario: CarteiraNaHora['inventario'],
    naPista: Record<string, number>,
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

  private abrirVaga(usuarioId: string, { id, pagar = false }: PedidoDeBauDTO, { godMode }: Opcoes) {
    return this.agir(usuarioId, (atual, agora) => {
      const { diario } = atual.inventario;
      const vaga = diario.vagas.find((item) => item?.id === id);
      if (!vaga) throw erro('SEM_BAU', 'Esse baú já foi aberto.');

      const pronto = estadoDaVaga(vaga, agora) === 'pronto';
      if (!pronto && !pagar) throw erro('BAU_AINDA_NAO', 'Esse baú ainda não está pronto.');
      const preco = pronto || godMode ? 0 : precoParaAbrir(vaga, agora);
      if (atual.creditos < preco) throw semCreditos();

      const vagas = diario.vagas.map((item) => (item?.id === id ? null : item));
      const aberto = this.abrir(
        atual,
        { ...atual.inventario, diario: { ...diario, vagas } },
        vaga.tipo,
        { liga: vaga.liga },
      );

      return {
        carteira: {
          ...atual,
          creditos: atual.creditos - preco,
          inventario: aberto.inventario,
        },
        abertura: aberto.abertura,
      };
    });
  }

  /** Começa a contar o tempo de um baú da corrida (um por vez). */
  iniciarAbertura(usuarioId: string, id: string) {
    return this.agir(usuarioId, (atual, agora) => {
      const { diario } = atual.inventario;
      const vaga = diario.vagas.find((item) => item?.id === id);
      if (!vaga) throw erro('SEM_BAU', 'Esse baú já foi aberto.');
      if (vaga.abreEm !== null) return { carteira: atual };
      if (diario.vagas.some((item) => estadoDaVaga(item, agora) === 'abrindo')) {
        throw erro('JA_TEM_BAU_ABRINDO', 'Já tem um baú abrindo. Espere ele ficar pronto.');
      }

      const vagas = diario.vagas.map((item) =>
        item?.id === id ? { ...item, abreEm: agora + TEMPO_DO_BAU[item.tipo] } : item,
      );
      return {
        carteira: { ...atual, inventario: { ...atual.inventario, diario: { ...diario, vagas } } },
      };
    });
  }

  /** Compra uma oferta da loja do dia: uma carta avulsa, ou a peça nova com desconto. */
  async comprarOfertaDiaria(usuarioId: string, ofertaId: string, { godMode }: Opcoes) {
    let cumpriuContrato = false;

    const resultado = await this.agir(usuarioId, (atual) => {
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
      const contada = this.loja.contarMelhoria(comprada);
      cumpriuContrato = contada.pagou;

      return { carteira: contada.carteira };
    });
    if (cumpriuContrato) await this.loja.cumpriuContrato(usuarioId);

    return resultado;
  }
}
