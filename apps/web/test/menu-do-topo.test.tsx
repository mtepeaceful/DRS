import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';

describe('Menu do topo', () => {
  it('abre cada grupo com as suas páginas e fecha ao trocar de página', async () => {
    const { router, usuario } = renderizar('/glossario');
    const menu = within(await screen.findByRole('navigation', { name: 'Principal' }));

    const aprenda = menu.getByRole('button', { name: 'Aprenda F1' });
    expect(aprenda).toHaveAttribute('aria-expanded', 'false');

    await usuario.click(aprenda);
    expect(aprenda).toHaveAttribute('aria-expanded', 'true');

    const elementoDoPainel = document.getElementById(aprenda.getAttribute('aria-controls') ?? '');
    if (!elementoDoPainel) throw new Error('painel do menu não encontrado');
    const painel = within(elementoDoPainel);
    expect(painel.getByRole('link', { name: /^Glossário/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(painel.getByRole('link', { name: /^O carro por dentro/ })).toHaveAttribute(
      'href',
      '/carro',
    );

    await usuario.click(painel.getByRole('link', { name: /^Circuitos/ }));

    await expect.poll(() => router.state.location.pathname).toBe('/circuitos');
    await expect
      .poll(() => menu.getByRole('button', { name: 'Aprenda F1' }).getAttribute('aria-expanded'))
      .toBe('false');
  });

  it('separa o jogo do dicionário: garagem, corrida e ranking ficam só em Jogar', async () => {
    const { usuario } = renderizar('/glossario');
    const menu = within(await screen.findByRole('navigation', { name: 'Principal' }));

    const aprenda = menu.getByRole('button', { name: 'Aprenda F1' });
    await usuario.click(aprenda);
    const painelDoAprenda = within(
      document.getElementById(aprenda.getAttribute('aria-controls') ?? '') as HTMLElement,
    );
    expect(painelDoAprenda.queryByRole('link', { name: /^Garagem com peças/ })).toBeNull();
    expect(painelDoAprenda.queryByRole('link', { name: /^Corrida/ })).toBeNull();

    const jogar = menu.getByRole('button', { name: 'Jogar' });
    await usuario.click(jogar);
    const painelDoJogo = within(
      document.getElementById(jogar.getAttribute('aria-controls') ?? '') as HTMLElement,
    );
    expect(painelDoJogo.getByRole('link', { name: /^Tudo do jogo/ })).toHaveAttribute(
      'href',
      '/jogar',
    );
    for (const [nome, para] of [
      ['Garagem com peças', '/garagem'],
      ['Meu carro', '/meu-carro'],
      ['Corrida', '/corrida'],
      ['Ranking', '/ranking'],
    ] as const) {
      expect(painelDoJogo.getByRole('link', { name: new RegExp(`^${nome}`) })).toHaveAttribute(
        'href',
        para,
      );
    }
  });

  it('mostra em que parte do site a página fica', async () => {
    renderizar('/glossario');

    const trilha = within(await screen.findByRole('navigation', { name: 'Você está em' }));
    expect(trilha.getByText('Aprenda F1')).toBeInTheDocument();
    expect(trilha.getByText('Glossário')).toHaveAttribute('aria-current', 'page');
  });
});

describe('Busca do site', () => {
  it('acha páginas e termos do glossário pelo nome', async () => {
    const { router, usuario } = renderizar('/');

    await usuario.click(
      await screen.findByRole('button', { name: 'Buscar piloto, equipe, circuito…' }),
    );
    const campo = await screen.findByRole('searchbox', { name: 'O que você procura?' });

    await usuario.type(campo, 'safety');
    const termo = await screen.findByRole('link', { name: 'Safety car' });

    await usuario.click(termo);
    await expect.poll(() => router.state.location.pathname).toBe('/glossario');
  });
});
