import {
  type AcaoNaVolta,
  type CarroMontadoDTO,
  Classificacao,
  CorridaAoVivo,
  type CorridaAoVivoDTO,
  carroNaTela,
  carroParaCorrida,
  carrosOficiais,
  circuitoDaCorrida,
  type DecisaoDaClassificacao,
  type ResultadoDaSessao,
  type DecisaoDaVolta,
  efeitoDaReacao,
  ESTRATEGIA_PADRAO,
  type FimDaCorridaDTO,
  gridDeReserva,
  juntarDecisao,
  type MudancaDaVoltaDTO,
  type PedidoDaCorridaAoVivo,
  paraLargada,
  refazerCorridaAoVivo,
} from '@drs/contracts';
import { http, HttpResponse } from 'msw';

export const carroDeTeste: CarroMontadoDTO = {
  versao: 1,
  nome: 'Vermelhinho',
  base: { ano: 2026, equipe: 'ferrari' },
  pecas: {},
  pintura: null,
  volante: null,
};

interface Opcoes {
  circuito?: string;
  /** O carro de outro usuário no grid (valendo ou amigo). */
  rival?: { apelido: string; carro: CarroMontadoDTO };
  semente?: number;
  /** Uma corrida que ficou no meio, com tantas voltas andadas (o F5). */
  retomar?: number;
  /** false: corrida com DRS (até a versão 13); padrão: asa ativa de 2026. */
  asaAtiva?: boolean;
}

/** O grid como o servidor monta: você, o rival (se houver) e os 22 pilotos oficiais. */
function montar({ circuito = 'monza', rival, semente = 3, asaAtiva }: Opcoes) {
  const pista = circuitoDaCorrida(circuito);
  const meu = carroParaCorrida('voce', carroDeTeste, null, ESTRATEGIA_PADRAO);
  if (!pista || !meu) throw new Error('dados de teste');

  const carros = [paraLargada(meu, 'medio', 'normal')];
  const donos: (string | null)[] = [null];
  if (rival) {
    const outro = carroParaCorrida('rival', rival.carro, null, ESTRATEGIA_PADRAO);
    if (!outro) throw new Error('dados de teste');
    carros.push(paraLargada(outro, 'medio', 'normal'));
    donos.push(rival.apelido);
  }
  for (const oficial of carrosOficiais(gridDeReserva(), pista, semente, 'seco', carros.length)) {
    carros.push(oficial);
    donos.push(null);
  }

  const voltas = 12;
  const pedido: PedidoDaCorridaAoVivo = {
    semente,
    circuito: pista,
    voltas,
    carros,
    clima: 'seco' as const,
    ...(asaAtiva === undefined ? {} : { asaAtiva }),
  };
  const motor = new CorridaAoVivo(pedido);
  const largada = motor.largada();
  const corrida: CorridaAoVivoDTO = {
    circuito: pista.id,
    voltas,
    tempoDaVolta: pista.tempoDaVolta,
    pitCompleto: motor.pitCompleto,
    clima: 'seco',
    carros: carros.map((item, indice) => carroNaTela(item, donos[indice] ?? null)),
    voce: 0,
    rival: rival ? 1 : null,
    voltasDaCorrida: [largada],
  };

  return { motor, pedido, corrida, total: carros.length };
}

/** Uma corrida inteira, já terminada, como fica guardada para o replay. */
export function corridaTerminada(opcoes: Opcoes = {}): CorridaAoVivoDTO {
  const { motor, corrida } = montar(opcoes);
  return { ...corrida, voltasDaCorrida: [...corrida.voltasDaCorrida, ...motor.terminar()] };
}

/**
 * Responde como a API da corrida ao vivo: largada, volta a volta, as voltas
 * refeitas (boost na hora, box confirmado) e o fim. Guarda o pedido de
 * largada, as decisões que chegaram e as mudanças.
 */
export function servidorDeCorrida(
  opcoes: Opcoes & { fim?: (posicao: number, total: number) => Partial<FimDaCorridaDTO> } = {},
) {
  const pedidos: {
    largada: unknown;
    classificacao: (DecisaoDaClassificacao | null)[];
    acoes: AcaoNaVolta[];
    reacao: { reacao: number | null; queimou: boolean } | null;
    decisoes: DecisaoDaVolta[];
    mudancas: MudancaDaVoltaDTO[];
    /** As decisões que valem agora, volta a volta (com as mudanças). */
    guardadas: DecisaoDaVolta[];
  } = {
    largada: null,
    classificacao: [],
    acoes: [],
    reacao: null,
    decisoes: [],
    mudancas: [],
    guardadas: [],
  };
  let atual = montar(opcoes);
  let classificacao: Classificacao | null = null;
  const recomecar = () => {
    atual.motor = new CorridaAoVivo(atual.pedido);
    return atual.motor.largada();
  };

  const respostaDaChance = (feita: Classificacao, sessao: ResultadoDaSessao) => {
    if (feita.terminou) {
      atual.pedido = {
        ...atual.pedido,
        grid: feita.grid(),
        jogosGuardados: feita.jogosGuardados(),
      };
    }
    return {
      sessao,
      previa: feita.previa(0),
      largada: feita.terminou ? recomecar() : null,
    };
  };

  const fim = (): FimDaCorridaDTO | null => {
    if (!atual.motor.terminou) return null;
    const posicao = atual.motor.chegada.indexOf(0) + 1;
    return {
      id: null,
      tipo: 'treino',
      posicao,
      total: atual.total,
      venceu: posicao === 1,
      creditosGanhos: 25,
      creditos: 1525,
      pontosGanhos: null,
      adversario: null,
      placar: null,
      ...opcoes.fim?.(posicao, atual.total),
    };
  };

  const rotas = [
    http.get('*/api/conta/corridas/atual', () => {
      if (!opcoes.retomar) return HttpResponse.json({ corrida: null });
      for (let volta = 1; volta <= opcoes.retomar; volta += 1) {
        const decisao: DecisaoDaVolta = { box: null, motor: 'normal', boost: false };
        pedidos.guardadas.push(decisao);
        atual.motor.proximaVolta(new Map([[0, decisao]]));
      }
      return HttpResponse.json({
        corrida: { ...atual.corrida, id: 'c1', voltasDaCorrida: [...atual.motor.historico] },
      });
    }),
    http.post('*/api/conta/corridas', async ({ request }) => {
      const pedido = (await request.json()) as { modo: string; classificacao?: boolean };
      pedidos.largada = pedido;
      atual = montar(opcoes);
      pedidos.guardadas = [];
      pedidos.classificacao = [];
      pedidos.acoes = [];
      pedidos.reacao = null;
      const classificar = pedido.modo !== 'treino' || pedido.classificacao !== false;
      classificacao = classificar ? new Classificacao(atual.pedido) : null;
      return HttpResponse.json({
        ...atual.corrida,
        id: 'c1',
        preparacao: { classificacao: classificar, luzes: true },
        previa: classificacao?.previa(0) ?? null,
      });
    }),
    http.post('*/api/conta/corridas/c1/classificacao', async ({ request }) => {
      const { decisao } = (await request.json()) as { decisao: DecisaoDaClassificacao | null };
      if (!classificacao || classificacao.terminou) {
        return HttpResponse.json(
          { codigo: 'CLASSIFICACAO_ENCERRADA', mensagem: 'A classificação já acabou.' },
          { status: 409 },
        );
      }
      pedidos.classificacao.push(decisao);
      const sessao = classificacao.proximaSessao(decisao ? new Map([[0, decisao]]) : new Map());
      return HttpResponse.json(respostaDaChance(classificacao, sessao));
    }),
    http.post('*/api/conta/corridas/c1/classificacao/acao', async ({ request }) => {
      const { acao } = (await request.json()) as { acao: AcaoNaVolta };
      const sessao = classificacao?.agir(0, acao);
      if (!classificacao || !sessao) {
        return HttpResponse.json(
          { codigo: 'VOLTA_ENCERRADA', mensagem: 'Essa volta já acabou.' },
          { status: 409 },
        );
      }
      pedidos.acoes.push(acao);
      return HttpResponse.json(respostaDaChance(classificacao, sessao));
    }),
    // Nos testes, as luzes apagam na hora.
    http.post('*/api/conta/corridas/c1/luzes', () => HttpResponse.json({ apagou: true })),
    http.post('*/api/conta/corridas/c1/luzes/reacao', async ({ request }) => {
      const reacao = (await request.json()) as { reacao: number | null; queimou: boolean };
      pedidos.reacao = reacao;
      const valeu = reacao.queimou ? -1 : reacao.reacao;
      atual.pedido = { ...atual.pedido, luzes: { reacoes: { 0: valeu }, facil: true } };
      recomecar();
      return HttpResponse.json({
        reacao: valeu !== null && valeu < 0 ? null : valeu,
        ...efeitoDaReacao(valeu),
      });
    }),
    http.post('*/api/conta/corridas/c1/volta', async ({ request }) => {
      const { decisao } = (await request.json()) as { decisao: DecisaoDaVolta };
      pedidos.decisoes.push(decisao);
      pedidos.guardadas.push(decisao);
      const volta = atual.motor.proximaVolta(new Map([[0, decisao]]));
      // Como a API: o resultado só sai no /fim, quando a tela chega ao fim.
      return HttpResponse.json({ volta, fim: null });
    }),
    http.post('*/api/conta/corridas/c1/decisao', async ({ request }) => {
      const mudanca = (await request.json()) as MudancaDaVoltaDTO;
      pedidos.mudancas.push(mudanca);
      const andadas = atual.motor.volta;
      if (mudanca.volta > andadas || mudanca.volta < Math.max(1, andadas - 1)) {
        return HttpResponse.json(
          { codigo: 'VOLTA_JA_PASSOU', mensagem: 'Essa volta já passou.' },
          { status: 409 },
        );
      }
      pedidos.guardadas[mudanca.volta - 1] = juntarDecisao(
        pedidos.guardadas[mudanca.volta - 1],
        mudanca.decisao,
      );
      atual.motor = refazerCorridaAoVivo(atual.pedido, 0, pedidos.guardadas, andadas);
      return HttpResponse.json({ voltas: atual.motor.historico.slice(mudanca.volta) });
    }),
    http.post('*/api/conta/corridas/c1/fim', () => {
      const voltas = atual.motor.terminar();
      return HttpResponse.json({ voltas, fim: fim() });
    }),
  ];

  return { rotas, pedidos };
}
