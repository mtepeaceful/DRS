import {
  type AberturaDTO,
  type AutovendaDTO,
  atualizarTimers,
  type CarteiraDTO,
  COSMETICO_DO_SENNA,
  HORA,
  type InventarioDTO,
  oficinaVazia,
  painelDiario,
  premioDaMissao,
  premioDoContrato,
  receberPremios,
  guardarPremios,
  missoesDoDia,
  type PremioAReceberDTO,
  type RespostaDiariaDTO,
} from '@drs/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

/** O baú treme e mostra um item por vez antes do resumo. */
const ESPERA = { timeout: 5000 };

/** A hora do servidor nos testes: longe da do navegador de propósito. */
const AGORA = Date.UTC(2030, 5, 10, 18);
const CHAVE = 'asa-dianteira:carga';

let carteira: CarteiraDTO;
let abertura: AberturaDTO;
let vagas: unknown[];
let convites: unknown[];
let pedidos: { caminho: string; corpo: unknown }[];

const SO_UMA_PECA: AberturaDTO = {
  bau: 'diario',
  garantida: null,
  cartas: [
    {
      tipo: 'peca',
      categoria: 'freios',
      peca: 'ventilados',
      raridade: 'comum',
      resultado: 'nova',
      antes: null,
      cartas: 0,
      fragmentos: 0,
      albumNovo: true,
    },
  ],
};

const CARRO = {
  versao: 1,
  nome: 'Rossa',
  base: { ano: 2026, equipe: 'ferrari' },
  pecas: {},
  pintura: null,
  volante: null,
};

function painel() {
  return painelDiario(carteira.inventario, {}, { usuario: 'u1', agora: AGORA });
}

function mudar(inventario: Partial<InventarioDTO>) {
  carteira = { ...carteira, inventario: { ...carteira.inventario, ...inventario } };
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
    http.get('*/api/conta/garagem', () => HttpResponse.json({ vagas, exposto: null })),
    http.get('*/api/conta/carteira', () => HttpResponse.json(carteira)),
    http.get('*/api/conta/diario', () => HttpResponse.json(painel())),
    http.post('*/api/conta/diario/:acao', async ({ params, request }) => {
      const acao = String(params.acao);
      pedidos.push({ caminho: acao, corpo: await request.json() });
      const { diario } = atualizarTimers(carteira.inventario, { usuario: 'u1', agora: AGORA });
      const resposta = { abertura: null, premio: null, giro: null } as Partial<RespostaDiariaDTO>;
      if (acao === 'check-in') {
        carteira = { ...carteira, creditos: carteira.creditos + 60 };
        const checkIn = { dia: 1, ultimo: '2030-06-10', sequencia: 1 };
        mudar({ diario: { ...diario, checkIn } });
        resposta.premio = { tipo: 'creditos', quantos: 60 };
      } else if (acao === 'giro') {
        resposta.abertura = abertura;
      } else if (acao === 'bau') {
        mudar({ diario: { ...diario, bauGratis: AGORA } });
        resposta.abertura = abertura;
      } else if (acao === 'receber') {
        const { id } = pedidos.at(-1)?.corpo as { id?: string };
        const pego = receberPremios(diario, AGORA, id);
        if (!pego) return new HttpResponse(null, { status: 409 });
        carteira = { ...carteira, creditos: carteira.creditos + pego.creditos };
        mudar({ diario: pego.diario });
        const { quantos, creditos, xp } = pego;
        const nivel = { nivelAntes: 1, nivel: 2, noNivel: 0, paraOProximo: 200, trofeus: 2 };
        resposta.recebido = { quantos, creditos, xp, ...nivel };
      } else if (acao === 'evento') {
        const evento = { semana: '2030-06-10', feito: 10, pegos: 3 };
        mudar({ diario: { ...diario, evento } });
        resposta.premio = { tipo: 'trofeus', quantos: 2 };
      } else if (acao === 'girar') {
        const garantia = { lendaria: 0, mitica: 1 };
        mudar({ piloto: { trofeus: 0, tokens: { verstappen: 1 }, emUso: 'verstappen', garantia } });
        resposta.giro = { token: 'verstappen', nivel: 1, resultado: 'novo', fragmentos: 0 };
      }
      return HttpResponse.json({ ...resposta, carteira, diario: painel() });
    }),
    http.get('*/api/conta/trocas', () => HttpResponse.json({ restamHoje: 3, abertas: convites })),
    http.get('*/api/conta/trocas/amigo/:apelido', () =>
      HttpResponse.json({ apelido: 'Ana', pecas: ['freios:ventilados'] }),
    ),
    http.post('*/api/conta/trocas', async ({ request }) => {
      pedidos.push({ caminho: 'trocas', corpo: await request.json() });
      return HttpResponse.json({ restamHoje: 3, abertas: convites });
    }),
    http.post('*/api/conta/trocas/:id/:resposta', ({ params }) => {
      pedidos.push({ caminho: `${String(params.id)}/${String(params.resposta)}`, corpo: {} });
      convites = [];
      return HttpResponse.json(carteira);
    }),
    http.post('*/api/conta/inventario/:acao', async ({ params, request }) => {
      const corpo = (await request.json()) as AutovendaDTO;
      pedidos.push({ caminho: String(params.acao), corpo });
      if (params.acao === 'autovenda') mudar({ autovenda: corpo });
      else mudar({ oficina: { ...oficinaVazia(), cartas: {} } });
      return HttpResponse.json(carteira);
    }),
    http.post('*/api/conta/loja/evoluir', async ({ request }) => {
      pedidos.push({ caminho: 'evoluir', corpo: await request.json() });
      carteira = { ...carteira, creditos: carteira.creditos - 250 };
      mudar({
        pecas: { [CHAVE]: 2 },
        oficina: { ...oficinaVazia(), cartas: { [CHAVE]: 0 } },
      });
      return HttpResponse.json(carteira);
    }),
  );
}

beforeEach(() => {
  localStorage.clear();
  pedidos = [];
  abertura = SO_UMA_PECA;
  vagas = [null, null];
  convites = [];
  carteira = {
    creditos: 800,
    pontos: 0,
    godMode: false,
    inventario: { pecas: {}, bases: [], oficina: oficinaVazia() },
  } as CarteiraDTO;
});

describe('receber prêmios', () => {
  const [missao = 'corridas', segunda = 'podio'] = missoesDoDia('2030-06-10');

  function comPremios(...premios: PremioAReceberDTO[]) {
    entrar();
    const { diario } = atualizarTimers(carteira.inventario, { usuario: 'u1', agora: AGORA });
    mudar({ diario: guardarPremios(diario, premios) });
    return renderizar('/baus');
  }

  it('a missão cumprida tem Receber; depois do toque, a festa e o estado resgatado', async () => {
    const { usuario } = comPremios(premioDaMissao('2030-06-10', missao, AGORA));

    await usuario.click(await screen.findByRole('button', { name: /^Receber: / }));

    const festa = (await screen.findByText('Recebido!')).closest('[role="status"]') as HTMLElement;
    expect(within(festa).getByText('+50 CR', { selector: '.apenas-leitor' })).toBeInTheDocument();
    expect(within(festa).getByText('Subiu de nível!')).toBeInTheDocument();
    expect(await screen.findByText('✓ Resgatado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Receber: / })).toBeNull();
    expect(pedidos).toEqual([{ caminho: 'receber', corpo: { id: `missao:2030-06-10:${missao}` } }]);
  });

  it('com mais de um esperando, Resgatar tudo recebe de uma vez', async () => {
    const { usuario } = comPremios(
      premioDaMissao('2030-06-10', segunda, AGORA),
      premioDoContrato({ id: 'c1', tipo: 'top', alvo: 5, creditos: 110 }, AGORA),
    );

    await usuario.click(await screen.findByRole('button', { name: /^Resgatar tudo \(2\)/ }));

    expect(await screen.findByText('2 prêmios recebidos!')).toBeInTheDocument();
    expect(pedidos).toEqual([{ caminho: 'receber', corpo: {} }]);
    expect(screen.queryByRole('button', { name: /^Resgatar tudo/ })).toBeNull();
  });
});

describe('peças e baús', () => {
  describe('inventário', () => {
    async function comCinquenta() {
      entrar();
      mudar({
        pecas: { [CHAVE]: 1, 'freios:ventilados': 1 },
        oficina: { ...oficinaVazia(), cartas: { [CHAVE]: 48 } },
      });
      const tela = renderizar('/oficina');
      await screen.findByRole('button', { name: 'Inventário 50/50' });
      return tela;
    }

    it('cheio, tocar num baú não abre: a tela vende as repetidas num toque', async () => {
      entrar();
      mudar({
        pecas: { [CHAVE]: 1, 'freios:ventilados': 1 },
        oficina: { ...oficinaVazia(), cartas: { [CHAVE]: 48 } },
      });
      const { usuario } = renderizar('/baus');
      expect(await screen.findByText('Cheio! Venda peças para abrir mais.')).toBeVisible();
      const [doBau] = await screen.findAllByRole('button', { name: 'Pegar' });
      await usuario.click(doBau as HTMLElement);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(pedidos).toEqual([]);

      await usuario.click(screen.getByRole('button', { name: /^Vender 48 repetidas/ }));
      expect(await screen.findByText('2 de 50')).toBeVisible();
      expect(pedidos).toEqual([
        {
          caminho: 'vender',
          corpo: { itens: [{ chave: CHAVE, repetidas: 48, inteira: false }] },
        },
      ]);
    });

    it('escolhe as repetidas e vende todas de uma vez', async () => {
      const { usuario } = await comCinquenta();
      await usuario.click(screen.getByRole('button', { name: 'Inventário 50/50' }));
      await usuario.click(await screen.findByRole('button', { name: 'Escolher repetidas (48)' }));
      await usuario.click(screen.getByRole('button', { name: /Vender 48 repetidas/ }));

      expect(await screen.findByRole('button', { name: 'Inventário 2/50' })).toBeInTheDocument();
      expect(pedidos).toEqual([
        {
          caminho: 'vender',
          corpo: { itens: [{ chave: CHAVE, repetidas: 48, inteira: false }] },
        },
      ]);
    });

    it('vender a peça inteira pede confirmação', async () => {
      const { usuario } = await comCinquenta();
      await usuario.click(screen.getByRole('button', { name: 'Inventário 50/50' }));
      await usuario.click(await screen.findByRole('button', { name: /mais ventilação/ }));
      await usuario.click(screen.getByRole('button', { name: /Vender a peça/ }));
      expect(pedidos).toEqual([]);
      await usuario.click(await screen.findByRole('button', { name: /Vender por/ }));

      expect(pedidos).toEqual([
        {
          caminho: 'vender',
          corpo: { itens: [{ chave: 'freios:ventilados', repetidas: 0, inteira: true }] },
        },
      ]);
    });

    it('liga a venda automática de uma raridade', async () => {
      const { usuario } = await comCinquenta();
      await usuario.click(screen.getByRole('button', { name: 'Inventário 50/50' }));
      const auto = await screen.findByRole('group', { name: 'Venda automática' });
      await usuario.click(within(auto).getByRole('button', { name: 'Comum' }));

      expect(
        await within(auto).findByRole('button', { name: 'Comum', pressed: true }),
      ).toBeVisible();
      expect(pedidos).toEqual([
        { caminho: 'autovenda', corpo: { raridades: ['comum'], guardarDosCarros: true } },
      ]);
    });
  });

  it('sem conta, mostra as peças e chama para entrar', async () => {
    const { usuario } = renderizar('/oficina');

    expect(await screen.findByText('Ganhe 3 baús agora')).toBeVisible();
    // As classes em cima; embaixo, as subclasses com o que está equipado.
    const nomes = (lista: string) =>
      within(screen.getByRole('tablist', { name: lista }))
        .getAllByRole('tab')
        .map((aba) => aba.textContent);
    expect(nomes('Classes de peça')).toEqual([
      'Aerodinâmica',
      'Motor',
      'Suspensão',
      'Câmbio',
      'Freios',
      'Rodas',
    ]);
    expect(nomes('Subclasses')).toEqual([
      'Asa dianteira De série',
      'Asa traseira De série',
      'Assoalho De série',
      'Laterais De série',
    ]);
    await usuario.click(screen.getByRole('tab', { name: 'Motor' }));
    expect(nomes('Subclasses')).toEqual([
      'Motor De série',
      'Bateria De série',
      'Eletrônica De série',
    ]);
    expect(screen.getByRole('link', { name: 'Entrar para jogar' })).toBeVisible();
  });

  it('god mode: liga e pede os baús de teste no alto da tela dos baús', async () => {
    entrar();
    let ligado = false;
    let comBaus = false;
    const daConta = () => ({
      ...carteira,
      godMode: ligado,
      inventario: {
        ...carteira.inventario,
        oficina: { ...oficinaVazia(), baus: Array(comBaus ? 10 : 0).fill('comum') },
      },
    });
    servidor.use(
      http.get('*/api/conta/god-mode', () => HttpResponse.json({ pode: true, ligado })),
      http.put('*/api/conta/god-mode', () => {
        ligado = true;
        return HttpResponse.json({ pode: true, ligado });
      }),
      http.get('*/api/conta/carteira', () => HttpResponse.json(daConta())),
      http.post('*/api/conta/oficina/baus-de-teste', () => {
        comBaus = true;
        return HttpResponse.json(daConta());
      }),
    );
    const { usuario } = renderizar('/baus');

    await usuario.click(await screen.findByRole('button', { name: 'Ligar' }));
    await usuario.click(await screen.findByRole('button', { name: '+13 baús' }));
    await expect.poll(() => comBaus).toBe(true);
    expect(
      await screen.findByRole('button', { name: /^Baú guardado\s*Abrir\s*×10\s*$/ }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Abrir todos' })).toBeVisible();
    expect(
      screen.getByRole('button', { name: /^50x\s*Grátis(\s*-\d+%)?\s*Giro diamante$/ }),
    ).toBeEnabled();
  });

  it('sem poder ligar o god mode, o cartão não aparece', async () => {
    entrar();
    renderizar('/baus');

    await screen.findByRole('region', { name: 'Prêmios de hoje' });
    expect(screen.queryByText('God mode')).toBeNull();
  });

  it('resgata o prêmio do dia e mostra o de amanhã', async () => {
    entrar();
    const { usuario } = renderizar('/baus');

    const premios = await screen.findByRole('region', { name: 'Prêmios de hoje' });
    const calendario = within(premios).getByText('Dia 1 de 7').closest('article') as HTMLElement;
    expect(within(calendario).getByText('Hoje: 60 CR')).toBeVisible();
    await usuario.click(within(calendario).getByRole('button', { name: 'Pegar' }));

    expect(await within(calendario).findByText('Amanhã: 30 ◆')).toBeVisible();
    expect(within(calendario).queryByRole('button')).toBeNull();
    expect(screen.getByText('+60 CR')).toBeInTheDocument();
    expect(pedidos).toEqual([{ caminho: 'check-in', corpo: {} }]);
  });

  it('abre o baú grátis, mostra as cartas e conta o tempo pela hora do servidor', async () => {
    entrar();
    const { usuario } = renderizar('/baus');

    const cartao = (await screen.findByRole('heading', { name: 'Baú grátis' })).closest(
      'article',
    ) as HTMLElement;
    await usuario.click(within(cartao).getByRole('button', { name: 'Pegar' }));

    const janela = await screen.findByRole('dialog', { name: 'Baú grátis' });
    expect(await within(janela).findByText('PEÇA NOVA!', {}, { timeout: 4000 })).toBeVisible();
    await usuario.click(await within(janela).findByRole('button', { name: 'Continuar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(cartao).getByText(/^(24:00:00|23:59:\d\d)$/)).toBeVisible();
    expect(pedidos).toEqual([{ caminho: 'bau', corpo: { tipo: 'diario' } }]);
  });

  it('o item do baú vem com "Usar agora", e o carro do Senna ganha a tela dele', async () => {
    entrar();
    abertura = {
      bau: 'diario',
      garantida: 'mitica',
      cartas: [
        {
          tipo: 'cosmetico',
          id: 'decalque:raio',
          raridade: 'comum',
          repetida: false,
          fragmentos: 0,
        },
        {
          tipo: 'cosmetico',
          id: COSMETICO_DO_SENNA,
          raridade: 'mitica',
          repetida: false,
          fragmentos: 0,
        },
      ],
    };
    const { usuario } = renderizar('/baus');

    const cartao = (await screen.findByRole('heading', { name: 'Baú grátis' })).closest(
      'article',
    ) as HTMLElement;
    await usuario.click(within(cartao).getByRole('button', { name: 'Pegar' }));

    const revelacao = await screen.findByRole(
      'region',
      { name: 'Pintura do Senna' },
      { timeout: 4000 },
    );
    expect(within(revelacao).getByRole('link', { name: 'Usar agora' })).toHaveAttribute(
      'href',
      '/personalizar',
    );
    await usuario.click(within(revelacao).getByRole('button', { name: 'Ver as outras cartas' }));

    const janela = screen.getByRole('dialog', { name: 'Baú grátis' });
    expect(within(janela).queryByRole('region', { name: 'Pintura do Senna' })).toBeNull();
    expect(await within(janela).findByText('Raio', {}, ESPERA)).toBeVisible();
    expect(within(janela).getAllByRole('link', { name: /^Usar agora/ })).toHaveLength(2);
  });

  it('melhora a peça com as cartas cheias', async () => {
    entrar();
    mudar({ pecas: { [CHAVE]: 1 }, oficina: { ...oficinaVazia(), cartas: { [CHAVE]: 5 } } });
    vagas = [
      {
        versao: 1,
        nome: 'Vermelhinho',
        base: { ano: 2026, equipe: 'ferrari' },
        pecas: { 'asa-dianteira': 'carga' },
        pintura: null,
        volante: null,
      },
      null,
    ];
    const { usuario } = renderizar('/oficina');

    expect(await screen.findByRole('progressbar', { name: '5/5 cartas' })).toBeVisible();
    await usuario.click(screen.getByRole('button', { name: 'Melhorar · 250 CR' }));

    expect(await screen.findByText('550 CR')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Faltam 10 cartas' })).toBeDisabled();
    expect(pedidos).toEqual([
      {
        caminho: 'evoluir',
        corpo: { categoria: 'asa-dianteira', peca: 'carga', comFragmentos: false },
      },
    ]);
  });

  it('os baús da corrida abrem na hora, um a um ou todos', async () => {
    entrar();
    const { diario } = atualizarTimers(carteira.inventario, { usuario: 'u1', agora: AGORA });
    mudar({
      diario: {
        ...diario,
        vagas: [
          { id: 'a', tipo: 'ouro', ganhoEm: 0, abreEm: null },
          // Um save de quando havia espera: também já abre.
          { id: 'b', tipo: 'comum', ganhoEm: 0, abreEm: AGORA + 2 * HORA },
          null,
          { id: 'c', tipo: 'comum', ganhoEm: 0, abreEm: null },
        ],
      },
    });
    const { usuario } = renderizar('/baus');

    expect(
      await screen.findByRole('button', { name: /^Baú comum\s*Abrir\s*×2\s*$/ }),
    ).toBeEnabled();
    await usuario.click(screen.getByRole('button', { name: /^Baú de ouro\s*Abrir\s*\s*$/ }));
    await usuario.click(await screen.findByRole('button', { name: 'Continuar' }, ESPERA));
    await usuario.click(screen.getByRole('button', { name: 'Abrir todos' }));
    expect(pedidos).toEqual([
      { caminho: 'bau', corpo: { tipo: 'vaga', id: 'a' } },
      { caminho: 'bau', corpo: { tipo: 'todos' } },
    ]);
  });

  describe('giros', () => {
    /** O botão só libera quando a carteira chega. */
    async function pronto(nome: RegExp) {
      const botao = await screen.findByRole('button', { name: nome });
      await waitFor(() => expect(botao).toBeEnabled());
      return botao;
    }

    const GIRO: AberturaDTO = { ...SO_UMA_PECA, bau: 'giro-normal' };

    it('mostra preço, chances e garantia, e trava o que não dá para pagar', async () => {
      entrar();
      renderizar('/baus');

      const girar = (nome: RegExp) => screen.findByRole('button', { name: nome });
      expect(await pronto(/^50x\s*800 CR(\s*-\d+%)?\s*Giro normal$/)).toBeEnabled();
      expect(await girar(/^10x\s*600 CR(\s*-\d+%)?\s*Giro de ouro$/)).toBeEnabled();
      expect(await girar(/^50x\s*2\.500 CR(\s*-\d+%)?\s*Giro de ouro$/)).toBeDisabled();
      expect(screen.getByText('Lendária garantida em até 20 giros')).toBeVisible();
      expect(
        within(screen.getByRole('list', { name: 'Chances do Giro diamante' })).getByText('5%'),
      ).toBeVisible();
    });

    it('gira na hora e repete a mesma leva pelo resumo', async () => {
      entrar();
      abertura = GIRO;
      const { usuario } = renderizar('/baus');

      await usuario.click(await pronto(/^10x\s*200 CR(\s*-\d+%)?\s*Giro normal$/));
      const janela = await screen.findByRole('dialog', { name: 'Giro normal' });
      await usuario.click(
        await within(janela).findByRole('button', { name: /^Girar 10x · 200/ }, ESPERA),
      );
      await expect.poll(() => pedidos.length).toBe(2);
      expect(pedidos[1]).toEqual({ caminho: 'giro', corpo: { nivel: 'normal', quantos: 10 } });
    });

    it('no automático gira de novo sozinho, até a pessoa parar', async () => {
      entrar();
      abertura = GIRO;
      const { usuario } = renderizar('/baus');

      await usuario.click(await screen.findByRole('switch', { name: 'Automático' }));
      await usuario.click(await pronto(/^1x\s*20 CR(\s*-\d+%)?\s*Giro normal$/));
      await expect.poll(() => pedidos.length, { timeout: 5000 }).toBe(2);
      await usuario.click(await screen.findByRole('button', { name: 'Parar' }, ESPERA));
      expect(await screen.findByRole('button', { name: /^Girar 1x/ })).toBeVisible();
      await new Promise((pronto) => setTimeout(pronto, 2000));
      expect(pedidos).toHaveLength(2);
    }, 12_000);
  });

  it.each([
    ['/oficina?aba=pilotos', 'Meu piloto'],
    ['/oficina#baus', 'Baús'],
    ['/oficina#carros-da-colecao', 'Minha garagem'],
  ])('o endereço antigo %s abre a área nova', async (endereco, titulo) => {
    entrar();
    renderizar(endereco);

    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeVisible();
  });

  it('a loja do dia vende pelo id da oferta', async () => {
    entrar();
    const { usuario } = renderizar('/oficina');

    await usuario.click(await screen.findByRole('tab', { name: 'Loja do dia' }));
    const [primeira] = painel().ofertas;
    const compras = await screen.findAllByRole('button', { name: /CR: Peça nova/ });
    expect(compras).toHaveLength(4);
    await usuario.click(compras[0] as HTMLElement);
    // Gasto alto pergunta antes: cancelar não gasta nada.
    await usuario.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(pedidos).toEqual([]);
    await usuario.click(compras[0] as HTMLElement);
    await usuario.click(await screen.findByRole('button', { name: /^Gastar/ }));

    expect(pedidos).toEqual([{ caminho: 'oferta', corpo: { id: primeira?.id } }]);
  });

  it('a peça nova do baú vai para o carro num toque', async () => {
    entrar();
    vagas = [{ ...CARRO }, null];
    servidor.use(
      http.put('*/api/conta/garagem', async ({ request }) => {
        const corpo = (await request.json()) as { vagas: unknown[] };
        vagas = corpo.vagas;
        return HttpResponse.json(corpo);
      }),
      http.post('*/api/conta/diario/bau', () => {
        mudar({ pecas: { 'freios:ventilados': 1 } });
        return HttpResponse.json({
          abertura,
          premio: null,
          giro: null,
          carteira,
          diario: painel(),
        });
      }),
    );
    const { usuario } = renderizar('/baus');

    const [pegar] = await screen.findAllByRole('button', { name: 'Pegar' });
    await usuario.click(pegar as HTMLElement);
    await usuario.click(await screen.findByRole('button', { name: 'Equipar' }, { timeout: 4000 }));

    // A pessoa continua no resumo, com a peça já no carro.
    expect(await screen.findByText('✓ No carro')).toBeVisible();
    expect(vagas[0]).toMatchObject({ pecas: { freios: 'ventilados' } });
  });

  it('o erro do baú aparece no cartão dele', async () => {
    entrar();
    servidor.use(http.post('*/api/conta/diario/bau', () => HttpResponse.error()));
    const { usuario } = renderizar('/baus');

    const [pegar] = await screen.findAllByRole('button', { name: 'Pegar' });
    await usuario.click(pegar as HTMLElement);

    const aviso = await screen.findByRole('alert');
    expect(aviso.closest('article')).toHaveTextContent('Pronto agora!');
  });

  it('as setas do teclado trocam de aba', async () => {
    entrar();
    const { usuario } = renderizar('/oficina');

    const classes = await screen.findByRole('tablist', { name: 'Classes de peça' });
    const primeira = within(classes).getByRole('tab', { selected: true });
    await screen.findByRole('tab', { name: 'Loja do dia' });
    primeira.focus();
    await usuario.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Loja do dia', selected: true })).toHaveFocus();
    await usuario.keyboard('{ArrowRight}');
    expect(within(classes).getByRole('tab', { selected: true })).toBe(primeira);
  });

  it('o último prêmio do evento da semana dá troféus para a roleta', async () => {
    entrar();
    const { diario } = atualizarTimers(carteira.inventario, { usuario: 'u1', agora: AGORA });
    mudar({ diario: { ...diario, evento: { semana: '2030-06-10', feito: 999, pegos: 2 } } });
    const { usuario } = renderizar('/baus');

    const evento = await screen.findByRole('article', { name: 'Evento da semana' });
    await usuario.click(within(evento).getByRole('button', { name: 'Pegar' }));

    expect(await screen.findByText('+2 troféus!')).toBeInTheDocument();
    expect(within(evento).getByText('Tudo seu! Segunda tem outro.')).toBeVisible();
    expect(pedidos).toEqual([{ caminho: 'evento', corpo: {} }]);
  });

  it('gira a roleta, ganha o piloto e ele já fica no carro', async () => {
    entrar();
    const { usuario } = renderizar('/meu-piloto');

    await usuario.click(await screen.findByRole('button', { name: /^Girar/ }));

    const janela = await screen.findByRole('dialog', { name: 'Roleta dos pilotos' });
    expect(await within(janela).findByText('PILOTO NOVO!', {}, { timeout: 4000 })).toBeVisible();
    expect(within(janela).getByText('+5 Velocidade')).toBeVisible();
    await usuario.click(within(janela).getByRole('button', { name: 'Continuar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: /No carro: Max Verstappen/ })).toBeVisible();
    expect(screen.getByRole('button', { name: /^Girar/ })).toBeDisabled();
  });

  it('no nível 5, distribui um ponto e troca o token que corre', async () => {
    entrar();
    servidor.use(
      http.get('*/api/conta/progresso', () =>
        HttpResponse.json({
          xp: 900,
          nivel: 5,
          noNivel: 40,
          paraOProximo: 300,
          sequencia: 1,
          missoes: [],
          creditosDeHoje: 0,
        }),
      ),
    );
    mudar({ piloto: { trofeus: 0, tokens: { novato: 1, senna: 1 }, emUso: 'novato' } });
    const { usuario } = renderizar('/oficina?aba=pilotos');

    expect(await screen.findByText('12 pontos para usar')).toBeVisible();
    await usuario.click(screen.getByRole('button', { name: 'Subir Ritmo (1 ponto)' }));
    const emUso = screen.getByRole('list', { name: 'Token na corrida' });
    expect(within(emUso).getAllByRole('listitem')).toHaveLength(1);
    await usuario.click(await screen.findByRole('button', { name: 'Usar: Ayrton Senna' }));

    expect(pedidos).toEqual([
      { caminho: 'atributo', corpo: { atributo: 'pace' } },
      { caminho: 'token', corpo: { token: 'senna', slot: 0 } },
    ]);
    const chances = screen.getByText('Chances');
    await usuario.click(chances);
    expect(chances.closest('details')).toHaveTextContent('0,001%');
  });

  it('convida um amigo para trocar cartas e aceita o convite dele', async () => {
    entrar();
    mudar({ oficina: { ...oficinaVazia(), cartas: { [CHAVE]: 7 } } });
    convites = [{ id: 'c1', minha: false, amigo: 'Bia', da: CHAVE, recebe: 'freios:ventilados' }];
    const { usuario } = renderizar('/oficina');

    await usuario.click(await screen.findByRole('tab', { name: /^Trocas/ }));
    await usuario.type(screen.getByRole('textbox', { name: 'Apelido do amigo' }), '@ana');
    await usuario.click(screen.getByRole('button', { name: 'Ver cartas' }));
    const recebe = await screen.findByRole('group', { name: 'Você recebe' });
    await usuario.click(within(screen.getByRole('group', { name: 'Você dá' })).getByRole('button'));
    await usuario.click(within(recebe).getByRole('button'));
    await usuario.click(screen.getByRole('button', { name: 'Mandar convite' }));
    expect(await screen.findByText('Convite enviado!')).toBeInTheDocument();

    expect(screen.getByText('@Bia quer trocar!')).toBeVisible();
    await usuario.click(screen.getByRole('button', { name: 'Trocar' }));
    expect(await screen.findByText('Nenhum convite ainda.')).toBeVisible();
    expect(pedidos).toEqual([
      { caminho: 'trocas', corpo: { apelido: 'Ana', da: CHAVE, quer: 'freios:ventilados' } },
      { caminho: 'c1/aceitar', corpo: {} },
    ]);
  });
});
