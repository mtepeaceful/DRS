import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { corridaTerminada } from './corrida-de-teste';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

beforeEach(() => localStorage.clear());

describe('ranking e corridas guardadas', () => {
  it('lista os pilotos com divisão, pontos e vitórias', async () => {
    servidor.use(
      http.get('*/ranking', () =>
        HttpResponse.json({
          pilotos: [
            { apelido: 'Gabi', pontos: 640, vitorias: 30, corridas: 41 },
            { apelido: 'Mello', pontos: 90, vitorias: 3, corridas: 5 },
          ],
        }),
      ),
    );
    renderizar('/ranking');

    const gabi = await screen.findByRole('row', { name: /@Gabi/ });
    expect(gabi).toHaveTextContent('F3');
    expect(gabi).toHaveTextContent('30/41');
    expect(screen.getByRole('row', { name: /@Mello/ })).toHaveTextContent('Kart');
  });

  it('abre o replay de uma corrida guardada pelo link', async () => {
    servidor.use(
      http.get('*/corridas/:id', () =>
        HttpResponse.json({
          id: '11111111-1111-4111-8111-111111111111',
          tipo: 'ranking',
          criadaEm: '2026-12-10T12:00:00.000Z',
          piloto: 'Mello',
          adversario: 'Gabi',
          corrida: corridaTerminada({
            rival: {
              apelido: 'Gabi',
              carro: {
                versao: 1,
                nome: 'Prateado',
                base: { ano: 2026, equipe: 'mercedes' },
                pecas: {},
                pintura: null,
                volante: null,
              },
            },
          }),
          pontos: 30,
        }),
      ),
    );
    renderizar('/corrida/11111111-1111-4111-8111-111111111111');

    expect(await screen.findByRole('heading', { level: 1, name: '@Mello × @Gabi' })).toBeVisible();
    expect(screen.getByRole('img', { name: /Mapa de Monza/ })).toBeVisible();
    expect(screen.getByText(/\+30 pontos para quem largou/)).toBeVisible();
  });
});
