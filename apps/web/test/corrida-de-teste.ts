import {
  type CarroMontadoDTO,
  CorridaAoVivo,
  type CorridaAoVivoDTO,
  carroOficial,
  carroParaCorrida,
  circuitoDaCorrida,
  type DecisaoDaVolta,
  ESTRATEGIA_PADRAO,
  type FimDaCorridaDTO,
  paraLargada,
  pneuDeLargada,
  REGRAS_DAS_EQUIPES,
  TAMANHOS_DA_CORRIDA,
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
}

/** O grid como o servidor monta: você, o rival (se houver) e os 11 oficiais. */
function montar({ circuito = 'monza', rival, semente = 3 }: Opcoes) {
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
  for (const equipe of REGRAS_DAS_EQUIPES) {
    const oficial = carroOficial(equipe.id, ESTRATEGIA_PADRAO);
    if (!oficial) continue;
    carros.push(paraLargada(oficial, pneuDeLargada(semente, carros.length), 'normal'));
    donos.push(null);
  }

  const voltas = TAMANHOS_DA_CORRIDA.normal;
  const motor = new CorridaAoVivo({ semente, circuito: pista, voltas, carros });
  const largada = motor.largada();
  const corrida: CorridaAoVivoDTO = {
    circuito: pista.id,
    voltas,
    tempoDaVolta: pista.tempoDaVolta,
    carros: carros.map(({ id, nome, equipe }, indice) => ({
      id,
      nome,
      equipe,
      dono: donos[indice] ?? null,
    })),
    voce: 0,
    rival: rival ? 1 : null,
    voltasDaCorrida: [largada],
  };

  return { motor, corrida, total: carros.length };
}

/** Uma corrida inteira, já terminada, como fica guardada para o replay. */
export function corridaTerminada(opcoes: Opcoes = {}): CorridaAoVivoDTO {
  const { motor, corrida } = montar(opcoes);
  return { ...corrida, voltasDaCorrida: [...corrida.voltasDaCorrida, ...motor.terminar()] };
}

/**
 * Responde como a API da corrida ao vivo: largada, volta a volta e o fim.
 * Guarda o pedido de largada e as decisões que chegaram.
 */
export function servidorDeCorrida(
  opcoes: Opcoes & { fim?: (posicao: number, total: number) => Partial<FimDaCorridaDTO> } = {},
) {
  const pedidos: { largada: unknown; decisoes: DecisaoDaVolta[] } = { largada: null, decisoes: [] };
  let atual = montar(opcoes);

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
    http.post('*/api/conta/corridas', async ({ request }) => {
      pedidos.largada = await request.json();
      atual = montar(opcoes);
      return HttpResponse.json({ ...atual.corrida, id: 'c1' });
    }),
    http.post('*/api/conta/corridas/c1/volta', async ({ request }) => {
      const { decisao } = (await request.json()) as { decisao: DecisaoDaVolta };
      pedidos.decisoes.push(decisao);
      const volta = atual.motor.proximaVolta(new Map([[0, decisao]]));
      return HttpResponse.json({ volta, fim: fim() });
    }),
    http.post('*/api/conta/corridas/c1/fim', () => {
      const voltas = atual.motor.terminar();
      return HttpResponse.json({ voltas, fim: fim() });
    }),
  ];

  return { rotas, pedidos };
}
