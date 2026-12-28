import {
  type AberturaDTO,
  atualizarTimers,
  type CarteiraDTO,
  COSMETICO_DO_SENNA,
  HORA,
  type InventarioDTO,
  oficinaVazia,
  painelDiario,
  type RespostaDiariaDTO,
} from '@drs/contracts';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

/** A hora do servidor nos testes: longe da do navegador de propósito. */
const AGORA = Date.UTC(2030, 5, 10, 18);
const CHAVE = 'asa-dianteira:carga';

let carteira: CarteiraDTO;
let abertura: AberturaDTO;
let vagas: unknown[];
let pedidos: { caminho: string; corpo: unknown }[];

const SO_UMA_PECA: AberturaDTO = {
  bau: 'diario',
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
      guardada: null,
    },
  ],
};

function painel() {
  return painelDiario(carteira.inventario, {}, { usuario: 'u1', agora: AGORA });
}

function mudar(inventario: Partial<InventarioDTO>) {
  carteira = { ...carteira, inventario: { ...carteira.inventario, ...inventario } };
}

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
    http.get('*/api/conta/garagem', () => HttpResponse.json({ vagas, exposto: null })),
    http.get('*/api/conta/carteira', () => HttpResponse.json(carteira)),
    http.get('*/api/conta/diario', () => HttpResponse.json(painel())),
    http.post('*/api/conta/diario/:acao', async ({ params, request }) => {
      const acao = String(params.acao);
      pedidos.push({ caminho: acao, corpo: await request.json() });
      const { diario } = atualizarTimers(carteira.inventario, { usuario: 'u1', agora: AGORA });
      const resposta = { abertura: null, premio: null } as Partial<RespostaDiariaDTO>;
      if (acao === 'check-in') {
        carteira = { ...carteira, creditos: carteira.creditos + 60 };
        const checkIn = { dia: 1, ultimo: '2030-06-10', sequencia: 1 };
        mudar({ diario: { ...diario, checkIn } });
        resposta.premio = { tipo: 'creditos', quantos: 60 };
      } else if (acao === 'bau') {
        mudar({ diario: { ...diario, bauGratis: AGORA } });
        resposta.abertura = abertura;
      }
      return HttpResponse.json({ ...resposta, carteira, diario: painel() });
    }),
    http.post('*/api/conta/loja/evoluir', async ({ request }) => {
      pedidos.push({ caminho: 'evoluir', corpo: await request.json() });
      carteira = { ...carteira, creditos: carteira.creditos - 250 };
      mudar({
        pecas: { [CHAVE]: 2 },
        oficina: { ...oficinaVazia(), cartas: { [CHAVE]: 0 } },
      });
      return HttpResponse.json(carteira);
    }),
  );
}

beforeEach(() => {
  localStorage.clear();
  pedidos = [];
  abertura = SO_UMA_PECA;
  vagas = [null, null];
  carteira = {
    creditos: 800,
    pontos: 0,
    godMode: false,
    inventario: { pecas: {}, bases: [], oficina: oficinaVazia() },
  } as CarteiraDTO;
});

describe('peças e baús', () => {
  it('sem conta, mostra as peças e chama para entrar', async () => {
    renderizar('/oficina');

    expect(await screen.findByText('Ganhe 3 baús agora')).toBeVisible();
    expect(screen.getAllByRole('tab').map((aba) => aba.textContent)).toEqual([
      'Asas',
      'Motor',
      'Câmbio',
      'Suspensão',
      'Freios',
      'Pneus',
    ]);
    expect(screen.getByRole('link', { name: 'Entrar para jogar' })).toBeVisible();
  });

  it('resgata o prêmio do dia e mostra o de amanhã', async () => {
    entrar();
    const { usuario } = renderizar('/oficina');

    const premios = await screen.findByRole('region', { name: 'Prêmios de hoje' });
    const calendario = within(premios).getByText('Dia 1 de 7').closest('article') as HTMLElement;
    expect(within(calendario).getByText('Hoje: 60 CR')).toBeVisible();
    await usuario.click(within(calendario).getByRole('button', { name: 'Pegar' }));

    expect(await within(calendario).findByText('Amanhã: 30 ◆')).toBeVisible();
    expect(within(calendario).queryByRole('button')).toBeNull();
    expect(screen.getByText('+60 CR')).toBeInTheDocument();
    expect(pedidos).toEqual([{ caminho: 'check-in', corpo: {} }]);
  });

  it('abre o baú grátis, mostra as cartas e conta o tempo pela hora do servidor', async () => {
    entrar();
    const { usuario } = renderizar('/oficina');

    const cartao = (await screen.findByRole('heading', { name: 'Baú grátis' })).closest(
      'article',
    ) as HTMLElement;
    await usuario.click(within(cartao).getByRole('button', { name: 'Pegar' }));

    const janela = await screen.findByRole('dialog', { name: 'Baú grátis' });
    expect(await within(janela).findByText('PEÇA NOVA!', {}, { timeout: 4000 })).toBeVisible();
    await usuario.click(await within(janela).findByRole('button', { name: 'Continuar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(cartao).getByText(/^(24:00:00|23:59:\d\d)$/)).toBeVisible();
    expect(pedidos).toEqual([{ caminho: 'bau', corpo: { tipo: 'diario' } }]);
  });

  it('o item do baú vem com "Usar agora", e o carro do Senna ganha a tela dele', async () => {
    entrar();
    abertura = {
      bau: 'diario',
      garantida: 'mitica',
      cartas: [
        {
          tipo: 'cosmetico',
          id: 'decalque:raio',
          raridade: 'comum',
          repetida: false,
          fragmentos: 0,
        },
        {
          tipo: 'cosmetico',
          id: COSMETICO_DO_SENNA,
          raridade: 'mitica',
          repetida: false,
          fragmentos: 0,
        },
      ],
    };
    const { usuario } = renderizar('/oficina');

    const cartao = (await screen.findByRole('heading', { name: 'Baú grátis' })).closest(
      'article',
    ) as HTMLElement;
    await usuario.click(within(cartao).getByRole('button', { name: 'Pegar' }));

    const revelacao = await screen.findByRole(
      'region',
      { name: 'Pintura do Senna' },
      { timeout: 4000 },
    );
    expect(within(revelacao).getByRole('link', { name: 'Usar agora' })).toHaveAttribute(
      'href',
      '/personalizar',
    );
    await usuario.click(within(revelacao).getByRole('button', { name: 'Ver as outras cartas' }));

    const janela = screen.getByRole('dialog', { name: 'Baú grátis' });
    expect(within(janela).queryByRole('region', { name: 'Pintura do Senna' })).toBeNull();
    expect(within(janela).getByText('Raio')).toBeVisible();
    expect(within(janela).getAllByRole('link', { name: /^Usar agora/ })).toHaveLength(2);
  });

  it('melhora a peça com as cartas cheias', async () => {
    entrar();
    mudar({ pecas: { [CHAVE]: 1 }, oficina: { ...oficinaVazia(), cartas: { [CHAVE]: 5 } } });
    vagas = [
      {
        versao: 1,
        nome: 'Vermelhinho',
        base: { ano: 2026, equipe: 'ferrari' },
        pecas: { 'asa-dianteira': 'carga' },
        pintura: null,
        volante: null,
      },
      null,
    ];
    const { usuario } = renderizar('/oficina');

    expect(await screen.findByRole('progressbar', { name: '5/5 cartas' })).toBeVisible();
    await usuario.click(screen.getByRole('button', { name: 'Melhorar · 250 CR' }));

    expect(await screen.findByText('550 CR')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Faltam 10 cartas' })).toBeDisabled();
    expect(pedidos).toEqual([
      {
        caminho: 'evoluir',
        corpo: { categoria: 'asa-dianteira', peca: 'carga', comFragmentos: false },
      },
    ]);
  });

  it('as vagas mostram o baú pronto, o que abre e a vaga livre', async () => {
    entrar();
    const { diario } = atualizarTimers(carteira.inventario, { usuario: 'u1', agora: AGORA });
    mudar({
      diario: {
        ...diario,
        vagas: [
          { id: 'a', tipo: 'ouro', ganhoEm: 0, abreEm: AGORA - 1 },
          { id: 'b', tipo: 'comum', ganhoEm: 0, abreEm: AGORA + 2 * HORA },
          null,
          null,
        ],
      },
    });
    const { usuario } = renderizar('/oficina');

    expect(await screen.findByText(/^(02:00:00|01:59:\d\d)$/)).toBeVisible();
    expect(screen.getByRole('button', { name: /Abrir já · 60 CR/ })).toBeEnabled();
    expect(screen.getAllByText('Vaga livre')).toHaveLength(2);
    await usuario.click(screen.getByRole('button', { name: /Abrir!.*Baú de ouro/ }));
    expect(pedidos).toEqual([{ caminho: 'bau', corpo: { tipo: 'vaga', id: 'a' } }]);
  });

  it('a loja do dia vende pelo id da oferta', async () => {
    entrar();
    const { usuario } = renderizar('/oficina');

    await usuario.click(await screen.findByRole('tab', { name: 'Loja do dia' }));
    const [primeira] = painel().ofertas;
    const compras = await screen.findAllByRole('button', { name: /CR: Peça nova/ });
    expect(compras).toHaveLength(4);
    await usuario.click(compras[0] as HTMLElement);

    expect(pedidos).toEqual([{ caminho: 'oferta', corpo: { id: primeira?.id } }]);
  });
});
