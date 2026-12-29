import { randomInt, randomUUID } from 'node:crypto';
import {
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
  contarMelhoria,
  contarNoEvento,
  type CarroMontadoDTO,
  type ErroDaOficina,
  ganharBaus,
  ganharMaestria,
  type InventarioDTO,
  guardarNaVaga,
  oficinaDe,
  type PesosDaMaestria,
  type Raridade,
  type TipoDeBau,
  usarRaridade,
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
  fichaDoCarro,
  type GaragemDoUsuarioDTO,
  inventarioDosCarros,
  pecaGratis,
  PRECO_DE_OUTRA_BASE,
  precoDaPeca,
  PREMIO_DA_MISSAO,
  tentarSubirMaestria,
  problemaNoInventario,
  regraDaEquipe,
  regraDaPecaPorId,
  type DiarioDTO,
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
  RARIDADE_QUE_NAO_TEM: [409, 'Você ainda não tem essa raridade da peça.'],
};

function erroDaOficina(erro: ErroDaOficina) {
  const [status, mensagem] = MENSAGENS_DA_OFICINA[erro];
  return new ErroDaGaragem(status, erro, mensagem);
}

/** O primeiro carro guardado que cabia no teto com `antes` e passa dele com `depois`. */
function carroQueEstoura(
  vagas: readonly (CarroMontadoDTO | null)[],
  antes: InventarioDTO,
  depois: InventarioDTO,
) {
  return vagas.find(
    (carro): carro is CarroMontadoDTO =>
      carro !== null &&
      !carro.godMode &&
      !problemaNoInventario(carro, antes) &&
      problemaNoInventario(carro, depois)?.tipo === 'teto',
  );
}

/**
 * Um carro guardado não pode passar do teto só porque a pessoa abriu um baú: a
 * raridade nova que não couber fica guardada e a anterior continua correndo (a
 * pessoa troca quando quiser).
 */
export function segurarNoTeto(
  vagas: readonly (CarroMontadoDTO | null)[],
  antes: InventarioDTO,
  depois: InventarioDTO,
  abertura: AberturaDTO,
) {
  const oficinaDeAntes = oficinaDe(antes);
  let inventario = depois;
  const cartas = [...abertura.cartas];

  for (const [indice, carta] of cartas.entries()) {
    const estoura = carroQueEstoura(vagas, antes, inventario);
    if (!estoura) break;
    if (carta.tipo !== 'peca' || carta.resultado !== 'subiu') continue;
    const montagem = fichaDoCarro(estoura)?.montagem as Record<string, string> | undefined;
    if (montagem?.[carta.categoria] !== carta.peca) continue;

    const chave = `${carta.categoria}:${carta.peca}`;
    const oficina = oficinaDe(inventario);
    const anterior = oficinaDeAntes.emUso[chave] ?? oficinaDeAntes.raridades[chave] ?? 'comum';
    inventario = {
      ...inventario,
      oficina: { ...oficina, emUso: { ...oficina.emUso, [chave]: anterior } },
    };
    cartas[indice] = { ...carta, guardada: estoura.nome };
  }

  return { inventario, abertura: { ...abertura, cartas } };
}

/** O god mode ganha 10 baús de teste de uma vez. */
const BAUS_DE_TESTE = 10;

export function semCreditos() {
  return new ErroDaGaragem(409, 'CREDITOS_INSUFICIENTES', 'Créditos insuficientes.');
}

/** Cheio, nada novo entra no inventário: nem baú aberto, nem compra. No god mode não há limite. */
export function conferirEspaco(
  inventario: InventarioDTO,
  vagas: readonly (CarroMontadoDTO | null)[],
  godMode = false,
) {
  if (!godMode && espacoDoInventario(inventario, pecasNosCarros(vagas)).cheio) {
    throw new ErroDaGaragem(
      409,
      'INVENTARIO_CHEIO',
      `Inventário cheio (${ESPACO_DO_INVENTARIO}). Venda peças para abrir espaço.`,
    );
  }
}

/** O baú que acabou de abrir: segura as raridades no teto e faz a venda automática. */
export function receberAbertura(
  vagas: readonly (CarroMontadoDTO | null)[],
  antes: InventarioDTO,
  carteira: Carteira,
  aberta: AberturaDTO,
) {
  const seguro = segurarNoTeto(vagas, antes, carteira.inventario, aberta);
  const { inventario, abertura, creditos } = autovender(
    seguro.inventario,
    seguro.abertura,
    pecasNosCarros(vagas),
  );
  return {
    carteira: { ...carteira, inventario, creditos: carteira.creditos + creditos },
    abertura,
  };
}

function mesmoCarro(a: CarroMontadoDTO | null, b: CarroMontadoDTO | null) {
  return JSON.stringify(a) === JSON.stringify(b);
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
  /** O contrato de melhorar peça se cumpriu: hora de somar o XP dele. */
  aoCumprirContrato?: (usuarioId: string) => Promise<void>;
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

  /** Conta a melhoria no contrato do dia; quando ele se cumpre, paga os créditos. */
  contarMelhoria(carteira: Carteira) {
    if (!carteira.inventario.diario) return { carteira, pagou: false };
    const { diario, pagou } = contarMelhoria(carteira.inventario.diario);

    return {
      pagou,
      carteira: {
        ...carteira,
        creditos: carteira.creditos + (pagou ? PREMIO_DA_MISSAO.creditos : 0),
        inventario: { ...carteira.inventario, diario },
      },
    };
  }

  /** Soma uma corrida no evento da semana e paga os créditos dela. */
  async somarCorrida(
    usuarioId: string,
    {
      creditos,
      contagem,
      trofeus = 0,
    }: { creditos: number; contagem: Readonly<Record<string, number>>; trofeus?: number },
  ) {
    await this.alterar(usuarioId, (atual) => ({
      carteira: {
        ...atual,
        creditos: atual.creditos + creditos,
        inventario: {
          ...(trofeus > 0 ? comTrofeus(atual.inventario, trofeus) : atual.inventario),
          diario: contarNoEvento(atual.inventario.diario, contagem, this.agora()),
        },
      },
      resultado: null,
    }));
  }

  async cumpriuContrato(usuarioId: string) {
    await this.opcoes.aoCumprirContrato?.(usuarioId);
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
    const vagas = await this.vagas(usuarioId);

    const { carteira, pagou } = await this.alterar(
      usuarioId,
      (atual) => {
        const subiu = tentarSubirMaestria(atual.inventario, atual.creditos, chave, {
          comFragmentos,
          gratis: godMode,
        });
        if ('erro' in subiu) throw erroDaOficina(subiu.erro);

        // A evolução soma no teto: um carro guardado com a peça não pode passar dele
        // (senão ele para de correr sem aviso).
        const estoura = !godMode && carroQueEstoura(vagas, atual.inventario, subiu.inventario);
        if (estoura) {
          throw new ErroDaGaragem(
            409,
            'EVOLUCAO_PASSA_DO_TETO',
            `Com essa evolução, o carro "${estoura.nome}" passa do teto de gastos. Troque uma peça nele antes de evoluir.`,
          );
        }

        const contada = this.contarMelhoria({
          ...atual,
          creditos: subiu.creditos,
          inventario: subiu.inventario,
        });

        return { carteira: contada.carteira, resultado: contada };
      },
      { comTudo: true },
    );
    if (pagou) await this.cumpriuContrato(usuarioId);

    return carteira;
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
        atual.inventario,
        { ...atual, inventario: aberto.inventario },
        aberto.abertura,
      );
      return { carteira: resultado.carteira, resultado };
    });
  }

  /** Escolhe a raridade que corre com a peça. Não deixa um carro guardado passar do teto. */
  async usarRaridade(usuarioId: string, categoria: string, peca: string, raridade: Raridade) {
    const achada = this.peca(categoria, peca);
    const [garagem, godMode] = await Promise.all([
      this.garagens.buscar(usuarioId),
      this.emGodMode(usuarioId),
    ]);

    return this.alterar(
      usuarioId,
      (atual) => {
        const usada = usarRaridade(atual.inventario, achada.categoria, achada.peca.id, raridade);
        if ('erro' in usada) throw erroDaOficina(usada.erro);

        const estoura =
          !godMode && carroQueEstoura(garagem?.vagas ?? [], atual.inventario, usada.inventario);
        if (estoura) {
          throw new ErroDaGaragem(
            409,
            'RARIDADE_PASSA_DO_TETO',
            `Com essa raridade, o carro "${estoura.nome}" passa do teto de gastos. Troque uma peça nele antes.`,
          );
        }

        const carteira = { ...atual, inventario: usada.inventario };
        return { carteira, resultado: carteira };
      },
      { comTudo: true },
    );
  }

  /** God mode: 10 baús de teste, para ver a Oficina sem correr. */
  bausDeTeste(usuarioId: string, dia: string) {
    return this.alterar(usuarioId, (atual) => {
      const tipos = Array.from({ length: BAUS_DE_TESTE }, (): TipoDeBau => 'teste');
      const carteira = { ...atual, inventario: ganharBaus(atual.inventario, tipos, dia) };
      return { carteira, resultado: carteira };
    });
  }

  /**
   * O fim da corrida na garagem: o baú ganho vai para uma vaga livre e as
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
        guardarNaVaga(diario.vagas, {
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
          vagas: vagas.filter(Boolean).length,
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
        atual.inventario,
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
   * da base liberada, da pintura e dos adesivos ganhos e, com as evoluções,
   * caber no teto. Os carros que já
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
        if (problema?.tipo === 'teto') {
          throw new ErroDaGaragem(
            422,
            'PASSA_DO_TETO',
            `Com as evoluções, o carro "${carro.nome}" passa do teto de gastos.`,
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
