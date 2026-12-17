import {
  type CarroMontadoDTO,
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

    return { creditos, inventario, pontos };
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
        const carteira = {
          ...atual,
          creditos: atual.creditos + valorDeVenda(achada.peca, nivel),
          inventario: { ...atual.inventario, pecas },
        };

        return { carteira, resultado: carteira };
      },
    );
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
