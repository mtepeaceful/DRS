import {
  type CarroMontadoDTO,
  type CarteiraDTO,
  type InventarioDTO,
  oficinaVazia,
  VEICULOS,
} from '@drs/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  adesivoEm,
  areaNaTela,
  cantosDe,
  copiaNaTela,
  girarEAumentar,
  limitarGiro,
} from '../src/features/personalizar/gestos';
import { lugarLivre } from '../src/features/personalizar/itens';
import { renderizar } from './renderizar';
import { servidor } from './servidor';

const CARRO: CarroMontadoDTO = {
  versao: 1,
  nome: 'Foguete',
  base: { ano: 2026, equipe: 'red-bull-racing' },
  pecas: {},
  pintura: null,
  volante: null,
};
const ADESIVO = {
  arte: 'drs',
  ponto: [-0.3, 0.45, 0.68] as [number, number, number],
  normal: [0, 0, 1] as [number, number, number],
  tamanho: 0.6,
  giro: 0,
  opacidade: 1,
  cor: null,
  acabamento: null,
  espelhado: true,
};

function guardarNoNavegador(...carros: CarroMontadoDTO[]) {
  localStorage.setItem('drs:meus-carros', JSON.stringify({ vagas: carros, exposto: 0 }));
}

function guardado(vaga = 0): CarroMontadoDTO {
  return JSON.parse(localStorage.getItem('drs:meus-carros') ?? '{}').vagas[vaga];
}

/** Entra com uma conta que tem esta coleção; devolve o que foi gravado na garagem. */
function entrar(colecao: Record<string, number>) {
  const gravados: { vagas: (CarroMontadoDTO | null)[] }[] = [];
  const inventario: InventarioDTO = { pecas: {}, bases: [], colecao, oficina: oficinaVazia() };
  const carteira: CarteiraDTO = { creditos: 100, pontos: 0, inventario, godMode: false };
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
    http.get('*/api/conta/carteira', () => HttpResponse.json(carteira)),
    http.get('*/api/conta/garagem', () =>
      HttpResponse.json({ vagas: [CARRO, null, null, null, null], exposto: 0 }),
    ),
    http.put('*/api/conta/garagem', async ({ request }) => {
      const corpo = (await request.json()) as { vagas: (CarroMontadoDTO | null)[] };
      gravados.push(corpo);
      return HttpResponse.json(corpo);
    }),
  );
  return gravados;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('Pintura e adesivos', () => {
  it('no kart, troca as peças, desfaz e salva; a de fábrica não ocupa nada', async () => {
    guardarNoNavegador({ ...CARRO, nome: 'Kart', carro: 'carro:kart-padrao' });
    const { usuario } = renderizar('/personalizar');

    expect(await screen.findByRole('tab', { name: 'Peças' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await usuario.click(screen.getByRole('button', { name: /^Flecha/ }));
    await usuario.click(screen.getByRole('button', { name: 'Rodas' }));
    await usuario.click(screen.getByRole('button', { name: /^5 raios/ }));
    await usuario.click(screen.getByRole('button', { name: 'Salvar carro' }));
    expect(await screen.findByText('Já está no seu perfil!')).toBeInTheDocument();
    expect(guardado()).toMatchObject({
      kit: 'bico-flecha.rodas-raios',
      carro: 'carro:kart-padrao',
    });
    expect(screen.getByRole('button', { name: 'Salvar carro' })).toBeDisabled();

    await usuario.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(screen.getByRole('button', { name: /^Lisas/ })).toHaveAttribute('aria-pressed', 'true');
    await usuario.click(screen.getByRole('button', { name: 'Desfazer' }));
    await usuario.click(screen.getByRole('button', { name: 'Salvar carro' }));
    await waitFor(() => expect(guardado()).not.toHaveProperty('kit'));
  });

  it('carro novo só avisa de mudança não salva depois da primeira mudança', async () => {
    const { usuario } = renderizar('/personalizar?equipe=ferrari');

    expect(await screen.findByText('De fábrica')).toBeVisible();
    expect(screen.queryByText('Mudanças não salvas')).toBeNull();
    await usuario.click(await screen.findByRole('tab', { name: 'Pintura' }));
    await usuario.click(screen.getByRole('button', { name: '#c4121c' }));
    expect(screen.getByText('Mudanças não salvas')).toBeVisible();
    await usuario.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(screen.getByText('De fábrica')).toBeVisible();
  });

  it('o F1 abre nas peças de desempenho: um toque põe e salva no carro', async () => {
    guardarNoNavegador(CARRO);
    const { usuario } = renderizar('/personalizar');
    expect(await screen.findByRole('tab', { name: 'Peças' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await usuario.click(screen.getByRole('button', { name: /^Alta carga/ }));
    await usuario.click(screen.getByRole('button', { name: 'Salvar carro' }));
    await waitFor(() => expect(guardado().pecas).not.toEqual({}));
    expect(guardado().nome).toBe('Foguete');
  });

  it('muda a cor e o brilho, desfaz e salva no carro do perfil', async () => {
    guardarNoNavegador(CARRO);
    const { usuario } = renderizar('/personalizar');

    expect(await screen.findByRole('heading', { name: 'Foguete' })).toBeVisible();
    expect(screen.getByText('No seu perfil')).toBeVisible();
    const salvar = screen.getByRole('button', { name: 'Salvar carro' });
    expect(salvar).toBeDisabled();

    await usuario.click(await screen.findByRole('tab', { name: 'Pintura' }));
    await usuario.click(screen.getByRole('button', { name: '#1d3fb0' }));
    await usuario.click(screen.getByRole('button', { name: /^Fosco/ }));
    await usuario.click(screen.getByRole('button', { name: /^Acetinado/ }));
    await usuario.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(screen.getByRole('button', { name: /^Fosco/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Mudanças não salvas')).toBeVisible();

    await usuario.click(salvar);
    expect(await screen.findByText('Já está no seu perfil!')).toBeInTheDocument();
    expect(guardado().pintura).toMatch(/^sua\.1d3fb0\..*\.f\.x\./);
    expect(screen.getByText('No seu perfil')).toBeVisible();
  });

  it('cola adesivos, muda a ordem, a cor e o número, e salva', async () => {
    guardarNoNavegador(CARRO);
    const { usuario } = renderizar('/personalizar');

    await usuario.click(await screen.findByRole('tab', { name: 'Adesivos' }));
    await usuario.click(screen.getByRole('button', { name: /^Listras/ }));
    await usuario.click(screen.getByRole('button', { name: /^Número/ }));
    const numero = screen.getByRole('textbox', { name: 'Número' });
    await usuario.clear(numero);
    await usuario.type(numero, '27');
    await usuario.click(screen.getByRole('button', { name: '#e8b84a' }));

    const lista = screen.getByRole('region', { name: 'No carro' });
    expect(lista).toHaveTextContent('2 de 8');
    const nomes = () =>
      within(lista)
        .getAllByRole('button')
        .map((botao) => botao.textContent);
    expect(nomes()).toEqual(['≡Número 27', '≡Listras']);
    within(lista)
      .getByRole('button', { name: /Listras/ })
      .focus();
    await usuario.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect(nomes()).toEqual(['≡Listras', '≡Número 27']);

    await usuario.click(screen.getByRole('switch', { name: 'Tirar marcas de fábrica' }));
    await usuario.click(screen.getByRole('button', { name: 'Salvar carro' }));
    const { decalques } = guardado();
    expect(decalques?.semOriginais).toBe(true);
    expect(decalques?.camadas.map(({ arte, cor }) => [arte, cor])).toEqual([
      ['numero-27', '#e8b84a'],
      ['listras', null],
    ]);
  });

  it('item de baú dá para provar, mas o botão de salvar vira o do baú', async () => {
    guardarNoNavegador(CARRO);
    const { usuario } = renderizar('/personalizar');

    await usuario.click(await screen.findByRole('tab', { name: 'Pintura' }));
    await usuario.click(await screen.findByRole('button', { name: /Cromado/ }));
    expect(screen.queryByRole('button', { name: 'Salvar carro' })).not.toBeInTheDocument();
    expect(screen.getByText('Você está provando: Cromado')).toBeVisible();
    expect(screen.getByRole('link', { name: /Só em baú/ })).toHaveAttribute(
      'href',
      '/entrar?voltar=/baus',
    );
    expect(guardado().pintura).toBeNull();

    await usuario.click(screen.getByRole('button', { name: /^Brilhante/ }));
    expect(screen.getByRole('button', { name: 'Salvar carro' })).toBeEnabled();
  });

  it('com a conta, a coleção abre o que saiu nos baús e o carro do Senna é usado num toque', async () => {
    const gravados = entrar({ 'pintura:tributo-senna': 1, 'decalque:oracle': 2 });
    const { usuario } = renderizar('/personalizar');

    await usuario.click(await screen.findByRole('tab', { name: /Coleção\s*2 de 77/ }));
    const cartas = within(screen.getByRole('list', { name: 'Coleção' })).getAllByRole('button');
    expect(cartas).toHaveLength(77);
    expect(cartas[2]).toHaveTextContent('Só em baú');

    await usuario.click(screen.getByRole('button', { name: /É seu! Usar agora/ }));
    await usuario.click(screen.getByRole('button', { name: 'Salvar carro' }));
    await waitFor(() => expect(gravados).toHaveLength(1));
    expect(gravados[0]?.vagas[0]?.pintura).toBe('tributo-senna');
  });

  it('o capacete dos baús troca num toque, volta para o do piloto e fica salvo', async () => {
    const gravados = entrar({ 'capacete:galaxia': 1 });
    const { usuario } = renderizar('/personalizar');

    await usuario.click(await screen.findByRole('tab', { name: 'Piloto' }));
    const lista = within(screen.getByRole('list', { name: 'Capacete' }));
    const doPiloto = lista.getByRole('button', { name: /^Do piloto/ });
    expect(doPiloto).toHaveAttribute('aria-pressed', 'true');

    // O que ainda não saiu nos baús dá para provar, mas não para salvar.
    await usuario.click(lista.getByRole('button', { name: /Dragão/ }));
    expect(screen.getByText('Você está provando: Dragão')).toBeVisible();
    await usuario.click(doPiloto);
    expect(doPiloto).toHaveAttribute('aria-pressed', 'true');

    await usuario.click(lista.getByRole('button', { name: /Galáxia/ }));
    await usuario.click(screen.getByRole('button', { name: 'Salvar carro' }));
    await waitFor(() => expect(gravados).toHaveLength(1));
    expect(gravados[0]?.vagas[0]?.capacete).toBe('galaxia');
  });

  it('o macacão e as luvas dos baús entram no carro e ficam salvos', async () => {
    const gravados = entrar({ 'macacao:noturno': 1, 'luva:neon': 1 });
    const { usuario } = renderizar('/personalizar');

    await usuario.click(await screen.findByRole('tab', { name: 'Piloto' }));
    for (const [parte, item] of [
      ['Macacão', /Noturno/],
      ['Luvas', /Neon/],
    ] as const) {
      await usuario.click(screen.getByRole('button', { name: parte }));
      const lista = within(screen.getByRole('list', { name: parte }));
      await usuario.click(lista.getByRole('button', { name: item }));
    }
    await usuario.click(screen.getByRole('button', { name: 'Salvar carro' }));
    await waitFor(() => expect(gravados).toHaveLength(1));
    expect(gravados[0]?.vagas[0]?.traje).toBe('noturno,neon,');
  });

  it('sem nenhum carro, salva o primeiro e a tela continua como está', async () => {
    const { usuario } = renderizar('/personalizar');

    await usuario.click(await screen.findByRole('tab', { name: 'Pintura' }));
    await usuario.click(await screen.findByRole('button', { name: '#c4121c' }));
    await usuario.click(screen.getByRole('button', { name: 'Salvar carro' }));
    expect(await screen.findByText('Já está no seu perfil!')).toBeInTheDocument();
    expect(guardado().pintura).toMatch(/^sua\.c4121c\./);
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeEnabled();
  });

  it('as mudanças não salvas continuam depois de ir ver os baús', async () => {
    guardarNoNavegador(CARRO);
    const { usuario, router } = renderizar('/personalizar');

    await usuario.click(await screen.findByRole('tab', { name: 'Adesivos' }));
    await usuario.click(screen.getByRole('button', { name: /Coroa/ }));
    await router.navigate('/glossario');
    await waitFor(() => expect(screen.queryByRole('tab', { name: 'Adesivos' })).toBeNull());
    await router.navigate('/personalizar');
    expect(await screen.findByRole('region', { name: 'No carro' })).toHaveTextContent('Coroa');
  });
});

describe('Gestos do adesivo', () => {
  /** Uma câmera de lado, sem perspectiva: 100 px por metro. */
  const deLado = ([x, y]: readonly [number, number, number]) => ({
    x: x * 100,
    y: -y * 100,
    visivel: true,
  });

  it('acha o adesivo de cima e o repetido do outro lado', () => {
    const camadas = [ADESIVO, { ...ADESIVO, arte: 'raio', espelhado: false }];
    const toque = { ponto: ADESIVO.ponto, normal: ADESIVO.normal };

    expect(adesivoEm(camadas, () => 2, toque)?.indice).toBe(1);
    const outro = adesivoEm(camadas, () => 2, {
      ponto: [-0.3, 0.45, -0.68],
      normal: [0, 0, -1],
    });
    expect(outro?.indice).toBe(0);
    expect(outro?.camada.normal[2]).toBe(-1);
    expect(adesivoEm(camadas, () => 2, { ponto: [1.5, 0.4, 0.2], normal: [0, 1, 0] })).toBeNull();
  });

  it('os cantos têm o tamanho do adesivo e só aparecem de frente', () => {
    const cantos = cantosDe(ADESIVO, 2);
    const [a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0]] = cantos;
    expect(Math.hypot(...a.map((v, i) => v - (b[i] ?? 0)))).toBeCloseTo(0.6);
    expect(Math.hypot(...b.map((v, i) => v - (c[i] ?? 0)))).toBeCloseTo(0.3);
    expect(areaNaTela(cantos.map((canto) => deLado(canto)))).toBeGreaterThan(0);

    const soDoOutroLado = { ...ADESIVO, normal: [0, 0, -1] as [number, number, number] };
    expect(copiaNaTela({ ...soDoOutroLado, espelhado: false }, 2, deLado)).toBeNull();
    expect(copiaNaTela(soDoOutroLado, 2, deLado)?.camada.normal[2]).toBe(1);
  });

  it('com os dois lados à vista, a moldura fica no que está mais virado', () => {
    const inclinado = { ...ADESIVO, normal: [0, 0.6, 0.8] as [number, number, number] };
    // Quase de cima, do outro lado: o de cá aparece só de raspão.
    const deCima = ([x, y, z]: readonly [number, number, number]) => ({
      x: -x * 100,
      y: -(y * 0.8 + z * 0.6) * 100,
      visivel: true,
    });
    expect(copiaNaTela(inclinado, 2, deCima)?.camada.normal[2]).toBeLessThan(0);
  });

  it('puxar o canto aumenta e gira, com ímã nos ângulos retos e limites', () => {
    const centro = { antes: { x: 0, y: 0 }, agora: { x: 0, y: 0 } };
    expect(
      girarEAumentar(ADESIVO, centro, { antes: { x: 10, y: 0 }, agora: { x: 0, y: 20 } }),
    ).toEqual({ tamanho: 1.2, giro: -90 });
    expect(
      girarEAumentar(ADESIVO, centro, { antes: { x: 10, y: 0 }, agora: { x: 900, y: 9 } }),
    ).toEqual({ tamanho: 2, giro: 0 });
    expect(limitarGiro(190)).toBe(-170);
    expect(limitarGiro(93)).toBe(90);
    expect(limitarGiro(-180)).toBe(-180);
  });

  it('cada adesivo novo chega num lugar livre', () => {
    const primeiro = lugarLivre([]);
    const segundo = lugarLivre([{ ...ADESIVO, ...primeiro }]);
    expect(segundo.ponto).not.toEqual(primeiro.ponto);
    // No kart, os lugares são os do kart.
    const kart = VEICULOS['kart-padrao'];
    expect(kart.ancorasDeDecalque.map(({ ponto }) => ponto)).toContainEqual(
      lugarLivre([], kart).ponto,
    );
  });
});
