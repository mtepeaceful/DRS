import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Garagem } from '../src/features/garagem/cena';
import { EtiquetasDasPecas, ListaDasPecas } from '../src/features/montagem/VistaExplodida';

describe('Vista explodida', () => {
  it('cada peça da lista leva à aba em que ela se troca', async () => {
    const usuario = userEvent.setup();
    const aoEscolher = vi.fn();
    render(<ListaDasPecas aoEscolher={aoEscolher} />);

    const grupo = screen.getByRole('group', { name: 'Peças soltas' });
    await usuario.click(screen.getByRole('button', { name: 'Asa traseira' }));
    expect(aoEscolher).toHaveBeenLastCalledWith('aerodinamica');
    await usuario.click(screen.getByRole('button', { name: 'Rodas e pneus' }));
    expect(aoEscolher).toHaveBeenLastCalledWith('mecanica');
    await usuario.click(screen.getByRole('button', { name: 'Volante' }));
    expect(aoEscolher).toHaveBeenLastCalledWith('pintura');
    expect(grupo).toBeInTheDocument();
  });

  it('as etiquetas seguem as peças na tela e somem quando a peça sai de vista', () => {
    const ondeEsta = vi.fn((peca: string) =>
      peca === 'volante' ? { x: 0, y: 0, visivel: false } : { x: 120, y: 80, visivel: true },
    );
    render(<EtiquetasDasPecas garagem={{ ondeEsta } as unknown as Garagem} aoEscolher={vi.fn()} />);

    const asa = screen.getByText('Asa dianteira').closest('button');
    expect(asa).toHaveStyle({ transform: 'translate(120px, 80px)', visibility: 'visible' });
    expect(screen.getByText('Volante').closest('button')).toHaveStyle({ visibility: 'hidden' });
  });
});
