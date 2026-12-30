import { LIMITE_DE_CARROS } from '@drs/contracts';
import { act, screen, waitFor, within } from '@testing-library/react';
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

type Usuario = ReturnType<typeof renderizar>['usuario'];

/** Abre "Guardar carro", escolhe nome e vaga e confirma. */
async function guardarCarro(usuario: Usuario, vaga: number, nome?: string) {
  const abrir = await screen.findByRole('button', { name: /^Guardar (carro|mudanças)$/ });
  await waitFor(() => expect(abrir).toBeEnabled());
  await usuario.click(abrir);
  const janela = await screen.findByRole('dialog', { name: 'Guardar este carro' });
  if (nome !== undefined) {
    const campo = within(janela).getByLabelText('Nome do carro');
    await usuario.clear(campo);
    await usuario.type(campo, nome);
  }
  await usuario.click(within(janela).getByRole('radio', { name: new RegExp(`^Vaga ${vaga}`) }));
  const confirmar = within(janela).getAllByRole('button').at(-1) as HTMLElement;
  await usuario.click(confirmar);
  return confirmar;
}

/** Da bancada de volta para a lista dos carros. */
async function verMeusCarros(usuario: Usuario) {
  await usuario.click(screen.getByRole('link', { name: /← Minha garagem/ }));
  await screen.findByRole('region', { name: 'Seus carros' });
}

/** Responde a janela de confirmação com o botão de nome `botao`. */
async function responder(usuario: Usuario, titulo: string | RegExp, botao: string) {
  const janela = await screen.findByRole('dialog', { name: titulo });
  await usuario.click(within(janela).getByRole('button', { name: botao }));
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

  it('a ficha da peça mostra o efeito provado e o teste na pista compara com o padrão', async () => {
    const { usuario } = renderizar('/garagem?equipe=mclaren&asa-traseira=arrasto');

    await usuario.click(await screen.findByRole('tab', { name: /Aerodinâmica/ }));
    const asaTraseira = screen.getByRole('group', { name: 'Asa traseira' });
    expect(within(asaTraseira).getAllByText('Na pista:').length).toBeGreaterThan(0);
    expect(
      within(asaTraseira).getAllByText(/^Monza [+−]?\d,\d\d s\/volta$/).length,
    ).toBeGreaterThan(0);

    const teste = screen.getByRole('region', { name: 'Testar na pista' });
    expect(teste).toHaveTextContent('o carro padrão da McLaren');
    await usuario.selectOptions(within(teste).getByLabelText('Pista'), 'monaco');
    await usuario.click(within(teste).getByRole('button', { name: 'Testar' }));

    expect(
      await within(teste).findByText(/Resultado em Mônaco/, {}, { timeout: 10_000 }),
    ).toBeVisible();
    expect(within(teste).getByText('Montado')).toBeVisible();
    expect(within(teste).getByText('Padrão')).toBeVisible();
  });

  it('mostra a peça travada com o motivo', async () => {
    const { usuario } = renderizar('/garagem?equipe=cadillac');

    await usuario.click(await screen.findByRole('tab', { name: /Aerodinâmica/ }));
    const asa = screen.getByRole('group', { name: 'Asa dianteira' });
    expect(within(asa).queryByRole('radio', { name: /Evolução de três elementos/ })).toBeNull();
    await usuario.click(within(asa).getByRole('button', { name: /^Ver \d peças? bloqueadas?$/ }));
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

  it('a aba Pintura leva o carro montado para a tela de pintura e adesivos', async () => {
    const { usuario } = renderizar(
      '/garagem?equipe=audi&pneus=macio&pintura=audi-sao-paulo-2026&adesivos=o*drs.0.450.680.0.0.100.600.0.100.x.x.1',
    );

    await usuario.click(await screen.findByRole('tab', { name: /Pintura/ }));
    const cartao = screen.getByRole('region', { name: 'Pintura e adesivos' });
    expect(cartao).toHaveTextContent('Piso Paulista · 1 adesivo');

    const link = within(cartao).getByRole('link', { name: 'Mudar pintura e adesivos' });
    const { pathname, searchParams } = new URL((link as HTMLAnchorElement).href);
    expect(pathname).toBe('/personalizar');
    expect(searchParams.get('pneus')).toBe('macio');
    expect(searchParams.get('pintura')).toBe('audi-sao-paulo-2026');
    expect(searchParams.get('adesivos')).toContain('drs');
  });

  it('não guarda o carro com uma pintura que só sai em baú', async () => {
    const { usuario } = renderizar('/garagem?equipe=audi&pintura=audi-sao-paulo-2026');

    const abrir = await screen.findByRole('button', { name: 'Guardar carro' });
    await waitFor(() => expect(abrir).toBeEnabled());
    await usuario.click(abrir);
    const janela = screen.getByRole('dialog', { name: 'Guardar este carro' });
    expect(within(janela).getByRole('alert')).toHaveTextContent('Só em baú: Piso Paulista.');
    expect(within(janela).getByRole('button', { name: /Guardar na vaga 1/ })).toBeDisabled();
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

  it('abre a última montagem salva quando o endereço não traz uma', async () => {
    localStorage.setItem('drs:montagem', 'equipe=williams&pneus=macio');
    const { usuario } = renderizar('/garagem?montar=1');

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

    await usuario.click(screen.getByRole('button', { name: /Read in English/ }));

    expect(await screen.findByRole('heading', { name: 'Build the team’s car' })).toBeVisible();
    await usuario.click(screen.getByRole('tab', { name: /Aero/ }));
    const asa = screen.getByRole('group', { name: 'Front wing' });
    await usuario.click(within(asa).getByRole('button', { name: /^See \d locked parts?$/ }));
    const evolucao = within(asa).getByRole('radio', { name: /Three-element upgrade/ });
    expect(evolucao).toHaveAccessibleDescription('Beyond Cadillac’s technology (needs level 3).');
    expect(screen.getByText('Cost cap')).toBeVisible();
    expect(screen.getByText('Ferrari engine, bought from a supplier.')).toBeVisible();
  });
});

describe('Minha garagem e meu carro', { timeout: 20_000 }, () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('guarda carros nas vagas, expõe o primeiro e mostra o exposto no perfil', async () => {
    const { usuario, router } = renderizar('/garagem?equipe=ferrari&pneus=macio');

    expect(await screen.findByText('Ainda não guardado')).toBeVisible();
    await guardarCarro(usuario, 1, 'Rossa veloz');
    expect(
      await screen.findByText('Rossa veloz guardado na vaga 1 e mostrado no seu perfil.'),
    ).toBeVisible();
    expect(screen.getByText('Guardado na vaga 1')).toBeVisible();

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
    expect(salvos.vagas).toHaveLength(LIMITE_DE_CARROS);

    await verMeusCarros(usuario);
    expect(router.state.location.search).toBe('');
    expect(screen.getByText('No perfil')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Trocar peças: Rossa veloz' })).toHaveAttribute(
      'href',
      '/garagem?equipe=ferrari&pneus=macio',
    );
    await usuario.click(screen.getByRole('button', { name: 'Renomear: Rossa veloz' }));
    const janela = await screen.findByRole('dialog', { name: 'Renomear o carro' });
    const campo = within(janela).getByLabelText('Nome do carro');
    await usuario.clear(campo);
    await usuario.type(campo, 'Rossa 2');
    await usuario.click(within(janela).getByRole('button', { name: 'Salvar nome' }));
    expect(await screen.findByText('Agora o carro se chama Rossa 2.')).toBeVisible();
    expect(JSON.parse(localStorage.getItem('drs:meus-carros') ?? '{}').vagas[0]).toMatchObject({
      nome: 'Rossa 2',
      pecas: { pneus: 'macio' },
    });
  });

  it('troca o carro exposto e tira um carro da vaga', async () => {
    const { usuario } = renderizar('/garagem?equipe=audi');

    await guardarCarro(usuario, 1, 'Prata');
    await guardarCarro(usuario, 2, 'Dourado');
    await verMeusCarros(usuario);
    const ler = () => JSON.parse(localStorage.getItem('drs:meus-carros') ?? '{}');

    // Trocar o carro do perfil pergunta antes; cancelar não muda nada.
    await usuario.click(screen.getByRole('button', { name: 'Mostrar no perfil: Dourado' }));
    await responder(usuario, 'Mostrar Dourado no seu perfil?', 'Cancelar');
    expect(ler().exposto).toBe(0);
    await usuario.click(screen.getByRole('button', { name: 'Mostrar no perfil: Dourado' }));
    await responder(usuario, 'Mostrar Dourado no seu perfil?', 'Mostrar no perfil');
    expect(ler().exposto).toBe(1);

    // Excluir pergunta, avisa que sai do perfil e deixa desfazer.
    await usuario.click(screen.getByRole('button', { name: 'Excluir Dourado' }));
    const janela = await screen.findByRole('dialog', { name: 'Excluir Dourado?' });
    expect(janela).toHaveTextContent('Ele também sai do seu perfil');
    await usuario.click(within(janela).getByRole('button', { name: 'Excluir carro' }));
    expect(ler().vagas[1]).toBeNull();
    expect(ler().exposto).toBe(0);
    await expect
      .poll(() => document.activeElement)
      .toBe(screen.getByRole('button', { name: 'Desfazer' }));

    await usuario.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(ler().vagas[1]).toMatchObject({ nome: 'Dourado' });
    expect(ler().exposto).toBe(1);
    expect(screen.getByText('Dourado voltou para a vaga 2.')).toBeVisible();
  });

  it.each([
    ['sem carro guardado', null],
    ['com um carro salvo em formato inválido', { vagas: [{ versao: 9, nome: 'x' }], exposto: 0 }],
  ])('%s, o endereço antigo abre a garagem vazia', async (_caso, salvo) => {
    if (salvo) localStorage.setItem('drs:meus-carros', JSON.stringify(salvo));
    const { router } = renderizar('/meu-carro');

    expect(await screen.findByText(`${LIMITE_DE_CARROS} vagas livres`)).toBeVisible();
    expect(router.state.location.pathname).toBe('/garagem');
    expect(screen.getByRole('link', { name: 'Montar um carro' })).toHaveAttribute(
      'href',
      '/garagem?montar=1',
    );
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

  it('mostra os carros da conta e guarda o novo no servidor', async () => {
    const { usuario } = renderizar('/garagem?equipe=ferrari');

    await guardarCarro(usuario, 2);

    await expect.poll(() => gravacoes.length).toBe(1);
    expect(gravacoes[0]?.vagas[1]).toMatchObject({ base: { equipe: 'ferrari' } });
    expect(gravacoes[0]?.exposto).toBe(0);
    expect(localStorage.getItem('drs:meus-carros')).toBeNull();

    await verMeusCarros(usuario);
    expect(await screen.findByText('Prata')).toBeVisible();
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

  it('volta ao carro anterior e avisa quando o servidor recusa', async () => {
    servidor.use(
      http.put('*/api/conta/garagem', () =>
        HttpResponse.json({ codigo: 'CARRO_FORA_DA_REGRA', mensagem: 'fora' }, { status: 422 }),
      ),
    );
    const { usuario } = renderizar('/garagem?equipe=ferrari');

    const confirmar = await guardarCarro(usuario, 1);
    expect(confirmar).toHaveTextContent('Trocar e guardar na vaga 1');

    // A janela fica aberta com o motivo, em vez de mostrar o carro guardado e sumir.
    const janela = screen.getByRole('dialog', { name: 'Guardar este carro' });
    expect(await within(janela).findByRole('alert')).toHaveTextContent(
      /Esse carro usa peças que a equipe não pode usar/,
    );
    expect(screen.queryByText(/guardado na vaga 1/)).toBeNull();
    expect(gravacoes).toEqual([]);
  });

  it('avisa as peças que faltam comprar antes de guardar', async () => {
    servidor.use(
      http.get('*/api/conta/carteira', () =>
        HttpResponse.json({
          creditos: 0,
          godMode: false,
          inventario: { pecas: {}, bases: ['ferrari'] },
        }),
      ),
    );
    const { usuario } = renderizar('/garagem?equipe=ferrari&asa-dianteira=carga');

    const abrir = await screen.findByRole('button', { name: /^Guardar (carro|mudanças)$/ });
    await waitFor(() => expect(abrir).toBeEnabled());
    await usuario.click(abrir);
    const janela = await screen.findByRole('dialog', { name: 'Guardar este carro' });
    expect(await within(janela).findByRole('alert')).toHaveTextContent(
      /compre antes: .*asa dianteira/i,
    );
  });
});

describe('Base travada ao guardar', { timeout: 60_000 }, () => {
  beforeEach(() => {
    localStorage.clear();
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
      http.get('*/api/conta/garagem', () =>
        HttpResponse.json({ vagas: [null, null, null, null, null], exposto: null }),
      ),
    );
  });

  // Com 2 bases já usadas, qualquer uma das 11 equipes como 3ª base avisa antes
  // de guardar (antes o carro aparecia na vaga e sumia quando a conta recusava).
  it.each(EQUIPES.map((equipe) => [equipe.id]))('%s como 3ª base', async (id) => {
    const outras = EQUIPES.map((equipe) => equipe.id).filter((outra) => outra !== id);
    let gravou = false;
    servidor.use(
      http.get('*/api/conta/carteira', () =>
        HttpResponse.json({
          creditos: 5000,
          godMode: false,
          inventario: { pecas: {}, bases: outras.slice(0, 2) },
        }),
      ),
      http.put('*/api/conta/garagem', () => {
        gravou = true;
        return HttpResponse.json(
          { codigo: 'BASE_NAO_LIBERADA', mensagem: 'base' },
          { status: 422 },
        );
      }),
    );
    const { usuario } = renderizar(`/garagem?equipe=${id}`);

    const abrir = await screen.findByRole('button', { name: 'Guardar carro' });
    await waitFor(() => expect(abrir).toBeEnabled());
    await usuario.click(abrir);
    const janela = await screen.findByRole('dialog', { name: 'Guardar este carro' });
    expect(await within(janela).findByRole('alert')).toHaveTextContent(/libere antes a base/);
    expect(within(janela).getByRole('button', { name: /Guardar na vaga 1/ })).toBeDisabled();

    await usuario.click(within(janela).getByRole('button', { name: 'Ir para a aba Base' }));
    expect(screen.getByRole('tab', { name: 'Base' })).toHaveAttribute('aria-selected', 'true');
    expect(gravou).toBe(false);
  });

  it('com a base liberada, o carro só entra na vaga depois que a conta aceita', async () => {
    let responder: (() => void) | undefined;
    servidor.use(
      http.get('*/api/conta/carteira', () =>
        HttpResponse.json({
          creditos: 0,
          godMode: false,
          inventario: { pecas: {}, bases: ['audi', 'mclaren', 'cadillac'] },
        }),
      ),
      http.put('*/api/conta/garagem', async ({ request }) => {
        const corpo = await request.json();
        await new Promise<void>((resolver) => (responder = resolver));
        return HttpResponse.json(corpo);
      }),
    );
    const { usuario } = renderizar('/garagem?equipe=cadillac');

    const abrir = await screen.findByRole('button', { name: 'Guardar carro' });
    await waitFor(() => expect(abrir).toBeEnabled());
    await usuario.click(abrir);
    const janela = await screen.findByRole('dialog', { name: 'Guardar este carro' });
    await usuario.click(within(janela).getByRole('button', { name: /Guardar na vaga 1/ }));

    await expect.poll(() => responder).toBeDefined();
    expect(screen.queryByText(/Vaga 1.*Cadillac/)).toBeNull();
    responder?.();
    expect(await screen.findByText(/Cadillac guardado na vaga 1/)).toBeVisible();
  });
});

describe('Guardar carro', { timeout: 20_000 }, () => {
  beforeEach(() => localStorage.clear());

  it('sugere a primeira vaga livre e pede confirmação para trocar um carro guardado', async () => {
    const { usuario } = renderizar('/garagem?equipe=ferrari');

    await guardarCarro(usuario, 1);
    await usuario.click(screen.getByRole('button', { name: 'Guardar carro' }));
    let janela = await screen.findByRole('dialog', { name: 'Guardar este carro' });
    expect(within(janela).getByRole('radio', { name: /^Vaga 2 · livre/ })).toBeChecked();
    await usuario.click(within(janela).getByRole('button', { name: 'Guardar na vaga 2' }));
    // O resto da garagem enche de uma vez, para o teste não montar dez carros.
    const guardados = JSON.parse(localStorage.getItem('drs:meus-carros') ?? '{}');
    act(() => {
      localStorage.setItem(
        'drs:meus-carros',
        JSON.stringify({ ...guardados, vagas: Array(LIMITE_DE_CARROS).fill(guardados.vagas[0]) }),
      );
      window.dispatchEvent(new Event('storage'));
    });

    // Com as vagas cheias, nada vem marcado e trocar avisa o que se perde.
    await usuario.click(screen.getByRole('button', { name: 'Guardar carro' }));
    janela = await screen.findByRole('dialog', { name: 'Guardar este carro' });
    await usuario.click(within(janela).getByRole('button', { name: 'Guardar carro' }));
    expect(within(janela).getByRole('alert')).toHaveTextContent('Escolha uma vaga.');
    await usuario.click(within(janela).getByRole('radio', { name: /^Vaga 1 · Ferrari/ }));
    expect(janela).toHaveTextContent('Ferrari (nota 73) sai da vaga 1');
    await usuario.click(within(janela).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await expect
      .poll(() => document.activeElement)
      .toBe(screen.getByRole('button', { name: 'Guardar carro' }));

    const salvos = JSON.parse(localStorage.getItem('drs:meus-carros') ?? '{}');
    expect(salvos.vagas.map((carro: { nome: string } | null) => carro?.nome)).toEqual([
      ...Array(LIMITE_DE_CARROS).fill('Ferrari'),
    ]);
  });

  it('voltar ao padrão pergunta antes e deixa desfazer', async () => {
    const { usuario, router } = renderizar('/garagem?equipe=ferrari&pneus=macio');

    await usuario.click(await screen.findByRole('button', { name: 'Voltar ao padrão' }));
    await responder(usuario, 'Voltar ao padrão?', 'Cancelar');
    expect(router.state.location.search).toContain('pneus=macio');

    await usuario.click(screen.getByRole('button', { name: 'Voltar ao padrão' }));
    await responder(usuario, 'Voltar ao padrão?', 'Voltar ao padrão');
    expect(router.state.location.search).toBe('?equipe=ferrari');
    await usuario.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(router.state.location.search).toContain('pneus=macio');
  });

  it('o acerto pronto troca as peças dentro do teto', async () => {
    const { usuario, router } = renderizar('/garagem?equipe=mercedes');

    await usuario.click(await screen.findByRole('button', { name: 'Melhor nota' }));
    expect(screen.getByText('Acerto "Melhor nota" aplicado: nota 80.')).toBeVisible();
    expect(router.state.location.search).not.toBe('?equipe=mercedes');
    expect(screen.getByText(/^Sobram US\$ \d+ mi/)).toBeVisible();
  });

  it('sair com o carro sem guardar pergunta antes', async () => {
    const { usuario, router } = renderizar('/garagem?equipe=ferrari&pneus=macio');

    await usuario.click(await screen.findByRole('link', { name: 'Glossário' }));
    await responder(usuario, 'Sair sem guardar?', 'Continuar montando');
    expect(router.state.location.pathname).toBe('/garagem');

    await usuario.click(screen.getByRole('link', { name: 'Glossário' }));
    await responder(usuario, 'Sair sem guardar?', 'Sair sem guardar');
    await expect.poll(() => router.state.location.pathname).toBe('/glossario');
  });

  it('as abas andam com as setas do teclado', async () => {
    const { usuario } = renderizar('/garagem?equipe=ferrari');

    const base = await screen.findByRole('tab', { name: 'Base' });
    base.focus();
    await usuario.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: /Pintura/ })).toHaveFocus();
    expect(screen.getByRole('tab', { name: /Pintura/ })).toHaveAttribute('aria-selected', 'true');
    await usuario.keyboard('{End}');
    expect(screen.getByRole('tab', { name: /Acerto/ })).toHaveFocus();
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
