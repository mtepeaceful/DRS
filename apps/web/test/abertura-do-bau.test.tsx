import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AberturaDoBau } from '../src/features/oficina/AberturaDoBau';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('baú que demora oferece fechar e ver de novo, sem abrir outra vez', () => {
  const aoFechar = vi.fn();
  const aoConferir = vi.fn();
  const aoAbrirOutro = vi.fn();
  render(
    <MemoryRouter>
      <AberturaDoBau
        bau="diario"
        abertura={null}
        modelo="fw48"
        restantes={0}
        aoAbrirOutro={aoAbrirOutro}
        aoFechar={aoFechar}
        aoConferir={aoConferir}
      />
    </MemoryRouter>,
  );

  act(() => vi.advanceTimersByTime(14_000));
  expect(screen.queryByRole('button', { name: 'Ver de novo' })).toBeNull();
  act(() => vi.advanceTimersByTime(2_000));
  expect(screen.getByRole('alert')).toHaveTextContent('Está demorando mais que o normal.');

  screen.getByRole('button', { name: 'Ver de novo' }).click();
  screen.getByRole('button', { name: 'Fechar' }).click();
  expect(aoConferir).toHaveBeenCalledOnce();
  expect(aoFechar).toHaveBeenCalledOnce();
  expect(aoAbrirOutro).not.toHaveBeenCalled();
});
