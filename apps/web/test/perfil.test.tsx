import { painelDiario } from '@drs/contracts';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

function carro(equipe: string, nome: string, pecas: Record<string, string> = {}) {
  return { versao: 1, nome, base: { ano: 2026, equipe }, pecas, pintura: null, volante: null };
}

const VITRINE = [
  {
    apelido: 'Gabi',
    carro: carro('audi', 'Prata'),
    atualizadoEm: '2026-12-08T12:00:00.000Z',
    curtidas: 0,
  },
  {
    apelido: 'Mello',
    carro: carro('ferrari', 'Rossa', { pneus: 'macio' }),
    atualizadoEm: '2026-12-08T11:00:00.000Z',
    curtidas: 3,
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
          visual: { titulo: 'rei-da-chuva', borda: 'ouro' },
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
    expect(screen.getByText('Rei da chuva')).toBeVisible();
    expect(screen.queryByText('Trocar título e borda')).toBeNull();
    expect(screen.getByText('Nota geral')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Montar um igual' })).toHaveAttribute(
      'href',
      '/garagem?equipe=ferrari&pneus=macio',
    );
    expect(screen.getByRole('button', { name: 'Compartilhar o link' })).toBeVisible();
  });

  it('no próprio perfil, troca o título que já ganhou e vê como ganhar os outros', async () => {
    localStorage.setItem('drs:conectado', '1');
    let inventario = { pecas: {}, bases: [] } as Parameters<typeof painelDiario>[0];
    const pedidos: unknown[] = [];
    const carteira = () => ({ creditos: 0, pontos: 0, godMode: false, inventario });
    servidor.use(
      http.get('*/api/conta/get-session', () =>
        HttpResponse.json({
          user: { id: 'u1', username: 'mello', emailVerified: true },
          session: {},
        }),
      ),
      http.get('*/api/conta/god-mode', () => HttpResponse.json({ pode: false, ligado: false })),
      http.get('*/api/conta/carteira', () => HttpResponse.json(carteira())),
      http.get('*/api/conta/diario', () => new HttpResponse(null, { status: 503 })),
      http.get('*/api/conta/progresso', () => HttpResponse.json({ nivel: 6 })),
      http.post('*/api/conta/diario/visual', async ({ request }) => {
        const visual = (await request.json()) as { titulo: string; borda: string };
        pedidos.push(visual);
        inventario = { ...inventario, visual };
        return HttpResponse.json({
          carteira: carteira(),
          diario: painelDiario(inventario, {}, { usuario: 'u1', agora: Date.now() }),
        });
      }),
    );
    const { usuario } = renderizar('/perfil/@mello');

    // O dono mexe no carro dele; montar igual e desafiar são de quem visita.
    expect(await screen.findByRole('link', { name: 'Personalizar' })).toHaveAttribute(
      'href',
      '/personalizar',
    );
    expect(screen.getByRole('link', { name: 'Trocar carro' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Montar um igual' })).toBeNull();
    // Título e borda se trocam em Meu piloto, não na tela do carro.
    expect(screen.queryByText('Trocar título e borda')).toBeNull();
    await usuario.click(screen.getByRole('link', { name: /Título e borda/ }));
    await usuario.click(await screen.findByText('Trocar título e borda'));
    const titulos = screen.getByRole('group', { name: 'Título' });
    expect(within(titulos).getByRole('button', { name: 'Promessa' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(titulos).getByRole('button', { name: /^Titular.*Nível 10/ })).toBeDisabled();
    await usuario.click(within(titulos).getByRole('button', { name: 'Novato' }));

    expect(pedidos).toEqual([{ titulo: 'novato', borda: 'bronze' }]);
    expect(
      await within(titulos).findByRole('button', { name: 'Novato', pressed: true }),
    ).toBeVisible();
  });

  it('carro da coleção não se monta: mostra como ganhar, e desafiar vem primeiro', async () => {
    servidor.use(
      http.get('*/perfis/:apelido', () =>
        HttpResponse.json({
          apelido: 'Mello',
          desde: '2026-12-08T12:00:00.000Z',
          carro: { ...carro('cadillac', 'Kart da escola'), carro: 'carro:kart-padrao' },
          rival: {
            temporada: '2026-12',
            id: 'lando-norris',
            tipo: 'piloto',
            nome: 'Lando Norris',
            equipe: 'mclaren',
            vitorias: 2,
            derrotas: 1,
            duelos: [],
            anteriores: [],
          },
        }),
      ),
    );
    renderizar('/perfil/@mello');

    const titulo = await screen.findByRole('heading', { level: 2, name: /Kart da escola/ });
    expect(titulo).not.toHaveTextContent('Cadillac');
    expect(screen.queryByRole('link', { name: 'Montar um igual' })).toBeNull();
    const desafiar = screen.getByRole('link', { name: 'Desafiar para uma corrida' });
    const ganhar = screen.getByRole('link', { name: 'Ver como ganhar' });
    expect(desafiar.compareDocumentPosition(ganhar)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.getByRole('heading', { name: 'Rival do mês · Dezembro de 2026' })).toBeVisible();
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
    renderizar('/garagem');

    expect(await screen.findByRole('link', { name: 'Ver meu perfil' })).toHaveAttribute(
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
    const { usuario } = renderizar('/garagem');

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
    renderizar('/garagem');

    expect(
      await screen.findByRole('link', { name: /Entre para expor o carro para todo mundo/ }),
    ).toHaveAttribute('href', '/entrar?voltar=/garagem');
  });
});

describe('curtidas', () => {
  it('curte um carro na vitrine e abre o top do dia', async () => {
    localStorage.setItem('drs:conectado', '1');
    const pedidos: unknown[] = [];
    let curtidos: string[] = [];
    servidor.use(
      http.get('*/api/conta/get-session', () =>
        HttpResponse.json({
          user: { id: 'u9', username: 'ana', emailVerified: true },
          session: {},
        }),
      ),
      http.get('*/api/conta/god-mode', () => HttpResponse.json({ pode: false, ligado: false })),
      http.get('*/api/conta/curtidas', () => HttpResponse.json({ apelidos: curtidos })),
      http.post('*/api/conta/curtidas', async ({ request }) => {
        pedidos.push(await request.json());
        curtidos = ['mello'];
        return HttpResponse.json({ curtidas: 4 });
      }),
    );
    const { usuario } = renderizar('/garagens');

    const nome = 'Curtir a garagem de Mello (3)';
    await usuario.click(await screen.findByRole('button', { name: nome, pressed: false }));

    expect(await screen.findByRole('button', { name: nome, pressed: true })).toBeVisible();
    expect(pedidos).toEqual([{ apelido: 'mello', curtir: true }]);
    await usuario.click(screen.getByRole('button', { name: 'Top do dia' }));
    expect(await screen.findByRole('link', { name: /^1º/ })).toBeVisible();
    expect(screen.queryByRole('combobox', { name: 'Ordem' })).toBeNull();
  });
});
