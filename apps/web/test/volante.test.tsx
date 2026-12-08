import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PONTOS } from '../src/features/volante/pontos';
import { ANCORAS, ancorasDe } from '../src/features/volante/ancoras';
import { TERMOS } from '../src/features/glossario/termos';
import { renderizar } from './renderizar';

describe('Partes do volante', () => {
  it('tem ids únicos, pontos dentro da caixa do volante e só cita termos do glossário', () => {
    const termos = new Set(TERMOS.map((termo) => termo.id));

    expect(new Set(PONTOS.map((ponto) => ponto.id)).size).toBe(PONTOS.length);
    for (const ponto of PONTOS) {
      for (const valor of ponto.ponto) {
        expect(Math.abs(valor), ponto.id).toBeLessThanOrEqual(1);
      }
      for (const termo of ponto.termos) {
        expect(termos, `${ponto.id} → ${termo}`).toContain(termo);
      }
    }
  });
});

describe('Botões em cada volante', () => {
  it('marca os 13 pontos básicos em todas as equipes, e os extras dentro da caixa do volante', () => {
    for (const modelo of Object.keys(ANCORAS) as (keyof typeof ANCORAS)[]) {
      for (const ponto of PONTOS) {
        const posicoes = ancorasDe(modelo, ponto.id);
        if (!ponto.opcional) {
          expect(posicoes.length, `${modelo} → ${ponto.id}`).toBeGreaterThan(0);
        }
        for (const valor of posicoes.flat()) {
          expect(Math.abs(valor), `${modelo} → ${ponto.id}`).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});

describe('Volante explicado', () => {
  it('explica a parte escolhida e guarda a escolha e a equipe no endereço', async () => {
    const { router, usuario } = renderizar('/volante');

    const lista = await screen.findByRole('list', { name: 'Partes do volante' });
    await usuario.click(within(lista).getByRole('button', { name: /Modo ultrapassagem/ }));

    const explicacao = screen.getByRole('region', { name: 'Explicação' });
    expect(within(explicacao).getByRole('heading', { name: 'Modo ultrapassagem' })).toBeVisible();
    expect(router.state.location.search).toBe('?parte=ultrapassagem');

    const equipes = screen.getByRole('group', { name: 'Volante da equipe' });
    await usuario.click(within(equipes).getByRole('button', { name: 'Ferrari' }));
    expect(router.state.location.search).toBe('?parte=ultrapassagem&equipe=ferrari');
    expect(screen.getByRole('link', { name: /Ponha este volante/ })).toHaveAttribute(
      'href',
      '/garagem?volante=ferrari',
    );
  });

  it('abre direto na parte do endereço e avisa quando não há 3D', async () => {
    renderizar('/volante?parte=engate');

    expect(await screen.findByRole('heading', { name: 'Engate rápido' })).toBeVisible();
    expect(screen.getByText(/não consegue mostrar 3D/)).toBeInTheDocument();
  });
});
