import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  atributos,
  CATEGORIAS,
  deParametros,
  disponibilidade,
  equipePorId,
  EQUIPES,
  GRUPOS,
  montagemPadrao,
  montagemValida,
  orcamento,
  paraParametros,
  TETO_DE_GASTOS,
} from '../src/features/montagem/catalogo';
import { CATEGORIAS_EN, PECAS_EN } from '../src/features/montagem/catalogo.en';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

function equipe(id: string) {
  const encontrada = equipePorId(id);

  if (!encontrada) {
    throw new Error(id);
  }

  return encontrada;
}

describe('Catálogo da garagem', () => {
  it('tem ids únicos e a primeira peça de cada categoria é gratuita e de nível 1', () => {
    expect(new Set(EQUIPES.map((item) => item.id)).size).toBe(EQUIPES.length);

    for (const categoria of CATEGORIAS) {
      expect(new Set(categoria.pecas.map((peca) => peca.id)).size).toBe(categoria.pecas.length);
      expect(categoria.pecas[0]).toMatchObject({ nivel: 1, custo: 0 });
    }
  });

  it('a montagem padrão cabe no teto de qualquer equipe', () => {
    expect(orcamento(montagemPadrao())).toEqual({
      teto: TETO_DE_GASTOS,
      gasto: 0,
      sobra: TETO_DE_GASTOS,
    });
  });

  it('bloqueia peça acima da tecnologia da equipe', () => {
    const asa = CATEGORIAS[0]?.pecas.find((peca) => peca.id === 'evolucao');

    expect(asa).toBeDefined();
    if (!asa) return;

    expect(disponibilidade(equipe('cadillac'), montagemPadrao(), 'asa-dianteira', asa)).toEqual({
      liberada: false,
      motivo: 'Fora da tecnologia da Cadillac (pede nível 3).',
    });
    expect(disponibilidade(equipe('ferrari'), montagemPadrao(), 'asa-dianteira', asa)).toEqual({
      liberada: true,
    });
  });

  it('só libera a atualização de fábrica para quem faz o próprio motor', () => {
    const motor = CATEGORIAS.find((item) => item.id === 'motor')?.pecas.find(
      (peca) => peca.id === 'evolucao',
    );

    if (!motor) throw new Error('motor');

    expect(disponibilidade(equipe('mclaren'), montagemPadrao(), 'motor', motor)).toEqual({
      liberada: false,
      motivo: 'Só para quem fabrica o motor. A McLaren usa motor Mercedes.',
    });
    expect(disponibilidade(equipe('mercedes'), montagemPadrao(), 'motor', motor).liberada).toBe(
      true,
    );
  });

  it('não deixa estourar o teto', () => {
    const ferrari = equipe('ferrari');
    const cheia = {
      ...montagemPadrao(),
      'asa-dianteira': 'evolucao',
      'asa-traseira': 'evolucao',
      assoalho: 'borda',
    };
    const freios = CATEGORIAS.find((item) => item.id === 'freios')?.pecas.find(
      (peca) => peca.id === 'pincas',
    );

    if (!freios) throw new Error('freios');

    expect(orcamento(cheia).sobra).toBe(0);
    expect(disponibilidade(ferrari, cheia, 'freios', freios)).toEqual({
      liberada: false,
      motivo: 'Estoura o teto de gastos em US$ 3 mi.',
    });
  });

  it('links antigos da suspensão e do mapa de energia continuam valendo', () => {
    const lida = deParametros(new URLSearchParams('equipe=ferrari&suspensao=pull-rod&motor=mapa'));

    expect(lida?.montagem['suspensao-traseira']).toBe('pull-rod');
    expect(lida?.montagem.ecu).toBe('agressivo');
    expect(lida?.montagem.motor).toBe('padrao');
  });

  it('as peças mudam os números do carro', () => {
    const ferrari = equipe('ferrari');
    const padrao = atributos(ferrari, montagemPadrao());
    const rapida = atributos(ferrari, { ...montagemPadrao(), 'asa-traseira': 'arrasto' });

    expect(rapida.reta - padrao.reta).toBe(7);
    expect(rapida.curva - padrao.curva).toBe(-5);
  });

  it('cada categoria está em uma aba, e nenhuma fica de fora', () => {
    const nasAbas = GRUPOS.flatMap((grupo) => grupo.categorias);

    expect([...nasAbas].sort()).toEqual(CATEGORIAS.map((item) => item.id).sort());
  });

  it('o link guarda só o que mudou e ignora peças que a equipe não pode usar', () => {
    const ferrari = equipe('ferrari');
    const montagem = { ...montagemPadrao(), pneus: 'macio', motor: 'evolucao' };

    expect(paraParametros(ferrari, montagem).toString()).toBe(
      'equipe=ferrari&pneus=macio&motor=evolucao',
    );

    const lida = deParametros(new URLSearchParams('equipe=haas&motor=evolucao&pneus=macio'));
    expect(lida?.equipe.id).toBe('haas');
    expect(lida?.montagem.motor).toBe('padrao');
    expect(lida?.montagem.pneus).toBe('macio');

    expect(deParametros(new URLSearchParams('equipe=inexistente'))).toBeNull();
  });

  it('o link guarda a pintura especial só quando ela é da equipe', () => {
    const audi = equipe('audi');

    expect(paraParametros(audi, montagemPadrao(), 'audi-sao-paulo-2026').toString()).toBe(
      'equipe=audi&pintura=audi-sao-paulo-2026',
    );
    expect(
      paraParametros(equipe('ferrari'), montagemPadrao(), 'audi-sao-paulo-2026').toString(),
    ).toBe('equipe=ferrari');
    expect(
      deParametros(new URLSearchParams('equipe=audi&pintura=audi-sao-paulo-2026'))?.tinta,
    ).toBe('audi-sao-paulo-2026');
    expect(
      deParametros(new URLSearchParams('equipe=mclaren&pintura=audi-sao-paulo-2026'))?.tinta,
    ).toBeNull();
    expect(deParametros(new URLSearchParams('equipe=audi&pintura=inventada'))?.tinta).toBeNull();
  });

  it('o link guarda o volante só quando é de outra equipe', () => {
    const mclaren = equipe('mclaren');

    expect(paraParametros(mclaren, montagemPadrao(), null, 'ferrari').toString()).toBe(
      'equipe=mclaren&volante=ferrari',
    );
    expect(paraParametros(mclaren, montagemPadrao(), null, 'mclaren').toString()).toBe(
      'equipe=mclaren',
    );
    expect(deParametros(new URLSearchParams('equipe=mclaren&volante=ferrari'))?.volante).toBe(
      'ferrari',
    );
    expect(
      deParametros(new URLSearchParams('equipe=mclaren&volante=inventada'))?.volante,
    ).toBeNull();
  });

  it('uma montagem acima do teto vinda do link perde as peças que não cabem', () => {
    const montagem = montagemValida(equipe('ferrari'), {
      'asa-dianteira': 'evolucao',
      'asa-traseira': 'evolucao',
      assoalho: 'borda',
      freios: 'pincas',
    });

    expect(orcamento(montagem).sobra).toBeGreaterThanOrEqual(0);
    expect(montagem.freios).toBe('padrao');
  });
});

describe('Garagem com peças', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('troca a peça, mostra o ganho e guarda a montagem no endereço', async () => {
    const { usuario, router } = renderizar('/garagem?equipe=ferrari');

    expect(await screen.findByRole('heading', { name: 'Monte o carro da equipe' })).toBeVisible();

    await usuario.click(screen.getByRole('tab', { name: /Aerodinâmica/ }));
    const asaTraseira = screen.getByRole('group', { name: 'Asa traseira' });
    await usuario.click(within(asaTraseira).getByRole('radio', { name: /Baixa carga/ }));

    expect(router.state.location.search).toBe('?equipe=ferrari&asa-traseira=arrasto');
    expect(screen.getByText('+7')).toBeVisible();
    expect(localStorage.getItem('drs:montagem')).toBe('equipe=ferrari&asa-traseira=arrasto');
    expect(screen.getByRole('tab', { name: /Aerodinâmica\s*1 troca/ })).toBeVisible();
  });

  it('mostra a peça travada com o motivo', async () => {
    const { usuario } = renderizar('/garagem?equipe=cadillac');

    await usuario.click(await screen.findByRole('tab', { name: /Aerodinâmica/ }));
    const asa = screen.getByRole('group', { name: 'Asa dianteira' });
    const evolucao = within(asa).getByRole('radio', { name: /Evolução de três elementos/ });

    expect(evolucao).toBeDisabled();
    expect(evolucao).toHaveAccessibleDescription('Fora da tecnologia da Cadillac (pede nível 3).');
  });

  it('ao trocar de equipe, tira as peças que a nova equipe não pode usar', async () => {
    const { usuario, router } = renderizar('/garagem?equipe=mercedes&pneus=duro&motor=evolucao');

    const equipes = await screen.findByRole('group', { name: 'Equipe' });
    await usuario.click(within(equipes).getByRole('radio', { name: /McLaren/ }));

    expect(router.state.location.search).toBe('?equipe=mclaren&pneus=duro');
  });

  it('escolhe a pintura especial e a leva no endereço', async () => {
    const { usuario, router } = renderizar('/garagem?equipe=audi&pneus=macio');

    await usuario.click(await screen.findByRole('tab', { name: /Pintura/ }));
    const pintura = screen.getByRole('group', { name: 'Pintura' });
    await usuario.click(within(pintura).getByRole('radio', { name: /Piso Paulista/ }));
    expect(router.state.location.search).toBe(
      '?equipe=audi&pintura=audi-sao-paulo-2026&pneus=macio',
    );

    await usuario.click(within(pintura).getByRole('radio', { name: /Oficial 2026/ }));
    expect(router.state.location.search).toBe('?equipe=audi&pneus=macio');
  });

  it('põe o volante de outra equipe no carro e o leva no endereço', async () => {
    const { usuario, router } = renderizar('/garagem?equipe=mclaren');

    await usuario.click(await screen.findByRole('tab', { name: /Pintura/ }));
    const volante = screen.getByRole('group', { name: 'Volante' });
    await usuario.click(within(volante).getByRole('radio', { name: /Ferrari/ }));
    expect(router.state.location.search).toBe('?equipe=mclaren&volante=ferrari');

    await usuario.click(within(volante).getByRole('radio', { name: /Original da equipe/ }));
    expect(router.state.location.search).toBe('?equipe=mclaren');
  });

  it('o volante vindo da página do volante entra no carro salvo', async () => {
    localStorage.setItem('drs:montagem', 'equipe=audi&pneus=macio');
    const { usuario } = renderizar('/garagem?volante=ferrari');

    const volante = await screen.findByRole('group', { name: 'Volante' });
    expect(within(volante).getByRole('radio', { name: /Ferrari/ })).toBeChecked();
    await usuario.click(screen.getByRole('tab', { name: /Base/ }));
    expect(screen.getByRole('radio', { name: /Audi/, checked: true })).toBeInTheDocument();
  });

  it('equipe sem especial oferece a de outra equipe', async () => {
    const { usuario, router } = renderizar('/garagem?equipe=red-bull-racing');

    await usuario.click(await screen.findByRole('tab', { name: /Pintura/ }));
    const pintura = screen.getByRole('group', { name: 'Pintura' });
    await usuario.click(
      within(pintura).getByRole('button', { name: 'Ver a Audi com a pintura Piso Paulista' }),
    );
    expect(router.state.location.search).toBe('?equipe=audi&pintura=audi-sao-paulo-2026');
  });

  it('abre a última montagem salva quando o endereço não traz uma', async () => {
    localStorage.setItem('drs:montagem', 'equipe=williams&pneus=macio');
    const { usuario } = renderizar('/garagem');

    const equipes = await screen.findByRole('group', { name: 'Equipe' });
    expect(within(equipes).getByRole('radio', { name: /Williams/ })).toBeChecked();
    await usuario.click(screen.getByRole('tab', { name: /Mecânica/ }));
    expect(
      within(screen.getByRole('group', { name: 'Pneus' })).getByRole('radio', { name: /Macio/ }),
    ).toBeChecked();
  });
});

describe('Garagem com peças em inglês', () => {
  it('tem nome e descrição em inglês para todas as peças e categorias', () => {
    for (const { id, pecas } of CATEGORIAS) {
      expect(CATEGORIAS_EN[id], id).toBeTruthy();
      for (const peca of pecas) {
        expect(PECAS_EN[`${id}:${peca.id}`], `${id}:${peca.id}`).toBeTruthy();
      }
    }
  });

  it('traduz a página, as peças e o motivo da peça travada', async () => {
    const { usuario } = renderizar('/garagem?equipe=cadillac');
    await screen.findByRole('heading', { name: 'Monte o carro da equipe' });

    await usuario.click(screen.getByRole('button', { name: 'Read in English' }));

    expect(await screen.findByRole('heading', { name: 'Build the team’s car' })).toBeVisible();
    await usuario.click(screen.getByRole('tab', { name: /Aero/ }));
    const asa = screen.getByRole('group', { name: 'Front wing' });
    const evolucao = within(asa).getByRole('radio', { name: /Three-element upgrade/ });
    expect(evolucao).toHaveAccessibleDescription('Beyond Cadillac’s technology (needs level 3).');
    expect(screen.getByText('Cost cap')).toBeVisible();
    expect(screen.getByText('Ferrari engine, bought from a supplier.')).toBeVisible();
  });
});

describe('Minha garagem e meu carro', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('guarda carros nas vagas, expõe o primeiro e mostra o exposto no perfil', async () => {
    const { usuario, router } = renderizar('/garagem?equipe=ferrari&pneus=macio');

    await usuario.type(await screen.findByLabelText('Nome do carro'), 'Rossa veloz');
    await usuario.click(screen.getByRole('button', { name: 'Guardar aqui · Vaga 1' }));
    expect(screen.getByText('Rossa veloz guardado na vaga 1.')).toBeVisible();
    expect(screen.getByText('Exposto')).toBeVisible();

    const salvos = JSON.parse(localStorage.getItem('drs:meus-carros') ?? '{}');
    expect(salvos.exposto).toBe(0);
    expect(salvos.vagas[0]).toEqual({
      versao: 1,
      nome: 'Rossa veloz',
      base: { ano: 2026, equipe: 'ferrari' },
      pecas: { pneus: 'macio' },
      pintura: null,
      volante: null,
    });
    expect(salvos.vagas).toHaveLength(5);

    await usuario.click(screen.getByRole('link', { name: /Ver meu carro exposto/ }));
    expect(await screen.findByRole('heading', { name: 'Rossa veloz' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/meu-carro');
    expect(screen.getByText('2026 · Ferrari')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Editar na garagem' })).toHaveAttribute(
      'href',
      '/garagem?equipe=ferrari&pneus=macio',
    );
  });

  it('troca o carro exposto e tira um carro da vaga', async () => {
    const { usuario } = renderizar('/garagem?equipe=audi');

    await usuario.click(await screen.findByRole('button', { name: 'Guardar aqui · Vaga 1' }));
    await usuario.click(screen.getByRole('button', { name: 'Guardar aqui · Vaga 2' }));
    await usuario.click(screen.getByRole('button', { name: 'Expor Audi' }));

    expect(JSON.parse(localStorage.getItem('drs:meus-carros') ?? '{}').exposto).toBe(1);

    await usuario.click(screen.getAllByRole('button', { name: 'Tirar Audi' })[1] as HTMLElement);
    const salvos = JSON.parse(localStorage.getItem('drs:meus-carros') ?? '{}');
    expect(salvos.vagas[1]).toBeNull();
    expect(salvos.exposto).toBe(0);
  });

  it('sem carro guardado, o perfil leva à garagem', async () => {
    renderizar('/meu-carro');

    expect(await screen.findByText('Você ainda não guardou nenhum carro')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Montar um carro' })).toHaveAttribute(
      'href',
      '/garagem',
    );
  });

  it('ignora um carro salvo com formato inválido', async () => {
    localStorage.setItem(
      'drs:meus-carros',
      JSON.stringify({ vagas: [{ versao: 9, nome: 'x' }, null], exposto: 0 }),
    );
    renderizar('/meu-carro');

    expect(await screen.findByText('Você ainda não guardou nenhum carro')).toBeVisible();
  });
});

describe('Minha garagem na conta', () => {
  const carroDaAudi = {
    versao: 1,
    nome: 'Prata',
    base: { ano: 2026, equipe: 'audi' },
    pecas: {},
    pintura: null,
    volante: null,
  };
  let naConta: { vagas: unknown[]; exposto: number | null };
  let gravacoes: { vagas: unknown[]; exposto: number | null }[];

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('drs:conectado', '1');
    naConta = { vagas: [carroDaAudi, null], exposto: 0 };
    gravacoes = [];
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
      http.get('*/api/conta/garagem', () => HttpResponse.json(naConta)),
      http.put('*/api/conta/garagem', async ({ request }) => {
        naConta = (await request.json()) as typeof naConta;
        gravacoes.push(naConta);
        return HttpResponse.json(naConta);
      }),
    );
  });

  it('mostra os carros da conta e guarda o novo no servidor', async () => {
    const { usuario } = renderizar('/garagem?equipe=ferrari');

    expect(await screen.findByText('Prata')).toBeVisible();
    expect(screen.getByText(/Eles ficam salvos na sua conta\./)).toBeVisible();
    expect(screen.queryByRole('link', { name: /Entre para guardar na conta/ })).toBeNull();

    await usuario.click(screen.getByRole('button', { name: 'Guardar aqui · Vaga 2' }));

    await expect.poll(() => gravacoes.length).toBe(1);
    expect(gravacoes[0]?.vagas[1]).toMatchObject({ base: { equipe: 'ferrari' } });
    expect(gravacoes[0]?.exposto).toBe(0);
    expect(localStorage.getItem('drs:meus-carros')).toBeNull();
  });

  it('ao entrar, sobe os carros do navegador para as vagas livres da conta', async () => {
    localStorage.setItem(
      'drs:meus-carros',
      JSON.stringify({ vagas: [{ ...carroDaAudi, nome: 'Do navegador' }, null], exposto: 0 }),
    );
    renderizar('/garagem?equipe=audi');

    await expect.poll(() => gravacoes.length).toBe(1);
    expect(gravacoes[0]?.vagas.map((carro) => (carro as { nome: string } | null)?.nome)).toEqual([
      'Prata',
      'Do navegador',
      undefined,
      undefined,
      undefined,
    ]);
    expect(await screen.findByText('Do navegador')).toBeVisible();
    await expect
      .poll(() => JSON.parse(localStorage.getItem('drs:meus-carros') ?? '{}').vagas)
      .toEqual([null, null, null, null, null]);
  });

  it('volta ao carro anterior e avisa quando o servidor recusa', async () => {
    servidor.use(
      http.put('*/api/conta/garagem', () =>
        HttpResponse.json({ codigo: 'CARRO_FORA_DA_REGRA', mensagem: 'fora' }, { status: 422 }),
      ),
    );
    const { usuario } = renderizar('/garagem?equipe=ferrari');

    await screen.findByText('Prata');
    await usuario.click(screen.getByRole('button', { name: 'Trocar por este · Vaga 1' }));

    expect(
      await screen.findByText(/Esse carro usa peças que a equipe não pode usar/),
    ).toBeVisible();
    expect(screen.getByText('Prata')).toBeVisible();
  });
});

describe('Guardar este carro', () => {
  beforeEach(() => localStorage.clear());

  it('guarda na primeira vaga livre e avisa quando todas estão ocupadas', async () => {
    const { usuario } = renderizar('/garagem?equipe=ferrari');
    const guardar = await screen.findByRole('button', { name: 'Guardar este carro' });

    for (let vez = 0; vez < 6; vez += 1) {
      await usuario.click(guardar);
    }

    const salvos = JSON.parse(localStorage.getItem('drs:meus-carros') ?? '{}');
    expect(salvos.vagas.map((carro: { nome: string } | null) => carro?.nome)).toEqual([
      'Ferrari',
      'Ferrari',
      'Ferrari',
      'Ferrari',
      'Ferrari',
    ]);
    expect(
      screen.getByText('Todas as vagas estão ocupadas. Escolha abaixo qual carro trocar por este.'),
    ).toBeVisible();
  });
});

describe('Minha garagem sem conta', () => {
  beforeEach(() => localStorage.clear());

  it('convida para entrar e guardar na conta', async () => {
    renderizar('/garagem?equipe=ferrari');

    expect(
      await screen.findByRole('link', { name: /Entre para guardar na conta/ }),
    ).toHaveAttribute('href', '/entrar?voltar=/garagem');
  });
});
