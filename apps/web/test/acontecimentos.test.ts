import type { EventoAoVivo, VoltaDaCorrida } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import {
  abandonoDe,
  acontecimentosAte,
  acontecimentosDaVolta,
  bandeiraEm,
  tiraDaCorrida,
} from '../src/features/corrida/ao-vivo/acontecimentos';
import { fimDeProva } from '../src/features/corrida/ao-vivo/causa';
import { LeitorDoReplay } from '../src/features/corrida/ao-vivo/leitorDoReplay';
import {
  filtrar,
  linhaDoTempo,
  LUGARES,
  momentosAte,
  trechosDe,
} from '../src/features/corrida/ao-vivo/momentos';
import { corridaTerminada } from './corrida-de-teste';

const corridas = Array.from({ length: 12 }, (_, semente) =>
  corridaTerminada({ circuito: semente % 2 ? 'monaco' : 'monza', semente: semente + 1 }),
).map((corrida) => ({ ...corrida, voltas: corrida.voltasDaCorrida }));

/** Todos os carros que saíram destas corridas. */
const saidas = corridas.flatMap((corrida) =>
  corrida.carros.flatMap((_, carro) => {
    const saida = abandonoDe(corrida, carro);
    return saida ? [{ corrida, carro, saida }] : [];
  }),
);

describe('a hora certa de cada acontecimento', () => {
  it('a batida só conta quando o carro chega nela, dentro da volta dele', () => {
    expect(saidas.length).toBeGreaterThan(3);
    for (const { corrida, carro, saida } of saidas) {
      const { em, volta, id } = saida;
      expect(em).toBeGreaterThanOrEqual(corrida.voltas[volta - 1]?.carros[carro]?.tempo ?? 0);
      const ids = (t: number) => acontecimentosAte(corrida, t).map((item) => item.id);
      expect(ids(em - 0.1)).not.toContain(id);
      expect(ids(em)).toContain(id);
    }
  });

  it('quem não tem mais tempo de volta tem sempre a saída dele, e quem chegou não tem', () => {
    for (const corrida of corridas) {
      corrida.carros.forEach((_, carro) => {
        const fora = corrida.voltas.at(-1)?.carros[carro]?.tempo === null;
        expect(abandonoDe(corrida, carro) !== null).toBe(fora);
        expect(fimDeProva(corrida, carro) !== null).toBe(fora);
      });
    }
  });

  it('a bandeira não aparece antes do incidente que a chamou', () => {
    let conferidas = 0;
    for (const corrida of corridas) {
      corrida.voltas.forEach((volta, numero) => {
        if (volta.bandeira !== 'amarela') return;
        const horas = acontecimentosDaVolta(corrida, numero)
          .filter(
            ({ evento }) =>
              // Quem encosta no box não pede bandeira.
              evento.situacao !== 'box' &&
              (tiraDaCorrida(evento) || ['erro', 'dano'].includes(evento.tipo)),
          )
          .map(({ em }) => em);
        const primeira = Math.min(...horas);
        expect(bandeiraEm(corrida, numero, primeira - 0.1).trecho).not.toBe(volta.trecho);
        expect(bandeiraEm(corrida, numero, primeira).bandeira).toBe('amarela');
        conferidas += 1;
      });
    }
    expect(conferidas).toBeGreaterThan(3);
  });

  it('a chuva e o fim dela entram na volta em que acontecem', () => {
    const evento = (tipo: EventoAoVivo['tipo'], volta: number): EventoAoVivo => ({ tipo, volta });
    const [corrida] = corridas;
    if (!corrida) throw new Error('sem corrida');
    const voltas: VoltaDaCorrida[] = corrida.voltas.map((volta, numero) => ({
      ...volta,
      eventos: numero === 4 ? [evento('chuva', 4)] : numero === 7 ? [evento('chuva-para', 7)] : [],
    }));
    const horas = acontecimentosAte({ ...corrida, voltas }, Infinity);
    expect(horas.map(({ evento: { tipo } }) => tipo)).toEqual(['chuva', 'chuva-para']);
    const lider = (n: number) => Math.min(...(voltas[n]?.carros ?? []).map((c) => c.tempo ?? 1e9));
    expect(horas.map(({ em }) => em)).toEqual([lider(3), lider(6)]);
  });
});

describe('os momentos da corrida', () => {
  const quem = { voce: 0, rivais: new Set<number>() };

  it('nada do que ainda não aconteceu vaza para o histórico', () => {
    for (const corrida of corridas) {
      const t = corrida.tempoDaVolta * 5.3;
      for (const { em } of momentosAte(corrida, t, quem)) expect(em).toBeLessThanOrEqual(t);
    }
  });

  it('o filtro mostra só o que diz, e a linha do tempo cabe no celular', () => {
    for (const corrida of corridas) {
      const todos = momentosAte(corrida, Infinity, quem);
      expect(filtrar(todos, 'tudo', 0)).toHaveLength(todos.length);
      for (const { evento } of filtrar(todos, 'seus', 0))
        expect([evento.carro, evento.alvo]).toContain(0);
      for (const { evento } of filtrar(todos, 'ultrapassagens', 0))
        expect(evento.tipo).toBe('ultrapassagem');
      const pontos = linhaDoTempo(todos, corrida.tempoDaVolta * 12, {
        voce: 0,
        soDestaques: true,
      });
      expect(new Set(pontos.map(({ lugar }) => lugar)).size).toBe(pontos.length);
      expect(pontos.length).toBeLessThanOrEqual(LUGARES);
    }
  });

  it('toda batida que tira um carro dá para assistir, e o trecho passa pelo instante dela', () => {
    for (const { corrida, saida } of saidas) {
      const [trecho] = trechosDe(corrida, [saida]);
      expect(trecho).toBeDefined();
      expect(trecho?.de).toBeLessThan(saida.em);
      expect(trecho?.ate).toBeGreaterThan(saida.em);
    }
  });
});

describe('o controle do replay', () => {
  const saida = saidas[0];
  if (!saida) throw new Error('sem batida');
  const trechos = trechosDe(saida.corrida, [saida.saida]);

  it('pausa, câmera lenta e voltar mexem só no relógio do replay', () => {
    const leitor = new LeitorDoReplay();
    expect(leitor.abrir(trechos)).toBe(true);
    const de = leitor.relogio;
    leitor.pausar();
    leitor.andar(1);
    expect(leitor.relogio).toBe(de);
    leitor.pausar();
    leitor.emCameraLenta();
    leitor.andar(1);
    expect(leitor.relogio - de).toBeCloseTo(0.35);
    leitor.voltar();
    expect(leitor.relogio).toBe(de);
  });

  it('no fim do último trecho volta sozinho para a corrida', () => {
    const leitor = new LeitorDoReplay();
    leitor.abrir(trechos);
    for (let k = 0; k < 2000 && leitor.ativo; k += 1) leitor.andar(1 / 30);
    expect(leitor.ativo).toBe(false);
    expect(leitor.trecho).toBeNull();
  });

  it('sem trecho para mostrar, não abre', () => {
    const leitor = new LeitorDoReplay();
    expect(leitor.abrir([])).toBe(false);
    expect(leitor.ativo).toBe(false);
  });
});
