import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConsultarComoFoi } from '../../src/application/como-foi/consultar-como-foi.js';
import { contarCorrida } from '../../src/application/como-foi/contar-corrida.js';
import { lerDirecaoDeProva } from '../../src/application/como-foi/ler-direcao-de-prova.js';
import type { FonteDaCorridaContada } from '../../src/application/ports/fonte-da-corrida-contada.js';
import { EtapaNaoEncontrada } from '../../src/domain/erros.js';
import { FonteCorridaOpenF1 } from '../../src/infra/f1/fonte-corrida-openf1.js';
import { ReservaRepositoryEmMemoria } from '../../src/infra/memoria/repositorios-em-memoria.js';
import { configuracaoDeTeste } from '../support/configuracao.js';
import abuDhabi from '../support/openf1/abu-dhabi-2026.json' with { type: 'json' };

const LARGADA = new Date('2026-12-06T13:00:00Z');
const DIA_SEGUINTE = new Date('2026-12-07T13:00:00Z');

afterEach(() => vi.unstubAllGlobals());

function comOpenF1(respostas: Record<string, unknown> = abuDhabi) {
  const pedidos: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    const caminho = new URL(url).pathname.split('/').at(-1) ?? '';
    pedidos.push(caminho);
    const linhas = respostas[caminho];

    return linhas
      ? Response.json(linhas)
      : Response.json({ detail: 'No results found.' }, { status: 404 });
  });

  return pedidos;
}

async function abuDhabiContada() {
  comOpenF1();
  const bruta = await new FonteCorridaOpenF1(0).buscar(2026, LARGADA);

  if (!bruta) {
    throw new Error('a sessão deveria existir');
  }

  return contarCorrida(bruta);
}

function mensagem(texto: string, volta = 1, extra: { categoria?: string; bandeira?: string } = {}) {
  return {
    instante: new Date(LARGADA.getTime() + volta * 90_000),
    volta,
    categoria: extra.categoria ?? 'Other',
    bandeira: extra.bandeira ?? null,
    numero: null,
    texto,
  };
}

describe('contarCorrida com o GP de Abu Dhabi de 2026', () => {
  it('põe os pilotos na ordem de chegada, com quem abandonou no fim', async () => {
    const { pilotos, voltas } = await abuDhabiContada();

    expect(voltas).toBe(58);
    expect(pilotos).toHaveLength(22);
    expect(pilotos.slice(0, 3).map(({ sigla }) => sigla)).toEqual(['VER', 'PIA', 'ANT']);
    expect(pilotos.slice(-3).map(({ situacao }) => situacao)).toEqual(Array(3).fill('abandonou'));
  });

  it('mostra os jogos de pneu e esconde os que não batem com as paradas', async () => {
    const { pilotos } = await abuDhabiContada();
    const leclerc = pilotos.find(({ numero }) => numero === 16);

    expect(leclerc?.stints?.[0]).toEqual({ composto: 'SOFT', de: 1, ate: 21, idade: 0 });
    expect(leclerc?.paradas.map(({ volta }) => volta)).toEqual([21, 38]);
    // A fonte diz que o Lawson trocou na volta 1, mas ele só parou na 22.
    expect(pilotos.filter(({ stints }) => stints === null).map(({ sigla }) => sigla)).toContain(
      'LAW',
    );
  });

  it('junta as mensagens da direção de prova num caso só, com o desfecho', async () => {
    const { eventos, voltasApagadas } = await abuDhabiContada();
    const incidentes = eventos.filter((evento) => evento.tipo === 'incidente');

    expect(eventos.filter(({ tipo }) => tipo === 'safety-car-virtual')).toEqual([
      { tipo: 'safety-car-virtual', volta: 2, ate: 2 },
      { tipo: 'safety-car-virtual', volta: 38, ate: 39 },
    ]);
    expect(incidentes[0]).toMatchObject({
      volta: null,
      carros: [51],
      motivo: 'procedimento',
      desfecho: 'depois-da-corrida',
    });
    expect(incidentes[1]).toMatchObject({
      volta: 3,
      curva: 6,
      carros: [41, 10],
      motivo: 'toque',
      desfecho: 'punicao',
      punicao: { tipo: 'tempo', segundos: 5, numero: 10, volta: 7, cumpridaNaVolta: 21 },
    });
    expect(incidentes[2]).toMatchObject({ carros: [81, 44], desfecho: 'sem-punicao' });
    expect(incidentes).toHaveLength(8);
    expect(eventos.filter(({ tipo }) => tipo === 'advertencia')).toHaveLength(7);
    expect(voltasApagadas).toBeGreaterThan(10);
  });

  it('resume clima, velocidades e setores', async () => {
    const { clima, velocidades, setores } = await abuDhabiContada();

    expect(clima?.choveu).toBe(false);
    expect(clima?.pista.max).toBeGreaterThan(clima?.ar.max ?? 99);
    expect(new Set(velocidades.map(({ numero }) => numero)).size).toBe(velocidades.length);
    expect(setores.map(({ setor }) => setor)).toEqual([1, 2, 3]);
  });
});

describe('lerDirecaoDeProva', () => {
  it('fecha o safety car quando vem a bandeira vermelha, e ela na relargada', () => {
    const { eventos } = lerDirecaoDeProva([
      mensagem('SAFETY CAR DEPLOYED', 3, { categoria: 'SafetyCar' }),
      mensagem('RED FLAG', 5, { categoria: 'Flag', bandeira: 'RED' }),
      mensagem('STANDING START PROCEDURE WILL BE FOLLOWED', 6),
      mensagem('SAFETY CAR DEPLOYED', 20, { categoria: 'SafetyCar' }),
      mensagem('SAFETY CAR IN THIS LAP', 24, { categoria: 'SafetyCar' }),
    ]);

    expect(eventos).toEqual([
      { tipo: 'safety-car', volta: 3, ate: 5 },
      { tipo: 'bandeira-vermelha', volta: 5, ate: 6 },
      { tipo: 'safety-car', volta: 20, ate: 24 },
    ]);
  });

  it('separa dois casos do mesmo piloto pelo horário do lance', () => {
    const { eventos } = lerDirecaoDeProva([
      mensagem('TURN 1 INCIDENT INVOLVING CAR 4 (NOR) NOTED - TRACK LIMITS (15:00:01)', 2),
      mensagem('TURN 1 INCIDENT INVOLVING CAR 4 (NOR) NOTED - TRACK LIMITS (15:09:01)', 9),
      mensagem(
        'FIA STEWARDS: DRIVE THROUGH PENALTY FOR CAR 4 (NOR) - SPEEDING IN THE PIT LANE (15:20:00)',
        12,
      ),
      mensagem('FIA STEWARDS: 10 SECOND STOP/GO PENALTY FOR CAR 4 (NOR) - UNKNOWN THING', 14),
    ]);

    expect(eventos).toHaveLength(4);
    expect(eventos[2]).toMatchObject({
      motivo: 'velocidade-no-box',
      punicao: { tipo: 'drive-through', segundos: null },
    });
    expect(eventos[3]).toMatchObject({
      motivo: 'outro',
      original: 'UNKNOWN THING',
      punicao: { tipo: 'stop-go', segundos: 10 },
    });
  });
});

describe('ConsultarComoFoi', () => {
  function criar(fonte: FonteDaCorridaContada) {
    const etapa = (rodada: number, inicio: Date) => ({
      rodada,
      nome: `GP ${rodada}`,
      circuito: 'X',
      circuitoId: 'x',
      cidade: 'X',
      pais: 'X',
      inicio,
      sessoes: [],
      vencedor: null,
    });

    return new ConsultarComoFoi(
      {
        ...configuracaoDeTeste.campeonato,
        buscarCalendario: async () => [
          etapa(23, new Date('2026-11-29T16:00:00Z')),
          etapa(24, LARGADA),
        ],
      },
      {
        ...configuracaoDeTeste.historia,
        buscarTemporada: async (ano) => ({
          ano,
          corridas: [
            {
              rodada: 1,
              nome: 'Bahrain Grand Prix',
              circuito: 'X',
              circuitoId: 'x',
              pais: 'X',
              data: `${ano}-03-05`,
              vencedor: null,
            },
          ],
          pilotos: [],
          construtores: [],
        }),
      },
      fonte,
      new ReservaRepositoryEmMemoria(),
    );
  }

  it('importa em segundo plano e depois responde do banco, sem voltar à fonte', async () => {
    const pedidos = comOpenF1();
    const comoFoi = criar(new FonteCorridaOpenF1(0));

    expect(await comoFoi.consultar(2026, 24, DIA_SEGUINTE)).toMatchObject({
      situacao: 'importando',
    });
    await vi.waitFor(async () =>
      expect((await comoFoi.consultar(2026, 24, DIA_SEGUINTE)).situacao).toBe('pronta'),
    );
    const { temporada } = await comoFoi.consultar(2026, 24, DIA_SEGUINTE);

    expect(pedidos).toHaveLength(8);
    expect(temporada).toMatchObject({ importadas: 1, disputadas: 2 });
    expect(temporada?.paradas[0]).toMatchObject({ nome: 'Alexander Albon', volta: 15, parado: 2 });
  });

  it('não procura a corrida antes de ela acabar, nem antes de 2023', async () => {
    const buscar = vi.fn(async () => null);
    const comoFoi = criar({ buscar });

    expect((await comoFoi.consultar(2026, 24, LARGADA)).situacao).toBe('indisponivel');
    expect((await comoFoi.consultar(2022, 1, DIA_SEGUINTE)).situacao).toBe('indisponivel');
    expect(buscar).not.toHaveBeenCalled();
    await expect(comoFoi.consultar(2026, 30, DIA_SEGUINTE)).rejects.toThrow(EtapaNaoEncontrada);
  });

  it('usa as datas da história para uma temporada passada', async () => {
    const buscar = vi.fn(async () => null);
    await criar({ buscar }).consultar(2024, 1, DIA_SEGUINTE);

    await vi.waitFor(() => expect(buscar).toHaveBeenCalledWith(2024, new Date('2024-03-05')));
  });

  it('depois de uma falha, espera antes de tentar de novo', async () => {
    const buscar = vi.fn(() => Promise.reject(new Error('fora do ar')));
    const comoFoi = criar({ buscar });

    expect(await comoFoi.importarPendentes(DIA_SEGUINTE)).toBe(0);
    expect(buscar).toHaveBeenCalledTimes(2);
    expect((await comoFoi.consultar(2026, 24, DIA_SEGUINTE)).situacao).toBe('indisponivel');
    const maisTarde = new Date(DIA_SEGUINTE.getTime() + 11 * 60_000);
    expect((await comoFoi.consultar(2026, 24, maisTarde)).situacao).toBe('importando');
  });
});
