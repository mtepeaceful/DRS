import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  CAMINHO,
  type Cena,
  CENAS,
  FLUXOS,
  TIPOS_DE_DADO,
} from '../src/features/caminho-dos-dados/pontos';
import { TERMOS } from '../src/features/glossario/termos';
import { TERMOS_EN } from '../src/features/glossario/termos.en';
import { renderizar } from './renderizar';

describe('Pontos do caminho dos dados', () => {
  it('tem ids únicos, fonte em toda parada e só cita termos do glossário', () => {
    const termos = new Set(TERMOS.map((termo) => termo.id));

    expect(new Set(CAMINHO.map((ponto) => ponto.id)).size).toBe(CAMINHO.length);
    for (const ponto of CAMINHO) {
      expect(ponto.fontes.length, ponto.id).toBeGreaterThan(0);
      for (const termo of ponto.termos) {
        expect(termos, `${ponto.id} → ${termo}`).toContain(termo);
      }
    }
  });

  it('segue a ordem das cenas e só liga pontos da mesma cena', () => {
    const cenas = CAMINHO.map((ponto) => CENAS.indexOf(ponto.cena));
    expect(cenas).toEqual(cenas.toSorted((a, b) => a - b));

    for (const cena of Object.keys(FLUXOS) as Cena[]) {
      const ids = new Set(['pista', ...CAMINHO.filter((p) => p.cena === cena).map((p) => p.id)]);
      for (const { de, para } of FLUXOS[cena]) {
        expect(ids).toContain(de);
        expect(ids).toContain(para);
      }
    }
  });

  it('todo tipo de dado aparece em alguma parada', () => {
    for (const tipo of TIPOS_DE_DADO) {
      expect(
        CAMINHO.some((ponto) => ponto.tipos.includes(tipo)),
        tipo,
      ).toBe(true);
    }
  });

  it('todo termo do glossário tem versão em inglês', () => {
    for (const termo of TERMOS) {
      expect(TERMOS_EN[termo.id], termo.id).toBeDefined();
    }
  });
});

describe('Caminho dos dados', () => {
  it('troca das peças para o caminho e avança parada por parada', async () => {
    const { router, usuario } = renderizar('/carro');
    await usuario.click(await screen.findByRole('link', { name: 'Caminho dos dados' }));

    const explicacao = screen.getByRole('region', { name: 'Explicação da parada' });
    expect(within(explicacao).getByRole('heading', { name: 'Sensores' })).toBeVisible();
    expect(within(explicacao).getByRole('button', { name: /Anterior/ })).toBeDisabled();

    await usuario.click(within(explicacao).getByRole('button', { name: /Próxima/ }));
    expect(within(explicacao).getByRole('heading', { name: 'Sensores dos pneus' })).toBeVisible();
    expect(router.state.location.search).toBe('?ver=dados&parada=pneus');
  });

  it('passa do carro para o circuito, e o tour acaba na tela', async () => {
    const { usuario } = renderizar('/carro?ver=dados&parada=radio');
    await usuario.click(await screen.findByRole('button', { name: /Próxima/ }));

    expect(screen.getByRole('heading', { name: 'Laços de cronometragem' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'No circuito' })).toHaveAttribute(
      'aria-current',
      'step',
    );

    await usuario.click(screen.getByRole('button', { name: 'Fora da pista' }));
    const lista = screen.getByRole('list', { name: 'Paradas desta parte' });
    await usuario.click(within(lista).getByRole('button', { name: /A sua tela/ }));
    expect(screen.getByRole('button', { name: /Próxima/ })).toBeDisabled();
  });

  it('o filtro encurta o tour e leva à primeira parada daquele dado', async () => {
    const { router, usuario } = renderizar('/carro?ver=dados');
    await usuario.click(await screen.findByRole('button', { name: 'Cronometragem' }));

    expect(router.state.location.search).toBe('?ver=dados&parada=transponders&dado=cronometragem');
    const total = CAMINHO.filter((ponto) => ponto.tipos.includes('cronometragem')).length;
    expect(screen.getByText(`Parada 1 de ${total}`)).toBeVisible();

    await usuario.click(screen.getByRole('button', { name: /Próxima/ }));
    expect(screen.getByRole('heading', { name: 'Laços de cronometragem' })).toBeVisible();
  });
});
