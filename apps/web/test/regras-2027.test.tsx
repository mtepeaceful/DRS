import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';

describe('O que muda em 2027', () => {
  it('compara 2026 com 2027 e leva ao calendário e ao glossário', async () => {
    renderizar('/regras-de-2027');

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      'O que muda em 2027',
    );
    expect(screen.getByRole('row', { name: /Distância da corrida/ })).toHaveTextContent(
      /305 km290 km/,
    );
    expect(screen.getByRole('row', { name: /Troca de posição das asas/ })).toHaveTextContent(
      /até 0,4 saté 0,3 s/,
    );
    expect(screen.getByText(/Rafa Câmara/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Calendário de 2027' })).toHaveAttribute(
      'href',
      '/calendario?ano=2027',
    );
    expect(screen.getByRole('link', { name: 'Super clipping' })).toHaveAttribute(
      'href',
      '/glossario#super-clipping',
    );
  });
});
