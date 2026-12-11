import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Garagem } from '../src/features/garagem/cena';
import { equipePorId } from '../src/features/montagem/catalogo';
import { CompararPinturas } from '../src/features/montagem/CompararPinturas';
import { outrasPinturas } from '../src/features/montagem/pintura-do-carro';

function audi() {
  const equipe = equipePorId('audi');
  if (!equipe) throw new Error('audi');
  return equipe;
}

function palcoDeMentira() {
  return { vista: vi.fn(), comparar: vi.fn(), cortar: vi.fn() } as unknown as Garagem & {
    vista: ReturnType<typeof vi.fn>;
    comparar: ReturnType<typeof vi.fn>;
    cortar: ReturnType<typeof vi.fn>;
  };
}

describe('Comparar pinturas', () => {
  it('oferece a oficial e as outras especiais do mesmo carro, sem a escolhida', () => {
    const outras = outrasPinturas(audi(), 'audi-sao-paulo-2026');
    expect(outras[0]).toBeNull();
    expect(outras).not.toContain('audi-sao-paulo-2026');
    expect(outras.length).toBeGreaterThan(1);
    expect(outrasPinturas(audi(), null)).toContain('audi-sao-paulo-2026');
  });

  it('põe o carro de lado, compara e move a linha', async () => {
    const usuario = userEvent.setup();
    const palco = palcoDeMentira();
    const aoFechar = vi.fn();
    const { unmount } = render(
      <CompararPinturas
        equipe={audi()}
        tinta="audi-sao-paulo-2026"
        garagem={palco}
        aoFechar={aoFechar}
      />,
    );

    expect(palco.vista).toHaveBeenCalledWith('lado');
    expect(palco.comparar).toHaveBeenLastCalledWith({ tinta: null });
    expect(palco.cortar).toHaveBeenLastCalledWith(0.5);

    fireEvent.change(screen.getByRole('slider', { name: 'Posição da linha' }), {
      target: { value: '20' },
    });
    expect(palco.cortar).toHaveBeenLastCalledWith(0.2);

    await usuario.selectOptions(screen.getByLabelText('Comparar com'), 'audi-singapura-2026');
    expect(palco.comparar).toHaveBeenLastCalledWith({ tinta: 'audi-singapura-2026' });

    await usuario.click(screen.getByRole('button', { name: 'Parar de comparar' }));
    expect(aoFechar).toHaveBeenCalled();

    unmount();
    expect(palco.comparar).toHaveBeenLastCalledWith();
  });
});
