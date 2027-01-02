import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type * as Contratos from '@drs/contracts';
import { circuitoDaCorrida, diaDaCorrida, pistaDoDia } from '@drs/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { carroDeTeste as carro, servidorDeCorrida } from './corrida-de-teste';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

// As luzes da largada apagam na hora nos testes (no navegador, sem conta).
vi.mock('@drs/contracts', async (original) => ({
  ...(await original<typeof Contratos>()),
  esperaDasLuzes: () => 30,
}));

type Usuario = ReturnType<typeof renderizar>['usuario'];

/** Pula a classificação (se houver) e espera a largada automática: a corrida começa. */
async function chegarNaCorrida(usuario: Usuario, { classificacao = true } = {}) {
  if (classificacao) {
    await usuario.click(await screen.findByRole('button', { name: 'Pular para o grid' }));
  }
  await screen.findByRole('img', { name: /Mapa de/ }, { timeout: 8000 });
  // Antes das luzes, a faixa "Grid formado" (um clique pula).
  const faixa = screen.queryByRole('button', { name: /Grid formado/ });
  if (faixa) await usuario.click(faixa);
  // As luzes ficam por cima da pista até a largada acabar.
  await waitFor(
    () => expect(screen.queryByRole('heading', { name: 'Luzes da largada' })).toBeNull(),
    { timeout: 12000 },
  );
}

function guardarNoNavegador() {
  localStorage.setItem('drs:meus-carros', JSON.stringify({ vagas: [carro, null], exposto: 0 }));
}

function conectar(pontos = 0) {
  localStorage.setItem('drs:conectado', '1');
  servidor.use(
    http.get('*/api/conta/get-session', () =>
      HttpResponse.json({
        user: {
          id: 'u2',
          email: 'gabi@exemplo.com',
          emailVerified: true,
          username: 'gabi',
          displayUsername: 'Gabi',
          newsletter: false,
          createdAt: '2026-12-08T12:00:00.000Z',
        },
        session: {},
      }),
    ),
    http.get('*/api/conta/god-mode', () => HttpResponse.json({ pode: false, ligado: false })),
    http.get('*/api/conta/garagem', () => HttpResponse.json({ vagas: [carro, null], exposto: 0 })),
    http.get('*/api/conta/corridas/atual', () => HttpResponse.json({ corrida: null })),
    http.get('*/api/conta/progresso', () => HttpResponse.json(progresso)),
    http.get('*/api/conta/carteira', () =>
      HttpResponse.json({
        creditos: 1500,
        pontos,
        inventario: { pecas: {}, bases: [] },
        godMode: false,
      }),
    ),
  );
}

const progresso: Contratos.ProgressoDTO = {
  xp: 180,
  nivel: 2,
  noNivel: 80,
  paraOProximo: 200,
  sequencia: 3,
  missoes: [
    { id: 'ultrapassagens', meta: 5, feito: 2, cumprida: false, premio: 'falta' },
    { id: 'top-10', meta: 1, feito: 1, cumprida: true, premio: 'recebido' },
    { id: 'corridas', meta: 2, feito: 1, cumprida: false, premio: 'falta' },
  ],
  creditosDeHoje: 20,
};

const mello = {
  apelido: 'Mello',
  carro: { ...carro, nome: 'Flecha', base: { ano: 2026 as const, equipe: 'mercedes' } },
};

beforeEach(() => {
  localStorage.clear();
  // A largada automática: a equipe larga sozinha quando as luzes apagam.
  localStorage.setItem('drs:largada-automatica', '1');
  localStorage.setItem('drs:atalhos-vistos', '1');
  // A volta anda 6× mais rápido que o tempo real, para o teste não esperar 80 s.
  localStorage.setItem('drs:ritmo-da-tela', '6');
});

const PISTA_DO_DIA = pistaDoDia(diaDaCorrida(new Date()));
const MANCHETE =
  /^(Você venceu!|Pódio!|Top 10!|\+\d+ posiç(ão|ões)!|Na frente de .+!|Corrida completa!|(?:Você bateu|Seu pneu estourou|Seu carro quebrou).*, volta \d+)$/;

/** As escolhas da corrida rápida ficam atrás de "Personalizar". */
async function personalizar(usuario: Usuario) {
  await usuario.click(await screen.findByRole('button', { name: 'Personalizar' }));
}

describe('corrida de treino', () => {
  it('sem conta, corre neste navegador contra os 20 pilotos da liga Kart e mostra o resultado', async () => {
    guardarNoNavegador();
    const { usuario } = renderizar('/corrida');

    expect(await screen.findByRole('heading', { name: 'Corrida', level: 1 })).toBeVisible();
    expect(screen.getByText('Vermelhinho')).toBeVisible();
    // Sem modo do motor, acerto nem plano de paradas na preparação.
    expect(screen.queryByRole('radio', { name: /Ataque/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Plano de paradas')).not.toBeInTheDocument();
    expect(screen.getByText(/Sem conta, a corrida roda só neste navegador/)).toBeVisible();

    await usuario.click(screen.getByRole('button', { name: 'Largar' }));
    // A corrida rápida vai direto para as luzes, na pista do dia.
    const pista = circuitoDaCorrida(PISTA_DO_DIA)?.nome ?? '';
    expect(
      await screen.findByRole('dialog', { name: new RegExp(`Treino · ${pista}`) }),
    ).toBeVisible();
    expect(screen.queryByText('Q1')).toBeNull();
    expect(
      await screen.findByRole('heading', { name: 'Luzes da largada' }, { timeout: 5000 }),
    ).toBeVisible();
    expect(
      await screen.findByRole('img', { name: new RegExp(`Mapa de ${pista}`) }, { timeout: 8000 }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: /Box: macio/ })).toBeVisible();
    // No kart não há DRS, Overtake nem bateria: só o combustível.
    expect(screen.queryByRole('button', { name: /DRS/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Ligar Overtake/ })).toBeNull();
    expect(screen.getAllByText('Combustível').length).toBeGreaterThan(0);
    expect(screen.queryByText('Bateria')).toBeNull();
    await waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'Posições' })).getAllByRole('listitem'),
      ).toHaveLength(21),
    );
    await usuario.click(
      await screen.findByRole('button', { name: 'Pular para o fim' }, { timeout: 12000 }),
    );

    const manchete = await screen.findByText(
      MANCHETE,
      { selector: 'p' },
      {
        timeout: 3000,
      },
    );
    const resultado = manchete.closest('section') as HTMLElement;
    expect(within(resultado).getByText(/Você terminou em \d+º de 21|, volta \d+$/)).toBeVisible();
    expect(within(resultado).queryByText(/CR/)).toBeNull();
  }, 20_000);

  it('sem carro guardado, larga com o Kart da escola', async () => {
    renderizar('/corrida');

    expect((await screen.findAllByText(/Kart da escola/))[0]).toBeVisible();
    expect(screen.getByRole('button', { name: 'Largar' })).toBeEnabled();
  });

  it('com conta, larga no servidor, manda as decisões volta a volta e soma os créditos', async () => {
    conectar();
    const corrida = servidorDeCorrida({ circuito: 'monza' });
    servidor.use(...corrida.rotas);
    const { usuario } = renderizar('/corrida');

    await personalizar(usuario);
    await usuario.selectOptions(await screen.findByLabelText('Pista'), 'monza');
    await usuario.click(screen.getByRole('radio', { name: 'Curta · 12 voltas' }));
    await usuario.click(screen.getByRole('radio', { name: 'Padrão · 35 voltas' }));
    await usuario.click(screen.getByRole('radio', { name: 'Macio' }));
    await usuario.click(screen.getByRole('radio', { name: 'Iniciante' }));
    await usuario.click(screen.getByRole('radio', { name: 'Lenda' }));
    await usuario.click(await screen.findByRole('button', { name: 'Largar' }));

    expect(corrida.pedidos.largada).toEqual({
      modo: 'treino',
      vaga: 0,
      circuito: 'monza',
      tamanho: 'normal',
      pneu: 'macio',
      motor: 'normal',
      clima: 'pista',
      classificacao: false,
      dificuldade: 'lenda',
    });
    await chegarNaCorrida(usuario, { classificacao: false });
    expect(corrida.pedidos.reacao).toEqual({ reacao: null, queimou: false });
    // O rádio fica no topo, no lugar do log.
    expect(screen.getByRole('region', { name: 'Rádio' })).toBeVisible();

    await usuario.click(await screen.findByRole('button', { name: '4×' }));
    // O box pede confirmação: "Não parar" desiste, "Parar no box" marca.
    await usuario.click(screen.getByRole('button', { name: /Box: duro/ }));
    expect(screen.getByText(/Parar no box no fim da volta \d+ e pôr duro\?/)).toBeVisible();
    await usuario.click(screen.getByRole('button', { name: 'Não parar' }));
    expect(screen.queryByText(/Parar no box no fim da volta/)).toBeNull();
    await usuario.click(screen.getByRole('button', { name: /Box: duro/ }));
    await usuario.click(screen.getByRole('button', { name: 'Parar no box' }));
    expect(await screen.findByText(/Para no fim da volta \d+ e põe duro\./)).toBeVisible();
    await usuario.click(screen.getByRole('button', { name: 'Econômico' }));
    await waitFor(
      () => {
        expect(corrida.pedidos.guardadas.some((decisao) => decisao.box === 'duro')).toBe(true);
        expect(corrida.pedidos.guardadas.at(-1)?.motor).toBe('economico');
      },
      { timeout: 8000 },
    );

    await usuario.click(
      await screen.findByRole('button', { name: 'Pular para o fim' }, { timeout: 12000 }),
    );
    const manchete = await screen.findByText(
      MANCHETE,
      { selector: 'p' },
      {
        timeout: 3000,
      },
    );
    const resultado = manchete.closest('section') as HTMLElement;
    expect(within(resultado).getByText(/^\+25 CR$/)).toBeVisible();
  }, 20_000);

  it('volta de onde parou depois de um F5 e mostra as recompensas no fim', async () => {
    conectar();
    const corrida = servidorDeCorrida({
      circuito: 'monza',
      retomar: 5,
      fim: () => ({
        recompensas: {
          conquistas: [{ tipo: 'ultrapassagem', quantas: 3, xp: 75, creditos: 15 }],
          combo: 3,
          xp: 175,
          creditos: 75,
          missoes: ['ultrapassagens'],
          sequencia: { dias: 4, creditos: 40 },
          nivelAntes: 2,
          progresso: { ...progresso, xp: 355, nivel: 3, noNivel: 55, paraOProximo: 300 },
        },
      }),
    });
    servidor.use(...corrida.rotas);
    const { usuario } = renderizar('/corrida');

    // O progresso do dia na página: nível, sequência e as missões.
    expect(await screen.findByText('🔥 3 dias')).toBeVisible();
    await usuario.click(screen.getByText('Missões de hoje 1/3'));
    expect(screen.getByText('✓ Termine no top 10')).toBeVisible();

    // A corrida que ficou no meio não abre sozinha: o cartão pergunta antes.
    expect(await screen.findByText(/^Pausada na volta 5 de \d+$/)).toBeVisible();
    expect(screen.queryByRole('img', { name: /Mapa de/ })).toBeNull();
    await usuario.click(screen.getByRole('button', { name: /Retomar corrida/ }));
    // Retomada sem classificação nem luzes.
    expect(await screen.findByText(/Continuando de onde parou/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Pular para o grid' })).toBeNull();
    await screen.findByRole('img', { name: /Mapa de/ }, { timeout: 8000 });
    expect(corrida.pedidos.largada).toBeNull();

    await usuario.click(
      await screen.findByRole('button', { name: 'Pular para o fim' }, { timeout: 12000 }),
    );
    const manchete = await screen.findByText(
      MANCHETE,
      { selector: 'p' },
      {
        timeout: 3000,
      },
    );
    const resultado = manchete.closest('section') as HTMLElement;
    expect(within(resultado).getByText('Subiu para o nível 3!')).toBeVisible();
    expect(within(resultado).getByText(/4 dias seguidos!/)).toBeVisible();
    expect(within(resultado).getByText('Combo máximo ×3')).toBeVisible();
  }, 20_000);

  it('no fim de um GP da carreira, o botão leva para o próximo GP (mesmo voltando de um F5)', async () => {
    conectar();
    const corrida = servidorDeCorrida({
      circuito: 'monza',
      retomar: 3,
      fim: () => ({
        tipo: 'carreira',
        carreira: {
          gp: 1,
          pontos: 8,
          cumpriu: true,
          objetivo: { tipo: 'top', alvo: 10 },
          posicaoNoCampeonato: 7,
          posicaoDaEquipe: 3,
          pontosNoCampeonato: 20,
          terminada: false,
          campeao: false,
        },
      }),
    });
    servidor.use(...corrida.rotas);
    const { usuario } = renderizar('/corrida');

    await usuario.click(await screen.findByRole('button', { name: /Retomar corrida/ }));
    await screen.findByText(/Continuando de onde parou/);
    await screen.findByRole('img', { name: /Mapa de/ }, { timeout: 8000 });
    await usuario.click(
      await screen.findByRole('button', { name: 'Pular para o fim' }, { timeout: 12000 }),
    );
    expect(await screen.findByText('Sua equipe nos construtores: 3º.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Correr de novo' })).toBeNull();
    await usuario.click(screen.getByRole('button', { name: 'Ir para o GP 3' }));
    await waitFor(() => expect(corrida.pedidos.largada).toMatchObject({ modo: 'carreira' }));
  }, 20_000);

  it('no desafio da semana sem tentativas, o botão vem com o motivo', async () => {
    conectar();
    servidor.use(
      ...servidorDeCorrida({ circuito: 'monza' }).rotas,
      http.get('/api/conta/semana', () =>
        HttpResponse.json({
          semana: '2026-12-28',
          circuito: 'monza',
          clima: 'seco',
          voltas: 10,
          terminaEm: '2027-01-04T03:00:00.000Z',
          tentativas: { usadas: 3, restantes: 0, melhor: { posicao: 14, diferenca: 14.1 } },
          ranking: [],
          premios: [500, 300, 150],
          anterior: null,
        }),
      ),
    );
    renderizar('/corrida?modo=semana');

    expect(await screen.findByText(/Você usou as 3 tentativas desta semana/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Correr a tentativa' })).toBeDisabled();
  });

  it('no desafio da semana que não carrega, mostra o erro', async () => {
    conectar();
    servidor.use(
      ...servidorDeCorrida({ circuito: 'monza' }).rotas,
      http.get('/api/conta/semana', () => new HttpResponse(null, { status: 500 })),
    );
    renderizar('/corrida?modo=semana');

    expect(await screen.findByText(/Não deu para carregar o desafio/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeEnabled();
  });

  it('no desafio da semana, o fim mostra a próxima tentativa e, sem tentativas, o ranking', async () => {
    conectar();
    let restantes = 1;
    const corrida = servidorDeCorrida({
      circuito: 'monza',
      retomar: 3,
      fim: () => ({
        tipo: 'semana',
        semana: {
          tentativa: 3 - restantes,
          restantes,
          melhor: { posicao: 5, diferenca: 12.3 },
          noRanking: 2,
        },
      }),
    });
    servidor.use(...corrida.rotas);
    const { usuario } = renderizar('/corrida');

    await usuario.click(await screen.findByRole('button', { name: /Retomar corrida/ }));
    await screen.findByRole('img', { name: /Mapa de/ }, { timeout: 8000 });
    await usuario.click(
      await screen.findByRole('button', { name: 'Pular para o fim' }, { timeout: 12000 }),
    );
    expect(await screen.findByRole('button', { name: 'Próxima tentativa (última)' })).toBeVisible();

    restantes = 0;
    await usuario.click(screen.getByRole('button', { name: 'Próxima tentativa (última)' }));
    await waitFor(() => expect(corrida.pedidos.largada).toMatchObject({ modo: 'semana' }));
    await usuario.click(await screen.findByRole('button', { name: 'Pular para o grid' }));
    await screen.findByRole('img', { name: /Mapa de/ }, { timeout: 8000 });
    await usuario.click(
      await screen.findByRole('button', { name: 'Pular para o fim' }, { timeout: 12000 }),
    );
    expect(await screen.findByRole('button', { name: 'Ver o ranking da semana' })).toBeVisible();
  }, 30_000);

  it('o Espaço de quem larga tarde não pausa a corrida; o Esc pausa', async () => {
    guardarNoNavegador();
    const { usuario } = renderizar('/corrida');

    await usuario.click(await screen.findByRole('button', { name: 'Largar' }));
    await chegarNaCorrida(usuario, { classificacao: false });
    await usuario.keyboard(' ');
    expect(screen.queryByRole('group', { name: 'Pausado' })).toBeNull();
    await usuario.keyboard('{Escape}');
    expect(await screen.findByRole('group', { name: 'Pausado' })).toBeVisible();
  }, 20_000);

  it('sair pergunta antes: continuar fica na corrida; sair pausa e o cartão pergunta se quer voltar', async () => {
    conectar();
    const corrida = servidorDeCorrida({ circuito: 'monza', retomar: 3 });
    servidor.use(...corrida.rotas);
    const { usuario } = renderizar('/corrida');

    await usuario.click(await screen.findByRole('button', { name: /Retomar corrida/ }));
    await screen.findByRole('img', { name: /Mapa de/ }, { timeout: 8000 });

    // Sair abre a pergunta e pausa; "Continuar correndo" volta para a corrida.
    await usuario.click(screen.getByRole('button', { name: '← Sair' }));
    const pergunta = await screen.findByRole('dialog', { name: 'Sair da corrida?' });
    expect(within(pergunta).getByText(/Ela fica pausada na volta \d+\/\d+/)).toBeVisible();
    await usuario.click(within(pergunta).getByRole('button', { name: 'Continuar correndo' }));
    expect(screen.queryByRole('dialog', { name: 'Sair da corrida?' })).toBeNull();
    expect(screen.getByRole('img', { name: /Mapa de/ })).toBeVisible();

    // Esc abre o menu da pausa, com sair dentro dele.
    await usuario.keyboard('{Escape}');
    const menu = await screen.findByRole('group', { name: 'Pausado' });
    await usuario.click(within(menu).getByRole('button', { name: '← Sair' }));
    await usuario.click(
      within(await screen.findByRole('dialog', { name: 'Sair da corrida?' })).getByRole('button', {
        name: 'Sair e pausar',
      }),
    );

    // De volta na página, o cartão da corrida pausada (sem abrir sozinha).
    expect(await screen.findByText('Corrida pausada')).toBeVisible();
    expect(screen.queryByRole('img', { name: /Mapa de/ })).toBeNull();
    expect(corrida.pedidos.largada).toBeNull();
  }, 30_000);

  it('corrida pausada: terminar no automático mostra o resultado; nova corrida pergunta antes de largar', async () => {
    conectar();
    const corrida = servidorDeCorrida({ circuito: 'monza', retomar: 4 });
    servidor.use(...corrida.rotas);
    const { usuario } = renderizar('/corrida');

    // "Nova corrida" vira uma linha e o Largar pergunta, porque a pausada termina no automático.
    await usuario.click(await screen.findByRole('button', { name: 'Nova corrida' }));
    expect(screen.getByText(/Você tem uma corrida pausada em/)).toBeVisible();
    await usuario.click(screen.getByRole('button', { name: 'Largar' }));
    const pergunta = await screen.findByRole('dialog', { name: 'Largar uma corrida nova?' });
    expect(within(pergunta).getByText(/vai terminar no piloto automático/)).toBeVisible();
    await usuario.click(within(pergunta).getByRole('button', { name: 'Voltar' }));
    expect(corrida.pedidos.largada).toBeNull();

    // "Terminar no automático" abre já pulando para o fim, com o resultado.
    await usuario.click(screen.getByRole('button', { name: /Retomar corrida/ }));
    await usuario.click(await screen.findByRole('button', { name: '← Sair' }));
    await usuario.click(
      within(await screen.findByRole('dialog', { name: 'Sair da corrida?' })).getByRole('button', {
        name: 'Sair e pausar',
      }),
    );
    await usuario.click(await screen.findByRole('button', { name: 'Terminar no automático' }));
    expect(await screen.findByText(MANCHETE, { selector: 'p' }, { timeout: 3000 })).toBeVisible();
  }, 30_000);

  it('sem conta, sair avisa que a corrida se perde', async () => {
    guardarNoNavegador();
    const { usuario } = renderizar('/corrida');

    await usuario.click(await screen.findByRole('button', { name: 'Largar' }));
    await usuario.click(await screen.findByRole('button', { name: /Sair/ }));
    const pergunta = await screen.findByRole('dialog', { name: 'Sair da corrida?' });
    expect(within(pergunta).getByText(/se sair agora, ela se perde/)).toBeVisible();
    await usuario.click(within(pergunta).getByRole('button', { name: 'Sair e perder a corrida' }));
    expect(await screen.findByRole('button', { name: 'Largar' })).toBeVisible();
    expect(screen.queryByText('Corrida pausada')).toBeNull();
  }, 20_000);

  it('a câmera solta para a pista inteira e volta (botão ou tecla Z)', async () => {
    conectar();
    const corrida = servidorDeCorrida({ circuito: 'monza' });
    servidor.use(...corrida.rotas);
    const { usuario } = renderizar('/corrida');

    await personalizar(usuario);
    await usuario.selectOptions(await screen.findByLabelText('Pista'), 'monza');
    await usuario.click(screen.getByRole('button', { name: 'Largar' }));
    await chegarNaCorrida(usuario, { classificacao: false });

    await usuario.click(await screen.findByRole('button', { name: /Ver a pista inteira/ }));
    await usuario.keyboard('z');
    expect(screen.getByRole('button', { name: /Ver a pista inteira/ })).toBeVisible();
    // A velocidade do seu carro aparece no canto da pista.
    expect(screen.getByText('km/h')).toBeInTheDocument();
  }, 20_000);

  it('a classificação: escolhas antes de cada chance, o grid e as luzes da largada', async () => {
    conectar();
    localStorage.setItem('drs:largada-automatica', '0');
    const corrida = servidorDeCorrida({ circuito: 'monza' });
    servidor.use(...corrida.rotas);
    const { usuario } = renderizar('/corrida');

    await personalizar(usuario);
    await usuario.selectOptions(await screen.findByLabelText('Pista'), 'monza');
    await usuario.click(screen.getByRole('checkbox', { name: /Largar sem classificação/ }));
    await usuario.click(screen.getByRole('button', { name: 'Largar' }));

    // Q1: esperar a segunda chance. Sem tempo marcado, nela só dá para sair.
    expect(await screen.findByRole('img', { name: 'Pneu novo: 4 de 4 jogos' })).toBeVisible();
    // Nas primeiras classificações, sem o vácuo e o rival: uma novidade por vez.
    expect(screen.queryByText(/Rival do dia/)).toBeNull();
    await usuario.click(screen.getByRole('button', { name: /Esperar a 2ª chance/ }));
    expect(screen.getByRole('timer')).toBeVisible();
    await usuario.click(screen.getByRole('button', { name: 'Pronto' }));
    await waitFor(() =>
      expect(corrida.pedidos.classificacao[0]).toEqual({
        sair: false,
        pneu: 'usado',
        vacuo: null,
      }),
    );
    expect(await screen.findByRole('region', { name: 'Tempos do Q1' })).toBeVisible();

    await usuario.click(screen.getByRole('button', { name: 'Pular para o grid' }));
    await waitFor(() => expect(corrida.pedidos.classificacao).toHaveLength(6));

    // As luzes: aperte (Espaço) quando apagarem.
    expect(
      await screen.findByRole('heading', { name: 'Luzes da largada' }, { timeout: 5000 }),
    ).toBeVisible();
    await screen.findByText('Apagaram! Vai!', {}, { timeout: 5000 });
    // Rápido demais (menos de 0,1 s) é queimada: espera um pouco antes de apertar.
    await new Promise((resolver) => setTimeout(resolver, 250));
    await usuario.keyboard(' ');
    expect(await screen.findByText(/Reação: \d,\d{3} s/)).toBeVisible();
    expect(corrida.pedidos.reacao?.queimou).toBe(false);
    expect(
      await screen.findByRole('img', { name: /Mapa de Monza/ }, { timeout: 8000 }),
    ).toBeVisible();
  }, 30_000);

  it('valendo pontos pede a conta', async () => {
    guardarNoNavegador();
    const { usuario } = renderizar('/corrida');

    await usuario.click(await screen.findByRole('tab', { name: 'Valendo pontos' }));

    expect(screen.getByText(/Para correr valendo pontos, entre na sua conta/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Achar adversário e largar' })).toBeDisabled();
  });

  it('valendo pontos põe o outro usuário no grid e mostra os pontos', async () => {
    conectar(120);
    const corrida = servidorDeCorrida({
      rival: mello,
      fim: () => ({
        id: '00000000-0000-4000-8000-000000000002',
        tipo: 'ranking',
        venceu: true,
        pontosGanhos: 30,
        adversario: 'Mello',
      }),
    });
    servidor.use(...corrida.rotas);
    const { usuario } = renderizar('/corrida?modo=valendo');

    expect(await screen.findByText(/Você tem 120 pontos · divisão Kart/)).toBeVisible();
    await usuario.click(await screen.findByRole('button', { name: 'Achar adversário e largar' }));
    await chegarNaCorrida(usuario);
    expect(await screen.findByText('@Mello')).toBeVisible();
    await usuario.click(
      await screen.findByRole('button', { name: 'Pular para o fim' }, { timeout: 12000 }),
    );

    expect(await screen.findByText('Você chegou na frente de @Mello!')).toBeVisible();
    expect(screen.getByText('+30 pontos no ranking')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Link do replay' })).toHaveAttribute(
      'href',
      '/corrida/00000000-0000-4000-8000-000000000002',
    );
    expect((corrida.pedidos.largada as { modo: string }).modo).toBe('valendo');
  });
});

describe('desafio de amigo', () => {
  it('desafia o amigo pelo apelido e mostra o placar entre os dois', async () => {
    conectar();
    const corrida = servidorDeCorrida({
      rival: mello,
      fim: () => ({
        id: '00000000-0000-4000-8000-000000000001',
        tipo: 'desafio',
        venceu: true,
        creditosGanhos: 20,
        creditos: 1520,
        adversario: 'Mello',
        placar: { voce: 3, adversario: 2 },
      }),
    });
    servidor.use(...corrida.rotas);
    const { usuario } = renderizar('/corrida?modo=amigo&contra=Mello');

    expect(await screen.findByRole('tab', { name: 'Contra um amigo' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByLabelText('Apelido do amigo')).toHaveValue('Mello');
    await usuario.click(await screen.findByRole('button', { name: 'Desafiar @Mello' }));
    await chegarNaCorrida(usuario);
    await usuario.click(await screen.findByRole('button', { name: 'Pular para o fim' }));

    expect(corrida.pedidos.largada).toEqual({
      modo: 'amigo',
      vaga: 0,
      circuito: PISTA_DO_DIA,
      tamanho: 'normal',
      pneu: 'medio',
      motor: 'normal',
      clima: 'pista',
      apelido: 'Mello',
    });
    expect(await screen.findByText('Placar dos desafios: você 3 × 2 @Mello')).toBeVisible();
  });

  it('cria um link de desafio para mandar ao amigo', async () => {
    conectar();
    let pedido: unknown = null;
    servidor.use(
      http.post('*/api/conta/desafios', async ({ request }) => {
        pedido = await request.json();
        return HttpResponse.json({
          codigo: 'abc123',
          criador: 'Mello',
          circuito: 'interlagos',
          carro: { nome: 'Vermelhinho', equipe: 'ferrari', nota: 60 },
          expiraEm: '2026-12-17T12:00:00.000Z',
        });
      }),
    );
    const { usuario } = renderizar('/corrida?modo=amigo');

    await usuario.click(await screen.findByRole('button', { name: 'Criar link de desafio' }));

    expect(await screen.findByRole('link', { name: /\/desafio\/abc123$/ })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Compartilhar o link' })).toBeVisible();
    expect(pedido).toEqual({
      vaga: 0,
      circuito: PISTA_DO_DIA,
      pneu: 'medio',
      motor: 'normal',
      clima: 'pista',
    });
  });

  it('o amigo abre o link, aceita com o carro dele e vê o placar', async () => {
    conectar();
    const corrida = servidorDeCorrida({
      rival: mello,
      fim: () => ({
        tipo: 'desafio',
        venceu: false,
        creditosGanhos: 20,
        adversario: 'Mello',
        placar: { voce: 2, adversario: 3 },
      }),
    });
    servidor.use(
      http.get('*/api/desafios/abc123', () =>
        HttpResponse.json({
          codigo: 'abc123',
          criador: 'Mello',
          circuito: 'monza',
          carro: { nome: 'Flecha', equipe: 'mercedes', nota: 64 },
          expiraEm: '2026-12-17T12:00:00.000Z',
        }),
      ),
      ...corrida.rotas,
    );
    const { usuario } = renderizar('/desafio/abc123');

    expect(
      await screen.findByRole('heading', { name: '@Mello te desafiou', level: 1 }),
    ).toBeVisible();
    expect(
      screen.getByText(/Em Monza, contra o carro "Flecha" \(Mercedes, nota 64\)/),
    ).toBeVisible();
    expect(screen.queryByLabelText('Pista')).toBeNull();

    await usuario.click(await screen.findByRole('button', { name: 'Aceitar e largar' }));
    await chegarNaCorrida(usuario);
    await usuario.click(await screen.findByRole('button', { name: 'Pular para o fim' }));

    expect(corrida.pedidos.largada).toEqual({
      modo: 'link',
      codigo: 'abc123',
      vaga: 0,
      circuito: 'monza',
      tamanho: 'normal',
      pneu: 'medio',
      motor: 'normal',
      clima: 'pista',
    });
    expect(await screen.findByText('@Mello chegou na sua frente.')).toBeVisible();
    expect(screen.getByText('Placar dos desafios: você 2 × 3 @Mello')).toBeVisible();
  });

  it('quem não tem carro aceita o desafio com o carro grátis da categoria do amigo', async () => {
    conectar();
    servidor.use(
      http.get('*/api/conta/garagem', () => HttpResponse.json({ vagas: [null], exposto: null })),
      http.get('*/api/desafios/abc123', () =>
        HttpResponse.json({
          codigo: 'abc123',
          criador: 'Mello',
          circuito: 'monza',
          carro: { nome: 'Kart da escola', equipe: 'cadillac', nota: 60 },
          categoria: 'KART',
          expiraEm: '2026-12-17T12:00:00.000Z',
        }),
      ),
    );
    renderizar('/desafio/abc123');

    expect(await screen.findByText(/Você corre com o Kart da escola/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Aceitar e largar' })).toBeEnabled();
  });

  it('sem temporada em andamento, a carreira mostra só o começo dela', async () => {
    conectar();
    servidor.use(
      http.get('*/api/conta/carreira', () => HttpResponse.json({ carreira: null })),
      http.get('*/api/carreira/campeoes', () => HttpResponse.json({ campeoes: [] })),
    );
    renderizar('/corrida?modo=carreira');

    expect(await screen.findByRole('button', { name: /Começar/ })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Correr o GP' })).toBeNull();
    expect(screen.queryByRole('group', { name: /Pneu/ })).toBeNull();
  });

  it('link vencido avisa e manda para as corridas', async () => {
    servidor.use(
      http.get('*/api/desafios/velho', () =>
        HttpResponse.json(
          {
            codigo: 'DESAFIO_EXPIRADO',
            mensagem: 'Esse link de desafio não existe ou já expirou.',
          },
          { status: 404 },
        ),
      ),
    );
    renderizar('/desafio/velho');

    expect(await screen.findByText('Esse desafio não existe ou já expirou')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ir para as corridas' })).toBeVisible();
  });
});

describe('grid de pilotos e clima', () => {
  it('a página do grid mostra os 22 pilotos, os carros e como as notas contam', async () => {
    renderizar('/corrida/grid');

    expect(
      await screen.findByRole('heading', { name: 'Quem está no grid', level: 1 }),
    ).toBeVisible();
    expect(await screen.findByText('Andrea Kimi Antonelli')).toBeVisible();
    expect(screen.getByText('Max Verstappen')).toBeVisible();
    expect(screen.getByText(/vale a reserva/)).toBeVisible();
    const [carros, pilotos] = screen.getAllByRole('table');
    expect(within(carros as HTMLElement).getAllByRole('row')).toHaveLength(12);
    expect(within(pilotos as HTMLElement).getAllByRole('row')).toHaveLength(23);
    expect(screen.getByRole('heading', { name: 'Como as notas contam na corrida' })).toBeVisible();
  });

  it('chuva forte escolhida já põe o pneu de chuva e vai no pedido', async () => {
    conectar();
    const corrida = servidorDeCorrida({ circuito: 'interlagos' });
    servidor.use(...corrida.rotas);
    const { usuario } = renderizar('/corrida');

    await personalizar(usuario);
    await usuario.click(await screen.findByRole('radio', { name: /Chuva forte/ }));
    expect(screen.getByRole('radio', { name: 'Chuva' })).toBeChecked();
    await usuario.click(screen.getByRole('button', { name: 'Largar' }));

    await waitFor(() =>
      expect(corrida.pedidos.largada).toMatchObject({ clima: 'forte', pneu: 'chuva' }),
    );
    await chegarNaCorrida(usuario, { classificacao: false });
    expect(
      await within(await screen.findByRole('list', { name: 'Posições' })).findAllByText(
        /Verstappen|Antonelli|Leclerc|Hamilton/,
      ),
    ).toHaveLength(4);
  }, 15_000);
});
