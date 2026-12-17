import { randomInt } from 'node:crypto';
import {
  abrirBau,
  type CarroMontadoDTO,
  chaveDaPeca as chaveDaCarta,
  type ErroDaOficina,
  forjar,
  ganharBaus,
  ganharMaestria,
  type IdDaCategoria,
  type InventarioDTO,
  maestriaParaEvoluir,
  nivelDaMaestria,
  oficinaDe,
  type PesosDaMaestria,
  type Raridade,
  type TipoDeBau,
  usarRaridade,
  venderNaOficina,
  chaveDaPeca,
  BASES_GRATIS,
  CREDITOS_INICIAIS,
  CUSTO_DA_EVOLUCAO,
  fichaDoCarro,
  type GaragemDoUsuarioDTO,
  inventarioDosCarros,
  NIVEL_MAXIMO_DA_PECA,
  pecaGratis,
  PRECO_DE_OUTRA_BASE,
  precoDaPeca,
  problemaNoInventario,
  regraDaEquipe,
  regraDaPecaPorId,
  valorDeVenda,
} from '@drs/contracts';
import type { Carteira, CarteiraRepository } from '../ports/carteira-repository.js';
import type { GaragemRepository } from '../ports/garagem-repository.js';
import { ErroDaGaragem } from './erro-da-garagem.js';

/** Com o god mode ligado, a loja não cobra: os créditos ficam infinitos. */
interface Opcoes {
  godMode: boolean;
}

/** Um número de 0 a 1 que ninguém adivinha (a sorte do baú sai do servidor). */
function sorteSegura() {
  return randomInt(0, 2 ** 32) / 2 ** 32;
}

const MENSAGENS_DA_OFICINA: Record<ErroDaOficina, [409, string]> = {
  NAO_TEM_A_PECA: [409, 'Você não tem essa peça.'],
  RARIDADE_MAXIMA: [409, 'A peça já é mítica.'],
  FALTA_MAESTRIA: [409, 'Corra mais com a peça para subir a maestria.'],
  FALTAM_FRAGMENTOS: [409, 'Faltam fragmentos para a forja.'],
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

/** O god mode ganha 10 baús de teste de uma vez. */
const BAUS_DE_TESTE = 10;

function semCreditos() {
  return new ErroDaGaragem(409, 'CREDITOS_INSUFICIENTES', 'Créditos insuficientes.');
}

function mesmoCarro(a: CarroMontadoDTO | null, b: CarroMontadoDTO | null) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * A loja da garagem: comprar, evoluir e vender peças e liberar outra base.
 * Também confere se a pessoa tem as peças dos carros que guarda.
 */
export class Loja {
  constructor(
    private readonly carteiras: CarteiraRepository,
    private readonly garagens: GaragemRepository,
  ) {}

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

  async carteira(usuarioId: string) {
    return (await this.carteiras.buscar(usuarioId)) ?? this.inicial(usuarioId);
  }

  /** A carteira como a página mostra: saldo e inventário. */
  async saldo(usuarioId: string) {
    const { creditos, inventario, pontos } = await this.carteira(usuarioId);

    // A Oficina aparece já com os baús de boas-vindas de quem nunca entrou.
    return { creditos, inventario: { ...inventario, oficina: oficinaDe(inventario) }, pontos };
  }

  /** Cria a carteira, se precisar, e aplica a mudança com ela travada. */
  alterar<T>(usuarioId: string, mudar: (atual: Carteira) => { carteira: Carteira; resultado: T }) {
    return this.carteiras.alterar(usuarioId, () => this.inicial(usuarioId), mudar);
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

  comprar(usuarioId: string, categoria: string, peca: string, { godMode }: Opcoes) {
    const achada = this.peca(categoria, peca);
    const chave = chaveDaPeca(achada.categoria, achada.peca.id);
    const preco = godMode ? 0 : precoDaPeca(achada.peca);

    return this.carteiras.alterar(
      usuarioId,
      () => this.inicial(usuarioId),
      (atual) => {
        if (chave in atual.inventario.pecas) {
          throw new ErroDaGaragem(409, 'JA_TEM_A_PECA', 'Você já tem essa peça.');
        }
        if (atual.creditos < preco) throw semCreditos();

        const carteira = {
          ...atual,
          creditos: atual.creditos - preco,
          inventario: { ...atual.inventario, pecas: { ...atual.inventario.pecas, [chave]: 1 } },
        };

        return { carteira, resultado: carteira };
      },
    );
  }

  async evoluir(usuarioId: string, categoria: string, peca: string, { godMode }: Opcoes) {
    const achada = this.peca(categoria, peca);
    const chave = chaveDaPeca(achada.categoria, achada.peca.id);
    const garagem = await this.garagens.buscar(usuarioId);

    return this.carteiras.alterar(
      usuarioId,
      () => this.inicial(usuarioId),
      (atual) => {
        const nivel = atual.inventario.pecas[chave];

        if (nivel === undefined) {
          throw new ErroDaGaragem(409, 'NAO_TEM_A_PECA', 'Compre a peça antes de evoluir.');
        }
        if (nivel >= NIVEL_MAXIMO_DA_PECA) {
          throw new ErroDaGaragem(409, 'NIVEL_MAXIMO', 'A peça já está no nível máximo.');
        }

        const preco = godMode ? 0 : (CUSTO_DA_EVOLUCAO[nivel + 1] ?? 0);
        const maestria = nivelDaMaestria(oficinaDe(atual.inventario).maestria[chave] ?? 0);
        if (!godMode && maestria < maestriaParaEvoluir(nivel + 1)) {
          throw new ErroDaGaragem(
            409,
            'FALTA_MAESTRIA',
            `Para o nível ${nivel + 1}, a peça pede maestria ${maestriaParaEvoluir(nivel + 1)}. Corra mais com ela.`,
          );
        }
        if (atual.creditos < preco) throw semCreditos();

        const inventario = {
          ...atual.inventario,
          pecas: { ...atual.inventario.pecas, [chave]: nivel + 1 },
        };
        // A evolução soma no teto: um carro guardado com a peça não pode passar dele
        // (senão ele para de correr sem aviso).
        const estoura = garagem?.vagas.find(
          (carro) =>
            carro &&
            !carro.godMode &&
            fichaDoCarro(carro)?.montagem[achada.categoria] === achada.peca.id &&
            !problemaNoInventario(carro, atual.inventario) &&
            problemaNoInventario(carro, inventario)?.tipo === 'teto',
        );
        if (estoura) {
          throw new ErroDaGaragem(
            409,
            'EVOLUCAO_PASSA_DO_TETO',
            `Com essa evolução, o carro "${estoura.nome}" passa do teto de gastos. Troque uma peça nele antes de evoluir.`,
          );
        }

        const carteira = { ...atual, creditos: atual.creditos - preco, inventario };

        return { carteira, resultado: carteira };
      },
    );
  }

  async vender(usuarioId: string, categoria: string, peca: string) {
    const achada = this.peca(categoria, peca);
    const chave = chaveDaPeca(achada.categoria, achada.peca.id);
    const garagem = await this.garagens.buscar(usuarioId);
    const emUso = garagem?.vagas.some((carro) => {
      const ficha = carro && !carro.godMode ? fichaDoCarro(carro) : null;
      return ficha?.montagem[achada.categoria] === achada.peca.id;
    });

    if (emUso) {
      throw new ErroDaGaragem(
        409,
        'PECA_EM_USO',
        'Um carro guardado usa essa peça. Troque a peça no carro antes de vender.',
      );
    }

    return this.carteiras.alterar(
      usuarioId,
      () => this.inicial(usuarioId),
      (atual) => {
        const nivel = atual.inventario.pecas[chave];

        if (nivel === undefined) {
          throw new ErroDaGaragem(409, 'NAO_TEM_A_PECA', 'Você não tem essa peça.');
        }

        const pecas = Object.fromEntries(
          Object.entries(atual.inventario.pecas).filter(([item]) => item !== chave),
        );
        // A carta rara volta em fragmentos; a maestria fica.
        const { oficina } = venderNaOficina(atual.inventario, chave);
        const carteira = {
          ...atual,
          creditos: atual.creditos + valorDeVenda(achada.peca, nivel),
          inventario: { ...atual.inventario, pecas, oficina },
        };

        return { carteira, resultado: carteira };
      },
    );
  }

  /**
   * Abre o baú mais antigo. Se a carta sobe a raridade de uma peça de um
   * carro guardado e ele passaria do teto, a nova fica guardada e a anterior
   * continua correndo (a pessoa troca quando quiser).
   */
  async abrirBau(usuarioId: string, sortear: () => number = sorteSegura) {
    const garagem = await this.garagens.buscar(usuarioId);

    return this.alterar(usuarioId, (atual) => {
      const aberto = abrirBau(atual.inventario, sortear);

      if (!aberto) {
        throw new ErroDaGaragem(
          409,
          'SEM_BAU',
          'Você não tem baú fechado. Corra para ganhar mais.',
        );
      }

      let { inventario } = aberto;
      const abertura = { ...aberto.abertura };
      const estoura = carroQueEstoura(garagem?.vagas ?? [], atual.inventario, inventario);

      if (estoura && abertura.resultado === 'subiu' && abertura.antes) {
        const chave = chaveDaCarta(abertura.categoria as IdDaCategoria, abertura.peca);
        const oficina = oficinaDe(inventario);
        inventario = {
          ...inventario,
          oficina: { ...oficina, emUso: { ...oficina.emUso, [chave]: abertura.antes } },
        };
        abertura.guardada = estoura.nome;
      }

      const carteira = { ...atual, inventario };
      return { carteira, resultado: { carteira, abertura } };
    });
  }

  /** Forja a peça até a próxima raridade (no god mode, sem custo). */
  async forjar(usuarioId: string, categoria: string, peca: string, { godMode }: Opcoes) {
    const achada = this.peca(categoria, peca);
    const garagem = await this.garagens.buscar(usuarioId);

    return this.alterar(usuarioId, (atual) => {
      const forjada = forjar(atual.inventario, achada.categoria, achada.peca.id, godMode);
      if ('erro' in forjada) throw erroDaOficina(forjada.erro);

      let { inventario } = forjada;
      const antes = oficinaDe(atual.inventario);
      const chave = chaveDaCarta(achada.categoria, achada.peca.id);
      if (carroQueEstoura(garagem?.vagas ?? [], atual.inventario, inventario)) {
        // Forjou, mas a raridade nova não cabe num carro guardado: continua a de antes.
        const oficina = oficinaDe(inventario);
        inventario = {
          ...inventario,
          oficina: {
            ...oficina,
            emUso: {
              ...oficina.emUso,
              [chave]: antes.emUso[chave] ?? antes.raridades[chave] ?? 'comum',
            },
          },
        };
      }

      const carteira = { ...atual, inventario };
      return { carteira, resultado: carteira };
    });
  }

  /** Escolhe a raridade que corre com a peça. Não deixa um carro guardado passar do teto. */
  async usarRaridade(usuarioId: string, categoria: string, peca: string, raridade: Raridade) {
    const achada = this.peca(categoria, peca);
    const garagem = await this.garagens.buscar(usuarioId);

    return this.alterar(usuarioId, (atual) => {
      const usada = usarRaridade(atual.inventario, achada.categoria, achada.peca.id, raridade);
      if ('erro' in usada) throw erroDaOficina(usada.erro);

      const estoura = carroQueEstoura(garagem?.vagas ?? [], atual.inventario, usada.inventario);
      if (estoura) {
        throw new ErroDaGaragem(
          409,
          'RARIDADE_PASSA_DO_TETO',
          `Com essa raridade, o carro "${estoura.nome}" passa do teto de gastos. Troque uma peça nele antes.`,
        );
      }

      const carteira = { ...atual, inventario: usada.inventario };
      return { carteira, resultado: carteira };
    });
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
   * O fim da corrida na Oficina: os baús ganhos e a maestria das peças do
   * carro (as voltas que ele correu; em dobro na pista que combina).
   */
  registrarCorrida(
    usuarioId: string,
    {
      baus,
      montagem,
      voltas,
      pesos,
      dia,
    }: {
      baus: readonly TipoDeBau[];
      montagem: Record<string, string> | undefined;
      voltas: number;
      pesos: PesosDaMaestria;
      dia: string;
    },
  ) {
    return this.alterar(usuarioId, (atual) => {
      const comBaus = ganharBaus(atual.inventario, baus, dia);
      const { inventario, ganhos } = montagem
        ? ganharMaestria(comBaus, montagem, voltas, pesos)
        : { inventario: comBaus, ganhos: [] };

      return {
        carteira: { ...atual, inventario },
        resultado: {
          baus: [...baus],
          maestria: ganhos,
          fechados: oficinaDe(inventario).baus.length,
        },
      };
    });
  }

  liberarBase(usuarioId: string, equipe: string, { godMode }: Opcoes) {
    if (!regraDaEquipe(equipe)) {
      throw new ErroDaGaragem(404, 'EQUIPE_DESCONHECIDA', 'Essa equipe não existe.');
    }

    return this.carteiras.alterar(
      usuarioId,
      () => this.inicial(usuarioId),
      (atual) => {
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
      },
    );
  }

  /**
   * Antes de guardar a garagem: cada carro novo precisa das peças compradas,
   * da base liberada e, com as evoluções, caber no teto. Os carros que já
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

    await this.carteiras.alterar(
      usuarioId,
      () => this.inicial(usuarioId),
      (atual) => {
        const bases = [...atual.inventario.bases];

        for (const { base } of novos) {
          if (!bases.includes(base.equipe) && bases.length < BASES_GRATIS) {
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
              `O carro "${carro.nome}" usa uma base que você ainda não liberou.`,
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
        }

        return { carteira: { ...atual, inventario }, resultado: undefined };
      },
    );
  }
}
