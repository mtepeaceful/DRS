import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { limiteDoRelogio } from '../src/features/corrida/ao-vivo/relogio';
import { equipesNaOrdem } from '../src/features/corrida/ao-vivo/box';
import {
  inclinar,
  MERGULHO_MAXIMO,
  ROLAGEM_MAXIMA,
} from '../src/features/corrida/primeira-pessoa/carroceria';
import { sentir } from '../src/features/corrida/primeira-pessoa/sensacao';
import { Interpolador } from '../src/features/corrida/simulacao/cliente/interpolador';
import { abrirSimulacao } from '../src/features/corrida/simulacao/cliente/na-tela';
import type { SimulacaoDaTela } from '../src/features/corrida/simulacao/cliente/simulacao-da-tela';
import { abrirTreino } from '../src/features/corrida/simulacao/cliente/treino-da-tela';
import {
  CAMPO,
  escreverCabecalho,
  lugarDoCarro,
  tamanhoDoSnapshot,
} from '../src/features/corrida/simulacao/contrato/snapshot';
import { gridDeReserva } from '@drs/contracts';
import { carroDeTeste, corridaTerminada } from './corrida-de-teste';

const VOLTA = 5000;
function foto(epoca: number, t: number, distancia: number, velocidade: number, lado = 0) {
  const dados = new Float32Array(tamanhoDoSnapshot(1));
  escreverCabecalho(dados, epoca, t, 1);
  const i = lugarDoCarro(0);
  dados[i + CAMPO.volta] = Math.floor(distancia / VOLTA);
  dados[i + CAMPO.s] = distancia - Math.floor(distancia / VOLTA) * VOLTA;
  dados[i + CAMPO.velocidade] = velocidade;
  dados[i + CAMPO.lateralOffset] = lado;
  return dados;
}

describe('a interpolação entre as fotos', () => {
  it('liga duas fotos sem degrau, também na linha de chegada', () => {
    const i = new Interpolador(VOLTA);
    i.recomecar(1);
    i.guardar(foto(1, 10, VOLTA - 4, 80, 0));
    i.guardar(foto(1, 10.1, VOLTA + 4, 80, 1));
    const meio = i.carroEm(0, 10.05);
    expect(meio?.distancia).toBeCloseTo(VOLTA, 3);
    expect(meio?.lateralOffset).toBeCloseTo(0.5, 3);
    expect(i.carroEm(0, 10.05)?.s).toBeLessThan(VOLTA);
  });

  it('sem foto nova segue um instante em linha reta, e depois não inventa', () => {
    const i = new Interpolador(VOLTA);
    i.recomecar(1);
    i.guardar(foto(1, 10, 100, 80));
    expect(i.carroEm(0, 10.1)?.distancia).toBeCloseTo(108, 2);
    expect(i.carroEm(0, 11)).toBeNull();
    expect(i.carroEm(0, 9)).toBeNull();
  });

  it('foto de antes do pulo do relógio não vale, e o bloco volta para o worker', () => {
    const devolvidos: ArrayBuffer[] = [];
    const i = new Interpolador(VOLTA, (bloco) => devolvidos.push(bloco));
    i.recomecar(2);
    i.guardar(foto(1, 10, 100, 80));
    expect(devolvidos).toHaveLength(1);
    expect(i.tem(10)).toBe(false);
  });

  it('guarda a repetição, mas só uma foto a cada décimo', () => {
    const i = new Interpolador(VOLTA);
    i.recomecar(1);
    for (let k = 0; k <= 60 * 20; k += 1) {
      i.guardar(foto(1, k / 60, k, 60));
      i.esquecer(k / 60);
    }
    expect(i.carroEm(0, 5)?.distancia).toBeCloseTo(300, 0);
    expect(i.comeco).toBe(0);
  });
});

describe('a simulação na tela (sem worker, na página)', () => {
  let agora = 0;
  let aberta: SimulacaoDaTela | null = null;
  beforeEach(() => {
    agora = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => agora);
  });
  afterEach(() => {
    aberta?.fechar();
    vi.restoreAllMocks();
  });

  function abrir() {
    const corrida = corridaTerminada({ circuito: 'monza', semente: 5 });
    const simulacao = abrirSimulacao({
      circuito: 'monza',
      tempoDaVolta: corrida.tempoDaVolta,
      equipes: equipesNaOrdem(corrida.carros),
      carros: corrida.carros.map(({ equipe }) => ({ equipe })),
    });
    if (!simulacao) throw new Error('não abriu');
    aberta = simulacao;
    const limite = limiteDoRelogio(corrida.voltasDaCorrida);
    simulacao.receberVoltas(corrida.voltasDaCorrida);
    let t = 60;
    const andar = (segundos: number, velocidade = 1, foco = 0) => {
      for (let k = 0; k < segundos * 60; k += 1) {
        agora += 1000 / 60;
        t += velocidade / 60;
        simulacao.sincronizar({ t, limite, velocidade, pausado: false }, foco, agora);
      }
      return t;
    };
    return { simulacao, andar, carros: corrida.carros.length };
  }

  it.each([1, 2, 4, 8])('em %ix todo quadro tem todos os carros, sem pulo', (velocidade) => {
    const { simulacao, andar, carros } = abrir();
    andar(0.2, velocidade);
    let antes = simulacao.carroEm(3, andar(1 / 60, velocidade));
    for (let k = 0; k < 90; k += 1) {
      const t = andar(1 / 60, velocidade);
      for (let c = 0; c < carros; c += 1) expect(simulacao.carroEm(c, t)).not.toBeNull();
      const agoraMesmo = simulacao.carroEm(3, t);
      if (!antes || !agoraMesmo) throw new Error('sem carro');
      const andou = agoraMesmo.distancia - antes.distancia;
      const media = ((agoraMesmo.velocidade + antes.velocidade) / 2) * (velocidade / 60);
      expect(Math.abs(andou - media)).toBeLessThan(0.6 * velocidade);
      antes = agoraMesmo;
    }
  });

  it('o barramento entrega a telemetria do foco e os eventos com a distância da câmera', () => {
    const { simulacao, andar } = abrir();
    const quadro = vi.fn();
    const troca = vi.fn();
    const parar = simulacao.barramento.aoQuadro(quadro);
    simulacao.barramento.ouvir('GEAR_SHIFT', troca);
    const t = andar(20, 1, 2);
    const ultimo = simulacao.barramento.ultimo;
    const carro = simulacao.carroEm(2, t);
    expect(quadro.mock.calls.length).toBeGreaterThan(1000);
    expect(ultimo).toMatchObject({ carro: 2, distancia: 0, ritmo: 1 });
    // O mesmo número que o 2D e o 3D desenham.
    expect(ultimo?.speedKmh).toBe(carro?.speed);
    expect(ultimo?.rpm).toBeGreaterThan(3000);
    expect(troca.mock.calls.length).toBeGreaterThan(3);
    expect(troca.mock.calls[0]?.[0]).toMatchObject({ tipo: 'GEAR_SHIFT', carro: 2, doFoco: true });
    expect(simulacao.eventosEntre(t - 10, t).length).toBeGreaterThan(0);

    parar();
    const chamadas = quadro.mock.calls.length;
    simulacao.barramento.porCamera({ x: 0, y: 5000, z: 0 });
    andar(0.1, 1, 2);
    expect(quadro.mock.calls.length).toBe(chamadas);
    expect(simulacao.barramento.ultimo?.distancia).toBeGreaterThan(4000);
  });

  it('o Overtake liga na hora, antes de o motor da corrida responder', () => {
    const { simulacao, andar } = abrir();
    andar(0.5);
    const antes = simulacao.carroEm(0, andar(1 / 60))?.ersAtivo;
    simulacao.comandar({ tipo: 'TOGGLE_OVERTAKE', carro: 0, ligado: !antes });
    expect(simulacao.carroEm(0, andar(0.4))?.ersAtivo).toBe(!antes);
  });

  it('o relógio que volta recomeça dali', () => {
    const { simulacao, andar } = abrir();
    const t = andar(1);
    simulacao.sincronizar({ t: t - 30, limite: 1e4, velocidade: 1, pausado: false }, 0, agora);
    expect(simulacao.carroEm(0, t - 30)).not.toBeNull();
  });
});

describe('o movimento da carroceria e da câmera', () => {
  const parado = { arfa: 0, rola: 0 };
  const depois = (gLong: number, gLat: number, ritmo = 1, quadros = 120) => {
    let i = parado;
    for (let k = 0; k < quadros; k += 1) i = inclinar(i, gLong, gLat, 1 / 60, ritmo);
    return i;
  };

  it('mergulha na freada, agacha na saída e rola na curva, sem passar do limite', () => {
    expect(depois(-5, 0).arfa).toBeLessThan(-0.02);
    expect(depois(1.2, 0).arfa).toBeGreaterThan(0.01);
    expect(depois(0, 4).rola).toBeGreaterThan(0.035);
    expect(depois(-50, 50).arfa).toBeGreaterThanOrEqual(-MERGULHO_MAXIMO);
    expect(depois(-50, 50).rola).toBeLessThanOrEqual(ROLAGEM_MAXIMA);
    expect((MERGULHO_MAXIMO * 180) / Math.PI).toBeLessThanOrEqual(3);
    expect((ROLAGEM_MAXIMA * 180) / Math.PI).toBeLessThanOrEqual(4);
  });

  it('acelerada, a carroceria mexe mais macio', () => {
    expect(Math.abs(depois(-5, 0, 8, 6).arfa)).toBeLessThan(Math.abs(depois(-5, 0, 1, 6).arfa) / 2);
  });

  it('a câmera abre acima de 300 km/h e com o Overtake, e só treme freando forte', () => {
    const sensacao = (kmh: number, gLong: number, overtake: boolean) => {
      let s = { fov: 0, freada: 0 };
      for (let k = 0; k < 240; k += 1) s = sentir(s, { kmh, gLong, overtake }, 1 / 60);
      return s;
    };
    expect(sensacao(280, 0, false)).toEqual({ fov: 0, freada: 0 });
    expect(sensacao(340, 0, false).fov).toBeGreaterThan(1.5);
    expect(sensacao(280, 0, true).fov).toBeGreaterThan(1.5);
    expect(sensacao(250, -5, false).freada).toBeGreaterThan(0.9);
  });
});

describe('o treino sem conta', () => {
  it('larga, classifica, anda, muda uma volta e fecha por mensagens', async () => {
    const treino = abrirTreino();
    const pedido = {
      circuito: 'monza',
      tamanho: 'curta',
      pneu: 'medio',
      motor: 'normal',
      clima: 'seco',
    } as const;
    const corrida = await treino('largar', carroDeTeste, pedido, gridDeReserva());
    expect(corrida?.carros).toHaveLength(23);
    let largada = null;
    // Na primeira chance você sai e freia no ponto; o resto a equipe decide.
    expect(corrida?.previa).toMatchObject({ passo: 0, jogos: 4 });
    await treino('classificar', { sair: true, pneu: 'novo', vacuo: null });
    const depois = await treino('agir', { bateria: null, freada: 0 });
    expect(depois.previa).toMatchObject({ passo: 1, jogos: 3 });
    for (let k = 1; k < 6; k += 1) ({ largada } = await treino('classificar', null));
    expect(largada).not.toBeNull();
    await expect(treino('classificar', null)).rejects.toThrow('já acabou');
    await treino('reagir', 0.2);
    const decisao = { box: null, motor: 'normal', boost: false } as const;
    const { volta } = await treino('proximaVolta', decisao);
    expect(volta.carros).toHaveLength(23);
    expect(await treino('mudar', 1, { motor: 'ataque' })).toHaveLength(1);
    expect((await treino('fechar'))?.total).toBe(23);
  });
});
