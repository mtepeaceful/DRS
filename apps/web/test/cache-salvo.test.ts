import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { guardarDados, restaurarDados } from '../src/shared/api/cache-salvo';

const CHAVE = `drs:dados:${__VERSAO_DO_SITE__}`;

afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
});

describe('dados guardados no navegador', () => {
  it('guarda as consultas que deram certo e as devolve na próxima visita', async () => {
    vi.useFakeTimers();
    const antes = new QueryClient();
    const parar = guardarDados(antes);
    await antes.fetchQuery({ queryKey: ['calendario'], queryFn: () => ['Bahrein'] });
    // Os carros da conta sempre vêm do servidor: o velho esconderia o que acabou de chegar.
    await antes.fetchQuery({ queryKey: ['conta', 'garagem'], queryFn: () => [] });
    await antes
      .fetchQuery({
        queryKey: ['painel'],
        queryFn: () => Promise.reject(new Error('fora do ar')),
        retry: false,
      })
      .catch(() => undefined);
    vi.advanceTimersByTime(2500);
    parar();

    const depois = new QueryClient();
    restaurarDados(depois);

    expect(depois.getQueryData(['calendario'])).toEqual(['Bahrein']);
    expect(depois.getQueryData(['conta', 'garagem'])).toBeUndefined();
    expect(depois.getQueryData(['painel'])).toBeUndefined();
  });

  it('descarta dados com mais de 7 dias', () => {
    localStorage.setItem(
      CHAVE,
      JSON.stringify({
        quando: Date.now() - 8 * 24 * 60 * 60 * 1000,
        estado: { queries: [], mutations: [] },
      }),
    );

    restaurarDados(new QueryClient());

    expect(localStorage.getItem(CHAVE)).toBeNull();
  });

  it('apaga os dados de outra versão do site', () => {
    localStorage.setItem('drs:dados:versao-antiga', '{}');

    restaurarDados(new QueryClient());

    expect(localStorage.getItem('drs:dados:versao-antiga')).toBeNull();
  });
});
