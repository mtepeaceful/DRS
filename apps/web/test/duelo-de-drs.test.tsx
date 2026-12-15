import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type * as Contratos from '@drs/contracts';
import { describe, expect, it, vi } from 'vitest';
import type * as Duelo from '../src/features/corrida/ao-vivo/duelo';
import { carroDeTeste as carro, servidorDeCorrida } from './corrida-de-teste';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

vi.mock('@drs/contracts', async (original) => ({
  ...(await original<typeof Contratos>()),
  esperaDasLuzes: () => 30,
}));

// O seu carro sempre com o DRS liberado e dentro da zona: o teste é da tela, não da pista.
vi.mock('../src/features/corrida/ao-vivo/duelo', async (original) => {
  const real = await original<typeof Duelo>();
  return {
    ...real,
    drsLiberadoNa: () => true,
    janelaDoDrs: (...argumentos: Parameters<typeof real.janelaDoDrs>) => ({
      ...real.janelaDoDrs(...argumentos),
      fase: 'zona' as const,
      qualidade: 1,
    }),
  };
});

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

describe('Duelo de DRS na tela da corrida', () => {
  it('o botão aceso do DRS (ou Espaço) abre a asa na hora e mostra o resultado (até a versão 13)', async () => {
    conectar();
    const corrida = servidorDeCorrida({ circuito: 'monza', asaAtiva: false });
    servidor.use(...corrida.rotas);
    const { usuario } = renderizar('/corrida');

    await usuario.selectOptions(await screen.findByLabelText('Pista'), 'monza');
    await usuario.click(screen.getByRole('checkbox', { name: /Largar sem classificação/ }));
    await usuario.click(screen.getByRole('button', { name: 'Largar' }));
    await screen.findByRole('img', { name: /Mapa de/ }, { timeout: 8000 });

    expect(await screen.findByRole('button', { name: /DRS/ })).toBeEnabled();
    await usuario.keyboard(' ');
    await waitFor(
      () => {
        const pela = corrida.pedidos.mudancas.some(
          (mudanca) => mudanca.decisao.drs === 1 && mudanca.decisao.ataque !== undefined,
        );
        const na = corrida.pedidos.decisoes.some(
          (decisao) => decisao.drs === 1 && decisao.ataque !== undefined,
        );
        expect(pela || na).toBe(true);
      },
      { timeout: 8000 },
    );
    expect(await screen.findByText(/Perfeito! Asa aberta/)).toBeVisible();
    // Uma vez por volta: apertar de novo na mesma volta não manda nada.
    const antes = corrida.pedidos.mudancas.length;
    await usuario.keyboard('{ArrowUp}');
    expect(corrida.pedidos.mudancas.length).toBe(antes);
  }, 20_000);
});
