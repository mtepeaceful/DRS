import { criarStats, resolverPiloto } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { boxDaEquipe, equipesNaOrdem } from '../src/features/corrida/ao-vivo/box';
import {
  fimDoRelogio,
  gridDaPista,
  limiteDoRelogio,
  posicaoNoRelogio,
} from '../src/features/corrida/ao-vivo/relogio';
import { pistaDoCircuito } from '../src/features/corrida/pista';
import type { ProvaDaSimulacao } from '../src/features/corrida/simulacao/contrato/comandos';
import type { EventoDaSimulacao } from '../src/features/corrida/simulacao/contrato/eventos';
import { CAMPO, lugarDoCarro, SINAL } from '../src/features/corrida/simulacao/contrato/snapshot';
import { mapaDaPista, valorEm } from '../src/features/corrida/simulacao/fisica/mapa-da-pista';
import {
  acelerar,
  velocidadeComFreada,
} from '../src/features/corrida/simulacao/fisica/longitudinal';
import { aderencia, TEMPERATURA } from '../src/features/corrida/simulacao/fisica/pneu';
import { LacoDaSimulacao } from '../src/features/corrida/simulacao/nucleo/laco';
import { FIXED_DT, SimulacaoDaCorrida } from '../src/features/corrida/simulacao/nucleo/simulacao';
import { corridaTerminada } from './corrida-de-teste';

const PORTE = { comprimento: 7.1, largura: 2.6 };

function preparar(circuito: string) {
  const corrida = corridaTerminada({ circuito, semente: 5 });
  const equipes = equipesNaOrdem(corrida.carros);
  const prova = {
    circuito,
    tempoDaVolta: corrida.tempoDaVolta,
    vagas: corrida.carros.map(({ equipe }) => boxDaEquipe(equipes, equipe)),
    porte: PORTE,
  };
  const pista = pistaDoCircuito(circuito);
  const mapa = pista && mapaDaPista(pista);
  if (!pista || !mapa) throw new Error(circuito);
  return { corrida, prova, pista, mapa };
}

/** Roda `segundos` de corrida e devolve a foto de cada décimo e tudo o que aconteceu. */
function rodar(circuito: string, segundos: number, pilotos?: ProvaDaSimulacao['pilotos']) {
  const { corrida, prova: base, pista, mapa } = preparar(circuito);
  const prova = pilotos ? { ...base, pilotos } : base;
  const voltas = corrida.voltasDaCorrida;
  const simulacao = new SimulacaoDaCorrida(prova);
  simulacao.receberVoltas(0, voltas, voltas.length);
  simulacao.limitar(fimDoRelogio(voltas));
  simulacao.pular(-1.2);
  const fotos: { t: number; dados: Float32Array }[] = [];
  const eventos: EventoDaSimulacao[] = [];
  let maiorPulo = 0;
  let antes: Float32Array | null = null;
  for (let k = 0; k < segundos * 60; k += 1) {
    simulacao.passo();
    eventos.push(...simulacao.colherEventos());
    const dados = new Float32Array(simulacao.tamanho);
    simulacao.fotografar(dados, 1);
    for (let c = 0; antes && c < corrida.carros.length; c += 1) {
      const i = lugarDoCarro(c);
      const de = (antes[i] ?? 0) * mapa.comprimento + (antes[i + 1] ?? 0);
      const para = (dados[i] ?? 0) * mapa.comprimento + (dados[i + 1] ?? 0);
      const v = dados[i + CAMPO.velocidade] ?? 0;
      // Por dentro de um grampo o carro anda poucos metros e avança mais na volta.
      const anda = v * FIXED_DT * valorEm(mapa, mapa.avanco, dados[i + CAMPO.s] ?? 0);
      maiorPulo = Math.max(maiorPulo, Math.abs(para - de - anda));
    }
    antes = dados;
    if (k % 6 === 0) fotos.push({ t: simulacao.relogio, dados });
  }
  const onde = (carro: number, t: number) =>
    posicaoNoRelogio(
      voltas,
      carro,
      t,
      corrida.tempoDaVolta,
      pista.distanciaNoTempo,
      gridDaPista(pista),
    ).progresso * mapa.comprimento;
  return { fotos, eventos, maiorPulo, onde, carros: corrida.carros.length, mapa };
}

const campo = (dados: Float32Array, carro: number, qual: keyof typeof CAMPO) =>
  dados[lugarDoCarro(carro) + CAMPO[qual]] ?? 0;
const tem = (dados: Float32Array, carro: number, sinal: number) =>
  (campo(dados, carro, 'sinais') & sinal) !== 0;

describe('a física na linha ideal', () => {
  it('o mapa da pista tem a velocidade de cada curva e o traçado de −1 a +1', () => {
    const { mapa } = preparar('monza');
    expect(Math.max(...mapa.idealOffset)).toBeLessThanOrEqual(1);
    expect(Math.min(...mapa.idealOffset)).toBeGreaterThanOrEqual(-1);
    // O traçado usa a pista de um lado ao outro.
    expect(Math.max(...mapa.idealOffset) - Math.min(...mapa.idealOffset)).toBeGreaterThan(1.2);
    const curvas = mapa.cornerTargetSpeed.filter((v) => v !== Infinity);
    expect(curvas.length).toBeGreaterThan(20);
    expect(curvas.length).toBeLessThan(mapa.N);
  });

  it('com pneu gasto ou fora do traçado a freada vem antes; no ataque, depois', () => {
    const { mapa } = preparar('monza');
    // A freada mais forte da volta: o ponto logo antes da curva mais lenta.
    const lenta = mapa.cornerTargetSpeed.indexOf(Math.min(...mapa.cornerTargetSpeed));
    const s = lenta * mapa.passo - 130;
    const base = { ritmo: 1, aderencia: 1, foraDaLinha: 0, ousadia: 1 };
    const pode = (muda: Partial<typeof base>) =>
      velocidadeComFreada(mapa, s, 85, { ...base, ...muda });
    expect(pode({ aderencia: 0.88 })).toBeLessThan(pode({}));
    expect(pode({ foraDaLinha: 3 })).toBeLessThan(pode({}));
    expect(pode({ ousadia: 1.06 })).toBeGreaterThan(pode({}));
  });

  it('na saída da curva o acelerador entra aos poucos', () => {
    const { mapa } = preparar('monza');
    const pedais = { throttle: 0, brake: 0 };
    const reta = mapa.velocidade.indexOf(Math.max(...mapa.velocidade)) * mapa.passo - 500;
    const pedido = {
      condicao: { ritmo: 1, aderencia: 1, foraDaLinha: 0, ousadia: 1 },
      atraso: 0,
      largando: false,
      errando: false,
      teto: Infinity,
      potenciaExtra: 0,
    };
    acelerar(mapa, reta, 40, pedais, pedido, FIXED_DT);
    expect(pedais.throttle).toBeLessThan(0.1);
    for (let k = 0; k < 30; k += 1) acelerar(mapa, reta, 40, pedais, pedido, FIXED_DT);
    expect(pedais.throttle).toBeGreaterThan(0.9);
  });

  it('o pneu gasto, frio ou no clima errado segura menos', () => {
    const novo = { composto: 'medio', desgaste: 0, temperatura: TEMPERATURA.ideal } as const;
    expect(aderencia({ ...novo, desgaste: 0.9 }, 'seco')).toBeLessThan(aderencia(novo, 'seco'));
    expect(aderencia({ ...novo, temperatura: 60 }, 'seco')).toBeLessThan(aderencia(novo, 'seco'));
    expect(aderencia(novo, 'forte')).toBeLessThan(
      aderencia({ ...novo, composto: 'chuva' }, 'forte'),
    );
  });
});

describe.each(['monza', 'monaco'])('a corrida em %s', (circuito) => {
  const { fotos, eventos, maiorPulo, onde, carros, mapa } = rodar(circuito, 150);

  it('segue o motor da corrida: a física não muda o resultado', () => {
    const longe: number[] = [];
    for (const { t, dados } of fotos) {
      if (t < 25) continue;
      for (let c = 0; c < carros; c += 1) {
        if (!tem(dados, c, SINAL.ativo) || tem(dados, c, SINAL.noPit)) continue;
        const d = campo(dados, c, 'volta') * mapa.comprimento + campo(dados, c, 's');
        longe.push(Math.abs(d - onde(c, t)));
      }
    }
    longe.sort((a, b) => a - b);
    expect(longe[Math.floor(longe.length * 0.5)]).toBeLessThan(3);
    expect(longe[Math.floor(longe.length * 0.9)]).toBeLessThan(40);
  });

  it('nenhum carro pula nem fica dentro do outro', () => {
    expect(maiorPulo).toBeLessThan(0.6);
    let pares = 0;
    let dentro = 0;
    for (const { dados } of fotos) {
      const naPista = Array.from({ length: carros }, (_, c) => c).filter(
        (c) =>
          tem(dados, c, SINAL.ativo) &&
          !tem(dados, c, SINAL.noPit) &&
          !tem(dados, c, SINAL.errando),
      );
      for (const a of naPista)
        for (const b of naPista) {
          if (a >= b) continue;
          pares += 1;
          const d = Math.abs(campo(dados, a, 's') - campo(dados, b, 's'));
          const deLado = campo(dados, a, 'lateralOffset') - campo(dados, b, 'lateralOffset');
          if (Math.min(d, mapa.comprimento - d) < 5.4 && Math.abs(deLado) < 1.9) dentro += 1;
        }
    }
    expect(dentro / pares).toBeLessThan(0.0005);
  });

  it('freia e acelera como um carro, e o velocímetro não passa do possível', () => {
    for (const { dados } of fotos)
      for (let c = 0; c < carros; c += 1) {
        expect(campo(dados, c, 'aceleracao')).toBeGreaterThan(-65);
        expect(campo(dados, c, 'aceleracao')).toBeLessThan(23);
        expect(campo(dados, c, 'speed')).toBeLessThan(mapa.topo * 3.6 * 1.06);
        expect(campo(dados, c, 'throttle')).toBeLessThanOrEqual(1);
        expect(campo(dados, c, 'brake')).toBeLessThanOrEqual(1);
      }
  });

  it('avisa o que acontece, uma vez e na hora', () => {
    const tipos = new Set(eventos.map(({ tipo }) => tipo));
    for (const tipo of ['OVERTAKE', 'KERB_HIT', 'GEAR_SHIFT', 'ERS_TOGGLE'] as const)
      expect(tipos).toContain(tipo);
    expect(eventos.some(({ tipo }) => tipo === 'LOCKUP' || tipo === 'SLIDE')).toBe(true);
    const horas = eventos.map(({ t }) => t);
    expect(horas).toEqual([...horas].sort((a, b) => a - b));
  });
});

describe('o laço da simulação', () => {
  function laco(velocidade: number) {
    const { corrida, prova } = preparar('monza');
    const voltas = corrida.voltasDaCorrida;
    const fotos: Float32Array[] = [];
    const l = new LacoDaSimulacao({
      bloco: (tamanho) => new Float32Array(tamanho),
      foto: (bloco) => fotos.push(bloco),
      eventos: () => undefined,
    });
    const limite = limiteDoRelogio(voltas);
    l.receber({ tipo: 'INICIAR', prova }, 0);
    l.receber({ tipo: 'VOLTAS', de: 0, voltas, total: voltas.length }, 0);
    l.receber({ tipo: 'SET_SIM_SPEED', velocidade }, 0);
    l.receber({ tipo: 'PULAR', t: 30, limite, epoca: 1 }, 0);
    let t = 30;
    for (let agora = 0; agora <= 2000; agora += 16) {
      t = 30 + (agora / 1000) * velocidade;
      l.receber({ tipo: 'RELOGIO', t, limite }, agora);
      l.avancar(agora, () => 0);
    }
    return { fotos, l, t };
  }
  const relogio = (foto: Float32Array | undefined) => (foto?.[1] ?? 0) + (foto?.[2] ?? 0);

  it('em 1x e em 8x anda os mesmos passos: o carro passa pelos mesmos lugares', () => {
    const uma = laco(1).fotos;
    const oito = laco(8).fotos;
    const iguais = oito.flatMap((foto) => {
      const par = uma.find((outra) => Math.abs(relogio(outra) - relogio(foto)) < 1e-4);
      return par ? [[par, foto] as const] : [];
    });
    expect(iguais.length).toBeGreaterThan(5);
    for (const [a, b] of iguais) expect([...a.slice(3)]).toEqual([...b.slice(3)]);
  });

  it('fica sempre um pouco à frente da tela, e em pausa para', () => {
    const { fotos, l, t } = laco(8);
    expect(relogio(fotos.at(-1))).toBeGreaterThan(t);
    expect(relogio(fotos.at(-1))).toBeLessThan(t + 1);
    l.receber({ tipo: 'PAUSE', pausado: true }, 2000);
    const antes = fotos.length;
    for (let agora = 2016; agora < 3000; agora += 16) l.avancar(agora, () => 0);
    expect(fotos.length).toBe(antes);
  });

  it('no erro o carro sai e volta para a linha sem tranco', () => {
    const { corrida, prova, mapa } = preparar('spa');
    const voltas = corrida.voltasDaCorrida;
    const simulacao = new SimulacaoDaCorrida(prova);
    simulacao.receberVoltas(0, voltas, voltas.length);
    simulacao.limitar(fimDoRelogio(voltas));
    simulacao.pular(-1.2);
    const dados = new Float32Array(simulacao.tamanho);
    const antes: (number | undefined)[] = [];
    let maior = 0;
    let errando = 0;
    for (let k = 0; k < 240 * 60; k += 1) {
      simulacao.passo();
      simulacao.fotografar(dados, 1);
      for (let c = 0; c < corrida.carros.length; c += 1) {
        if (tem(dados, c, SINAL.noPit) || !tem(dados, c, SINAL.errando)) {
          antes[c] = undefined;
          continue;
        }
        errando += 1;
        const s = campo(dados, c, 's');
        const desvio = campo(dados, c, 'lateralOffset') - valorEm(mapa, mapa.ideal, s);
        const era = antes[c];
        if (era !== undefined) maior = Math.max(maior, Math.abs(desvio - era));
        antes[c] = desvio;
      }
    }
    expect(errando).toBeGreaterThan(300);
    // Eram trancos de mais de 1 m num quadro só, dez vezes por segundo.
    expect(maior).toBeLessThan(0.45);
  });
});

describe('o piloto na física', () => {
  const todos = (valor: number) => resolverPiloto(criarStats(() => valor));

  it('piloto neutro anda igual a antes, e o que tem controle segue melhor o traçado', () => {
    const sem = rodar('interlagos', 40);
    const pilotos = (valor: number) => Array.from({ length: sem.carros }, () => todos(valor));
    const neutro = rodar('interlagos', 40, pilotos(50));
    expect(neutro.fotos.at(-1)?.dados).toEqual(sem.fotos.at(-1)?.dados);
    expect(neutro.eventos).toEqual(sem.eventos);

    const longe = ({ fotos, mapa, carros }: typeof sem) => {
      let soma = 0;
      for (const { t, dados } of fotos) {
        if (t < 20) continue;
        for (let c = 0; c < carros; c += 1)
          soma += Math.abs(
            campo(dados, c, 'lateralOffset') - valorEm(mapa, mapa.ideal, campo(dados, c, 's')),
          );
      }
      return soma;
    };
    expect(longe(rodar('interlagos', 40, pilotos(95)))).toBeLessThan(
      longe(rodar('interlagos', 40, pilotos(10))),
    );
  });

  it('quem freia melhor freia depois, e quem é da chuva perde menos aderência', () => {
    const { mapa } = preparar('monza');
    const s =
      mapa.cornerTargetSpeed.indexOf(Math.min(...mapa.cornerTargetSpeed)) * mapa.passo - 130;
    const pode = (valor: number) =>
      velocidadeComFreada(mapa, s, 85, {
        ritmo: 1,
        aderencia: 1,
        foraDaLinha: 0,
        ousadia: 1,
        piloto: { curva: 1, saida: 1, foraDaLinha: 1, freada: todos(valor).vezes.freada },
      });
    expect(pode(90)).toBeGreaterThan(pode(50));
    const pneu = { composto: 'medio', desgaste: 0.2, temperatura: 98 } as const;
    const { perdaNaChuva } = resolverPiloto(
      criarStats(() => 50),
      [{ id: 'rain-master', nivel: 1 }],
    ).vezes;
    expect(aderencia(pneu, 'forte', perdaNaChuva)).toBeGreaterThan(aderencia(pneu, 'forte'));
    expect(aderencia(pneu, 'seco', perdaNaChuva)).toBe(aderencia(pneu, 'seco'));
  });
});
