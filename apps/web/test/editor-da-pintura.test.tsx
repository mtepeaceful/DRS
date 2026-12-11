import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';

describe('Editor da sua pintura', () => {
  beforeEach(() => localStorage.clear());

  it('começa nas cores da equipe e cada escolha vai para o link', async () => {
    const { usuario, router } = renderizar('/garagem?equipe=mclaren');

    await usuario.click(await screen.findByRole('tab', { name: /Pintura/ }));
    await usuario.click(screen.getByRole('radio', { name: /Sua pintura/ }));

    const pintura = () => new URLSearchParams(router.state.location.search).get('pintura');
    expect(pintura()).toMatch(/^sua\.ff8000\.111114\./);

    await usuario.click(screen.getByRole('button', { name: 'Listras' }));
    expect(pintura()).toMatch(/\.li\.ffffff$/);

    await usuario.click(screen.getByRole('button', { name: 'Fosco' }));
    expect(pintura()).toMatch(/\.f\.li\./);

    await usuario.click(screen.getByRole('checkbox', { name: 'Manter os logos originais' }));
    expect(pintura()).toMatch(/\.ffffff\.f\.li\./);
    expect(screen.getByLabelText('Cor dos logos')).toBeInTheDocument();
  });

  it('vale em outra equipe e volta à última pintura montada', async () => {
    const { usuario, router } = renderizar(
      '/garagem?equipe=haas&pintura=sua.7b2cbf.ffd60a.00b4d8.x.m.es.ffffff',
    );

    await usuario.click(await screen.findByRole('tab', { name: /Pintura/ }));
    expect(screen.getByRole('radio', { name: /Sua pintura/ })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Estrelas' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await usuario.click(screen.getByRole('radio', { name: /Oficial/ }));
    expect(new URLSearchParams(router.state.location.search).get('pintura')).toBeNull();
  });

  it('a Cadillac não tem a cor dos detalhes', async () => {
    const { usuario } = renderizar(
      '/garagem?equipe=cadillac&pintura=sua.7b2cbf.ffd60a.00b4d8.x.p.x.ffffff',
    );

    await usuario.click(await screen.findByRole('tab', { name: /Pintura/ }));
    expect(screen.getAllByLabelText('Principal').length).toBeGreaterThan(0);
    expect(screen.queryByLabelText('Detalhes')).not.toBeInTheDocument();
  });
});
