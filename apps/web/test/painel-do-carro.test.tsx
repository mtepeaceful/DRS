import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type * as Contratos from '@drs/contracts';
import { describe, expect, it, vi } from 'vitest';
import { carroDeTeste as carro, servidorDeCorrida } from './corrida-de-teste';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

vi.mock('@drs/contracts', async (original) => ({
  ...(await original<typeof Contratos>()),
  esperaDasLuzes: () => 30,
}));

function conectar(pontos = 0) {
  localStorage.setItem('drs:conectado', '1');
  localStorage.setItem('drs:ritmo-da-tela', '6');
  servidor.use(
    http.get('*/api/conta/get-session', () =>
      HttpResponse.json({
        user: {
          id: 'u2',
          email: 'gabi@exemplo.com',
          emailVerified: true,
          username: 'gabi',
          displayUsername: 'Gabi',
          newsletter: false,
          createdAt: '2026-12-08T12:00:00.000Z',
        },
        session: {},
      }),
    ),
    http.get('*/api/conta/god-mode', () => HttpResponse.json({ pode: false, ligado: false })),
    http.get('*/api/conta/garagem', () => HttpResponse.json({ vagas: [carro, null], exposto: 0 })),
    http.get('*/api/conta/carteira', () =>
      HttpResponse.json({
        creditos: 1500,
        pontos,
        inventario: { pecas: {}, bases: [] },
        godMode: false,
      }),
    ),
  );
}

describe('Painel do carro na corrida', () => {
  it('mostra o nome, a ficha e as 7 peças do seu carro; tocar na torre mostra outro carro', async () => {
    conectar();
    const corrida = servidorDeCorrida({ circuito: 'monza' });
    servidor.use(...corrida.rotas);
    const { usuario } = renderizar('/corrida');

    await usuario.click(await screen.findByRole('button', { name: 'Personalizar' }));
    await usuario.selectOptions(await screen.findByLabelText('Pista'), 'monza');
    await usuario.click(screen.getByRole('button', { name: 'Largar' }));
    await screen.findByRole('img', { name: /Mapa de/ }, { timeout: 8000 });

    const painel = await screen.findByRole('region', { name: /Painel do carro/ });
    // Ele começa recolhido, para a pista aparecer inteira.
    await usuario.click(within(painel).getByRole('button', { name: /Abrir o painel/ }));
    const nomeDoSeu = painel.getAttribute('aria-label') ?? '';
    expect(within(painel).getByText('Vermelhinho')).toBeVisible();
    expect(within(painel).getByText('Reta')).toBeVisible();
    for (const peca of [
      'Motor',
      'Câmbio',
      'Elétrica',
      'Asa diant.',
      'Asa tras.',
      'Freios',
      'Suspensão',
    ]) {
      expect(within(painel).getByRole('meter', { name: peca })).toBeInTheDocument();
    }
    await waitFor(() =>
      expect(within(painel).getByRole('meter', { name: 'Motor' })).toHaveAttribute('aria-valuenow'),
    );

    // Recolhe e abre.
    await usuario.click(within(painel).getByRole('button', { name: /Recolher o painel/ }));
    expect(within(painel).queryByRole('meter', { name: 'Motor' })).toBeNull();
    await usuario.click(within(painel).getByRole('button', { name: /Abrir o painel/ }));

    // Outro carro da torre.
    const torre = screen.getByRole('complementary', { name: 'Posições' });
    const linhas = within(torre).getAllByRole('button');
    const outra = linhas.find((linha) => linha.getAttribute('aria-pressed') === 'false');
    if (!outra) throw new Error('sem outro carro');
    await usuario.click(outra);
    const doOutro = await screen.findByRole('region', { name: /Painel do carro:/ });
    expect(doOutro.getAttribute('aria-label')).not.toBe(nomeDoSeu);
    expect(within(doOutro).queryByText('Vermelhinho')).toBeNull();
    await usuario.click(within(doOutro).getByRole('button', { name: /Ver o seu/ }));
    expect(await screen.findByRole('region', { name: nomeDoSeu })).toBeVisible();
  }, 30_000);
});
