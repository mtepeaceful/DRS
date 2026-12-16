import { fireEvent, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

let estado: { pode: boolean; ligado: boolean };
let gravacoes: { vagas: ({ godMode?: boolean; pecas: Record<string, string> } | null)[] }[];

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('drs:conectado', '1');
  estado = { pode: true, ligado: false };
  gravacoes = [];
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
    http.get('*/api/conta/god-mode', () => HttpResponse.json(estado)),
    http.put('*/api/conta/god-mode', async ({ request }) => {
      const { ligado } = (await request.json()) as { ligado: boolean };
      estado = { ...estado, ligado };
      return HttpResponse.json(estado);
    }),
    http.get('*/api/conta/garagem', () =>
      HttpResponse.json({ vagas: [null, null], exposto: null }),
    ),
    http.put('*/api/conta/garagem', async ({ request }) => {
      const corpo = (await request.json()) as (typeof gravacoes)[number];
      gravacoes.push(corpo);
      return HttpResponse.json(corpo);
    }),
  );
});

describe('god mode', () => {
  it('não aparece para quem não pode', async () => {
    estado = { pode: false, ligado: false };
    renderizar('/garagem?equipe=cadillac');

    await screen.findByText(/Eles ficam salvos na sua conta/);
    expect(screen.queryByRole('switch', { name: 'God mode' })).toBeNull();
  });

  it('a chave destrava as peças, mostra os atalhos e guarda o carro marcado', async () => {
    const { usuario, router } = renderizar('/garagem?equipe=cadillac');
    const chave = await screen.findByRole('switch', { name: 'God mode' });

    expect(chave).toHaveAttribute('aria-checked', 'false');
    await usuario.click(screen.getByRole('tab', { name: /Aerodinâmica/ }));
    const asa = () => screen.getByRole('group', { name: 'Asa dianteira' });
    await usuario.click(within(asa()).getByRole('button', { name: /^Ver \d peças? bloqueadas?$/ }));
    expect(within(asa()).getByRole('radio', { name: /Evolução de três elementos/ })).toBeDisabled();

    await usuario.click(chave);
    await expect.poll(() => chave.getAttribute('aria-checked')).toBe('true');
    expect(within(asa()).getByRole('radio', { name: /Evolução de três elementos/ })).toBeEnabled();

    await usuario.click(screen.getByRole('button', { name: 'Carro máximo (100)' }));
    await expect.poll(() => router.state.location.search).toContain('asa-dianteira=');
    expect(router.state.location.search).toContain('ajuste-reta=100');
    const painel = screen.getByRole('region', { name: 'God mode' });
    expect(within(painel).getByRole('slider', { name: 'Ajustar Curvas' })).toHaveValue('100');

    // Qualquer número à mão, de 0 a 100.
    fireEvent.change(within(painel).getByRole('slider', { name: 'Ajustar Curvas' }), {
      target: { value: '37' },
    });
    await expect.poll(() => router.state.location.search).toContain('ajuste-curva=37');

    await usuario.click(screen.getByRole('button', { name: 'Guardar carro' }));
    const janela = await screen.findByRole('dialog', { name: 'Guardar este carro' });
    await usuario.click(within(janela).getByRole('button', { name: 'Guardar na vaga 1' }));
    await expect.poll(() => gravacoes.length).toBe(1);
    expect(gravacoes[0]?.vagas[0]?.godMode).toBe(true);
    expect(gravacoes[0]?.vagas[0]?.pecas['ajuste-curva']).toBe('37');
    const minhaGaragem = screen.getByRole('region', { name: 'Minha garagem' });
    // O selo saiu da garagem: agora aparece só no perfil, com a chave ligada.
    expect(within(minhaGaragem).queryByText('God mode')).toBeNull();

    await usuario.click(chave);
    await expect.poll(() => chave.getAttribute('aria-checked')).toBe('false');
    expect(within(asa()).getByRole('radio', { name: /Evolução de três elementos/ })).toBeDisabled();
  });

  it('a chave também fica na página da conta', async () => {
    estado = { pode: true, ligado: true };
    renderizar('/conta');

    expect(await screen.findByRole('switch', { name: 'God mode' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByText(/Ligado: qualquer peça/)).toBeVisible();
  });
});
