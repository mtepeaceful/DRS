import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

function painel(campeoes: unknown) {
  return HttpResponse.json({
    campeonato: {
      ano: 2026,
      totalDeRodadas: 24,
      rodadasDisputadas: 23,
      proximaCorrida: null,
      ultimaCorrida: null,
      pilotos: [
        {
          id: 'antonelli',
          posicao: 1,
          nome: 'Andrea Kimi Antonelli',
          equipe: 'Mercedes',
          pontos: 420,
          vitorias: 10,
        },
        {
          id: 'russell',
          posicao: 2,
          nome: 'George Russell',
          equipe: 'Mercedes',
          pontos: 330,
          vitorias: 3,
        },
      ],
      construtores: [
        { id: 'mercedes', posicao: 1, nome: 'Mercedes', pontos: 750, vitorias: 13 },
        { id: 'ferrari', posicao: 2, nome: 'Ferrari', pontos: 500, vitorias: 4 },
      ],
      ...(campeoes === undefined ? {} : { campeoes }),
    },
    noticias: [],
  });
}

const DECIDIDO = {
  piloto: { id: 'antonelli', nome: 'Andrea Kimi Antonelli', equipe: 'Mercedes' },
  construtor: { id: 'mercedes', nome: 'Mercedes' },
};

describe('Campeões da temporada', () => {
  it('a home parabeniza os campeões e marca os dois na classificação', async () => {
    servidor.use(http.get('*/api/painel', () => painel(DECIDIDO)));
    renderizar('/');

    const faixa = await screen.findByRole('region', { name: /Temporada 2026 · Campeões/ });

    expect(faixa).toHaveTextContent(
      'Andrea Kimi Antonelli é o campeão mundial de 2026, e a Mercedes fica com o título de construtores. Parabéns.',
    );
    expect(
      within(screen.getByRole('region', { name: 'Campeonato de pilotos' })).getAllByText(
        'Campeão mundial de pilotos de 2026',
      ),
    ).toHaveLength(1);
    expect(
      within(screen.getByRole('region', { name: 'Construtores' })).getAllByText(
        'Campeã mundial de construtores de 2026',
      ),
    ).toHaveLength(1);
  });

  it('a classificação põe o selo só na linha de quem venceu', async () => {
    servidor.use(http.get('*/api/painel', () => painel(DECIDIDO)));
    renderizar('/classificacao');

    const pilotos = await screen.findByRole('region', { name: 'Pilotos' });

    expect(within(pilotos).getByRole('row', { name: /Antonelli/ })).toHaveTextContent(
      'Campeão 2026',
    );
    expect(within(pilotos).getByRole('row', { name: /Russell/ })).not.toHaveTextContent('Campeão');
    expect(
      within(screen.getByRole('region', { name: 'Construtores' })).getByRole('row', {
        name: /Mercedes/,
      }),
    ).toHaveTextContent('Campeã 2026');
  });

  it('sem título decidido, nada muda', async () => {
    servidor.use(http.get('*/api/painel', () => painel(undefined)));
    renderizar('/');

    await screen.findByRole('region', { name: 'Campeonato de pilotos' });

    expect(screen.queryByRole('region', { name: /Campeões/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Campeão mundial/)).not.toBeInTheDocument();
  });
});
