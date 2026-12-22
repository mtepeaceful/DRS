import { CATEGORIAS_DE_RECORDE, type LinhaDeRecordeDTO, type RecordesDTO } from '@drs/contracts';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

type Categorias = RecordesDTO['periodos'][number]['pilotos'];

const linha = (id: string | null, nome: string, valor: number): LinhaDeRecordeDTO => ({
  id,
  nome,
  pais: null,
  valor,
});

const quadro = (linhas: Partial<Categorias>) =>
  ({
    ...Object.fromEntries(CATEGORIAS_DE_RECORDE.map((categoria) => [categoria, []])),
    ...linhas,
  }) as Categorias;

const recordes: RecordesDTO = {
  ate: { ano: 2026, gp: 'Abu Dhabi Grand Prix' },
  periodos: [
    {
      decada: null,
      pilotos: quadro({
        vitorias: [linha('hamilton', 'Lewis Hamilton', 106), linha(null, 'Sem Ficha', 50)],
      }),
      equipes: quadro({ vitorias: [linha('ferrari', 'Ferrari', 250)] }),
      motores: quadro({ vitorias: [linha(null, 'Cosworth', 176)] }),
    },
    {
      decada: 1980,
      pilotos: quadro({ vitorias: [linha('prost', 'Alain Prost', 39)] }),
      equipes: quadro({}),
      motores: quadro({}),
    },
  ],
};

describe('Recordes da F1', () => {
  it('mostra os recordes, liga quem tem ficha e troca de grupo e de década', async () => {
    servidor.use(http.get('*/api/historia/recordes', () => HttpResponse.json(recordes)));
    const { router, usuario } = renderizar('/historia/recordes');

    const vitorias = await screen.findByRole('region', { name: 'Vitórias' });
    expect(within(vitorias).getByRole('link', { name: 'Lewis Hamilton' })).toHaveAttribute(
      'href',
      '/historia/pilotos/hamilton',
    );
    expect(within(vitorias).queryByRole('link', { name: 'Sem Ficha' })).not.toBeInTheDocument();

    await usuario.selectOptions(screen.getByLabelText('Período'), 'Anos 80');
    expect(router.state.location.search).toBe('?decada=1980');
    expect(screen.getByRole('link', { name: 'Alain Prost' })).toBeVisible();

    await usuario.selectOptions(screen.getByLabelText('Período'), 'Toda a história');
    await usuario.click(screen.getByRole('button', { name: 'Motores' }));
    expect(screen.getByText('Cosworth')).toBeVisible();
  });

  it('avisa quando os recordes não carregam', async () => {
    servidor.use(
      http.get('*/api/historia/recordes', () =>
        HttpResponse.json({ codigo: 'X', mensagem: 'Fora do ar.' }, { status: 503 }),
      ),
    );
    renderizar('/historia/recordes');

    expect(await screen.findByText('Não foi possível carregar os recordes')).toBeVisible();
  });
});
