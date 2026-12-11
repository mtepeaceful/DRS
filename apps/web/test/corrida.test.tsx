import {
  carroOficial,
  carroParaCorrida,
  circuitoDaCorrida,
  ESTRATEGIA_PADRAO,
  simularCorrida,
} from '@drs/contracts';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

const carro = {
  versao: 1 as const,
  nome: 'Vermelhinho',
  base: { ano: 2026 as const, equipe: 'ferrari' },
  pecas: {},
  pintura: null,
  volante: null,
};

function guardarNoNavegador() {
  localStorage.setItem('drs:meus-carros', JSON.stringify({ vagas: [carro, null], exposto: 0 }));
}

function corridaPronta() {
  const circuito = circuitoDaCorrida('monza');
  const meu = carroParaCorrida('voce', carro, null, ESTRATEGIA_PADRAO);
  const rival = carroOficial('cadillac', ESTRATEGIA_PADRAO);
  if (!circuito || !meu || !rival) throw new Error('dados de teste');
  return simularCorrida({ semente: 3, circuito, carros: [meu, rival] });
}

beforeEach(() => {
  localStorage.clear();
});

describe('corrida de treino', () => {
  it('sem conta, corre neste navegador e mostra o replay e o resultado', async () => {
    guardarNoNavegador();
    const { usuario } = renderizar('/corrida');

    expect(await screen.findByRole('heading', { name: 'Corrida', level: 1 })).toBeVisible();
    expect(screen.getByRole('radio', { name: /Vermelhinho/ })).toBeChecked();
    expect(screen.getByText(/Sem conta, a corrida roda só neste navegador/)).toBeVisible();

    await usuario.click(screen.getByRole('button', { name: 'Largar' }));
    expect(await screen.findByRole('img', { name: /Mapa de Interlagos/ })).toBeVisible();
    await usuario.click(screen.getByRole('button', { name: 'Pular para o fim' }));

    const manchete = await screen.findByText(/Você venceu!|Não foi desta vez/);
    const resultado = manchete.closest('section') as HTMLElement;
    expect(manchete).toBeVisible();
    expect(within(resultado).queryByText(/CR/)).toBeNull();
  });

  it('sem carro guardado, manda para a garagem', async () => {
    renderizar('/corrida');

    expect(await screen.findByRole('link', { name: /Monte e guarde um na garagem/ })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Largar' })).toBeDisabled();
  });

  it('com conta, a corrida sai do servidor e soma os créditos', async () => {
    localStorage.setItem('drs:conectado', '1');
    let pedido: unknown = null;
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
        HttpResponse.json({ vagas: [carro, null], exposto: 0 }),
      ),
      http.get('*/api/conta/carteira', () =>
        HttpResponse.json({ creditos: 1500, inventario: { pecas: {}, bases: [] }, godMode: false }),
      ),
      http.post('*/api/conta/corridas/treino', async ({ request }) => {
        pedido = await request.json();
        const resultado = corridaPronta();
        return HttpResponse.json({
          id: null,
          tipo: 'treino',
          resultado,
          voce: 0,
          venceu: resultado.ordem[0] === 0,
          creditosGanhos: resultado.ordem[0] === 0 ? 30 : 10,
          creditos: 1500 + (resultado.ordem[0] === 0 ? 30 : 10),
          pontosGanhos: null,
        });
      }),
    );
    const { usuario } = renderizar('/corrida');

    await usuario.selectOptions(await screen.findByLabelText('Pista'), 'monza');
    await usuario.selectOptions(screen.getByLabelText('Adversário'), 'cadillac');
    await usuario.click(screen.getByRole('radio', { name: /Ataque/ }));
    await usuario.click(await screen.findByRole('button', { name: 'Largar' }));
    await usuario.click(await screen.findByRole('button', { name: 'Pular para o fim' }));

    expect(pedido).toEqual({
      vaga: 0,
      circuito: 'monza',
      estrategia: { pneus: 'medio-duro', motor: 'ataque' },
      adversario: 'cadillac',
    });
    const manchete = await screen.findByText(/Você venceu!|Não foi desta vez/);
    const resultado = manchete.closest('section') as HTMLElement;
    expect(within(resultado).getByText(/^\+(30|10) CR$/)).toBeVisible();
  });

  it('valendo pontos pede a conta', async () => {
    guardarNoNavegador();
    const { usuario } = renderizar('/corrida');

    await usuario.click(await screen.findByRole('tab', { name: 'Valendo pontos' }));

    expect(screen.getByText(/Para correr valendo pontos, entre na sua conta/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Achar adversário e largar' })).toBeDisabled();
    expect(screen.queryByLabelText('Adversário')).toBeNull();
  });
});

function conectar() {
  localStorage.setItem('drs:conectado', '1');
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
        pontos: 0,
        inventario: { pecas: {}, bases: [] },
        godMode: false,
      }),
    ),
  );
}

function desafioFeito(venceu = true) {
  const resultado = corridaPronta();
  return {
    id: '00000000-0000-4000-8000-000000000001',
    tipo: 'desafio',
    resultado,
    voce: 0,
    venceu: resultado.ordem[0] === 0,
    creditosGanhos: 20,
    creditos: 1520,
    pontosGanhos: null,
    adversario: 'Mello',
    placar: venceu ? { voce: 3, adversario: 2 } : { voce: 2, adversario: 3 },
  };
}

describe('desafio de amigo', () => {
  it('desafia o perfil do amigo e mostra o placar entre os dois', async () => {
    conectar();
    let pedido: unknown = null;
    servidor.use(
      http.post('*/api/conta/desafios/perfil', async ({ request }) => {
        pedido = await request.json();
        return HttpResponse.json(desafioFeito());
      }),
    );
    const { usuario } = renderizar('/corrida?modo=amigo&contra=Mello');

    expect(await screen.findByRole('tab', { name: 'Contra um amigo' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByLabelText('Apelido do amigo')).toHaveValue('Mello');
    await usuario.click(await screen.findByRole('button', { name: 'Desafiar @Mello' }));
    await usuario.click(await screen.findByRole('button', { name: 'Pular para o fim' }));

    expect(pedido).toEqual({
      vaga: 0,
      circuito: 'interlagos',
      estrategia: ESTRATEGIA_PADRAO,
      apelido: 'Mello',
    });
    expect(await screen.findByText('Placar dos desafios: você 3 × 2 Mello')).toBeVisible();
  });

  it('cria um link de desafio para mandar ao amigo', async () => {
    conectar();
    servidor.use(
      http.post('*/api/conta/desafios', () =>
        HttpResponse.json({
          codigo: 'abc123',
          criador: 'Gabi',
          circuito: 'interlagos',
          carro: { nome: 'Vermelhinho', equipe: 'ferrari', nota: 60 },
          expiraEm: '2026-12-17T12:00:00.000Z',
        }),
      ),
    );
    const { usuario } = renderizar('/corrida?modo=amigo');

    await usuario.click(await screen.findByRole('button', { name: 'Criar link de desafio' }));

    expect(await screen.findByRole('link', { name: /\/desafio\/abc123$/ })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Compartilhar o link' })).toBeVisible();
  });

  it('o amigo abre o link, aceita com o carro dele e vê o placar', async () => {
    conectar();
    let pedido: unknown = null;
    servidor.use(
      http.get('*/api/desafios/abc123', () =>
        HttpResponse.json({
          codigo: 'abc123',
          criador: 'Mello',
          circuito: 'monza',
          carro: { nome: 'Flecha', equipe: 'mercedes', nota: 64 },
          expiraEm: '2026-12-17T12:00:00.000Z',
        }),
      ),
      http.post('*/api/conta/desafios/abc123/aceitar', async ({ request }) => {
        pedido = await request.json();
        return HttpResponse.json(desafioFeito(false));
      }),
    );
    const { usuario } = renderizar('/desafio/abc123');

    expect(
      await screen.findByRole('heading', { name: '@Mello te desafiou', level: 1 }),
    ).toBeVisible();
    expect(
      screen.getByText(/Em Monza, contra o carro "Flecha" \(Mercedes, nota 64\)/),
    ).toBeVisible();
    expect(screen.queryByLabelText('Pista')).toBeNull();

    await usuario.click(await screen.findByRole('button', { name: 'Aceitar e largar' }));
    await usuario.click(await screen.findByRole('button', { name: 'Pular para o fim' }));

    expect(pedido).toEqual({ vaga: 0, estrategia: ESTRATEGIA_PADRAO });
    expect(await screen.findByText('Placar dos desafios: você 2 × 3 Mello')).toBeVisible();
  });

  it('link vencido avisa e manda para as corridas', async () => {
    servidor.use(
      http.get('*/api/desafios/velho', () =>
        HttpResponse.json(
          {
            codigo: 'DESAFIO_EXPIRADO',
            mensagem: 'Esse link de desafio não existe ou já expirou.',
          },
          { status: 404 },
        ),
      ),
    );
    renderizar('/desafio/velho');

    expect(await screen.findByText('Esse desafio não existe ou já expirou')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ir para as corridas' })).toBeVisible();
  });
});
