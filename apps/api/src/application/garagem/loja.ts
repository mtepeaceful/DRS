import { randomInt, randomUUID } from 'node:crypto';
import {
  comBonusDoVip,
  abrirBauDaLiga,
  cosmeticosQueFaltam,
  type AberturaDTO,
  atualizarTimers,
  type Categoria,
  carroPorId,
  CARROS,
  colecaoValida,
  comTudoLiberado,
  comCarrosDaLiga,
  type DivisaoDaCarreira,
  pontosComACarreira,
  rankDosPontos,
  semEspera,
  semOEmprestado,
  tirarBauGuardado,
  veiculoPronto,
  type BauDeCorrida,
  BAUS_DE_CORRIDA,
  bausDaCorrida,
  contarMelhoria,
  contarNoEvento,
  type CarroMontadoDTO,
  type ErroDaOficina,
  ganharBaus,
  ganharMaestria,
  type InventarioDTO,
  guardarBau,
  oficinaDe,
  type PesosDaMaestria,
  type TipoDeBau,
  autovender,
  type AutovendaDTO,
  ESPACO_DO_INVENTARIO,
  espacoDoInventario,
  type ItemDaVendaDTO,
  pecasNosCarros,
  venderItem,
  chaveDaPeca,
  BASES_GRATIS,
  CREDITOS_INICIAIS,
  type GaragemDoUsuarioDTO,
  inventarioDosCarros,
  pecaGratis,
  PRECO_DE_OUTRA_BASE,
  precoDaPeca,
  tentarSubirMaestria,
  problemaNoInventario,
  regraDaEquipe,
  regraDaPecaPorId,
  type DiarioDTO,
  guardarPremios,
  type PremioAReceberDTO,
  pilotoDe,
} from '@drs/contracts';
import type { Carteira, CarteiraRepository } from '../ports/carteira-repository.js';
import type { GaragemRepository } from '../ports/garagem-repository.js';
import { ErroDaGaragem } from './erro-da-garagem.js';

/** Com o god mode ligado, a loja não cobra: os créditos ficam infinitos. */
interface Opcoes {
  godMode: boolean;
}

/** Soma troféus, a moeda da roleta de pilotos. */
export function comTrofeus(inventario: InventarioDTO, quantos: number): InventarioDTO {
  const piloto = pilotoDe(inventario);
  return { ...inventario, piloto: { ...piloto, trofeus: piloto.trofeus + quantos } };
}

/** Um número de 0 a 1 que ninguém adivinha (a sorte do baú sai do servidor). */
export function sorteSegura() {
  return randomInt(0, 2 ** 32) / 2 ** 32;
}

const MENSAGENS_DA_OFICINA: Record<ErroDaOficina, [409, string]> = {
  NAO_TEM_A_PECA: [409, 'Você não tem essa peça.'],
  NIVEL_MAXIMO: [409, 'A peça já está no nível máximo.'],
  FALTAM_CARTAS: [409, 'Faltam cartas dessa peça. Abra baús ou compre na loja do dia.'],
  CREDITOS_INSUFICIENTES: [409, 'Créditos insuficientes.'],
};

function erroDaOficina(erro: ErroDaOficina) {
  const [status, mensagem] = MENSAGENS_DA_OFICINA[erro];
  return new ErroDaGaragem(status, erro, mensagem);
}

/** O god mode ganha 10 baús de teste de uma vez. */
const BAUS_DE_TESTE = 10;

export function semCreditos() {
  return new ErroDaGaragem(409, 'CREDITOS_INSUFICIENTES', 'Créditos insuficientes.');
}

/** Cheio, nada novo entra no inventário: nem baú aberto, nem compra. No god mode não há limite. */
export function temEspaco(
  inventario: InventarioDTO,
  vagas: readonly (CarroMontadoDTO | null)[],
  godMode: boolean,
) {
  return godMode || !espacoDoInventario(inventario, pecasNosCarros(vagas)).cheio;
}

export function conferirEspaco(
  inventario: InventarioDTO,
  vagas: readonly (CarroMontadoDTO | null)[],
  godMode = false,
) {
  if (!temEspaco(inventario, vagas, godMode)) {
    throw new ErroDaGaragem(
      409,
      'INVENTARIO_CHEIO',
      `Inventário cheio (${ESPACO_DO_INVENTARIO}). Venda peças para abrir espaço.`,
    );
  }
}

/** O baú que acabou de abrir, já com a venda automática. */
export function receberAbertura(
  vagas: readonly (CarroMontadoDTO | null)[],
  carteira: Carteira,
  aberta: AberturaDTO,
) {
  const { inventario, abertura, creditos } = autovender(
    carteira.inventario,
    aberta,
    pecasNosCarros(vagas),
  );
  return {
    carteira: { ...carteira, inventario, creditos: carteira.creditos + creditos },
    abertura,
  };
}

function mesmoCarro(a: CarroMontadoDTO | null, b: CarroMontadoDTO | null) {
  // Ir para "Carros antigos" (ou voltar) não muda o carro: não se confere de novo.
  const sem = (carro: CarroMontadoDTO | null) =>
    JSON.stringify(carro && { ...carro, antigo: undefined });
  return sem(a) === sem(b);
}

/**
 * A carteira para a tela: a Oficina sempre aparece (com os baús de boas-vindas
 * de quem chega) e a progressão diária vai à parte, em /conta/diario.
 */
export function carteiraParaTela({ creditos, pontos, inventario }: Carteira) {
  return {
    creditos,
    pontos,
    inventario: {
      ...inventario,
      diario: undefined,
      godMode: undefined,
      oficina: oficinaDe(inventario),
    },
  };
}

/** A carteira de teste do god mode. Na primeira vez, é uma cópia da de verdade. */
function carteiraDeTeste(carteira: Carteira): Carteira {
  const { godMode, ...real } = carteira.inventario;
  const { creditos, ...inventario } = godMode ?? { ...real, creditos: carteira.creditos };
  return { ...carteira, creditos, inventario };
}

/** A carteira com a progressão diária já na hora de agora. */
export type CarteiraNaHora = Carteira & { inventario: InventarioDTO & { diario: DiarioDTO } };

interface OpcoesDaLoja {
  agora?: () => Date;
  /** Se a conta está com o god mode ligado (sem isto, nenhuma está). */
  emGodMode?: (usuarioId: string) => Promise<boolean>;
  /** Quais veículos já têm modelo 3D (fixo nos testes). */
  pronto?: (veiculo: string) => boolean;
}

/**
 * A loja da garagem: comprar, evoluir e vender peças e liberar outra base.
 * Também confere se a pessoa tem as peças dos carros que guarda.
 */
export class Loja {
  constructor(
    private readonly carteiras: CarteiraRepository,
    private readonly garagens: GaragemRepository,
    private readonly opcoes: OpcoesDaLoja = {},
  ) {}

  get pronto() {
    return this.opcoes.pronto ?? veiculoPronto;
  }

  agora() {
    return (this.opcoes.agora?.() ?? new Date()).getTime();
  }

  async emGodMode(usuarioId: string) {
    return (await this.opcoes.emGodMode?.(usuarioId)) ?? false;
  }

  async vagas(usuarioId: string) {
    return (await this.garagens.buscar(usuarioId))?.vagas ?? [];
  }

  /** Quem chega com carros guardados ganha as peças e as bases deles. */
  private async inicial(usuarioId: string): Promise<Carteira> {
    const garagem = await this.garagens.buscar(usuarioId);

    return {
      creditos: CREDITOS_INICIAIS,
      inventario: inventarioDosCarros(garagem?.vagas ?? []),
      dia: null,
      corridasHoje: 0,
      pontos: 0,
      vitorias: 0,
      corridasValendo: 0,
    };
  }

  /** A carteira de verdade, mesmo com o god mode ligado (as trocas com amigos usam esta). */
  async carteiraReal(usuarioId: string): Promise<Carteira> {
    const carteira = (await this.carteiras.buscar(usuarioId)) ?? (await this.inicial(usuarioId));

    return { ...carteira, inventario: this.comCarros(carteira) };
  }

  /** O que a pessoa tem guardado, na hora de agora: no god mode, o de teste, sem o emprestado. */
  async guardada(usuarioId: string): Promise<Carteira> {
    const [carteira, godMode] = await Promise.all([
      this.carteiraReal(usuarioId),
      this.emGodMode(usuarioId),
    ]);
    return godMode ? this.naHora(usuarioId, carteiraDeTeste(carteira), true) : carteira;
  }

  /** A carteira que vale para jogar. No god mode, com tudo liberado. */
  async carteira(usuarioId: string): Promise<Carteira> {
    const [carteira, godMode] = await Promise.all([
      this.carteiraReal(usuarioId),
      this.emGodMode(usuarioId),
    ]);
    if (!godMode) return carteira;
    const deTeste = carteiraDeTeste(carteira);
    return { ...deTeste, inventario: comTudoLiberado(deTeste.inventario) };
  }

  private naHora(usuarioId: string, carteira: Carteira, godMode: boolean): CarteiraNaHora {
    const agora = this.agora();
    const inventario = atualizarTimers(this.comCarros(carteira), { usuario: usuarioId, agora });
    return {
      ...carteira,
      inventario: godMode
        ? { ...inventario, diario: semEspera(inventario.diario, agora) }
        : inventario,
    };
  }

  /** O inventário com os carros das ligas que a pessoa já alcançou. */
  private comCarros({ inventario, pontos }: Carteira) {
    return comCarrosDaLiga(inventario, rankDosPontos(pontos), this.pronto);
  }

  /** A carteira como a página mostra: saldo e inventário. */
  async saldo(usuarioId: string) {
    return carteiraParaTela(await this.carteira(usuarioId));
  }

  /**
   * Cria a carteira, se precisar, e aplica a mudança com ela travada. Antes de
   * tudo, a progressão diária anda até agora (vira o dia, troca a loja).
   *
   * No god mode, só a carteira de teste muda (os pontos do ranking são os de
   * sempre). `comTudo`: a mudança enxerga o que está emprestado, para escolher ou
   * melhorar; sem ele, vê só o que saiu dos baús, para um baú ainda dar novidade.
   */
  async alterar<T>(
    usuarioId: string,
    mudar: (atual: CarteiraNaHora) => { carteira: Carteira; resultado: T },
    { comTudo = false }: { comTudo?: boolean } = {},
  ): Promise<T> {
    const godMode = await this.emGodMode(usuarioId);

    return this.carteiras.alterar(
      usuarioId,
      () => this.inicial(usuarioId),
      (atual) => {
        if (!godMode) return mudar(this.naHora(usuarioId, atual, false));

        const antes = this.naHora(usuarioId, carteiraDeTeste(atual), true);
        const { carteira, resultado } = mudar(
          comTudo
            ? {
                ...antes,
                inventario: {
                  ...comTudoLiberado(antes.inventario),
                  diario: antes.inventario.diario,
                },
              }
            : antes,
        );
        const inventario = comTudo
          ? semOEmprestado(antes.inventario, carteira.inventario)
          : carteira.inventario;
        return {
          resultado,
          carteira: {
            ...carteira,
            creditos: atual.creditos,
            inventario: {
              ...atual.inventario,
              godMode: { ...inventario, creditos: carteira.creditos },
            },
          },
        };
      },
    );
  }

  /** Conta a melhoria no contrato do dia; quando ele se cumpre, o prêmio fica para receber. */
  contarMelhoria(carteira: Carteira): Carteira {
    const { inventario } = carteira;
    if (!inventario.diario) return carteira;
    const diario = contarMelhoria(inventario.diario, this.agora());

    return { ...carteira, inventario: { ...inventario, diario } };
  }

  /** Guarda prêmios de missões e contratos para a pessoa receber. */
  async guardarPremios(usuarioId: string, premios: readonly PremioAReceberDTO[]) {
    if (premios.length === 0) return;
    await this.alterar(usuarioId, (atual) => {
      const diario = guardarPremios(atual.inventario.diario, premios);
      return {
        carteira: { ...atual, inventario: { ...atual.inventario, diario } },
        resultado: null,
      };
    });
  }

  /** Soma uma corrida no evento da semana e paga os créditos dela (devolve quanto entrou). */
  async somarCorrida(
    usuarioId: string,
    {
      creditos,
      contagem,
      trofeus = 0,
      premios = [],
    }: {
      creditos: number;
      contagem: Readonly<Record<string, number>>;
      trofeus?: number;
      /** Os prêmios das missões que se cumpriram nela. */
      premios?: readonly PremioAReceberDTO[];
    },
  ) {
    return this.alterar(usuarioId, (atual) => {
      const pagos = comBonusDoVip(creditos, atual.inventario.vip);
      const carteira = {
        ...atual,
        creditos: atual.creditos + pagos,
        inventario: {
          ...(trofeus > 0 ? comTrofeus(atual.inventario, trofeus) : atual.inventario),
          diario: guardarPremios(
            contarNoEvento(atual.inventario.diario, contagem, this.agora()),
            premios,
          ),
        },
      };

      return { carteira, resultado: pagos };
    });
  }

  private peca(categoria: string, peca: string) {
    const achada = regraDaPecaPorId(categoria, peca);

    if (!achada) {
      throw new ErroDaGaragem(404, 'PECA_DESCONHECIDA', 'Essa peça não existe.');
    }

    if (pecaGratis(achada.peca)) {
      throw new ErroDaGaragem(409, 'PECA_GRATIS', 'Essa peça é de todo mundo, sem compra.');
    }

    return achada;
  }

  async comprar(usuarioId: string, categoria: string, peca: string, { godMode }: Opcoes) {
    const achada = this.peca(categoria, peca);
    const chave = chaveDaPeca(achada.categoria, achada.peca.id);
    const preco = godMode ? 0 : precoDaPeca(achada.peca);
    const vagas = await this.vagas(usuarioId);

    return this.alterar(usuarioId, (atual) => {
      if (chave in atual.inventario.pecas) {
        throw new ErroDaGaragem(409, 'JA_TEM_A_PECA', 'Você já tem essa peça.');
      }
      conferirEspaco(atual.inventario, vagas, godMode);
      if (atual.creditos < preco) throw semCreditos();

      const carteira = {
        ...atual,
        creditos: atual.creditos - preco,
        inventario: { ...atual.inventario, pecas: { ...atual.inventario.pecas, [chave]: 1 } },
      };

      return { carteira, resultado: carteira };
    });
  }

  /**
   * Tenta subir a maestria da peça: gasta as cartas repetidas e os créditos do
   * nível (`comFragmentos` completa as cartas que faltam).
   */
  async evoluir(
    usuarioId: string,
    categoria: string,
    peca: string,
    { godMode, comFragmentos = false }: Opcoes & { comFragmentos?: boolean | undefined },
  ) {
    const achada = this.peca(categoria, peca);
    const chave = chaveDaPeca(achada.categoria, achada.peca.id);

    return this.alterar(
      usuarioId,
      (atual) => {
        const subiu = tentarSubirMaestria(atual.inventario, atual.creditos, chave, {
          comFragmentos,
          gratis: godMode,
        });
        if ('erro' in subiu) throw erroDaOficina(subiu.erro);

        const carteira = this.contarMelhoria({
          ...atual,
          creditos: subiu.creditos,
          inventario: subiu.inventario,
        });

        return { carteira, resultado: carteira };
      },
      { comTudo: true },
    );
  }

  /** Vende uma peça inteira, com as repetidas dela. */
  vender(usuarioId: string, categoria: string, peca: string) {
    const achada = this.peca(categoria, peca);
    const chave = chaveDaPeca(achada.categoria, achada.peca.id);
    return this.venderVarias(usuarioId, [{ chave, repetidas: 0, inteira: true }]);
  }

  /** Vende repetidas e peças de uma vez: ou sai tudo, ou nada. */
  async venderVarias(usuarioId: string, itens: readonly ItemDaVendaDTO[]) {
    const nosCarros = pecasNosCarros(await this.vagas(usuarioId));

    if (itens.some(({ chave, inteira }) => inteira && nosCarros.has(chave))) {
      throw new ErroDaGaragem(
        409,
        'PECA_EM_USO',
        'Um carro guardado usa essa peça. Troque a peça no carro antes de vender.',
      );
    }

    return this.alterar(
      usuarioId,
      (atual) => {
        let carteira: Carteira = atual;

        for (const item of itens) {
          const vendido = venderItem(carteira.inventario, item);
          if (!vendido) throw erroDaOficina('NAO_TEM_A_PECA');
          carteira = {
            ...carteira,
            creditos: carteira.creditos + vendido.creditos,
            inventario: vendido.inventario,
          };
        }

        return { carteira, resultado: carteira };
      },
      { comTudo: true },
    );
  }

  /** Escolhe o que se vende sozinho ao sair dos baús. */
  escolherAutovenda(usuarioId: string, autovenda: AutovendaDTO) {
    return this.alterar(usuarioId, (atual) => {
      const carteira = { ...atual, inventario: { ...atual.inventario, autovenda } };
      return { carteira, resultado: carteira };
    });
  }

  /** Abre o baú guardado mais antigo (os de boas-vindas e os de teste). */
  async abrirBau(usuarioId: string, sortear: () => number = sorteSegura, godMode = false) {
    const vagas = await this.vagas(usuarioId);

    return this.alterar(usuarioId, (atual) => {
      const semOBau = tirarBauGuardado(atual.inventario);

      if (!semOBau) {
        throw new ErroDaGaragem(
          409,
          'SEM_BAU',
          'Você não tem baú fechado. Corra para ganhar mais.',
        );
      }

      conferirEspaco(atual.inventario, vagas, godMode);

      const aberto = abrirBauDaLiga(semOBau, 'guardado', sortear, {
        liga: rankDosPontos(atual.pontos),
        pronto: this.pronto,
      });
      const resultado = receberAbertura(
        vagas,
        { ...atual, inventario: aberto.inventario },
        aberto.abertura,
      );
      return { carteira: resultado.carteira, resultado };
    });
  }

  /** God mode: um baú de corrida de cada tipo e 10 guardados, para testar sem correr. */
  bausDeTeste(usuarioId: string, dia: string) {
    return this.alterar(usuarioId, (atual) => {
      const tipos = Array.from({ length: BAUS_DE_TESTE }, (): TipoDeBau => 'teste');
      const { diario } = atual.inventario;
      const vagas = BAUS_DE_CORRIDA.reduce<DiarioDTO['vagas']>(
        (guardados, tipo) =>
          guardarBau(guardados, {
            id: randomUUID(),
            tipo,
            ganhoEm: this.agora(),
            abreEm: null,
          }) ?? guardados,
        diario.vagas,
      );
      const inventario = { ...atual.inventario, diario: { ...diario, vagas } };
      const carteira = { ...atual, inventario: ganharBaus(inventario, tipos, dia) };
      return { carteira, resultado: carteira };
    });
  }

  /**
   * O fim da corrida na garagem: o baú ganho fica guardado para abrir e as
   * peças do carro ganham rodagem (em dobro na pista que combina).
   */
  registrarCorrida(
    usuarioId: string,
    {
      bau,
      montagem,
      voltas,
      pesos,
    }: {
      bau: BauDeCorrida | null;
      montagem: Record<string, string> | undefined;
      voltas: number;
      pesos: PesosDaMaestria;
    },
  ) {
    return this.alterar(usuarioId, (atual) => {
      const { diario } = atual.inventario;
      const guardado =
        bau &&
        guardarBau(diario.vagas, {
          id: randomUUID(),
          tipo: bau,
          liga: rankDosPontos(atual.pontos),
          ganhoEm: this.agora(),
          abreEm: null,
        });
      const vagas = guardado ?? diario.vagas;
      const comBau = { ...atual.inventario, diario: { ...diario, vagas } };
      const { inventario, ganhos } = montagem
        ? ganharMaestria(comBau, montagem, voltas, pesos)
        : { inventario: comBau, ganhos: [] };

      return {
        carteira: { ...atual, inventario },
        resultado: {
          bau: guardado ? bau : null,
          semVaga: bau !== null && !guardado,
          maestria: ganhos,
          vagas: bausDaCorrida({ ...diario, vagas }).length,
        },
      };
    });
  }

  /** Os pontos acompanham a divisão da carreira (o rank é um só). Diz os pontos de agora. */
  async acompanharACarreira(usuarioId: string, divisao: DivisaoDaCarreira) {
    const { pontos } = await this.carteira(usuarioId);
    const certos = pontosComACarreira(pontos, divisao);
    if (certos === pontos) return pontos;

    return this.alterar(usuarioId, (atual) => {
      const carteira = { ...atual, pontos: pontosComACarreira(atual.pontos, divisao) };
      return { carteira, resultado: carteira.pontos };
    });
  }

  /** A festa da liga nova: o carro dela (se tem modelo) e um baú de ouro que abre na hora. */
  async festejarLiga(usuarioId: string, liga: Categoria, sortear: () => number = sorteSegura) {
    const vagas = await this.vagas(usuarioId);
    const daLiga = CARROS.find(({ origem, categoria }) => origem === 'liga' && categoria === liga);

    return this.alterar(usuarioId, (atual) => {
      const aberto = abrirBauDaLiga(atual.inventario, 'ouro', sortear, {
        liga,
        pronto: this.pronto,
      });
      // A festa é uma vez só por liga: o baú dela abre mesmo com o inventário cheio.
      const { carteira, abertura } = receberAbertura(
        vagas,
        { ...atual, inventario: aberto.inventario },
        aberto.abertura,
      );

      return {
        carteira,
        resultado: {
          liga,
          carro: daLiga && this.pronto(daLiga.veiculo) ? daLiga.id : null,
          abertura,
        },
      };
    });
  }

  liberarBase(usuarioId: string, equipe: string, { godMode }: Opcoes) {
    if (!regraDaEquipe(equipe)) {
      throw new ErroDaGaragem(404, 'EQUIPE_DESCONHECIDA', 'Essa equipe não existe.');
    }

    return this.alterar(usuarioId, (atual) => {
      if (atual.inventario.bases.includes(equipe)) {
        throw new ErroDaGaragem(409, 'BASE_JA_LIBERADA', 'Essa base já é sua.');
      }

      // As primeiras bases são grátis.
      const gratis = atual.inventario.bases.length < BASES_GRATIS;
      const preco = godMode || gratis ? 0 : PRECO_DE_OUTRA_BASE;
      if (atual.creditos < preco) throw semCreditos();

      const carteira = {
        ...atual,
        creditos: atual.creditos - preco,
        inventario: { ...atual.inventario, bases: [...atual.inventario.bases, equipe] },
      };

      return { carteira, resultado: carteira };
    });
  }

  /**
   * Antes de guardar a garagem: cada carro novo precisa das peças compradas,
   * da base liberada, da pintura e dos adesivos ganhos. Os carros que já
   * estavam guardados ficam como estão. As bases grátis ficam liberadas no uso.
   */
  async conferirGaragem(usuarioId: string, nova: GaragemDoUsuarioDTO) {
    const guardada = await this.garagens.buscar(usuarioId);
    const novos = nova.vagas.filter(
      (carro): carro is CarroMontadoDTO =>
        carro !== null &&
        !carro.godMode &&
        !(guardada?.vagas ?? []).some((antigo) => mesmoCarro(antigo, carro)),
    );

    if (novos.length === 0) {
      return;
    }

    const inventado = novos.find((carro) => !colecaoValida(carro));
    if (inventado) {
      throw new ErroDaGaragem(
        422,
        'CARRO_FORA_DA_REGRA',
        `O carro "${inventado.nome}" não existe na coleção.`,
      );
    }

    await this.alterar(usuarioId, (atual) => {
      const bases = [...atual.inventario.bases];

      for (const { base, carro } of novos) {
        if (!carro && !bases.includes(base.equipe) && bases.length < BASES_GRATIS) {
          bases.push(base.equipe);
        }
      }

      const inventario = { ...atual.inventario, bases };

      for (const carro of novos) {
        const problema = problemaNoInventario(carro, inventario);

        if (problema?.tipo === 'base') {
          throw new ErroDaGaragem(
            422,
            'BASE_NAO_LIBERADA',
            carro.carro
              ? `Você ainda não tem o ${carroPorId(carro.carro)?.nome ?? carro.nome}.`
              : `O carro "${carro.nome}" usa uma base que você ainda não liberou.`,
          );
        }
        if (problema?.tipo === 'peca') {
          throw new ErroDaGaragem(
            422,
            'PECA_NAO_COMPRADA',
            `O carro "${carro.nome}" usa uma peça que você ainda não comprou.`,
          );
        }
        if (cosmeticosQueFaltam(carro, inventario.colecao).length > 0) {
          throw new ErroDaGaragem(
            422,
            'VISUAL_NAO_GANHO',
            `O carro "${carro.nome}" usa uma pintura, um adesivo ou um capacete que você ainda não ganhou.`,
          );
        }
      }

      return { carteira: { ...atual, inventario }, resultado: undefined };
    });
  }
}
