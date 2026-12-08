import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { rotas } from '../src/app/rotas';
import { banco } from './servidor';

export function renderizar(endereco: string) {
  banco.reiniciar();

  const router = createMemoryRouter(rotas, { initialEntries: [endereco] });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return { router, usuario: userEvent.setup() };
}
