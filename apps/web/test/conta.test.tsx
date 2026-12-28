import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

const SENHA = 'uma-senha-bem-comprida';

interface Usuario {
  id: string;
  email: string;
  emailVerified: boolean;
  username: string;
  displayUsername: string;
  newsletter: boolean;
  createdAt: string;
}

let conectado: Usuario | null;
let pedidos: { caminho: string; corpo: Record<string, unknown> }[];

function usuario(dados: Partial<Usuario> = {}): Usuario {
  return {
    id: 'u1',
    email: 'mello@exemplo.com',
    emailVerified: false,
    username: 'mello',
    displayUsername: 'Mello',
    newsletter: false,
    createdAt: '2026-12-08T12:00:00.000Z',
    ...dados,
  };
}

beforeEach(() => {
  conectado = null;
  pedidos = [];
  servidor.use(
    http.get('*/api/conta/get-session', () =>
      HttpResponse.json(conectado ? { user: conectado, session: {} } : null),
    ),
    http.post('*/api/conta/*', async ({ request }) => {
      const corpo = (await request.json()) as Record<string, unknown>;
      pedidos.push({ caminho: new URL(request.url).pathname.replace('/api/conta', ''), corpo });
      const rota = new URL(request.url).pathname.replace('/api/conta', '');

      if (rota === '/sign-up/email') {
        if (corpo.username === 'ocupado') {
          return HttpResponse.json(
            { code: 'USERNAME_IS_ALREADY_TAKEN', message: 'taken' },
            { status: 400 },
          );
        }

        conectado = usuario({
          username: String(corpo.username).toLowerCase(),
          displayUsername: String(corpo.username),
          email: String(corpo.email),
          newsletter: Boolean(corpo.newsletter),
        });

        return HttpResponse.json({ token: 't', user: conectado });
      }

      if (rota === '/sign-in/email') {
        if (corpo.password !== SENHA) {
          return HttpResponse.json(
            { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' },
            { status: 401 },
          );
        }

        conectado = usuario();

        return HttpResponse.json({ token: 't', user: conectado });
      }

      if (rota === '/update-user' && conectado) {
        conectado = { ...conectado, ...corpo } as Usuario;
      }

      if (rota === '/sign-out') {
        conectado = null;
      }

      return HttpResponse.json({ status: true });
    }),
  );
});

describe('conta', () => {
  it('mostra o botão de entrar para quem não tem conta, sem chamar a API', async () => {
    renderizar('/glossario');

    const cabecalho = within((await screen.findAllByRole('banner'))[0] as HTMLElement);

    expect(await cabecalho.findByRole('link', { name: 'Entrar' })).toHaveAttribute(
      'href',
      '/entrar',
    );
    expect(pedidos).toEqual([]);
  });

  it('cria a conta, confere a senha pelo olho e mostra o apelido no cabeçalho', async () => {
    const { router, usuario: pessoa } = renderizar('/criar-conta');

    await screen.findByRole('heading', { name: 'Criar conta' });
    await pessoa.type(screen.getByLabelText('Apelido'), 'a b');
    await pessoa.type(screen.getByLabelText('Senha'), 'curta');
    await pessoa.click(screen.getByRole('button', { name: 'Criar conta' }));

    expect(
      await screen.findByText('Use só letras, números e _ (sem espaço nem acento).'),
    ).toBeVisible();
    expect(screen.getByText('A senha precisa de pelo menos 10 caracteres.')).toBeVisible();
    expect(screen.getByText('Preencha este campo.')).toBeVisible();

    const senha = screen.getByLabelText('Senha');
    const olho = screen.getByRole('button', { name: 'Mostrar a senha' });
    expect(senha).toHaveAttribute('type', 'password');
    await pessoa.click(olho);
    expect(senha).toHaveAttribute('type', 'text');
    expect(olho).toHaveAccessibleName('Esconder a senha');
    expect(olho).toHaveAttribute('aria-pressed', 'true');

    await pessoa.clear(screen.getByLabelText('Apelido'));
    await pessoa.type(screen.getByLabelText('Apelido'), 'Mello');
    await pessoa.type(screen.getByLabelText('Email'), 'mello@exemplo.com');
    await pessoa.clear(senha);
    await pessoa.type(senha, SENHA);
    await pessoa.click(screen.getByRole('checkbox', { name: /newsletter/ }));
    await pessoa.click(screen.getByRole('button', { name: 'Criar conta' }));

    await expect.poll(() => router.state.location.pathname).toBe('/boas-vindas');
    await router.navigate('/conta');
    expect(await screen.findByRole('heading', { name: '@Mello' })).toBeInTheDocument();
    expect(screen.getByText(/^Você recebe a newsletter./)).toBeInTheDocument();
    // O apelido no topo abre o menu da conta: o perfil público vem primeiro.
    const topo = within(screen.getAllByRole('banner')[0] as HTMLElement);
    await pessoa.click(topo.getByRole('button', { name: 'Menu da conta de @Mello' }));
    expect(topo.getByRole('link', { name: /Meu perfil/ })).toHaveAttribute(
      'href',
      '/perfil/@Mello',
    );
    expect(topo.getByRole('link', { name: 'Configurações da conta' })).toHaveAttribute(
      'href',
      '/conta',
    );
    expect(pedidos[0]).toEqual({
      caminho: '/sign-up/email',
      corpo: expect.objectContaining({
        username: 'Mello',
        email: 'mello@exemplo.com',
        password: SENHA,
        newsletter: true,
      }),
    });
  });

  it('explica quando o link de confirmação falha', async () => {
    conectado = usuario();
    localStorage.setItem('drs:conectado', '1');
    renderizar('/conta?email=confirmado&error=INVALID_USER');

    expect(
      await screen.findByText(/O link de confirmação não funcionou\. Esse link é de outra conta/),
    ).toBeVisible();
  });

  it('liga e desliga a newsletter na página da conta', async () => {
    conectado = usuario({ newsletter: true });
    localStorage.setItem('drs:conectado', '1');
    const { usuario: pessoa } = renderizar('/conta');

    expect(
      await screen.findByText(
        'Você recebe a newsletter. Ela começa a chegar depois que você confirmar o email.',
      ),
    ).toBeInTheDocument();

    await pessoa.click(screen.getByRole('button', { name: 'Parar de receber' }));

    expect(await screen.findByText('Você não recebe a newsletter.')).toBeInTheDocument();
    expect(pedidos.at(-1)).toEqual({ caminho: '/update-user', corpo: { newsletter: false } });
  });

  it('avisa quando o apelido já tem dono', async () => {
    const { usuario: pessoa } = renderizar('/criar-conta');

    await pessoa.type(await screen.findByLabelText('Apelido'), 'ocupado');
    await pessoa.type(screen.getByLabelText('Email'), 'outro@exemplo.com');
    await pessoa.type(screen.getByLabelText('Senha'), SENHA);
    await pessoa.click(screen.getByRole('button', { name: 'Criar conta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Esse apelido já tem dono. Tente outro.',
    );
  });

  it('recusa apelido com palavrão antes de mandar para o servidor', async () => {
    const { usuario: pessoa } = renderizar('/criar-conta');

    await pessoa.type(await screen.findByLabelText('Apelido'), 'P0rr4_10');
    await pessoa.type(screen.getByLabelText('Email'), 'outro@exemplo.com');
    await pessoa.type(screen.getByLabelText('Senha'), SENHA);
    await pessoa.click(screen.getByRole('button', { name: 'Criar conta' }));

    expect(
      await screen.findByText('Esse apelido não pode ser usado. Escolha outro.'),
    ).toBeVisible();
    expect(pedidos).toEqual([]);
  });

  it('sem destino pedido, quem entra volta para a página inicial', async () => {
    const { router, usuario: pessoa } = renderizar('/entrar');

    await pessoa.type(await screen.findByLabelText('Email'), 'mello@exemplo.com');
    await pessoa.type(screen.getByLabelText('Senha'), SENHA);
    await pessoa.click(screen.getByRole('button', { name: 'Entrar' }));

    await expect.poll(() => router.state.location.pathname).toBe('/');
  });

  it('entra, recusa a senha errada com mensagem que não diz qual campo errou e sai', async () => {
    const { router, usuario: pessoa } = renderizar('/entrar?voltar=%2Fgaragem');

    await pessoa.type(await screen.findByLabelText('Email'), 'mello@exemplo.com');
    await pessoa.type(screen.getByLabelText('Senha'), 'senha-errada-123');
    await pessoa.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Email ou senha incorretos.');

    await pessoa.clear(screen.getByLabelText('Senha'));
    await pessoa.type(screen.getByLabelText('Senha'), SENHA);
    await pessoa.click(screen.getByRole('button', { name: 'Entrar' }));

    await expect.poll(() => router.state.location.pathname).toBe('/garagem');

    await router.navigate('/conta');
    await pessoa.click(await screen.findByRole('button', { name: 'Sair' }));

    await expect.poll(() => router.state.location.pathname).toBe('/');
    expect(
      await within(screen.getAllByRole('banner')[0] as HTMLElement).findByRole('link', {
        name: 'Entrar',
      }),
    ).toBeInTheDocument();
  });

  it('manda quem não entrou da página da conta para a de entrar', async () => {
    const { router } = renderizar('/conta');

    await expect.poll(() => router.state.location.pathname).toBe('/entrar');
    expect(router.state.location.search).toBe('?voltar=%2Fconta');
  });

  it('pede o link de senha nova sem dizer se o email tem conta', async () => {
    const { usuario: pessoa } = renderizar('/esqueci-a-senha');

    await pessoa.type(await screen.findByLabelText('Email'), 'quem@exemplo.com');
    await pessoa.click(screen.getByRole('button', { name: 'Mandar o link' }));

    expect(
      await screen.findByText(/Se esse email tiver uma conta, o link já está a caminho\./),
    ).toBeVisible();
    expect(pedidos).toEqual([
      {
        caminho: '/request-password-reset',
        corpo: { email: 'quem@exemplo.com', redirectTo: '/nova-senha' },
      },
    ]);
  });

  it('troca a senha pelo link', async () => {
    const { usuario: pessoa } = renderizar('/nova-senha?token=abc');

    await pessoa.type(await screen.findByLabelText('Senha nova'), 'outra-senha-comprida');
    await pessoa.click(screen.getByRole('button', { name: 'Salvar a senha nova' }));

    expect(await screen.findByText(/Senha trocada\./)).toBeVisible();
    expect(pedidos.at(-1)).toEqual({
      caminho: '/reset-password',
      corpo: { token: 'abc', newPassword: 'outra-senha-comprida' },
    });
  });

  it('avisa quando o link de senha nova venceu', async () => {
    renderizar('/nova-senha?error=INVALID_TOKEN');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Esse link expirou ou já foi usado.',
    );
    expect(screen.getByRole('link', { name: 'Pedir outro link' })).toHaveAttribute(
      'href',
      '/esqueci-a-senha',
    );
  });
});
