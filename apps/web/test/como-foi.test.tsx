import type { ComoFoiDTO, CorridaContadaDTO } from '@drs/contracts';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

const corrida: CorridaContadaDTO = {
  voltas: 58,
  pilotos: [
    {
      numero: 3,
      nome: 'Max Verstappen',
      sigla: 'VER',
      equipe: 'Red Bull Racing',
      cor: '#4781D7',
      posicao: 1,
      situacao: 'terminou',
      voltas: 58,
      stints: [
        { composto: 'MEDIUM', de: 1, ate: 23, idade: 0 },
        { composto: 'HARD', de: 24, ate: 58, idade: 2 },
      ],
      paradas: [{ volta: 23, parado: 2.1, noPitLane: 22.4 }],
    },
    {
      numero: 30,
      nome: 'Liam Lawson',
      sigla: 'LAW',
      equipe: 'Racing Bulls',
      cor: '#6C98FF',
      posicao: 2,
      situacao: 'terminou',
      voltas: 58,
      stints: null,
      paradas: [{ volta: 22, parado: 2.6, noPitLane: 23 }],
    },
  ],
  eventos: [
    { tipo: 'safety-car-virtual', volta: 38, ate: 39 },
    {
      tipo: 'incidente',
      volta: 3,
      curva: 6,
      carros: [3, 30],
      motivo: 'toque',
      original: 'CAUSING A COLLISION',
      desfecho: 'punicao',
      punicao: { tipo: 'tempo', segundos: 5, numero: 30, volta: 7, cumpridaNaVolta: 22 },
    },
  ],
  voltasApagadas: 12,
  clima: {
    ar: { min: 24, max: 26 },
    pista: { min: 29, max: 33 },
    umidade: { min: 50, max: 60 },
    ventoMaximo: 5,
    choveu: false,
  },
  velocidades: [{ numero: 3, volta: 40, kmh: 338 }],
  setores: [{ setor: 1, numero: 3, volta: 50, tempo: 17.123 }],
};

function responder(resposta: ComoFoiDTO) {
  servidor.use(
    http.get('*/api/historia/2025', () =>
      HttpResponse.json({
        ano: 2025,
        corridas: [
          {
            rodada: 24,
            nome: 'Abu Dhabi Grand Prix',
            circuito: 'Yas Marina Circuit',
            circuitoId: 'yas_marina',
            pais: 'UAE',
            data: '2025-12-07',
            vencedor: { nome: 'Max Verstappen', equipe: 'Red Bull' },
          },
        ],
        pilotos: [],
        construtores: [],
      }),
    ),
    http.get('*/api/historia/2025/24/como-foi', () => HttpResponse.json(resposta)),
  );
}

describe('Como foi a corrida', () => {
  it('conta pneus, paradas, direção de prova e clima', async () => {
    responder({ situacao: 'pronta', corrida, temporada: null });
    renderizar('/historia/2025/24');

    const secao = await screen.findByRole('region', { name: 'Como foi a corrida' });
    const tabela = within(secao).getByRole('table', { hidden: true });
    expect(tabela).toHaveTextContent('Médio, voltas 1 a 23');
    expect(tabela).toHaveTextContent('Duro, voltas 24 a 58, com 2 voltas de uso');
    expect(tabela).toHaveTextContent('A fonte informou pneus que não batem com as paradas');

    const paradas = within(secao).getByRole('region', { name: 'Paradas mais rápidas' });
    expect(within(paradas).getAllByRole('listitem')[0]).toHaveTextContent('2,1 s');

    const direcao = within(secao).getByRole('region', { name: 'Direção de prova' });
    expect(direcao).toHaveTextContent('Volta 38');
    expect(direcao).toHaveTextContent('12 voltas apagadas');
    expect(within(secao).getByRole('region', { name: 'Clima' })).toHaveTextContent('18 km/h');
  });

  it('avisa enquanto importa e quando ainda não há dados', async () => {
    responder({ situacao: 'indisponivel', corrida: null, temporada: null });
    renderizar('/historia/2025/24');

    expect(await screen.findByText(/ainda não estão disponíveis/)).toBeVisible();
  });

  it('não procura corridas de antes de 2023', async () => {
    responder({ situacao: 'pronta', corrida, temporada: null });
    servidor.use(
      http.get('*/api/historia/2020', () =>
        HttpResponse.json({ ano: 2020, corridas: [], pilotos: [], construtores: [] }),
      ),
    );
    renderizar('/historia/2020/1');

    expect(await screen.findByText('Corrida não encontrada')).toBeVisible();
  });
});
