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
