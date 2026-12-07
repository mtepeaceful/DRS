import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { aplicarDadosIniciais } from '../src/shared/api/dados-iniciais';

const AGORA = Date.UTC(2026, 11, 7);
const DIA = 24 * 60 * 60 * 1000;

function copia(quando: number, respostas: Record<string, unknown>) {
  return { quando, respostas };
}

describe('aplicarDadosIniciais', () => {
  it('preenche as consultas vazias com a data da cópia', () => {
    const cliente = new QueryClient();

    const aplicados = aplicarDadosIniciais(
      cliente,
      copia(AGORA - DIA, { '/calendario': [], '/equipes': [] }),
      AGORA,
    );

    expect(aplicados).toBe(2);
    expect(cliente.getQueryData(['calendario'])).toEqual([]);
    expect(cliente.getQueryState(['calendario'])?.dataUpdatedAt).toBe(AGORA - DIA);
  });

  it('não troca dados que a página já tem', () => {
    const cliente = new QueryClient();
    const daUltimaVisita = [{ id: 'mclaren' }];
    cliente.setQueryData(['equipes'], daUltimaVisita);

    aplicarDadosIniciais(cliente, copia(AGORA, { '/equipes': [] }), AGORA);

    expect(cliente.getQueryData(['equipes'])).toBe(daUltimaVisita);
  });

  it('ignora respostas num formato que o site não entende', () => {
    const cliente = new QueryClient();

    const aplicados = aplicarDadosIniciais(
      cliente,
      copia(AGORA, { '/calendario': { formato: 'antigo' } }),
      AGORA,
    );

    expect(aplicados).toBe(0);
    expect(cliente.getQueryData(['calendario'])).toBeUndefined();
  });

  it('ignora uma cópia velha demais', () => {
    const cliente = new QueryClient();

    expect(
      aplicarDadosIniciais(cliente, copia(AGORA - 31 * DIA, { '/calendario': [] }), AGORA),
    ).toBe(0);
  });

  it('ignora um arquivo que não é a cópia (o index.html do fallback, por exemplo)', () => {
    expect(aplicarDadosIniciais(new QueryClient(), '<!doctype html>', AGORA)).toBe(0);
  });
});
