import {
  atualizarTimers,
  type CarteiraDTO,
  oficinaDe,
  oficinaVazia,
  painelDiario,
} from '@drs/contracts';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

const AGORA = Date.UTC(2030, 5, 10, 18);
let carteira: CarteiraDTO;
let abertos: number;

function painel() {
  return painelDiario(carteira.inventario, {}, { usuario: 'u1', agora: AGORA });
}

function guardar(baus: number) {
  const { diario } = atualizarTimers({ pecas: {}, bases: [] }, { usuario: 'u1', agora: AGORA });
  carteira = {
    creditos: 800,
    pontos: 0,
    godMode: false,
    inventario: {
      pecas: {},
      bases: [],
      diario,
      oficina: { ...oficinaVazia(), baus: Array.from({ length: baus }, () => 'kart' as never) },
    },
  } as CarteiraDTO;
}

function entrar() {
  localStorage.setItem('drs:conectado', '1');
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
    http.get('*/api/conta/god-mode', () => HttpResponse.json({ pode: false, ligado: false })),
    http.get('*/api/conta/garagem', () => HttpResponse.json({ vagas: [null], exposto: null })),
    http.get('*/api/conta/carteira', () => HttpResponse.json(carteira)),
    http.get('*/api/conta/diario', () => HttpResponse.json(painel())),
    http.post('*/api/conta/diario/bau', async () => {
      abertos += 1;
      guardar(oficinaDe(carteira.inventario).baus.length - 1);
      return HttpResponse.json({
        abertura: {
          bau: 'guardado',
          garantida: null,
          cartas: [
            {
              tipo: 'peca',
              categoria: 'freios',
              peca: 'ventilados',
              raridade: 'comum',
              resultado: 'nova',
              antes: null,
              cartas: 0,
              fragmentos: 0,
              albumNovo: true,
            },
          ],
        },
        premio: null,
        carteira,
        diario: painel(),
      });
    }),
  );
}

beforeEach(() => {
  localStorage.clear();
  abertos = 0;
});

describe('primeiros passos no jogo', () => {
  it('depois do cadastro, os baús abrem ali mesmo e o próximo passo é correr', async () => {
    guardar(1);
    entrar();
    const { usuario } = renderizar('/boas-vindas');

    expect(await screen.findByRole('heading', { name: 'Você ganhou 1 baú!' })).toBeVisible();
    await usuario.click(screen.getByRole('button', { name: 'Abrir baú' }));
    expect(await screen.findByRole('dialog')).toBeVisible();
    expect(await screen.findByText('Tudo aberto!')).toBeInTheDocument();
    expect(abertos).toBe(1);
    expect(screen.getByRole('link', { name: 'Correr agora', hidden: true })).toHaveAttribute(
      'href',
      '/corrida',
    );
  });

  it('a peça do primeiro baú mostra o +X e o "Equipar"', async () => {
    guardar(1);
    entrar();
    const { usuario } = renderizar('/boas-vindas');

    await usuario.click(await screen.findByRole('button', { name: 'Abrir baú' }));
    const janela = await screen.findByRole('dialog');
    for (let vez = 0; vez < 3 && !within(janela).queryByRole('list'); vez += 1) {
      await usuario.click(within(janela).getByRole('button', { name: /./ }));
    }

    expect(await within(janela).findByRole('button', { name: 'Equipar' })).toBeInTheDocument();
    expect(within(janela).getByText('+1 Nota')).toBeInTheDocument();
  });

  it('a tela Peças de quem começa mostra o Kart da escola, não um carro de teste', async () => {
    guardar(0);
    entrar();
    renderizar('/oficina');

    expect(await screen.findByRole('heading', { name: 'Kart da escola' })).toBeInTheDocument();
    expect(screen.getByText('Seu carro')).toBeInTheDocument();
    expect(screen.queryByText('Carro de teste')).toBeNull();
  });

  it('sem conta, as boas-vindas mandam para o cadastro', async () => {
    const { router } = renderizar('/boas-vindas');

    await expect.poll(() => router.state.location.pathname).toBe('/criar-conta');
  });

  it('a página inicial chama para jogar sem conta', async () => {
    renderizar('/');

    const jogo = await screen.findByRole('region', { name: 'Monte seu carro, corra e abra baús' });
    expect(within(jogo).getByRole('link', { name: 'Jogar agora' })).toHaveAttribute(
      'href',
      '/corrida',
    );
    expect(
      await within(jogo).findByRole('link', { name: 'Criar conta e ganhar 3 baús' }),
    ).toHaveAttribute('href', '/criar-conta');
  });

  it('com conta, a página inicial mostra os prêmios prontos e o nível fica no topo', async () => {
    guardar(1);
    entrar();
    renderizar('/');

    const jogo = await screen.findByRole('region', { name: 'Monte seu carro, corra e abra baús' });
    expect(await within(jogo).findByRole('link', { name: 'Correr' })).toBeVisible();
    expect(await within(jogo).findByRole('link', { name: 'Abrir baús' })).toHaveAttribute(
      'href',
      '/baus',
    );
  });
});
