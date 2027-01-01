import { LIMITE_DE_CARROS } from '@drs/contracts';
import { screen, waitFor, within } from '@testing-library/react';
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
  paraParametros,
} from '../src/features/montagem/catalogo';
import { CATEGORIAS_EN, PECAS_EN } from '../src/features/montagem/catalogo.en';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

/** O carro guardado no navegador, na vaga pedida. */
function guardado(vaga = 0) {
  return JSON.parse(localStorage.getItem('drs:meus-carros') ?? '{}').vagas?.[vaga];
}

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

  it('bloqueia peça acima da tecnologia da equipe', () => {
    const asa = CATEGORIAS[0]?.pecas.find((peca) => peca.id === 'evolucao');

    expect(asa).toBeDefined();
    if (!asa) return;

    expect(disponibilidade(equipe('cadillac'), asa)).toEqual({
      liberada: false,
      motivo: 'Fora da tecnologia da Cadillac (pede nível 3).',
    });
    expect(disponibilidade(equipe('ferrari'), asa)).toEqual({
      liberada: true,
    });
  });

  it('só libera a atualização de fábrica para quem faz o próprio motor', () => {
    const motor = CATEGORIAS.find((item) => item.id === 'motor')?.pecas.find(
      (peca) => peca.id === 'evolucao',
    );

    if (!motor) throw new Error('motor');

    expect(disponibilidade(equipe('mclaren'), motor)).toEqual({
      liberada: false,
      motivo: 'Só para quem fabrica o motor. A McLaren usa motor Mercedes.',
    });
    expect(disponibilidade(equipe('mercedes'), motor).liberada).toBe(true);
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

  it('o link guarda a pintura especial, que serve em qualquer equipe', () => {
    const audi = equipe('audi');

    expect(paraParametros(audi, montagemPadrao(), 'audi-sao-paulo-2026').toString()).toBe(
      'equipe=audi&pintura=audi-sao-paulo-2026',
    );
    expect(
      paraParametros(equipe('ferrari'), montagemPadrao(), 'audi-sao-paulo-2026').toString(),
    ).toBe('equipe=ferrari&pintura=audi-sao-paulo-2026');
    expect(
      deParametros(new URLSearchParams('equipe=audi&pintura=audi-sao-paulo-2026'))?.tinta,
    ).toBe('audi-sao-paulo-2026');
    expect(
      deParametros(new URLSearchParams('equipe=mclaren&pintura=audi-sao-paulo-2026'))?.tinta,
    ).toBe('audi-sao-paulo-2026');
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

  it('não há teto de gastos: o link com as melhores peças vem inteiro', () => {
    const montagem = montagemValida(equipe('ferrari'), {
      'asa-dianteira': 'evolucao',
      'asa-traseira': 'evolucao',
      assoalho: 'borda',
      freios: 'pincas',
    });

    expect(montagem).toMatchObject({ assoalho: 'borda', freios: 'pincas' });
  });
});

describe('Editor do carro: peças', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  const peca = (nome: RegExp) => screen.getByRole('button', { name: nome });

  it('o link antigo com o carro no endereço abre o editor com ele', async () => {
    const { router } = renderizar('/garagem?equipe=audi&pneus=macio&pintura=audi-sao-paulo-2026');

    expect(await screen.findByRole('heading', { name: 'F1 2026 Audi' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/personalizar');
    expect(router.state.location.search).toContain('pneus=macio');
    expect(screen.getByRole('tab', { name: 'Pintura' })).toHaveAttribute('aria-selected', 'true');
  });

  it('um toque põe a peça, e a ficha mostra o efeito provado na pista', async () => {
    const { usuario } = renderizar('/personalizar?equipe=mclaren');

    await screen.findByRole('tab', { name: 'Peças' });
    await usuario.click(screen.getByRole('button', { name: 'Asa traseira' }));
    await usuario.click(peca(/Baixa carga/));
    expect(peca(/Baixa carga/)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Na pista:')).toBeVisible();
    expect(screen.getByText(/^Monza [+−]?\d,\d\d s\/volta$/)).toBeVisible();

    await usuario.click(screen.getByRole('tab', { name: 'Foto e mais' }));
    const teste = screen.getByRole('region', { name: 'Testar na pista' });
    expect(teste).toHaveTextContent('o carro padrão da McLaren');
    await usuario.selectOptions(within(teste).getByLabelText('Pista'), 'monaco');
    await usuario.click(within(teste).getByRole('button', { name: 'Testar' }));
    expect(
      await within(teste).findByText(/Resultado em Mônaco/, {}, { timeout: 10_000 }),
    ).toBeVisible();
  });

  it('a peça travada mostra o motivo e não entra no carro', async () => {
    const { usuario } = renderizar('/personalizar?equipe=cadillac');

    await screen.findByRole('tab', { name: 'Peças' });
    const evolucao = peca(/Evolução de três elementos/);
    expect(evolucao).toHaveAccessibleName(/Fora da tecnologia da Cadillac \(pede nível 3\)\./);
    await usuario.click(evolucao);
    expect(evolucao).toHaveAttribute('aria-pressed', 'false');
  });

  it('o atalho monta o carro sozinho e desfazer volta', async () => {
    const { usuario } = renderizar('/personalizar?equipe=mercedes');

    const atalho = await screen.findByRole('combobox', { name: 'Montar sozinho' });
    await usuario.selectOptions(atalho, 'nota');
    expect(screen.getByText('Mudanças não salvas')).toBeVisible();
    await usuario.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(screen.getByText('De fábrica')).toBeVisible();
  });

  it('não salva o carro com uma pintura que só sai em baú', async () => {
    renderizar('/personalizar?equipe=audi&pintura=audi-sao-paulo-2026');

    expect(await screen.findByRole('link', { name: /Só em baú/ })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Salvar carro' })).toBeNull();
  });

  it('o volante de outra equipe é salvo no carro', async () => {
    const { usuario } = renderizar('/personalizar?equipe=mclaren');

    await usuario.click(await screen.findByRole('tab', { name: 'Volante e acerto' }));
    const volante = screen.getByRole('group', { name: 'Volante' });
    await usuario.click(within(volante).getByRole('radio', { name: /Ferrari/ }));
    await usuario.click(screen.getByRole('button', { name: 'Salvar carro' }));
    await waitFor(() => expect(guardado()).toMatchObject({ volante: 'ferrari' }));
  });

  it('o volante vindo da página do volante já chega escolhido', async () => {
    renderizar('/garagem?volante=ferrari');

    const volante = await screen.findByRole('group', { name: 'Volante' });
    expect(within(volante).getByRole('radio', { name: /Ferrari/ })).toBeChecked();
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

  it('traduz o editor, as peças e o motivo da peça travada', async () => {
    const { usuario } = renderizar('/personalizar?equipe=cadillac');
    await screen.findByRole('tab', { name: 'Peças' });

    await usuario.click(screen.getByRole('button', { name: /Read in English/ }));

    expect(await screen.findByRole('tab', { name: 'Parts' })).toBeVisible();
    expect(screen.getByRole('button', { name: /Three-element upgrade/ })).toHaveAccessibleName(
      /Beyond Cadillac’s technology \(needs level 3\)\./,
    );
  });
});

describe('Minha garagem', { timeout: 20_000 }, () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('o primeiro carro salvo vai para o perfil, e dá para renomear e voltar ao de fábrica', async () => {
    const { usuario } = renderizar('/garagem');

    await usuario.click(await screen.findByRole('link', { name: 'Editar: F1 2026 Ferrari' }));
    await usuario.click(await screen.findByRole('tab', { name: 'Peças' }));
    await usuario.click(screen.getByRole('button', { name: 'Ajustes' }));
    await usuario.click(screen.getByRole('button', { name: /^Macio/ }));
    await usuario.click(screen.getByRole('button', { name: 'Salvar carro' }));
    await waitFor(() =>
      expect(guardado()).toMatchObject({ base: { equipe: 'ferrari' }, pecas: { pneus: 'macio' } }),
    );
    expect(JSON.parse(localStorage.getItem('drs:meus-carros') ?? '{}').exposto).toBe(0);
    expect(JSON.parse(localStorage.getItem('drs:meus-carros') ?? '{}').vagas).toHaveLength(
      LIMITE_DE_CARROS,
    );

    await usuario.click(screen.getByRole('link', { name: /← Ir para a garagem/ }));
    expect(await screen.findByText('No perfil')).toBeVisible();
    await usuario.click(screen.getByRole('button', { name: 'Renomear: F1 2026 Ferrari' }));
    const janela = await screen.findByRole('dialog', { name: 'Renomear o carro' });
    const campo = within(janela).getByLabelText('Nome do carro');
    await usuario.clear(campo);
    await usuario.type(campo, 'Rossa');
    await usuario.click(within(janela).getByRole('button', { name: 'Salvar nome' }));
    expect(await screen.findByText('Agora o carro se chama Rossa.')).toBeVisible();

    await usuario.click(screen.getByRole('button', { name: 'Voltar ao de fábrica: Rossa' }));
    await usuario.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Voltar ao de fábrica',
      }),
    );
    await waitFor(() => expect(guardado()).toMatchObject({ nome: 'F1 2026 Ferrari', pecas: {} }));
    await usuario.click(screen.getByRole('button', { name: 'Desfazer' }));
    await waitFor(() => expect(guardado()).toMatchObject({ nome: 'Rossa' }));
  });

  it.each([
    ['sem carro guardado', null],
    ['com um carro salvo em formato inválido', { vagas: [{ versao: 9, nome: 'x' }], exposto: 0 }],
  ])('%s, o endereço antigo abre a garagem de fábrica', async (_caso, salvo) => {
    if (salvo) localStorage.setItem('drs:meus-carros', JSON.stringify(salvo));
    const { router } = renderizar('/meu-carro');

    expect(await screen.findByRole('link', { name: 'Editar: F1 2026 Ferrari' })).toHaveAttribute(
      'href',
      '/personalizar?carro=f1-2026-ferrari',
    );
    expect(router.state.location.pathname).toBe('/garagem');
  });
});

describe('Minha garagem na conta', { timeout: 20_000 }, () => {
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

  it('mostra os carros da conta e salva o novo no servidor', async () => {
    const { usuario } = renderizar('/personalizar?equipe=ferrari');

    await usuario.click(await screen.findByRole('button', { name: 'Asa traseira' }));
    await usuario.click(screen.getByRole('button', { name: 'Salvar carro' }));
    await expect.poll(() => gravacoes.length).toBe(1);
    expect(gravacoes[0]?.vagas[1]).toMatchObject({ base: { equipe: 'ferrari' } });
    expect(gravacoes[0]?.exposto).toBe(0);
    expect(localStorage.getItem('drs:meus-carros')).toBeNull();

    await usuario.click(screen.getByRole('link', { name: /← Ir para a garagem/ }));
    const carros = await screen.findByRole('region', { name: 'Seus carros' });
    expect(await within(carros).findByText('Prata')).toBeVisible();
    expect(screen.getByText(/Eles ficam salvos na sua conta\./)).toBeVisible();
    expect(screen.queryByRole('link', { name: /Entre para guardar na conta/ })).toBeNull();
  });

  it('ao entrar, sobe os carros do navegador para as vagas livres da conta', async () => {
    localStorage.setItem(
      'drs:meus-carros',
      JSON.stringify({ vagas: [{ ...carroDaAudi, nome: 'Do navegador' }, null], exposto: 0 }),
    );
    renderizar('/garagem');

    await expect.poll(() => gravacoes.length).toBe(1);
    expect(gravacoes[0]?.vagas.map((carro) => (carro as { nome: string } | null)?.nome)).toEqual([
      'Prata',
      'Do navegador',
      ...Array(LIMITE_DE_CARROS - 2).fill(undefined),
    ]);
    expect(await screen.findByText('Do navegador')).toBeVisible();
    await expect
      .poll(() => JSON.parse(localStorage.getItem('drs:meus-carros') ?? '{}').vagas)
      .toEqual(Array(LIMITE_DE_CARROS).fill(null));
  });

  it('avisa quando o servidor recusa o carro', async () => {
    servidor.use(
      http.put('*/api/conta/garagem', () =>
        HttpResponse.json({ codigo: 'CARRO_FORA_DA_REGRA', mensagem: 'fora' }, { status: 422 }),
      ),
    );
    const { usuario } = renderizar('/personalizar?equipe=ferrari');

    await usuario.click(await screen.findByRole('button', { name: 'Salvar carro' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Esse carro usa peças que a equipe não pode usar/,
    );
    expect(gravacoes).toEqual([]);
  });

  it.each([
    [
      'com peças que faltam comprar',
      '/personalizar?equipe=ferrari&asa-dianteira=carga',
      ['ferrari'],
      'Há peças neste carro que você ainda não tem.',
      '/oficina',
    ],
    [
      'de uma 3ª equipe ainda não liberada',
      '/personalizar?equipe=cadillac',
      ['audi', 'mclaren'],
      'Este carro ainda não é seu.',
      '/garagem#carro:f1-2026-cadillac',
    ],
  ])('o carro %s não salva e diz o que fazer', async (_caso, endereco, bases, aviso, destino) => {
    servidor.use(
      http.get('*/api/conta/carteira', () =>
        HttpResponse.json({ creditos: 0, godMode: false, inventario: { pecas: {}, bases } }),
      ),
    );
    renderizar(endereco);

    const texto = await screen.findByText(aviso);
    expect(texto.nextElementSibling).toHaveAttribute('href', destino);
    expect(screen.queryByRole('button', { name: 'Salvar carro' })).toBeNull();
  });
});

describe('Minha garagem sem conta', () => {
  beforeEach(() => localStorage.clear());

  it('convida para entrar e guardar na conta', async () => {
    renderizar('/garagem');

    expect(
      await screen.findByRole('link', { name: /Entre para guardar na conta/ }),
    ).toHaveAttribute('href', '/entrar?voltar=/garagem');
  });
});
