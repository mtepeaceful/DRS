import {
  type CarroDoJogo,
  carroPorId,
  carrosDaColecao,
  type CarteiraDTO,
  type FimDaCorridaDTO,
  LIMITE_DE_CARROS,
  montarDaColecao,
  oficinaVazia,
  painelDiario,
  VEICULOS,
  VEICULOS_IDS,
} from '@drs/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ResultadoFinal } from '../src/features/corrida/ResultadoFinal';
import { modeloDoVeiculo } from '../src/features/garagem/modelos';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

const LOTUS = 'carro:senna-lotus-98t';
const KART = 'carro:kart-padrao';
const montado = (id: string) => montarDaColecao(carroPorId(id) as CarroDoJogo);

let carteira: CarteiraDTO;
let garagem: { vagas: unknown[]; exposto: number | null; escalados?: object };
let desfazer: () => void;

/** Finge que o modelo 3D destes veículos já existe. */
function comModelo(...ids: string[]) {
  return trocarModelos(ids, true);
}

function trocarModelos(ids: string[], pronto: boolean) {
  const fichas = VEICULOS as Record<string, (typeof VEICULOS)['f1-2026']>;
  const lista = VEICULOS_IDS as unknown as string[];
  const antes = { fichas: { ...fichas }, lista: [...lista] };
  for (const id of ids) {
    if (!lista.includes(id)) lista.push(id);
    fichas[id] = { ...(fichas[id] ?? VEICULOS['f1-2026']), pronto };
  }
  return () => {
    lista.splice(0, lista.length, ...antes.lista);
    for (const id of ids) {
      if (antes.fichas[id]) fichas[id] = antes.fichas[id];
      else Reflect.deleteProperty(fichas, id);
    }
  };
}

function entrar() {
  localStorage.setItem('drs:conectado', '1');
  servidor.use(
    http.get('*/api/conta/get-session', () =>
      HttpResponse.json({
        user: {
          id: 'u1',
          email: 'mello@exemplo.com',
          emailVerified: true,
          username: 'mello',
          displayUsername: 'Mello',
          newsletter: false,
          createdAt: '2026-12-08T12:00:00.000Z',
        },
        session: {},
      }),
    ),
    http.get('*/api/conta/god-mode', () => HttpResponse.json({ pode: false, ligado: false })),
    http.get('*/api/conta/garagem', () => HttpResponse.json(garagem)),
    http.put('*/api/conta/garagem', async ({ request }) => {
      garagem = (await request.json()) as typeof garagem;
      return HttpResponse.json(garagem);
    }),
    http.get('*/api/conta/carteira', () => HttpResponse.json(carteira)),
    http.get('*/api/conta/diario', () =>
      HttpResponse.json(painelDiario(carteira.inventario, {}, { usuario: 'u1', agora: 0 })),
    ),
  );
}

beforeEach(() => {
  localStorage.clear();
  desfazer = () => undefined;
  garagem = { vagas: [null, null], exposto: null };
  carteira = {
    creditos: 800,
    pontos: 0,
    godMode: false,
    inventario: { pecas: {}, bases: [], oficina: oficinaVazia(), colecao: { [LOTUS]: 1 } },
  } as CarteiraDTO;
});

afterEach(() => desfazer());

it('todo carro da coleção que aparece no jogo tem o modelo 3D no mapa', () => {
  const sem = carrosDaColecao().filter(({ veiculo }) => !modeloDoVeiculo(veiculo));
  expect(sem).toEqual([]);
});

/** O cartão do carro na garagem. */
async function cartao(nome: string) {
  return (await screen.findByText(nome)).closest('li') as HTMLElement;
}

describe('carros da coleção', () => {
  it('o carro do Senna vai para o perfil num toque e diz quando dá para pilotar', async () => {
    desfazer = comModelo('senna-lotus-98t', 'senna-fw16');
    entrar();
    const { usuario } = renderizar('/garagem');

    const lotus = await cartao('Lotus 98T do Senna');
    expect(lotus).toHaveTextContent('Exponha no perfil agora — alcance o Rank F1 para pilotar!');
    expect(await cartao('Williams FW16 do Senna')).toHaveTextContent(
      'Abra baús para ganhar este carro!',
    );

    await usuario.click(within(lotus).getByRole('button', { name: /^Mostrar no perfil/ }));
    expect(await within(await cartao('Lotus 98T do Senna')).findByText('No perfil')).toBeVisible();
    expect(garagem).toMatchObject({ exposto: 0 });
    expect(garagem.vagas[0]).toMatchObject({ carro: LOTUS });
  });

  it('com outro carro no perfil, pergunta antes de trocar', async () => {
    desfazer = comModelo('senna-lotus-98t');
    garagem = { vagas: [montado(KART), null], exposto: 0 };
    entrar();
    const { usuario } = renderizar('/garagem');
    const expor = async () =>
      usuario.click(
        within(await cartao('Lotus 98T do Senna')).getByRole('button', {
          name: /^Mostrar no perfil/,
        }),
      );

    await expor();
    const janela = await screen.findByRole('dialog', {
      name: 'Mostrar Lotus 98T do Senna no seu perfil?',
    });
    await usuario.click(within(janela).getByRole('button', { name: 'Cancelar' }));
    expect(garagem.exposto).toBe(0);
    expect(garagem.vagas[1]).toBeNull();

    await expor();
    await usuario.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Mostrar no perfil' }),
    );
    await waitFor(() => expect(garagem.exposto).toBe(1));
    expect(garagem.vagas[1]).toMatchObject({ carro: LOTUS });
  });

  it('editar um carro ganho abre o editor dele e salva sem mexer no perfil', async () => {
    desfazer = comModelo('senna-lotus-98t');
    garagem = { vagas: [montado(KART), null], exposto: 0 };
    entrar();
    const { usuario } = renderizar('/garagem');

    await usuario.click(await screen.findByRole('link', { name: 'Editar: Lotus 98T do Senna' }));
    expect(await screen.findByRole('heading', { name: 'Lotus 98T do Senna' })).toBeVisible();
    await usuario.click(screen.getByRole('tab', { name: 'Volante e acerto' }));
    expect(screen.getByRole('button', { name: 'Salvar carro' })).toBeEnabled();
    await usuario.click(screen.getByRole('button', { name: 'Salvar carro' }));
    await waitFor(() => expect(garagem.vagas[1]).toMatchObject({ carro: LOTUS }));
    expect(garagem.exposto).toBe(0);
  });

  it('com a garagem cheia, o editor avisa e leva à garagem', async () => {
    desfazer = comModelo('senna-lotus-98t');
    garagem = {
      vagas: Array.from({ length: LIMITE_DE_CARROS }, () => montado(KART)),
      exposto: 0,
    };
    entrar();
    renderizar('/personalizar?carro=senna-lotus-98t');

    expect(
      await screen.findByText('A garagem está cheia. Apague um carro antigo para salvar este.'),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Salvar carro' })).toBeNull();
  });

  it('pintar um F1 de fábrica não toma a vaga do carro da coleção de mesma base', async () => {
    const kart = montado(KART);
    garagem = { vagas: [kart, null], exposto: 0 };
    entrar();
    const { usuario } = renderizar(`/personalizar?equipe=${kart.base.equipe}`);

    await usuario.click(await screen.findByRole('tab', { name: 'Pintura' }));
    await usuario.click(await screen.findByRole('button', { name: '#c4121c' }));
    await usuario.click(screen.getByRole('button', { name: 'Salvar carro' }));
    await waitFor(() => expect(garagem.vagas[1]).toMatchObject({ base: kart.base }));
    expect(garagem.vagas[1]).not.toHaveProperty('carro');
    expect(garagem.vagas[0]).toMatchObject({ carro: KART });
  });

  it('mostra a chance de cada raridade, a garantia do MP4/5 e a sorte dos projetos antigos', async () => {
    desfazer = comModelo('senna-mp4-5', 'senna-fw16', 'historico-rb19');
    carteira.inventario.colecao = { 'projeto:senna-lotus-98t': 4 };
    entrar();
    renderizar('/garagem');

    const chances = await screen.findByRole('list', { name: 'Chance de carro por tentativa' });
    expect(within(chances).getByText('3%')).toBeVisible();
    expect(within(chances).getByText('0,5%')).toBeVisible();
    expect(within(chances).getByText('0,001%')).toBeVisible();
    expect(screen.getByText(/10× mais chance de carro lendário nos próximos 4 baús/)).toBeVisible();
    expect(await cartao('McLaren MP4/5 do Senna')).toHaveTextContent('Garantido em até 300 baús');
  });

  it('sem modelo pronto, o carro não aparece', async () => {
    desfazer = trocarModelos(['senna-lotus-98t'], false);
    entrar();
    renderizar('/garagem');

    expect(await screen.findByRole('list', { name: 'Para ganhar' })).toBeVisible();
    expect(screen.queryByText(/Lotus 98T/)).toBeNull();
  });

  it('o endereço antigo da coleção leva o carro para a garagem', async () => {
    entrar();
    const { router } = renderizar('/colecao?aba=historicos#carro:senna-lotus-98t');

    expect(await screen.findByRole('heading', { level: 1, name: 'Minha garagem' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/garagem');
  });

  it('o carro ganho que já pode correr é escolhido para a liga sem sair do perfil quem está', async () => {
    desfazer = comModelo('senna-lotus-98t');
    carteira = { ...carteira, pontos: 1500 };
    garagem = { vagas: [montado(KART), null], exposto: 0 };
    entrar();
    const { usuario } = renderizar('/garagem');

    const lotus = await cartao('Lotus 98T do Senna');
    await usuario.click(within(lotus).getByRole('button', { name: /^Correr com este/ }));
    expect(
      await within(await cartao('Lotus 98T do Senna')).findByText(/Corre por você · F1/),
    ).toBeVisible();
    expect(garagem).toMatchObject({ exposto: 0, escalados: { F1: 1 } });
    expect(garagem.vagas[1]).toMatchObject({ carro: LOTUS });
  });

  it('repetidos de antes ficam em Carros antigos, até escolher qual vale', async () => {
    garagem = { vagas: [montado(KART), { ...montado(KART), nome: 'Kart 2' }], exposto: 0 };
    entrar();
    const { usuario } = renderizar('/garagem');

    const antigos = await screen.findByRole('list', { name: 'Carros antigos' });
    expect(within(antigos).getByText('Kart 2')).toBeVisible();
    await usuario.click(within(antigos).getByRole('button', { name: 'Usar este: Kart 2' }));
    await waitFor(() => expect(garagem.vagas[0]).toMatchObject({ antigo: true }));
    expect(garagem.vagas[1]).not.toHaveProperty('antigo');
    expect(garagem.exposto).toBe(1);

    const velho = montado(KART).nome;
    await usuario.click(
      within(screen.getByRole('list', { name: 'Carros antigos' })).getByRole('button', {
        name: `Apagar: ${velho}`,
      }),
    );
    await usuario.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Apagar carro' }),
    );
    await waitFor(() => expect(garagem.vagas[0]).toBeNull());
    expect(screen.queryByRole('list', { name: 'Carros antigos' })).toBeNull();
  });

  it('subiu de liga só com o kart: corre com o F1 da escola', async () => {
    carteira = { ...carteira, pontos: 300 };
    garagem = { vagas: [null, null], exposto: null };
    entrar();
    renderizar('/corrida');

    expect(await screen.findByText(/Você corre com o F1 da escola, é grátis/)).toBeVisible();
    expect(screen.getByRole('button', { name: /Largar/ })).toBeEnabled();
  });

  it('só com um carro que ainda não pode pilotar, corre com o Kart da escola', async () => {
    desfazer = comModelo('senna-lotus-98t');
    garagem = { vagas: [montado(LOTUS), null], exposto: 0 };
    entrar();
    renderizar('/corrida');

    expect(await screen.findByText(/Você corre com o Kart da escola, é grátis/)).toBeVisible();
    expect(screen.getByRole('button', { name: /Largar/ })).toBeEnabled();
  });

  it('na corrida, o carro bloqueado escolhido avisa e não larga', async () => {
    desfazer = comModelo('senna-lotus-98t');
    garagem = { vagas: [montado(LOTUS), null], exposto: 0 };
    entrar();
    renderizar('/corrida?vaga=0');

    expect(
      await screen.findByText('Exponha no perfil agora — alcance o Rank F1 para pilotar!'),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: /Largar/ })).toBeDisabled();
  });
});

describe('fim da corrida', () => {
  const fim: FimDaCorridaDTO = {
    id: null,
    tipo: 'ranking',
    posicao: 3,
    total: 23,
    venceu: true,
    creditosGanhos: 100,
    creditos: 900,
    pontosGanhos: 15,
    adversario: null,
    placar: null,
  };

  function mostrar(mudanca: Partial<FimDaCorridaDTO>) {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <ResultadoFinal fim={{ ...fim, ...mudanca }} comPremio />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    return userEvent.setup();
  }

  it('contra o computador, diz o nome do piloto e que vale metade', () => {
    mostrar({ piloto: 'Lando Norris' });

    expect(screen.getByText('Você chegou na frente de Lando Norris!')).toBeVisible();
    expect(screen.getByText(/vale metade dos pontos/)).toBeVisible();
  });

  it('subiu de liga: carro novo e baú de ouro na mesma tela', async () => {
    const usuario = mostrar({
      subiuDeLiga: {
        liga: 'F4',
        carro: 'carro:f4-padrao',
        abertura: {
          bau: 'ouro',
          garantida: null,
          cartas: [
            {
              tipo: 'carro',
              id: LOTUS,
              raridade: 'lendaria',
            },
          ],
        },
      },
    });

    expect(screen.getByText('Você subiu para a F4!')).toBeVisible();
    await usuario.click(screen.getByRole('button', { name: 'Abrir baú de ouro' }));
    expect(await screen.findByText('CARRO NOVO!', {}, { timeout: 4000 })).toBeVisible();
    expect(screen.getByText('Lotus 98T do Senna')).toBeVisible();
    await usuario.click(await screen.findByRole('button', { name: 'Continuar' }));
    expect(screen.getByText(/Baú de ouro aberto/)).toBeVisible();
  });
});
