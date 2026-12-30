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
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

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
    return renderizar('/oficina');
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

    it('cheio, tocar num baú leva para a venda em vez de abrir', async () => {
      const { usuario } = await comCinquenta();
      const [doBau] = await screen.findAllByRole('button', { name: 'Pegar' });
      await usuario.click(doBau as HTMLElement);

      expect(await screen.findByText(/Cheio! Venda peças/)).toBeInTheDocument();
      expect(pedidos).toEqual([]);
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
    renderizar('/oficina');

    expect(await screen.findByText('Ganhe 3 baús agora')).toBeVisible();
    expect(screen.getAllByRole('tab').map((aba) => aba.textContent)).toEqual([
      'Asas',
      'Motor',
      'Câmbio',
      'Suspensão',
      'Freios',
      'Pneus',
    ]);
    expect(screen.getByRole('link', { name: 'Entrar para jogar' })).toBeVisible();
  });

  it('god mode: liga e pede os baús de teste no topo dos prêmios', async () => {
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
    const { usuario } = renderizar('/oficina');

    const premios = await screen.findByRole('region', { name: 'Prêmios de hoje' });
    await usuario.click(await within(premios).findByRole('button', { name: 'Ligar' }));
    await usuario.click(await within(premios).findByRole('button', { name: '+10 baús' }));
    await expect.poll(() => comBaus).toBe(true);
    expect(await within(premios).findByText('10 baús guardados')).toBeVisible();
  });

  it('sem poder ligar o god mode, o cartão não aparece', async () => {
    entrar();
    renderizar('/oficina');

    const premios = await screen.findByRole('region', { name: 'Prêmios de hoje' });
    expect(within(premios).queryByText('God mode')).toBeNull();
  });

  it('resgata o prêmio do dia e mostra o de amanhã', async () => {
    entrar();
    const { usuario } = renderizar('/oficina');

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
    const { usuario } = renderizar('/oficina');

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
    const { usuario } = renderizar('/oficina');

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
    expect(within(janela).getByText('Raio')).toBeVisible();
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

  it('as vagas mostram o baú pronto, o que abre e a vaga livre', async () => {
    entrar();
    const { diario } = atualizarTimers(carteira.inventario, { usuario: 'u1', agora: AGORA });
    mudar({
      diario: {
        ...diario,
        vagas: [
          { id: 'a', tipo: 'ouro', ganhoEm: 0, abreEm: AGORA - 1 },
          { id: 'b', tipo: 'comum', ganhoEm: 0, abreEm: AGORA + 2 * HORA },
          null,
          null,
        ],
      },
    });
    const { usuario } = renderizar('/oficina');

    expect(await screen.findByText(/^(02:00:00|01:59:\d\d)$/)).toBeVisible();
    expect(screen.getByRole('button', { name: /Abrir já · 60 CR/ })).toBeEnabled();
    expect(screen.getAllByText('Vaga livre')).toHaveLength(2);
    await usuario.click(screen.getByRole('button', { name: /Abrir!.*Baú de ouro/ }));
    expect(pedidos).toEqual([{ caminho: 'bau', corpo: { tipo: 'vaga', id: 'a' } }]);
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
    const { usuario } = renderizar('/oficina');

    const [pegar] = await screen.findAllByRole('button', { name: 'Pegar' });
    await usuario.click(pegar as HTMLElement);
    await usuario.click(await screen.findByRole('button', { name: 'Equipar' }, { timeout: 4000 }));

    expect(await screen.findByText('No carro!')).toBeInTheDocument();
    expect(vagas[0]).toMatchObject({ pecas: { freios: 'ventilados' } });
    expect(screen.getByRole('tab', { name: 'Freios', selected: true })).toBeVisible();
  });

  it('o erro do baú aparece no cartão dele', async () => {
    entrar();
    servidor.use(http.post('*/api/conta/diario/bau', () => HttpResponse.error()));
    const { usuario } = renderizar('/oficina');

    const [pegar] = await screen.findAllByRole('button', { name: 'Pegar' });
    await usuario.click(pegar as HTMLElement);

    const aviso = await screen.findByRole('alert');
    expect(aviso.closest('article')).toHaveTextContent('Pronto agora!');
  });

  it('as setas do teclado trocam de aba', async () => {
    entrar();
    const { usuario } = renderizar('/oficina');

    const primeira = await screen.findByRole('tab', { selected: true });
    await screen.findByRole('tab', { name: 'Loja do dia' });
    primeira.focus();
    await usuario.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Loja do dia', selected: true })).toHaveFocus();
    await usuario.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { selected: true })).toBe(primeira);
  });

  it('o último prêmio do evento da semana dá troféus para a roleta', async () => {
    entrar();
    const { diario } = atualizarTimers(carteira.inventario, { usuario: 'u1', agora: AGORA });
    mudar({ diario: { ...diario, evento: { semana: '2030-06-10', feito: 999, pegos: 2 } } });
    const { usuario } = renderizar('/oficina');

    const evento = await screen.findByRole('article', { name: 'Evento da semana' });
    await usuario.click(within(evento).getByRole('button', { name: 'Pegar' }));

    expect(await screen.findByText('+2 troféus!')).toBeInTheDocument();
    expect(within(evento).getByText('Tudo seu! Segunda tem outro.')).toBeVisible();
    expect(pedidos).toEqual([{ caminho: 'evento', corpo: {} }]);
  });

  it('gira a roleta, ganha o piloto e ele já fica no carro', async () => {
    entrar();
    const { usuario } = renderizar('/oficina');

    await usuario.click(await screen.findByRole('tab', { name: /^Pilotos/ }));
    await usuario.click(screen.getByRole('button', { name: /^Girar/ }));

    const janela = await screen.findByRole('dialog', { name: 'Roleta dos pilotos' });
    expect(await within(janela).findByText('PILOTO NOVO!', {}, { timeout: 4000 })).toBeVisible();
    expect(within(janela).getByText('+5 Velocidade')).toBeVisible();
    await usuario.click(within(janela).getByRole('button', { name: 'Continuar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: /No carro: Max Verstappen/ })).toBeVisible();
    expect(screen.getByRole('button', { name: /^Girar/ })).toBeDisabled();
  });

  it('no nível 5, distribui um ponto e põe o segundo token no slot novo', async () => {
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
    const slots = screen.getByRole('list', { name: 'Tokens na corrida' });
    expect(within(slots).getByText('Abre no nível 12')).toBeVisible();
    // O segundo slot está vazio: é ele que recebe o próximo.
    expect(within(slots).getByRole('button', { name: /Slot 2/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await usuario.click(await screen.findByRole('button', { name: 'Usar: Ayrton Senna' }));

    expect(pedidos).toEqual([
      { caminho: 'atributo', corpo: { atributo: 'pace' } },
      { caminho: 'token', corpo: { token: 'senna', slot: 1 } },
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

  it('a loja vende o baú diamante só para quem tem créditos', async () => {
    entrar();
    const { usuario } = renderizar('/oficina');

    await usuario.click(await screen.findByRole('tab', { name: 'Loja do dia' }));
    expect(screen.getByText('15 cartas, 1 lendária e 1 troféu')).toBeVisible();
    expect(screen.getByRole('button', { name: /CR: Baú diamante/ })).toBeDisabled();
  });
});
