import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

interface Carteira {
  creditos: number;
  inventario: { pecas: Record<string, number>; bases: string[] };
  godMode: boolean;
}

let carteira: Carteira;
let pedidos: { acao: string; corpo: unknown }[];

function entrar() {
  localStorage.setItem('drs:conectado', '1');
  servidor.use(
    http.get('*/api/conta/get-session', () =>
      HttpResponse.json({
        user: {
          id: 'u1',
          email: 'mello@exemplo.com',
          emailVerified: true,
          username: 'mello',
          displayUsername: 'Mello',
          newsletter: false,
          createdAt: '2026-12-08T12:00:00.000Z',
        },
        session: {},
      }),
    ),
    http.get('*/api/conta/god-mode', () => HttpResponse.json({ pode: false, ligado: false })),
    http.get('*/api/conta/garagem', () =>
      HttpResponse.json({ vagas: [null, null], exposto: null }),
    ),
    http.get('*/api/conta/diario', () => new HttpResponse(null, { status: 503 })),
    http.get('*/api/conta/carteira', () => HttpResponse.json(carteira)),
    http.post('*/api/conta/loja/:acao', async ({ params, request }) => {
      const corpo = (await request.json()) as { categoria: string; peca: string };
      pedidos.push({ acao: String(params.acao), corpo });
      if (params.acao === 'comprar') {
        carteira = {
          ...carteira,
          creditos: carteira.creditos - 500,
          inventario: {
            ...carteira.inventario,
            pecas: { ...carteira.inventario.pecas, [`${corpo.categoria}:${corpo.peca}`]: 1 },
          },
        };
      }
      return HttpResponse.json(carteira);
    }),
  );
}

beforeEach(() => {
  localStorage.clear();
  carteira = { creditos: 1500, inventario: { pecas: {}, bases: [] }, godMode: false };
  pedidos = [];
});

describe('loja da garagem', () => {
  it('sem conta, mostra o preço e pede para entrar', async () => {
    const { usuario } = renderizar('/garagem?equipe=ferrari');

    await usuario.click(await screen.findByRole('tab', { name: /Aerodinâmica/ }));
    const asa = screen.getByRole('group', { name: 'Asa dianteira' });

    expect(within(asa).getByText('Preço: 500 CR')).toBeVisible();
    expect(within(asa).getAllByRole('link', { name: 'Entre para comprar' })[0]).toBeVisible();
  });

  it('mostra o saldo, compra a peça e passa a pedir cartas para melhorar', async () => {
    entrar();
    const { usuario } = renderizar('/garagem?equipe=ferrari');

    expect(await screen.findByText('1.500 CR')).toBeVisible();
    await usuario.click(screen.getByRole('tab', { name: /Aerodinâmica/ }));
    const asa = () => screen.getByRole('group', { name: 'Asa dianteira' });
    await usuario.click(
      within(asa()).getByRole('button', { name: /Comprar · 500 CR: Alta carga/ }),
    );
    const janela = await screen.findByRole('dialog', { name: 'Comprar Alta carga?' });
    expect(janela).toHaveTextContent('Você gasta 500 CR e fica com 1.000 CR.');
    await usuario.click(within(janela).getByRole('button', { name: 'Comprar por 500 CR' }));

    await expect
      .poll(() => pedidos)
      .toEqual([{ acao: 'comprar', corpo: { categoria: 'asa-dianteira', peca: 'carga' } }]);
    expect(await screen.findByText('1.000 CR')).toBeVisible();
    expect(within(asa()).getByText('Sua · nível 1 de 5')).toBeVisible();
    expect(within(asa()).getByText('Faltam 5 cartas para melhorar')).toBeVisible();
  });
});
