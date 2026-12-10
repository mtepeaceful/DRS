import {
  type CarroMontadoDTO,
  carroOficial,
  carroParaCorrida,
  circuitoDaCorrida,
  type CorridaFeitaDTO,
  diaDaCorrida,
  ESTRATEGIA_PADRAO,
  type InventarioDTO,
  LIMITE_DE_CORRIDAS_POR_DIA,
  novaSemente,
  type PedidoDeTreinoDTO,
  FAIXA_DE_NOTA,
  FAIXA_DE_PONTOS,
  fichaComInventario,
  type PedidoDeCorridaValendoDTO,
  pontosDaCorrida,
  premioDaCorrida,
  problemaNoInventario,
  simularCorrida,
  type TipoDeCorrida,
} from '@drs/contracts';
import { ErroDaGaragem } from '../garagem/erro-da-garagem.js';
import type { Loja } from '../garagem/loja.js';
import type { Candidato, CorridaRepository } from '../ports/corrida-repository.js';
import type { GaragemRepository } from '../ports/garagem-repository.js';

export interface Relogio {
  agora: () => Date;
  sortear: () => number;
}

const RELOGIO_DE_VERDADE: Relogio = { agora: () => new Date(), sortear: Math.random };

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

/** As corridas da garagem: o treino contra os carros oficiais e os prêmios. */
export class Corridas {
  constructor(
    protected readonly garagens: GaragemRepository,
    protected readonly loja: Loja,
    protected readonly guardadas: CorridaRepository | null = null,
    protected readonly relogio: Relogio = RELOGIO_DE_VERDADE,
  ) {}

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

  /** Soma os créditos da corrida e conta mais uma corrida no dia. */
  protected premiar(usuarioId: string, tipo: TipoDeCorrida, venceu: boolean, premiada = true) {
    const hoje = diaDaCorrida(this.relogio.agora());

    return this.loja.alterar(usuarioId, (atual) => {
      const corridasHoje = atual.dia === hoje ? atual.corridasHoje : 0;
      const ganho = premiada ? premioDaCorrida(tipo, venceu, corridasHoje) : 0;
      const carteira = {
        ...atual,
        creditos: atual.creditos + ganho,
        dia: hoje,
        corridasHoje: corridasHoje + 1,
      };

      return { carteira, resultado: { ganho, creditos: carteira.creditos } };
    });
  }

  protected semente() {
    return novaSemente(this.relogio.sortear);
  }

  /** Corrida de treino: o seu carro contra o carro oficial de uma equipe. */
  async treino(usuarioId: string, pedido: PedidoDeTreinoDTO): Promise<CorridaFeitaDTO> {
    const circuito = this.circuito(pedido.circuito);
    const rival = carroOficial(pedido.adversario, ESTRATEGIA_PADRAO);

    if (!rival) {
      throw new ErroDaGaragem(404, 'EQUIPE_DESCONHECIDA', 'Essa equipe não existe.');
    }

    const { carro, inventario } = await this.carroDaVaga(usuarioId, pedido.vaga);
    await this.conferirLimite(usuarioId);

    const meu = carroParaCorrida('voce', carro, inventario, pedido.estrategia);
    if (!meu) {
      throw new ErroDaGaragem(422, 'BASE_NAO_LIBERADA', 'A base desse carro não existe.');
    }

    const resultado = simularCorrida({ semente: this.semente(), circuito, carros: [meu, rival] });
    const venceu = resultado.ordem[0] === 0;
    const { ganho, creditos } = await this.premiar(usuarioId, 'treino', venceu);

    return {
      id: null,
      tipo: 'treino',
      resultado,
      voce: 0,
      venceu,
      creditosGanhos: ganho,
      creditos,
      pontosGanhos: null,
      adversario: null,
    };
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

  /** Corrida valendo pontos contra o carro exposto de outro usuário. */
  async valendo(usuarioId: string, pedido: PedidoDeCorridaValendoDTO): Promise<CorridaFeitaDTO> {
    const repositorio = this.repositorio();
    const circuito = this.circuito(pedido.circuito);
    const { carro, inventario } = await this.carroDaVaga(usuarioId, pedido.vaga);
    await this.conferirLimite(usuarioId);

    const meu = carroParaCorrida('voce', carro, inventario, pedido.estrategia);
    const nota = fichaComInventario(carro, inventario)?.nota ?? 0;
    if (!meu) {
      throw new ErroDaGaragem(422, 'BASE_NAO_LIBERADA', 'A base desse carro não existe.');
    }

    const { pontos } = await this.loja.carteira(usuarioId);
    const rival = await this.sortearAdversario(usuarioId, pontos, nota);
    const carroDoRival =
      rival && carroParaCorrida(rival.usuarioId, rival.carro, rival.inventario, ESTRATEGIA_PADRAO);

    if (!rival || !carroDoRival) {
      throw new ErroDaGaragem(
        404,
        'SEM_ADVERSARIO',
        'Ainda não há outro carro exposto para correr. Chame um amigo!',
      );
    }

    const semente = this.semente();
    const carros = [meu, carroDoRival];
    const resultado = simularCorrida({ semente, circuito, carros });
    const venceu = resultado.ordem[0] === 0;
    const hoje = diaDaCorrida(this.relogio.agora());

    const premio = await this.loja.alterar(usuarioId, (atual) => {
      const corridasHoje = atual.dia === hoje ? atual.corridasHoje : 0;
      const ganho = premioDaCorrida('ranking', venceu, corridasHoje);
      const pontosGanhos = pontosDaCorrida(atual.pontos, venceu);
      const carteira = {
        ...atual,
        creditos: atual.creditos + ganho,
        dia: hoje,
        corridasHoje: corridasHoje + 1,
        pontos: atual.pontos + pontosGanhos,
        vitorias: atual.vitorias + (venceu ? 1 : 0),
        corridasValendo: atual.corridasValendo + 1,
      };

      return { carteira, resultado: { ganho, creditos: carteira.creditos, pontosGanhos } };
    });

    const { id } = await repositorio.guardar({
      tipo: 'ranking',
      circuito: circuito.id,
      semente,
      pilotoId: usuarioId,
      adversarioId: rival.usuarioId,
      carros,
      vencedor: resultado.ordem[0] ?? 0,
      pontos: premio.pontosGanhos,
    });

    return {
      id,
      tipo: 'ranking',
      resultado,
      voce: 0,
      venceu,
      creditosGanhos: premio.ganho,
      creditos: premio.creditos,
      pontosGanhos: premio.pontosGanhos,
      adversario: rival.apelido,
    };
  }

  /** Uma corrida guardada, refeita a partir da semente para o replay. */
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
      resultado: simularCorrida({ semente: guardada.semente, circuito, carros: guardada.carros }),
      pontos: guardada.pontos,
    };
  }
}
