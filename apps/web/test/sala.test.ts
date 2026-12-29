import type { CorridaAoVivoDTO, MensagemParaASala, VoltaDaCorrida } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { enderecoDoAoVivo, FonteDaSala } from '../src/features/sala/conexao';

function volta(numero: number): VoltaDaCorrida {
  return { volta: numero, chuva: false, carros: [], ordem: [0, 1], eventos: [] };
}

const corrida: CorridaAoVivoDTO = {
  circuito: 'interlagos',
  voltas: 3,
  tempoDaVolta: 70,
  carros: [],
  voce: 1,
  rival: 0,
  jogadores: [0, 1],
  voltasDaCorrida: [volta(0)],
};
const decisao = { box: null, motor: 'normal', boost: false } as const;

describe('fonte da sala ao vivo', () => {
  it('manda a decisão pela sala e entrega a volta quando ela chega para todos', async () => {
    const mandadas: MensagemParaASala[] = [];
    const fonte = new FonteDaSala(corrida, (mensagem) => mandadas.push(mensagem));

    const pedida = fonte.proximaVolta({ ...decisao, box: 'duro' });
    expect(mandadas).toEqual([{ tipo: 'volta', numero: 1, decisao: { ...decisao, box: 'duro' } }]);

    fonte.receberVolta(volta(1), null);
    expect((await pedida).volta.volta).toBe(1);

    // Uma volta que chegou antes do pedido (os outros pediram primeiro) sai na hora.
    fonte.receberVolta(volta(2), null);
    expect((await fonte.proximaVolta(decisao)).volta.volta).toBe(2);
    expect(mandadas).toHaveLength(1);

    // Na última, vem o resultado; ao voltar de uma queda, o pedido vai de novo.
    const ultima = fonte.proximaVolta(decisao);
    fonte.reconectou({ ...corrida, voltasDaCorrida: [volta(0), volta(1), volta(2)] });
    expect(mandadas.at(-1)).toEqual({ tipo: 'volta', numero: 3, decisao });
    const fim = {
      id: null,
      tipo: 'desafio' as const,
      posicao: 2,
      total: 24,
      venceu: true,
      creditosGanhos: 20,
      creditos: 100,
      pontosGanhos: null,
      adversario: 'Mello',
      placar: { voce: 1, adversario: 0 },
    };
    fonte.receberVolta(volta(3), fim);
    expect(await ultima).toMatchObject({ fim });
    await expect(fonte.terminar()).rejects.toThrow();
  });

  it('manda a mudança na hora e entrega as voltas refeitas e o resultado que chegam pela sala', async () => {
    const mandadas: MensagemParaASala[] = [];
    const fonte = new FonteDaSala(corrida, (mensagem) => mandadas.push(mensagem));
    const refeitas: number[][] = [];
    const parar = fonte.ouvirRefeitas((voltas) => refeitas.push(voltas.map((item) => item.volta)));

    expect(await fonte.mudar(1, { boost: true })).toBeNull();
    expect(mandadas).toEqual([{ tipo: 'decisao', volta: 1, decisao: { boost: true } }]);

    fonte.receberRefeitas([volta(1), volta(2)]);
    expect(refeitas).toEqual([[1, 2]]);
    parar();
    fonte.receberRefeitas([volta(2)]);
    expect(refeitas).toHaveLength(1);

    // O resultado chega depois da última volta, quando a sala fecha a corrida.
    const fechando = fonte.fechar();
    fonte.receberFim(null);
    expect(await fechando).toBeNull();
  });

  it('abre o WebSocket direto na API, com o bilhete', () => {
    expect(enderecoDoAoVivo('abc123', 'x-y')).toBe(
      `ws://${window.location.host}/api/salas/abc123/ao-vivo?bilhete=x-y`,
    );
  });
});

describe('preparação da corrida na sala', () => {
  it('escolhas, sessões, luzes e reações chegam pela sala, no ritmo do servidor', async () => {
    const mandadas: MensagemParaASala[] = [];
    const fonte = new FonteDaSala(
      { ...corrida, preparacao: { classificacao: true, luzes: true, passo: 0 } },
      (mensagem) => mandadas.push(mensagem),
    );
    const preparacao = fonte.preparacao;
    if (!preparacao) throw new Error('sem preparação');
    expect(preparacao.sincronizada).toBe(true);

    // A escolha só abre quando o servidor manda.
    let abriu = false;
    const espera = preparacao.esperarADecisao(0).then((previa) => {
      abriu = true;
      return previa;
    });
    await Promise.resolve();
    expect(abriu).toBe(false);
    fonte.receberPreparacao({ tipo: 'decidir', passo: 0, prazo: 10, previa: null });
    expect(await espera).toBeNull();

    const escolha = { sair: true, pneu: 'novo', vacuo: null } as const;
    const sessao = preparacao.classificar(0, escolha);
    expect(mandadas.at(-1)).toEqual({ tipo: 'classificacao', passo: 0, decisao: escolha });
    const resultado = {
      sessao: 'Q1' as const,
      chance: 1,
      tempos: [],
      eliminados: [],
      estrago: null,
    };
    fonte.receberPreparacao({ tipo: 'sessao', passo: 0, sessao: resultado, largada: null });
    expect((await sessao).sessao).toEqual(resultado);

    // A sua ação vai para a sala; os tempos refeitos chegam para quem está ouvindo.
    const refeitos: number[] = [];
    const parar = preparacao.ouvirTempos((passo) => refeitos.push(passo));
    const acao = { bateria: 0.4, freada: 0 };
    await preparacao.agir(0, acao);
    expect(mandadas.at(-1)).toEqual({ tipo: 'acao', passo: 0, acao });
    fonte.receberPreparacao({ tipo: 'sessao', passo: 0, sessao: resultado, largada: null });
    parar();
    fonte.receberPreparacao({ tipo: 'sessao', passo: 0, sessao: resultado, largada: null });
    expect(refeitos).toEqual([0]);

    // Depois do Q3, a largada muda (o grid da classificação).
    const nova = { ...volta(0), ordem: [1, 0] };
    fonte.receberPreparacao({
      tipo: 'sessao',
      passo: 5,
      sessao: { ...resultado, sessao: 'Q3' },
      largada: nova,
    });
    expect(fonte.corrida.voltasDaCorrida[0]?.ordem).toEqual([1, 0]);

    // As luzes acendem e apagam juntas; a reação de cada um vem na lista de todos.
    const acendeu = preparacao.acender();
    fonte.receberPreparacao({ tipo: 'luzes' });
    const { apagaram } = await acendeu;
    fonte.receberPreparacao({ tipo: 'apagar' });
    await apagaram;
    const reagiu = preparacao.reagir(0.21, false);
    expect(mandadas.at(-1)).toEqual({ tipo: 'reacao', reacao: 0.21, queimou: false });
    fonte.receberPreparacao({
      tipo: 'reacoes',
      reacoes: [
        { carro: 0, reacao: null, queimou: true, ganho: 0 },
        { carro: 1, reacao: 0.21, queimou: false, ganho: 0 },
      ],
      largada: nova,
    });
    expect(await reagiu).toEqual({ reacao: 0.21, queimou: false, ganho: 0 });
  });
});
