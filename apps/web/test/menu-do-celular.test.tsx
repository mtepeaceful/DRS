import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { campoDeVisao } from '../src/features/garagem/cena';
import { renderizar } from './renderizar';

describe('Menu do celular', () => {
  it('reúne todas as páginas, com a garagem e o carro em destaque, e fecha ao navegar', async () => {
    const { router, usuario } = renderizar('/glossario');

    const botao = await screen.findByRole('button', { name: 'Menu' });
    expect(botao).toHaveAttribute('aria-expanded', 'false');

    await usuario.click(botao);
    const painel = within(screen.getByRole('navigation', { name: 'Todas as páginas' }));

    for (const nome of ['Início', 'Calendário', 'Pilotos', 'Equipes', 'História']) {
      expect(painel.getByRole('link', { name: nome })).toBeInTheDocument();
    }
    expect(painel.getByRole('link', { name: 'Garagem com peças' })).toHaveAttribute(
      'href',
      '/garagem',
    );
    expect(painel.getByRole('link', { name: 'O carro por dentro' })).toHaveAttribute(
      'href',
      '/carro',
    );
    expect(painel.getByRole('link', { name: 'Glossário' })).toHaveAttribute('aria-current', 'page');
    expect(painel.getByRole('link', { name: 'Área do administrador' })).toHaveAttribute(
      'href',
      '/entrar',
    );

    await usuario.click(painel.getByRole('link', { name: 'História' }));

    await expect.poll(() => router.state.location.pathname).toBe('/historia');
    // O menu fecha quando a página nova termina de carregar.
    await expect
      .poll(() => screen.queryByRole('navigation', { name: 'Todas as páginas' }))
      .toBeNull();
  });
});

describe('Campo de visão do 3D', () => {
  it('fica igual no palco largo e abre no palco estreito do celular', () => {
    expect(campoDeVisao(2)).toBe(35);
    expect(campoDeVisao(1.6)).toBe(35);
    expect(campoDeVisao(1.2)).toBeGreaterThan(35);
    expect(campoDeVisao(0.8)).toBeGreaterThan(campoDeVisao(1.2));
  });
});
