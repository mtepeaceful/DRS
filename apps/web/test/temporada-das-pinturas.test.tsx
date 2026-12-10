import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TINTAS } from '../src/features/garagem/tintas';
import { CORRIDAS_2026 } from '../src/features/pinturas/corridas-2026';
import { renderizar } from './renderizar';

describe('Temporada das pinturas', () => {
  it('toda pintura especial cai numa corrida de 2026', () => {
    const datas = new Set(CORRIDAS_2026.map((corrida) => corrida.data));

    for (const tinta of TINTAS) {
      expect(datas, tinta.id).toContain(tinta.data);
    }
  });

  it('lista as 23 corridas e leva cada pintura à garagem', async () => {
    renderizar('/pinturas');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'A temporada das pinturas' }),
    ).toBeInTheDocument();
    const lista = screen.getByRole('main').querySelector('ol');
    expect(within(lista as HTMLElement).getAllByRole('listitem')).toHaveLength(
      CORRIDAS_2026.length,
    );

    const saoPaulo = screen.getByRole('heading', { name: /GP de São Paulo/ }).closest('li');
    expect(saoPaulo).not.toBeNull();
    expect(
      within(saoPaulo as HTMLElement).getByRole('link', { name: /Piso Paulista/ }),
    ).toHaveAttribute('href', '/garagem?equipe=audi&pintura=audi-sao-paulo-2026');

    const australia = screen.getByRole('heading', { name: /GP da Austrália/ }).closest('li');
    expect(within(australia as HTMLElement).getByText('Sem pintura especial')).toBeInTheDocument();
  });

  it('filtra pela equipe e esconde as corridas sem especial', async () => {
    const { usuario } = renderizar('/pinturas');

    await usuario.click(await screen.findByRole('button', { name: 'Williams' }));

    const links = screen.getAllByRole('link', { name: /no carro 3D/ });
    expect(links.length).toBe(TINTAS.filter((tinta) => tinta.equipe === 'williams').length);
    expect(screen.queryByText('Sem pintura especial')).not.toBeInTheDocument();
  });

  it('a aba Pintura da garagem leva à temporada', async () => {
    const { usuario } = renderizar('/garagem?equipe=audi');

    await usuario.click(await screen.findByRole('tab', { name: /Pintura/ }));
    expect(screen.getByRole('link', { name: /temporada das pinturas/ })).toHaveAttribute(
      'href',
      '/pinturas',
    );
  });
});
