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
