import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Garagem } from '../src/features/garagem/cena';
import { ModoFoto } from '../src/features/montagem/ModoFoto';

function palcoDeMentira(foto: HTMLCanvasElement | null = null) {
  return {
    vista: vi.fn(),
    fundo: vi.fn(),
    fotografar: vi.fn(() => foto),
  } as unknown as Garagem & {
    vista: ReturnType<typeof vi.fn>;
    fundo: ReturnType<typeof vi.fn>;
    fotografar: ReturnType<typeof vi.fn>;
  };
}

describe('Modo foto', () => {
  it('abre no ângulo 3/4 e troca de ângulo e de fundo', async () => {
    const usuario = userEvent.setup();
    const palco = palcoDeMentira();
    const aoMudarFundo = vi.fn();

    render(
      <ModoFoto
        garagem={palco}
        legenda="DRS · Audi · Piso Paulista"
        fundo="estudio"
        aoMudarFundo={aoMudarFundo}
        aoSair={vi.fn()}
      />,
    );

    expect(palco.vista).toHaveBeenCalledWith('tres-quartos');
    expect(palco.fundo).toHaveBeenCalledWith('estudio');

    await usuario.click(screen.getByRole('button', { name: 'Lado' }));
    expect(palco.vista).toHaveBeenLastCalledWith('lado');
    expect(screen.getByRole('button', { name: 'Lado' })).toHaveAttribute('aria-pressed', 'true');

    await usuario.click(screen.getByRole('button', { name: 'Sem fundo' }));
    expect(aoMudarFundo).toHaveBeenCalledWith('transparente');
  });

  it('avisa quando o carro ainda não chegou e sai com Esc', async () => {
    const usuario = userEvent.setup();
    const aoSair = vi.fn();

    render(
      <ModoFoto
        garagem={palcoDeMentira(null)}
        legenda="DRS · Audi · Pintura oficial"
        fundo="estudio"
        aoMudarFundo={vi.fn()}
        aoSair={aoSair}
      />,
    );

    await usuario.click(screen.getByRole('button', { name: 'Baixar foto' }));
    expect(screen.getByRole('status')).toHaveTextContent(/Não deu para tirar a foto/);

    await usuario.keyboard('{Escape}');
    expect(aoSair).toHaveBeenCalled();
  });
});
