import { screen } from '@testing-library/react';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

async function zonaDrs() {
  const cabecalho = await screen.findByRole('banner');
  const zona = cabecalho.querySelector(':scope > span[aria-hidden="true"]');
  if (!zona) throw new Error('Linha do Modo DRS não encontrada');
  return zona;
}

describe('Modo DRS', () => {
  it('acende a linha do topo enquanto a asa está aberta e apaga quando os dados chegam', async () => {
    // Segura os pilotos até ver a linha acesa: sem isso, num CI rápido (ou
    // lento no render) os dados chegam antes da 1ª olhada e o teste falha.
    let liberar = () => {};
    const segurando = new Promise<void>((resolver) => {
      liberar = resolver;
    });
    servidor.use(
      http.get('*/api/pilotos', async () => {
        await segurando;
        return undefined;
      }),
    );
    renderizar('/pilotos');

    await expect.poll(async () => (await zonaDrs()).hasAttribute('data-aberta')).toBe(true);
    liberar();

    await screen.findByRole('heading', { level: 1 });
    await expect.poll(async () => (await zonaDrs()).hasAttribute('data-aberta')).toBe(false);
  });

  it('fica fora da árvore de acessibilidade', async () => {
    renderizar('/');
    expect(await zonaDrs()).toHaveAttribute('aria-hidden', 'true');
  });
});
