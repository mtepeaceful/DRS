import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

function carro(equipe: string, nome: string, pecas: Record<string, string> = {}) {
  return { versao: 1, nome, base: { ano: 2026, equipe }, pecas, pintura: null, volante: null };
}

const VITRINE = [
  { apelido: 'Gabi', carro: carro('audi', 'Prata'), atualizadoEm: '2026-12-08T12:00:00.000Z' },
  {
    apelido: 'Mello',
    carro: carro('ferrari', 'Rossa', { pneus: 'macio' }),
    atualizadoEm: '2026-12-08T11:00:00.000Z',
  },
];

let pedidosDaVitrine: string[];

beforeEach(() => {
  localStorage.clear();
  pedidosDaVitrine = [];
  servidor.use(
    http.get('*/perfis/:apelido', ({ params }) => {
      if (String(params.apelido).toLowerCase() === 'mello') {
        return HttpResponse.json({
          apelido: 'Mello',
          desde: '2026-12-08T12:00:00.000Z',
          nivel: 7,
          carro: carro('ferrari', 'Rossa', { pneus: 'macio' }),
        });
      }

      if (String(params.apelido).toLowerCase() === 'novato') {
        return HttpResponse.json({
          apelido: 'Novato',
          desde: '2026-12-08T12:00:00.000Z',
          carro: null,
        });
      }

      return HttpResponse.json(
        { codigo: 'PERFIL_NAO_ENCONTRADO', mensagem: 'Ninguém usa esse apelido.' },
        { status: 404 },
      );
    }),
    http.get('*/garagens', ({ request }) => {
      const equipe = new URL(request.url).searchParams.get('equipe');
      pedidosDaVitrine.push(equipe ?? 'todas');

      return HttpResponse.json({
        carros: VITRINE.filter((item) => !equipe || item.carro.base.equipe === equipe),
      });
    }),
  );
});

describe('perfil aberto', () => {
  it('mostra o apelido, o carro exposto, a nota e o link para montar um igual', async () => {
    renderizar('/perfil/@mello');

    expect(await screen.findByRole('heading', { level: 1, name: '@Mello Nível 7' })).toBeVisible();
    expect(screen.getByText('Nível 7')).toBeVisible();
    expect(screen.getByText('Na garagem desde dezembro de 2026')).toBeVisible();
    expect(screen.getByRole('heading', { level: 2, name: /Rossa/ })).toHaveTextContent('Ferrari');
    expect(screen.getByText('Nota geral')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Montar um igual' })).toHaveAttribute(
      'href',
      '/garagem?equipe=ferrari&pneus=macio',
    );
    expect(screen.getByRole('button', { name: 'Compartilhar o link' })).toBeVisible();
  });

  it('avisa quando o perfil não tem carro exposto', async () => {
    renderizar('/perfil/@Novato');

    expect(await screen.findByText('@Novato ainda não expôs um carro')).toBeVisible();
  });

  it('avisa quando ninguém usa o apelido, e nem pergunta à API por um apelido impossível', async () => {
    renderizar('/perfil/@ninguem');
    expect(await screen.findByText('Ninguém usa esse apelido')).toBeVisible();

    renderizar('/perfil/@a');
    expect((await screen.findAllByText('Ninguém usa esse apelido')).length).toBeGreaterThan(0);
  });
});

describe('garagens da galera', () => {
  it('lista os carros expostos e filtra por equipe e nota', async () => {
    const { usuario, router } = renderizar('/garagens');

    expect(await screen.findByRole('link', { name: 'Prata' })).toHaveAttribute(
      'href',
      '/perfil/@Gabi',
    );
    expect(screen.getByRole('link', { name: 'Rossa' })).toHaveAttribute('href', '/perfil/@Mello');
    expect(screen.getByText('de @Gabi · Audi')).toBeVisible();

    await usuario.click(screen.getByRole('button', { name: 'Audi' }));
    await expect.poll(() => router.state.location.search).toBe('?equipe=audi');
    await expect.poll(() => screen.queryByRole('link', { name: 'Rossa' })).toBeNull();
    expect(pedidosDaVitrine).toContain('audi');

    await usuario.click(screen.getByRole('button', { name: 'Todas' }));
    await screen.findByRole('link', { name: 'Rossa' });
    await usuario.selectOptions(screen.getByLabelText('Nota mínima'), '80');
    expect(await screen.findByText('Nenhum carro exposto com esses filtros')).toBeVisible();
  });
});

describe('meu carro com a conta', () => {
  it('leva ao perfil aberto quando o email já foi confirmado', async () => {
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
      http.get('*/api/conta/garagem', () =>
        HttpResponse.json({ vagas: [carro('ferrari', 'Rossa'), null], exposto: 0 }),
      ),
    );
    renderizar('/meu-carro');

    expect(await screen.findByRole('link', { name: 'Ver meu perfil aberto' })).toHaveAttribute(
      'href',
      '/perfil/@Mello',
    );
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: /Ver as garagens da galera/ }),
    ).toHaveAttribute('href', '/garagens');
  });

  it('com o email sem confirmar, explica por que o carro não aparece e reenvia o link', async () => {
    localStorage.setItem('drs:conectado', '1');
    let reenvios = 0;
    servidor.use(
      http.get('*/api/conta/get-session', () =>
        HttpResponse.json({
          user: {
            id: 'u1',
            email: 'mello@exemplo.com',
            emailVerified: false,
            username: 'mello',
            displayUsername: 'Mello',
            newsletter: false,
            createdAt: '2026-12-08T12:00:00.000Z',
          },
          session: {},
        }),
      ),
      http.get('*/api/conta/garagem', () =>
        HttpResponse.json({ vagas: [carro('ferrari', 'Rossa'), null], exposto: 0 }),
      ),
      http.post('*/api/conta/send-verification-email', () => {
        reenvios += 1;
        return HttpResponse.json({ status: true });
      }),
    );
    const { usuario } = renderizar('/meu-carro');

    expect(await screen.findByText(/só aparece no seu perfil e em Garagens depois/)).toBeVisible();
    await usuario.click(
      screen.getByRole('button', { name: 'Mandar o link de confirmação de novo' }),
    );
    expect(await screen.findByText(/Link enviado para mello@exemplo.com/)).toBeVisible();
    expect(reenvios).toBe(1);
  });

  it('sem a conta, convida para entrar', async () => {
    localStorage.setItem(
      'drs:meus-carros',
      JSON.stringify({ vagas: [carro('ferrari', 'Rossa'), null], exposto: 0 }),
    );
    renderizar('/meu-carro');

    expect(
      await screen.findByRole('link', { name: /Entre para expor o carro para todo mundo/ }),
    ).toHaveAttribute('href', '/entrar?voltar=/meu-carro');
  });
});
