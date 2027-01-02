import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import {
  type CarroDoJogo,
  carroPorId,
  CARROS,
  COSMETICOS,
  diarioVazio,
  MAXIMO_DE_BAUS_DE_CORRIDA,
  HORA,
  LIMITE_DE_CARROS,
  montarDaColecao,
  premioDaMissao,
  diaDaCorrida,
  oficinaVazia,
  semanaDoDesafio,
  TOKENS,
  voltasDaCorrida,
} from '@drs/contracts';
import { buildApp } from '../../src/app.js';
import type { EmailDaConta } from '../../src/application/ports/carteiro.js';
import { criarAutenticacao } from '../../src/infra/conta/autenticacao.js';
import { bancoDaContaEmMemoria, novoBancoDaConta } from '../../src/infra/criar-repositorios.js';
import {
  CampeoesRepositoryEmMemoria,
  CarteiraRepositoryEmMemoria,
  CorridaRepositoryEmMemoria,
  EquipeRepositoryEmMemoria,
  GaragemRepositoryEmMemoria,
  ImportacaoRepositoryEmMemoria,
  PilotoRepositoryEmMemoria,
  TrocaRepositoryEmMemoria,
} from '../../src/infra/memoria/repositorios-em-memoria.js';
import { configuracaoDeTeste } from '../support/configuracao.js';

const SITE = 'http://localhost:5173';
const SENHA = 'uma-senha-bem-comprida';

let app: FastifyInstance;
let emails: EmailDaConta[];
let carteiras: CarteiraRepositoryEmMemoria;
let corridas: CorridaRepositoryEmMemoria;
let lista: string[];
let falhas: string[];

/** Desliga e liga o servidor com os mesmos dados (como numa atualização). */
let reiniciar: () => Promise<void>;

async function criarApp({
  limitarTentativas = false,
  carteiroQuebrado = false,
  emailsDoGodMode = [] as string[],
  sortear = undefined as (() => number) | undefined,
  agora = undefined as (() => Date) | undefined,
  veiculoPronto = undefined as ((veiculo: string) => boolean) | undefined,
} = {}) {
  emails = [];
  lista = [];
  falhas = [];
  const equipes = new EquipeRepositoryEmMemoria();
  const dadosDaConta = novoBancoDaConta();
  const garagens = new GaragemRepositoryEmMemoria(() => dadosDaConta.usuarios);
  carteiras = new CarteiraRepositoryEmMemoria();
  corridas = new CorridaRepositoryEmMemoria(() => dadosDaConta.usuarios, garagens, carteiras);
  const subir = () =>
    buildApp(
      {
        equipes,
        pilotos: new PilotoRepositoryEmMemoria(equipes),
        importacoes: new ImportacaoRepositoryEmMemoria(),
        campeoes: new CampeoesRepositoryEmMemoria(),
        garagens,
        carteiras,
        corridas,
        trocas: new TrocaRepositoryEmMemoria(() => dadosDaConta.usuarios, carteiras),
      },
      {
        ...configuracaoDeTeste,
        ...(veiculoPronto ? { veiculoPronto } : {}),
        ...(sortear || agora
          ? {
              relogioDasCorridas: {
                agora: agora ?? (() => new Date()),
                sortear: sortear ?? Math.random,
              },
            }
          : {}),
        conta: {
          urlDoSite: SITE,
          emailsDoGodMode,
          autenticacao: criarAutenticacao({
            segredo: 'segredo-dos-testes-da-conta-com-folga-de-sobra',
            urlDoSite: SITE,
            banco: bancoDaContaEmMemoria(dadosDaConta),
            carteiro: {
              enviar: async (email) => {
                if (carteiroQuebrado) throw new Error('fora do ar');
                emails.push(email);
              },
            },
            newsletter: {
              inscrever: async (email, apelido) => void lista.push(`+${email} ${apelido}`),
              desinscrever: async (email) => void lista.push(`-${email}`),
              esquecer: async (email) => void lista.push(`x${email}`),
            },
            registrarFalha: (_erro, contexto) => void falhas.push(contexto),
            limitarTentativas,
          }),
        },
      },
    );
  app = await subir();
  reiniciar = async () => {
    await app.close();
    app = await subir();
  };
}

afterEach(() => app.close());

function postar(url: string, payload: object, cookie?: string) {
  return app.inject({
    method: 'POST',
    url: `/conta${url}`,
    payload,
    headers: { origin: SITE, ...(cookie ? { cookie } : {}) },
  });
}

/** Põe cartas da asa dianteira na conta, como se tivessem saído nos baús. */
function darCartas(cartas: Record<string, number>, fragmentos = 0) {
  for (const guardada of carteiras.carteiras.values()) {
    guardada.inventario = {
      ...guardada.inventario,
      oficina: {
        ...(guardada.inventario.oficina ?? oficinaVazia()),
        fragmentos,
        cartas,
      },
    };
  }
}

function cookieDe(resposta: { headers: Record<string, unknown> }) {
  const cabecalho = resposta.headers['set-cookie'];
  const lista = Array.isArray(cabecalho) ? cabecalho : [String(cabecalho)];

  return lista.map((cookie) => String(cookie).split(';')[0]).join('; ');
}

function cadastrar(dados: Record<string, unknown> = {}) {
  return postar('/sign-up/email', {
    name: 'Mello',
    username: 'Mello',
    email: 'mello@exemplo.com',
    password: SENHA,
    newsletter: true,
    ...dados,
  });
}

function sessao(cookie: string) {
  return app.inject({ method: 'GET', url: '/conta/get-session', headers: { cookie } });
}

function daConta() {
  const [guardada] = carteiras.carteiras.values();
  if (!guardada) throw new Error('sem carteira');
  return guardada;
}

describe('cadastro', () => {
  it('cria a conta, entra e guarda a sessão num cookie que o JavaScript não lê', async () => {
    await criarApp();

    const resposta = await cadastrar();
    const cookie = String(resposta.headers['set-cookie']);

    expect(resposta.statusCode).toBe(200);
    expect(cookie).toMatch(/^drs\.session_token=/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(resposta.headers['cache-control']).toBe('no-store');

    const atual = await sessao(cookieDe(resposta));

    expect(atual.json()).toMatchObject({
      user: {
        email: 'mello@exemplo.com',
        username: 'mello',
        displayUsername: 'Mello',
        emailVerified: false,
        newsletter: true,
      },
    });
    expect(JSON.stringify(atual.json())).not.toContain(SENHA);
  });

  it('manda o link de confirmação do email', async () => {
    await criarApp();

    await cadastrar();

    expect(emails).toEqual([
      expect.objectContaining({
        tipo: 'confirmar-email',
        para: 'mello@exemplo.com',
        link: expect.stringContaining(`${SITE}/api/conta/verify-email?token=`),
      }),
    ]);
  });

  it('confirma o email pelo link', async () => {
    await criarApp();
    const cookie = cookieDe(await cadastrar());
    const link = new URL(emails[0]?.link ?? '');

    const confirmacao = await app.inject({
      method: 'GET',
      url: link.pathname.replace(/^\/api/, '') + link.search,
    });

    expect(confirmacao.statusCode).toBeLessThan(400);
    expect((await sessao(cookie)).json()).toMatchObject({ user: { emailVerified: true } });
  });

  it.each([
    ['senha curta', { password: 'curta' }, 'PASSWORD_TOO_SHORT'],
    ['apelido com espaço', { username: 'meu apelido' }, 'INVALID_USERNAME'],
    ['apelido curto', { username: 'ab' }, 'USERNAME_TOO_SHORT'],
    ['apelido com palavrão', { username: 'p0rr4_10' }, 'INVALID_USERNAME'],
    ['apelido que parece oficial', { username: 'Admin' }, 'INVALID_USERNAME'],
  ])('recusa %s', async (_caso, dados, codigo) => {
    await criarApp();

    const resposta = await cadastrar(dados);

    expect(resposta.statusCode).toBeGreaterThanOrEqual(400);
    expect(resposta.json()).toMatchObject({ code: codigo });
  });

  it('recusa um apelido que já tem dono, sem diferenciar maiúsculas', async () => {
    await criarApp();
    await cadastrar();

    const resposta = await cadastrar({ email: 'outro@exemplo.com', username: 'MELLO' });

    expect(resposta.json()).toMatchObject({ code: 'USERNAME_IS_ALREADY_TAKEN' });
  });
});

describe('entrar e sair', () => {
  it('entra com a senha certa e sai', async () => {
    await criarApp();
    await cadastrar();

    const entrada = await postar('/sign-in/email', {
      email: 'mello@exemplo.com',
      password: SENHA,
    });
    const cookie = cookieDe(entrada);

    expect(entrada.statusCode).toBe(200);
    expect((await sessao(cookie)).json()).toMatchObject({ user: { username: 'mello' } });

    await postar('/sign-out', {}, cookie);

    expect((await sessao(cookie)).json()).toBeNull();
  });

  it('responde igual para senha errada e para email que não existe', async () => {
    await criarApp();
    await cadastrar();

    const senhaErrada = await postar('/sign-in/email', {
      email: 'mello@exemplo.com',
      password: 'senha-errada-de-proposito',
    });
    const semConta = await postar('/sign-in/email', {
      email: 'ninguem@exemplo.com',
      password: 'senha-errada-de-proposito',
    });

    expect(senhaErrada.statusCode).toBe(401);
    expect(semConta.statusCode).toBe(401);
    expect(senhaErrada.json()).toEqual(semConta.json());
  });

  it('limita as tentativas de entrar', async () => {
    await criarApp({ limitarTentativas: true });
    const tentativa = () =>
      postar('/sign-in/email', { email: 'mello@exemplo.com', password: 'senha-errada-123' });

    for (let i = 0; i < 5; i++) {
      await tentativa();
    }

    expect((await tentativa()).statusCode).toBe(429);
  });

  it('não deixa um IP inventado no X-Forwarded-For zerar o limite', async () => {
    await criarApp({ limitarTentativas: true });
    // Pelo Render: visitante 203.0.113.7 → Cloudflare (104.16.0.1) → proxy interno (10.0.0.5).
    const tentativa = (ip: string, forjado: number) =>
      app.inject({
        method: 'POST',
        url: '/conta/sign-in/email',
        payload: { email: 'mello@exemplo.com', password: 'senha-errada-123' },
        remoteAddress: '10.0.0.5',
        headers: {
          origin: SITE,
          'x-forwarded-for': `198.51.100.${forjado}, ${ip}, 104.16.0.1`,
          'x-drs-ip-do-visitante': `192.0.2.${forjado}`,
        },
      });

    for (let i = 0; i < 5; i++) {
      await tentativa('203.0.113.7', i);
    }

    expect((await tentativa('203.0.113.7', 99)).statusCode).toBe(429);
    // Outro visitante de verdade continua podendo tentar.
    expect((await tentativa('203.0.113.8', 100)).statusCode).not.toBe(429);
  });

  it('recusa pedidos vindos de outro site', async () => {
    await criarApp();
    await cadastrar();

    const resposta = await app.inject({
      method: 'POST',
      url: '/conta/sign-in/email',
      payload: { email: 'mello@exemplo.com', password: SENHA },
      headers: { origin: 'https://site-malicioso.example' },
    });

    expect(resposta.statusCode).toBe(403);
  });

  it('só aceita escrita sem o Origin quando o navegador diz que é do próprio site', async () => {
    await criarApp();
    const cookie = cookieDe(await cadastrar());
    const ligar = (headers: Record<string, string>) =>
      app.inject({
        method: 'PUT',
        url: '/conta/god-mode',
        payload: { ligado: true },
        headers: { cookie, ...headers },
      });

    const semNada = await ligar({});
    expect(semNada.statusCode).toBe(403);
    expect(semNada.json()).toMatchObject({ codigo: 'ORIGEM_RECUSADA' });
    expect((await ligar({ 'sec-fetch-site': 'cross-site' })).statusCode).toBe(403);
    // Do próprio site, passa da origem e para na regra seguinte (a conta não tem god mode).
    expect((await ligar({ 'sec-fetch-site': 'same-origin' })).json()).toMatchObject({
      codigo: 'SEM_GOD_MODE',
    });
  });
});

describe('esqueci a senha', () => {
  it('responde igual para quem tem e quem não tem conta, e só manda email para quem tem', async () => {
    await criarApp();
    await cadastrar();
    emails = [];

    const comConta = await postar('/request-password-reset', {
      email: 'mello@exemplo.com',
      redirectTo: '/nova-senha',
    });
    const semConta = await postar('/request-password-reset', {
      email: 'ninguem@exemplo.com',
      redirectTo: '/nova-senha',
    });

    expect(comConta.json()).toEqual(semConta.json());
    expect(emails).toEqual([expect.objectContaining({ tipo: 'trocar-senha' })]);
  });

  it('troca a senha pelo link e a antiga deixa de valer', async () => {
    await criarApp();
    const antes = cookieDe(await cadastrar());
    await postar('/request-password-reset', {
      email: 'mello@exemplo.com',
      redirectTo: '/nova-senha',
    });
    const token = new URL(emails.at(-1)?.link ?? '').pathname.split('/').at(-1);

    const troca = await postar('/reset-password', {
      token,
      newPassword: 'outra-senha-bem-comprida',
    });
    const comAntiga = await postar('/sign-in/email', {
      email: 'mello@exemplo.com',
      password: SENHA,
    });
    const comNova = await postar('/sign-in/email', {
      email: 'mello@exemplo.com',
      password: 'outra-senha-bem-comprida',
    });

    expect(troca.statusCode).toBe(200);
    expect(comAntiga.statusCode).toBe(401);
    expect(comNova.statusCode).toBe(200);
    expect((await sessao(antes)).json()).toBeNull();
  });
});

describe('newsletter', () => {
  async function confirmarEmail() {
    const link = new URL(emails[0]?.link ?? '');
    await app.inject({ method: 'GET', url: link.pathname.replace(/^\/api/, '') + link.search });
  }

  it('só entra na lista depois de confirmar o email', async () => {
    await criarApp();
    await cadastrar();

    expect(lista).toEqual([]);

    await confirmarEmail();

    expect(lista).toEqual(['+mello@exemplo.com Mello']);
  });

  it('não entra na lista quem não pediu', async () => {
    await criarApp();
    await cadastrar({ newsletter: false });
    await confirmarEmail();

    expect(lista.filter((item) => item.startsWith('+'))).toEqual([]);
  });

  it('sai da lista ao desmarcar e some do serviço ao excluir a conta', async () => {
    await criarApp();
    const cookie = cookieDe(await cadastrar());
    await confirmarEmail();

    await postar('/update-user', { newsletter: false }, cookie);
    await postar('/delete-user', { password: SENHA }, cookie);

    expect(lista).toEqual(['+mello@exemplo.com Mello', '-mello@exemplo.com', 'xmello@exemplo.com']);
  });

  it('cria a conta mesmo com o serviço de email fora do ar', async () => {
    await criarApp({ carteiroQuebrado: true });

    const resposta = await cadastrar();

    expect(resposta.statusCode).toBe(200);
    expect(falhas).toEqual(['confirmar-email']);
  });
});

describe('limites', () => {
  it('recusa corpo maior que 16 KB', async () => {
    await criarApp();

    const resposta = await cadastrar({ name: 'x'.repeat(20 * 1024) });

    expect(resposta.statusCode).toBe(413);
  });
});

describe('garagem na conta', () => {
  const carro = {
    versao: 1,
    nome: 'Vermelhinho',
    base: { ano: 2026, equipe: 'ferrari' },
    pecas: { 'asa-dianteira': 'carga' },
    pintura: null,
    volante: null,
  };

  function guardar(garagem: object, cookie?: string, origin = SITE) {
    return app.inject({
      method: 'PUT',
      url: '/conta/garagem',
      payload: garagem,
      headers: { origin, ...(cookie ? { cookie } : {}) },
    });
  }

  it('exige a conta', async () => {
    await criarApp();

    expect((await app.inject({ method: 'GET', url: '/conta/garagem' })).statusCode).toBe(401);
    expect((await guardar({ vagas: [null, null], exposto: null })).statusCode).toBe(401);
  });

  it('começa vazia, guarda os carros e devolve o que guardou', async () => {
    await criarApp();
    const cookie = cookieDe(await cadastrar());

    const vazia = await app.inject({ method: 'GET', url: '/conta/garagem', headers: { cookie } });
    await postar('/loja/comprar', { categoria: 'asa-dianteira', peca: 'carga' }, cookie);
    const guardada = await guardar({ vagas: [null, carro], exposto: 1 }, cookie);
    const lida = await app.inject({ method: 'GET', url: '/conta/garagem', headers: { cookie } });

    expect(vazia.json()).toEqual({ vagas: Array(LIMITE_DE_CARROS).fill(null), exposto: null });
    expect(guardada.statusCode).toBe(200);
    expect(lida.json()).toEqual({
      vagas: [null, carro, ...Array(LIMITE_DE_CARROS - 2).fill(null)],
      exposto: 1,
    });
  });

  it('recusa carro fora da regra, vagas acima do limite e pedido de outro site', async () => {
    await criarApp();
    const cookie = cookieDe(await cadastrar());

    const foraDaRegra = await guardar(
      { vagas: [{ ...carro, pecas: { 'asa-dianteira': 'foguete' } }, null], exposto: 0 },
      cookie,
    );
    const vagasDemais = await guardar(
      { vagas: Array(LIMITE_DE_CARROS + 1).fill(carro), exposto: 0 },
      cookie,
    );
    const deFora = await guardar(
      { vagas: [carro, null], exposto: 0 },
      cookie,
      'https://site-malicioso.example',
    );

    expect(foraDaRegra.statusCode).toBe(422);
    expect(foraDaRegra.json()).toMatchObject({ codigo: 'CARRO_FORA_DA_REGRA' });
    expect(vagasDemais.statusCode).toBe(400);
    expect(deFora.statusCode).toBe(403);
  });
});

describe('perfil público e vitrine', () => {
  const ferrari = {
    versao: 1,
    nome: 'Vermelhinho',
    base: { ano: 2026, equipe: 'ferrari' },
    pecas: {},
    pintura: null,
    volante: null,
  };
  const audi = { ...ferrari, nome: 'Prata', base: { ano: 2026, equipe: 'audi' } };

  async function confirmar() {
    const link = new URL(emails.at(-1)?.link ?? '');
    await app.inject({ method: 'GET', url: link.pathname.replace(/^\/api/, '') + link.search });
  }

  async function guardar(cookie: string, garagem: object) {
    const resposta = await app.inject({
      method: 'PUT',
      url: '/conta/garagem',
      payload: garagem,
      headers: { origin: SITE, cookie },
    });
    expect(resposta.statusCode).toBe(200);
  }

  it('só mostra o perfil de quem confirmou o email, com o carro exposto', async () => {
    await criarApp();
    const cookie = cookieDe(await cadastrar());
    await guardar(cookie, { vagas: [audi, ferrari], exposto: 1 });

    const antes = await app.inject({ method: 'GET', url: '/perfis/mello' });
    await confirmar();
    const depois = await app.inject({ method: 'GET', url: '/perfis/MELLO' });

    expect(antes.statusCode).toBe(404);
    expect(depois.statusCode).toBe(200);
    expect(depois.json()).toMatchObject({ apelido: 'Mello', carro: ferrari });
    expect(depois.json()).not.toHaveProperty('email');
    expect((await app.inject({ method: 'GET', url: '/perfis/ninguem' })).statusCode).toBe(404);
  });

  it('perfil sem carro exposto volta com o carro vazio', async () => {
    await criarApp();
    await cadastrar();
    await confirmar();

    const perfil = await app.inject({ method: 'GET', url: '/perfis/mello' });

    expect(perfil.json()).toMatchObject({ apelido: 'Mello', carro: null });
  });

  it('cada pessoa curte a garagem dos outros uma vez, e o ranking ordena por curtidas', async () => {
    await criarApp();
    const mello = cookieDe(await cadastrar());
    await confirmar();
    await guardar(mello, { vagas: [ferrari], exposto: 0 });
    const gabi = cookieDe(
      await cadastrar({ email: 'gabi@exemplo.com', username: 'Gabi', newsletter: false }),
    );
    await confirmar();
    await guardar(gabi, { vagas: [audi], exposto: 0 });
    const curtir = (cookie: string, apelido: string, sim = true) =>
      app.inject({
        method: 'POST',
        url: '/conta/curtidas',
        payload: { apelido, curtir: sim },
        headers: { origin: SITE, cookie },
      });
    const nomes = async (url: string) =>
      (await app.inject({ method: 'GET', url }))
        .json()
        .carros.map((item: { apelido: string }) => item.apelido);

    expect((await curtir(mello, 'mello')).json()).toMatchObject({ codigo: 'PROPRIA_GARAGEM' });
    expect((await curtir(mello, 'ninguem')).statusCode).toBe(404);
    expect(await nomes('/garagens?ranking=dia')).toEqual([]);

    await curtir(gabi, 'MELLO');
    expect((await curtir(gabi, 'mello')).json()).toEqual({ curtidas: 1 });
    expect(await nomes('/garagens?ranking=semana')).toEqual(['Mello']);
    expect(await nomes('/garagens')).toEqual(['Gabi', 'Mello']);
    const minhas = await app.inject({
      method: 'GET',
      url: '/conta/curtidas',
      headers: { cookie: gabi },
    });
    expect(minhas.json()).toEqual({ apelidos: ['mello'] });
    const perfil = await app.inject({ method: 'GET', url: '/perfis/mello' });
    expect(perfil.json()).toMatchObject({ curtidas: 1 });

    expect((await curtir(gabi, 'mello', false)).json()).toEqual({ curtidas: 0 });
    expect(await nomes('/garagens?ranking=dia')).toEqual([]);
  });

  it('a vitrine lista os carros expostos de quem confirmou, filtrando por equipe', async () => {
    await criarApp();
    const mello = cookieDe(await cadastrar());
    await confirmar();
    await guardar(mello, { vagas: [ferrari, null], exposto: 0 });
    const outro = cookieDe(
      await cadastrar({ email: 'gabi@exemplo.com', username: 'Gabi', newsletter: false }),
    );
    await confirmar();
    await guardar(outro, { vagas: [audi, null], exposto: 0 });
    const semConfirmar = cookieDe(
      await cadastrar({ email: 'novo@exemplo.com', username: 'Novato', newsletter: false }),
    );
    await guardar(semConfirmar, { vagas: [audi, null], exposto: 0 });

    const todos = await app.inject({ method: 'GET', url: '/garagens' });
    const daAudi = await app.inject({ method: 'GET', url: '/garagens?equipe=audi' });

    expect(todos.json().carros.map((item: { apelido: string }) => item.apelido)).toEqual([
      'Gabi',
      'Mello',
    ]);
    expect(daAudi.json().carros).toEqual([
      { apelido: 'Gabi', carro: audi, atualizadoEm: expect.any(String), curtidas: 0 },
    ]);
  });
});

describe('god mode', () => {
  const godMode = {
    versao: 1,
    nome: 'Sem limite',
    base: { ano: 2026, equipe: 'haas' },
    pecas: { 'asa-dianteira': 'evolucao', motor: 'atualizacao-de-fabrica' },
    pintura: null,
    volante: null,
    godMode: true,
  };

  async function confirmar() {
    const link = new URL(emails.at(-1)?.link ?? '');
    await app.inject({ method: 'GET', url: link.pathname.replace(/^\/api/, '') + link.search });
  }

  function chave(cookie: string, ligado: boolean) {
    return app.inject({
      method: 'PUT',
      url: '/conta/god-mode',
      payload: { ligado },
      headers: { origin: SITE, cookie },
    });
  }

  function guardar(cookie: string, garagem: object) {
    return app.inject({
      method: 'PUT',
      url: '/conta/garagem',
      payload: garagem,
      headers: { origin: SITE, cookie },
    });
  }

  it('só a conta da lista, com email confirmado, liga o god mode', async () => {
    await criarApp({ emailsDoGodMode: ['mello@exemplo.com'] });
    const cookie = cookieDe(await cadastrar());

    expect((await chave(cookie, true)).statusCode).toBe(403);
    await confirmar();
    const estado = await app.inject({ method: 'GET', url: '/conta/god-mode', headers: { cookie } });
    expect(estado.json()).toEqual({ pode: true, ligado: false });

    const ligado = await chave(cookie, true);
    expect(ligado.json()).toEqual({ pode: true, ligado: true });
    expect(
      (await app.inject({ method: 'GET', url: '/conta/god-mode', headers: { cookie } })).json(),
    ).toEqual({ pode: true, ligado: true });

    const outro = cookieDe(
      await cadastrar({ email: 'gabi@exemplo.com', username: 'Gabi', newsletter: false }),
    );
    await confirmar();
    expect((await chave(outro, true)).statusCode).toBe(403);
    expect((await chave(cookie, true)).statusCode).toBe(200);
  });

  it('ninguém liga o god mode pelo update-user da conta', async () => {
    await criarApp({ emailsDoGodMode: ['mello@exemplo.com'] });
    const cookie = cookieDe(await cadastrar({ email: 'gabi@exemplo.com', username: 'Gabi' }));
    await confirmar();

    await postar('/update-user', { godModeLigado: true }, cookie);

    expect((await sessao(cookie)).json().user.godModeLigado).toBe(false);
  });

  it('guarda o carro do god mode só com a chave ligada, e ele fica depois de desligar', async () => {
    await criarApp({ emailsDoGodMode: ['mello@exemplo.com'] });
    const cookie = cookieDe(await cadastrar());
    await confirmar();

    const desligado = await guardar(cookie, { vagas: [godMode, null], exposto: 0 });
    expect(desligado.statusCode).toBe(422);
    expect(desligado.json()).toMatchObject({ codigo: 'GOD_MODE_DESLIGADO' });

    await chave(cookie, true);
    expect((await guardar(cookie, { vagas: [godMode, null], exposto: 0 })).statusCode).toBe(200);

    await chave(cookie, false);
    const outroCarro = { ...godMode, godMode: undefined, nome: 'Normal', pecas: {} };
    expect((await guardar(cookie, { vagas: [godMode, outroCarro], exposto: 1 })).statusCode).toBe(
      200,
    );
    expect(
      (await guardar(cookie, { vagas: [{ ...godMode, nome: 'Outro' }, outroCarro], exposto: 1 }))
        .statusCode,
    ).toBe(422);

    const perfil = await app.inject({ method: 'GET', url: '/perfis/mello' });
    expect(perfil.statusCode).toBe(200);
  });

  describe('com tudo liberado', () => {
    const naCarteira = async (cookie: string) =>
      (await app.inject({ method: 'GET', url: '/conta/carteira', headers: { cookie } })).json();

    async function ligar() {
      await criarApp({ emailsDoGodMode: ['mello@exemplo.com'] });
      const cookie = cookieDe(await cadastrar());
      await confirmar();
      await postar('/diario/check-in', {}, cookie);
      const antes = structuredClone(daConta());
      const real = await naCarteira(cookie);
      await chave(cookie, true);
      return { cookie, antes, real };
    }

    it('libera carros, peças, visuais e tokens, e desligar traz tudo de volta como estava', async () => {
      const { cookie, antes, real } = await ligar();
      const { inventario } = await naCarteira(cookie);

      for (const { id } of COSMETICOS.filter(({ gratis }) => !gratis)) {
        expect(inventario.colecao).toHaveProperty([id]);
      }
      for (const { id, origem } of CARROS) {
        if (origem !== 'base') expect(inventario.colecao).toHaveProperty([id]);
      }
      expect(Object.keys(inventario.piloto.tokens)).toHaveLength(TOKENS.length);
      expect(inventario.bases).toHaveLength(11);

      // Gasta, ganha e escolhe de tudo.
      expect((await postar('/oficina/baus-de-teste', {}, cookie)).statusCode).toBe(200);
      for (let vez = 0; vez < 3; vez += 1) {
        expect((await postar('/diario/bau', { tipo: 'diario' }, cookie)).statusCode).toBe(200);
        expect((await postar('/diario/girar', {}, cookie)).statusCode).toBe(200);
        expect((await postar('/diario/check-in', {}, cookie)).statusCode).toBe(200);
      }
      const evoluida = await postar(
        '/loja/evoluir',
        { categoria: 'motor', peca: 'evolucao' },
        cookie,
      );
      expect(evoluida.json().inventario.pecas['motor:evolucao']).toBe(2);
      const doSenna = (await postar('/diario/token', { token: 'senna', slot: 0 }, cookie)).json();
      expect(JSON.stringify(doSenna.carteira.inventario.piloto)).toContain('senna');
      const borda = await postar('/diario/visual', { titulo: 'promessa', borda: 'bronze' }, cookie);
      expect(borda.statusCode).toBe(200);
      expect((await naCarteira(cookie)).inventario.pecas['motor:evolucao']).toBe(2);

      // O emprestado não vai para o banco, nem na carteira de teste.
      const guardado = daConta().inventario;
      expect(Object.keys(guardado.godMode?.pecas ?? {}).length).toBeLessThan(
        Object.keys(inventario.pecas).length,
      );
      expect(daConta().creditos).toBe(antes.creditos);
      expect({ ...guardado, godMode: undefined }).toEqual({
        ...antes.inventario,
        godMode: undefined,
      });

      await chave(cookie, false);
      expect(await naCarteira(cookie)).toEqual(real);
    });

    it('os baús de teste aparecem e abrem até o fim', async () => {
      const { cookie } = await ligar();
      const dados = (await postar('/oficina/baus-de-teste', {}, cookie)).json();
      const quantos = dados.inventario.oficina.baus.length;
      expect(quantos).toBeGreaterThanOrEqual(10);

      for (let vez = 0; vez < quantos; vez += 1) {
        const aberto = await postar('/diario/bau', { tipo: 'guardado' }, cookie);
        expect(aberto.statusCode).toBe(200);
        expect(aberto.json().abertura.cartas.length).toBeGreaterThan(0);
      }
      expect((await naCarteira(cookie)).inventario.oficina.baus).toHaveLength(0);
    });

    it('corre com qualquer carro da coleção', async () => {
      const { cookie } = await ligar();
      const carros = CARROS.filter(({ origem }) => origem !== 'base');
      const doBau = carros.at(-1);
      const carro = { ...godMode, pecas: {}, carro: `carro:${doBau?.id.replace(/^carro:/, '')}` };
      expect((await guardar(cookie, { vagas: [carro, null], exposto: 0 })).statusCode).toBe(200);

      const inicio = await postar(
        '/corridas',
        {
          modo: 'valendo',
          vaga: 0,
          circuito: 'interlagos',
          tamanho: 'curta',
          pneu: 'medio',
          motor: 'normal',
          classificacao: false,
        },
        cookie,
      );
      expect(inicio.statusCode).toBe(200);
      const fim = await postar(`/corridas/${inicio.json().id}/fim`, {}, cookie);
      expect(fim.statusCode).toBe(200);
    });

    it('vender e a venda automática mexem só no inventário de teste', async () => {
      const { cookie, antes, real } = await ligar();
      const autovenda = { raridades: ['comum'], guardarDosCarros: true };
      expect((await postar('/inventario/autovenda', autovenda, cookie)).statusCode).toBe(200);
      const itens = [{ chave: 'motor:evolucao', repetidas: 0, inteira: true }];
      const vendida = await postar('/inventario/vender', { itens }, cookie);
      expect(vendida.json().creditos).toBeGreaterThan(real.creditos);

      expect(daConta().creditos).toBe(antes.creditos);
      expect(daConta().inventario.godMode?.autovenda).toEqual(autovenda);
      await chave(cookie, false);
      expect(await naCarteira(cookie)).toEqual(real);
    });

    it('não troca cartas de teste com amigos', async () => {
      const { cookie } = await ligar();
      const lia = await cadastrar({ username: 'Lia', email: 'lia@exemplo.com' });
      await confirmar();
      expect(lia.statusCode).toBe(200);
      const convite = { apelido: 'lia', da: 'motor:evolucao', quer: 'freios:pincas' };
      expect((await postar('/trocas', convite, cookie)).json()).toMatchObject({
        codigo: 'TROCA_NO_GOD_MODE',
      });
    });

    it('conta comum não ganha nada disso', async () => {
      await criarApp({ emailsDoGodMode: ['outro@exemplo.com'] });
      const cookie = cookieDe(await cadastrar());
      await confirmar();
      await chave(cookie, true);

      expect(await naCarteira(cookie)).toMatchObject({ godMode: false });
      expect((await naCarteira(cookie)).inventario.piloto?.tokens?.senna).toBeUndefined();
      expect((await postar('/oficina/baus-de-teste', {}, cookie)).statusCode).toBe(403);
    });
  });
});

describe('loja da garagem', () => {
  const carro = {
    versao: 1,
    nome: 'Vermelhinho',
    base: { ano: 2026, equipe: 'ferrari' },
    pecas: { 'asa-dianteira': 'carga' },
    pintura: null,
    volante: null,
  };

  function carteira(cookie: string) {
    return app.inject({ method: 'GET', url: '/conta/carteira', headers: { cookie } });
  }

  function guardar(cookie: string, garagem: object) {
    return app.inject({
      method: 'PUT',
      url: '/conta/garagem',
      payload: garagem,
      headers: { origin: SITE, cookie },
    });
  }

  it('começa com 800 créditos e o inventário vazio', async () => {
    await criarApp();
    const cookie = cookieDe(await cadastrar());

    expect((await app.inject({ method: 'GET', url: '/conta/carteira' })).statusCode).toBe(401);
    expect((await carteira(cookie)).json()).toEqual({
      creditos: 800,
      pontos: 0,
      inventario: {
        pecas: {},
        bases: [],
        // O carro da primeira liga já é seu.
        colecao: { 'carro:kart-padrao': 1 },
        oficina: expect.objectContaining({ fragmentos: 0, baus: expect.any(Array) }),
      },
      godMode: false,
    });
    expect((await carteira(cookie)).json().inventario.oficina.baus).toHaveLength(3);
  });

  it('Oficina: abre os 3 baús de boas-vindas, e sem baú recusa', async () => {
    await criarApp();
    const cookie = cookieDe(await cadastrar());

    for (let vez = 0; vez < 3; vez += 1) {
      const aberto = await postar('/diario/bau', { tipo: 'guardado' }, cookie);
      expect(aberto.statusCode).toBe(200);
      expect(aberto.json()).toMatchObject({
        abertura: { bau: 'guardado' },
        carteira: { inventario: { oficina: { abertos: vez + 1 } } },
      });
      expect(aberto.json().abertura.cartas.length).toBeGreaterThan(0);
    }
    expect((await carteira(cookie)).json().inventario.oficina.baus).toHaveLength(0);

    const semBau = await postar('/diario/bau', { tipo: 'guardado' }, cookie);
    expect(semBau.statusCode).toBe(409);
    expect(semBau.json()).toMatchObject({ codigo: 'SEM_BAU' });
    // Baús de teste só no god mode.
    expect((await postar('/oficina/baus-de-teste', {}, cookie)).statusCode).toBe(403);
  });

  it('Oficina: melhorar pede cartas, e os fragmentos completam as que faltam', async () => {
    await criarApp();
    const cookie = cookieDe(await cadastrar());
    const pedido = { categoria: 'asa-dianteira', peca: 'carga' };
    const chave = 'asa-dianteira:carga';

    await postar('/loja/comprar', pedido, cookie);
    for (const guardada of carteiras.carteiras.values()) guardada.creditos = 10_000;
    const semCartas = await postar('/loja/evoluir', pedido, cookie);
    expect(semCartas.statusCode).toBe(409);
    expect(semCartas.json()).toMatchObject({ codigo: 'FALTAM_CARTAS' });

    darCartas({ [chave]: 7 });
    expect((await postar('/loja/evoluir', pedido, cookie)).json()).toMatchObject({
      inventario: { pecas: { [chave]: 2 }, oficina: { cartas: { [chave]: 2 } } },
    });

    darCartas({ [chave]: 8 }, 100);
    expect((await postar('/loja/evoluir', pedido, cookie)).json()).toMatchObject({
      codigo: 'FALTAM_CARTAS',
    });
    const completada = await postar('/loja/evoluir', { ...pedido, comFragmentos: true }, cookie);
    expect(completada.json()).toMatchObject({ inventario: { pecas: { [chave]: 3 } } });
    expect(completada.json().inventario.oficina.fragmentos).toBeLessThan(100);
  });

  it('compra, evolui e vende uma peça, cobrando e devolvendo os créditos', async () => {
    // Num dia sem a missão "melhorar uma peça": o prêmio dela mudaria o saldo.
    await criarApp({ agora: () => new Date('2026-12-28T12:00:00.000Z') });
    const cookie = cookieDe(await cadastrar());

    const comprada = await postar(
      '/loja/comprar',
      { categoria: 'asa-dianteira', peca: 'carga' },
      cookie,
    );
    expect(comprada.json()).toMatchObject({
      creditos: 300,
      inventario: { pecas: { 'asa-dianteira:carga': 1 } },
    });

    const repetida = await postar(
      '/loja/comprar',
      { categoria: 'asa-dianteira', peca: 'carga' },
      cookie,
    );
    expect(repetida.json()).toMatchObject({ codigo: 'JA_TEM_A_PECA' });

    darCartas({ 'asa-dianteira:carga': 5 });
    const evoluida = await postar(
      '/loja/evoluir',
      { categoria: 'asa-dianteira', peca: 'carga' },
      cookie,
    );
    expect(evoluida.json()).toMatchObject({
      creditos: 50,
      inventario: { pecas: { 'asa-dianteira:carga': 2 } },
    });

    const vendida = await postar(
      '/loja/vender',
      { categoria: 'asa-dianteira', peca: 'carga' },
      cookie,
    );
    expect(vendida.json()).toMatchObject({ creditos: 425, inventario: { pecas: {} } });
  });

  it('recusa sem créditos, peça grátis e peça que não existe', async () => {
    await criarApp();
    const cookie = cookieDe(await cadastrar());

    for (const peca of ['evolucao', 'carga', 'arrasto']) {
      await postar('/loja/comprar', { categoria: 'asa-dianteira', peca }, cookie);
    }
    const semCreditos = await postar(
      '/loja/comprar',
      { categoria: 'assoalho', peca: 'borda' },
      cookie,
    );
    const gratis = await postar('/loja/comprar', { categoria: 'pneus', peca: 'macio' }, cookie);
    const inventada = await postar(
      '/loja/comprar',
      { categoria: 'asa-dianteira', peca: 'foguete' },
      cookie,
    );

    expect(semCreditos.statusCode).toBe(409);
    expect(semCreditos.json()).toMatchObject({ codigo: 'CREDITOS_INSUFICIENTES' });
    expect(gratis.json()).toMatchObject({ codigo: 'PECA_GRATIS' });
    expect(inventada.statusCode).toBe(404);
  });

  it('só guarda carro com as peças compradas, e não vende peça em uso', async () => {
    await criarApp();
    const cookie = cookieDe(await cadastrar());

    const semAPeca = await guardar(cookie, { vagas: [carro, null], exposto: 0 });
    expect(semAPeca.statusCode).toBe(422);
    expect(semAPeca.json()).toMatchObject({ codigo: 'PECA_NAO_COMPRADA' });

    await postar('/loja/comprar', { categoria: 'asa-dianteira', peca: 'carga' }, cookie);
    expect((await guardar(cookie, { vagas: [carro, null], exposto: 0 })).statusCode).toBe(200);

    const emUso = await postar(
      '/loja/vender',
      { categoria: 'asa-dianteira', peca: 'carga' },
      cookie,
    );
    expect(emUso.json()).toMatchObject({ codigo: 'PECA_EM_USO' });
  });

  it('só guarda no carro a pintura, o adesivo e o capacete que saíram de um baú', async () => {
    await criarApp();
    const cookie = cookieDe(await cadastrar());
    const adesivo = {
      arte: 'raio',
      ponto: [0, 0.45, 0.68],
      normal: [0, 0, 1],
      tamanho: 0.6,
      giro: 0,
      opacidade: 1,
      cor: null,
      acabamento: null,
      espelhado: true,
    };
    const comAdesivo = {
      ...carro,
      pecas: {},
      decalques: { semOriginais: false, camadas: [adesivo] },
    };

    // O carro sem nada de baú entra (e cria a carteira).
    const semAdesivo = { ...carro, pecas: {} };
    expect((await guardar(cookie, { vagas: [semAdesivo, null], exposto: 0 })).statusCode).toBe(200);

    const semGanhar = await guardar(cookie, { vagas: [comAdesivo, null], exposto: 0 });
    expect(semGanhar.statusCode).toBe(422);
    expect(semGanhar.json()).toMatchObject({ codigo: 'VISUAL_NAO_GANHO' });

    for (const guardada of carteiras.carteiras.values()) {
      guardada.inventario = { ...guardada.inventario, colecao: { 'decalque:raio': 1 } };
    }
    const ganho = await guardar(cookie, { vagas: [comAdesivo, null], exposto: 0 });
    expect(ganho.statusCode).toBe(200);
    expect(ganho.json().vagas[0].decalques.camadas).toEqual([adesivo]);

    // A garagem cheia, com os 8 adesivos em cada carro, passa de 16 KB e entra.
    const cheio = {
      ...comAdesivo,
      decalques: { semOriginais: false, camadas: Array(8).fill(adesivo) },
    };
    const garagemCheia = { vagas: Array(LIMITE_DE_CARROS).fill(cheio), exposto: 0 };
    expect(JSON.stringify(garagemCheia).length).toBeGreaterThan(16 * 1024);
    expect((await guardar(cookie, garagemCheia)).statusCode).toBe(200);

    // O capacete segue a mesma regra.
    const comCapacete = { ...semAdesivo, capacete: 'galaxia' };
    const semCapacete = await guardar(cookie, { vagas: [comCapacete, null], exposto: 0 });
    expect(semCapacete.json()).toMatchObject({ codigo: 'VISUAL_NAO_GANHO' });
    for (const guardada of carteiras.carteiras.values()) {
      guardada.inventario = { ...guardada.inventario, colecao: { 'capacete:galaxia': 1 } };
    }
    const comEle = await guardar(cookie, { vagas: [comCapacete, null], exposto: 0 });
    expect(comEle.json().vagas[0].capacete).toBe('galaxia');
  });

  it('sem teto de gastos: guarda o carro com todas as peças caras e ainda evolui', async () => {
    await criarApp();
    const cookie = cookieDe(await cadastrar());
    const caro = {
      ...carro,
      pecas: {
        'asa-dianteira': 'evolucao',
        'asa-traseira': 'evolucao',
        assoalho: 'borda',
        freios: 'pincas',
      },
    };
    // A 1ª compra cria a carteira; depois ela ganha créditos para o teste.
    await postar('/loja/comprar', { categoria: 'laterais', peca: 'refrigeracao' }, cookie);
    for (const guardada of carteiras.carteiras.values()) guardada.creditos = 10_000;
    for (const [categoria, peca] of Object.entries(caro.pecas)) {
      await postar('/loja/comprar', { categoria, peca }, cookie);
    }
    expect((await guardar(cookie, { vagas: [caro, null], exposto: 0 })).statusCode).toBe(200);

    darCartas({ 'asa-dianteira:evolucao': 5 });
    const evoluida = await postar(
      '/loja/evoluir',
      { categoria: 'asa-dianteira', peca: 'evolucao' },
      cookie,
    );

    expect(evoluida.statusCode).toBe(200);
    expect(evoluida.json().inventario.pecas['asa-dianteira:evolucao']).toBe(2);
  });

  it('as duas primeiras bases são grátis e as outras custam 1.000 créditos', async () => {
    await criarApp();
    const cookie = cookieDe(await cadastrar());
    const haas = { ...carro, nome: 'Haas', base: { ano: 2026, equipe: 'haas' }, pecas: {} };
    const audi = { ...haas, nome: 'Audi', base: { ano: 2026, equipe: 'audi' } };

    expect(
      (await guardar(cookie, { vagas: [{ ...carro, pecas: {} }, null], exposto: 0 })).statusCode,
    ).toBe(200);
    expect((await carteira(cookie)).json().inventario.bases).toEqual(['ferrari']);

    const segunda = await guardar(cookie, { vagas: [{ ...carro, pecas: {} }, haas], exposto: 0 });
    expect(segunda.statusCode).toBe(200);
    expect((await carteira(cookie)).json().inventario.bases).toEqual(['ferrari', 'haas']);

    const terceira = await guardar(cookie, { vagas: [audi, haas], exposto: 0 });
    expect(terceira.json()).toMatchObject({ codigo: 'BASE_NAO_LIBERADA' });

    // Começa com 800: a 3ª base (1.000) só depois de correr um pouco.
    const cedo = await postar('/loja/base', { equipe: 'audi' }, cookie);
    expect(cedo.json()).toMatchObject({ codigo: 'CREDITOS_INSUFICIENTES' });
    for (const carteira of carteiras.carteiras.values()) carteira.creditos = 1500;

    const liberada = await postar('/loja/base', { equipe: 'audi' }, cookie);
    expect(liberada.json()).toMatchObject({
      creditos: 500,
      inventario: { bases: ['ferrari', 'haas', 'audi'] },
    });
    expect((await guardar(cookie, { vagas: [audi, haas], exposto: 0 })).statusCode).toBe(200);
  });

  it('com o god mode ligado, a loja não cobra', async () => {
    await criarApp({ emailsDoGodMode: ['mello@exemplo.com'] });
    const cookie = cookieDe(await cadastrar());
    const link = new URL(emails.at(-1)?.link ?? '');
    await app.inject({ method: 'GET', url: link.pathname.replace(/^\/api/, '') + link.search });
    await app.inject({
      method: 'PUT',
      url: '/conta/god-mode',
      payload: { ligado: true },
      headers: { origin: SITE, cookie },
    });

    const comprada = await postar(
      '/loja/comprar',
      { categoria: 'assoalho', peca: 'borda' },
      cookie,
    );
    expect(comprada.json()).toMatchObject({ creditos: 800, godMode: true });

    const teste = await postar('/oficina/baus-de-teste', {}, cookie);
    expect(teste.json().inventario.oficina.baus).toHaveLength(13);
  });
});

describe('garagem viciante', () => {
  async function entrar() {
    await criarApp();
    const cookie = cookieDe(await cadastrar());
    await postar('/diario/check-in', {}, cookie);
    return cookie;
  }

  it('o baú diamante cobra o preço, traz um troféu e não abre sem créditos', async () => {
    const cookie = await entrar();
    const abrir = () => postar('/diario/bau', { tipo: 'diamante' }, cookie);

    expect((await abrir()).json()).toMatchObject({ codigo: 'CREDITOS_INSUFICIENTES' });
    daConta().creditos = 2600;
    const aberto = (await abrir()).json();
    expect(aberto).toMatchObject({
      abertura: { bau: 'diamante' },
      carteira: { creditos: 100, inventario: { piloto: { trofeus: 2 } } },
    });
    expect(aberto.abertura.cartas.length).toBeGreaterThanOrEqual(15);
  });

  it('o VIP sobe um nível por compra, até o sexto, e aumenta os créditos ganhos', async () => {
    const cookie = await entrar();
    const comprar = () => postar('/diario/vip', {}, cookie);

    expect((await comprar()).json()).toMatchObject({ codigo: 'CREDITOS_INSUFICIENTES' });
    daConta().creditos = 15_100;
    expect((await comprar()).json()).toMatchObject({
      carteira: { creditos: 100, inventario: { vip: 1, visual: { titulo: 'vip', borda: 'vip' } } },
    });
    daConta().creditos = 295_000;
    for (let nivel = 2; nivel <= 6; nivel += 1) {
      expect((await comprar()).json().carteira.inventario.vip).toBe(nivel);
    }
    expect(daConta().creditos).toBe(0);
    expect((await comprar()).json()).toMatchObject({ codigo: 'VIP_NO_MAXIMO' });
    expect(daConta().inventario.colecao).toMatchObject({
      'acabamento:perolado': 1,
      'acabamento:diamantado': 1,
      'macacao:vip': 1,
    });

    const { diario } = daConta().inventario;
    if (!diario) throw new Error('sem diário');
    diario.premios = [{ ...premioDaMissao(diaDaCorrida(new Date()), 'top-10', Date.now()) }];
    Object.assign(diario.premios[0] ?? {}, { creditos: 100 });
    const recebido = (await postar('/diario/receber', {}, cookie)).json();
    expect(recebido.recebido.creditos).toBe(130);
    expect(recebido.carteira.creditos).toBe(130);
  });

  it('a roleta gasta o troféu de boas-vindas e o token já fica em uso', async () => {
    const cookie = await entrar();
    const girado = (await postar('/diario/girar', {}, cookie)).json();
    const { token } = girado.giro;

    expect(girado.giro).toMatchObject({ nivel: 1, resultado: 'novo' });
    expect(girado.carteira.inventario.piloto).toMatchObject({ trofeus: 0, emUso: token });
    expect((await postar('/diario/girar', {}, cookie)).json()).toMatchObject({
      codigo: 'SEM_TROFEU',
    });

    const outro = token === 'senna' ? 'gasly' : 'senna';
    expect((await postar('/diario/token', { token: outro }, cookie)).json()).toMatchObject({
      codigo: 'NAO_TEM_O_TOKEN',
    });
    const sem = (await postar('/diario/token', { token: null }, cookie)).json();
    expect(sem.carteira.inventario.piloto.emUso).toBeUndefined();
  });

  it('o evento da semana paga cada prêmio uma vez', async () => {
    const cookie = await entrar();
    const pegar = () => postar('/diario/evento', {}, cookie);

    expect((await pegar()).json()).toMatchObject({ codigo: 'EVENTO_AINDA_NAO' });
    const { diario } = daConta().inventario;
    if (!diario) throw new Error('sem diário');
    diario.evento = { semana: semanaDoDesafio(new Date()), feito: 999, pegos: 0 };

    expect((await pegar()).json()).toMatchObject({
      premio: { tipo: 'fragmentos' },
      carteira: { inventario: { oficina: { fragmentos: 60 } } },
    });
    expect((await pegar()).json()).toMatchObject({ abertura: { bau: 'ouro' } });
    expect((await pegar()).json()).toMatchObject({
      premio: { tipo: 'trofeus', quantos: 2 },
      carteira: { inventario: { piloto: { trofeus: 3 } } },
    });
    expect((await pegar()).statusCode).toBe(409);
  });

  it('o título e a borda só valem com o nível', async () => {
    const cookie = await entrar();
    const usar = (titulo: string, borda: string) =>
      postar('/diario/visual', { titulo, borda }, cookie);

    expect((await usar('promessa', 'bronze')).json()).toMatchObject({ codigo: 'VISUAL_NAO_GANHO' });
    expect((await usar('inventado', 'bronze')).statusCode).toBe(400);
    const [id] = carteiras.carteiras.keys();
    corridas.progressos.set(id ?? '', {
      xp: 1000,
      sequencia: 0,
      ultimoDia: null,
      missoes: {},
      creditosDoDia: 0,
    });
    const usado = await usar('promessa', 'bronze');
    expect(usado.json().carteira.inventario.visual).toEqual({
      titulo: 'promessa',
      borda: 'bronze',
    });

    // Com o email confirmado, o perfil mostra a escolha para todos.
    const link = new URL(emails.at(-1)?.link ?? '');
    await app.inject({ method: 'GET', url: link.pathname.replace(/^\/api/, '') + link.search });
    const perfil = await app.inject({ method: 'GET', url: '/perfis/mello' });
    expect(perfil.json().visual).toEqual({ titulo: 'promessa', borda: 'bronze' });
  });

  describe('troca entre amigos', () => {
    const MOTOR = 'motor:evolucao';
    const FREIO = 'freios:pincas';

    /** Mello tem cartas do motor e Lia, as dos freios. */
    async function doisAmigos() {
      await criarApp();
      const mello = cookieDe(await cadastrar());
      const lia = cookieDe(
        await cadastrar({ name: 'Lia', username: 'Lia', email: 'lia@exemplo.com' }),
      );
      for (const { link } of emails) {
        const url = new URL(link);
        await app.inject({ method: 'GET', url: url.pathname.replace(/^\/api/, '') + url.search });
      }
      await postar('/diario/check-in', {}, mello);
      await postar('/diario/check-in', {}, lia);
      const [dele, dela] = [...carteiras.carteiras.values()];
      if (!dele || !dela) throw new Error('faltou conta');
      dele.inventario.oficina = { ...oficinaVazia(), cartas: { [MOTOR]: 20 } };
      dela.inventario.oficina = { ...oficinaVazia(), cartas: { [FREIO]: 20 } };
      return { mello, lia };
    }

    const convidar = (cookie: string, dados: object = {}) =>
      postar('/trocas', { apelido: 'lia', da: MOTOR, quer: FREIO, ...dados }, cookie);
    const ver = async (cookie: string) =>
      (await app.inject({ method: 'GET', url: '/conta/trocas', headers: { cookie } })).json();
    const cartasDe = (indice: number) =>
      [...carteiras.carteiras.values()][indice]?.inventario.oficina?.cartas;

    it('convida, aceita e as cartas mudam de dono uma vez só', async () => {
      const { mello, lia } = await doisAmigos();
      const doAmigo = await app.inject({
        method: 'GET',
        url: '/conta/trocas/amigo/Lia',
        headers: { cookie: mello },
      });
      expect(doAmigo.json()).toEqual({ apelido: 'Lia', pecas: [FREIO] });

      expect((await convidar(mello)).json().abertas).toMatchObject([
        { amigo: 'Lia', minha: true, da: MOTOR, recebe: FREIO },
      ]);
      const { abertas } = await ver(lia);
      expect(abertas).toMatchObject([{ amigo: 'Mello', minha: false, da: FREIO, recebe: MOTOR }]);

      const aceitar = (cookie: string) => postar(`/trocas/${abertas[0].id}/aceitar`, {}, cookie);
      expect((await aceitar(mello)).statusCode).toBe(404);
      const aceitas = await Promise.all([aceitar(lia), aceitar(lia)]);
      expect(aceitas.map(({ statusCode }) => statusCode).sort()).toEqual([200, 404]);
      expect(cartasDe(0)).toEqual({ [MOTOR]: 15, [FREIO]: 4 });
      expect(cartasDe(1)).toEqual({ [FREIO]: 15, [MOTOR]: 4 });
      expect(await ver(mello)).toEqual({ abertas: [], restamHoje: 2 });
    });

    it('recusa troca sem cartas, consigo mesmo, com quem não existe e além do limite', async () => {
      const { mello, lia } = await doisAmigos();

      const codigo = async (dados: object) => (await convidar(mello, dados)).json().codigo;
      expect(await codigo({ apelido: 'mello' })).toBe('TROCA_CONSIGO');
      expect(await codigo({ apelido: 'ninguem' })).toBe('PERFIL_NAO_ENCONTRADO');
      expect(await codigo({ da: 'motor:durabilidade' })).toBe('FALTAM_CARTAS');
      expect(await codigo({ quer: 'freios:ventilados' })).toBe('TROCA_NAO_SERVE');

      for (let vez = 0; vez < 3; vez += 1) expect((await convidar(mello)).statusCode).toBe(200);
      expect(await codigo({})).toBe('CONVITES_DEMAIS');

      const { abertas } = await ver(lia);
      for (const { id } of abertas) {
        expect((await postar(`/trocas/${id}/aceitar`, {}, lia)).statusCode).toBe(200);
      }
      expect(await codigo({})).toBe('LIMITE_DE_TROCAS');
    });

    it('quem recebeu recusa e ninguém perde cartas; de fora não dá para mexer', async () => {
      const { mello, lia } = await doisAmigos();
      await convidar(mello);
      const { abertas } = await ver(lia);
      const outro = cookieDe(await cadastrar({ username: 'Teo', email: 'teo@exemplo.com' }));

      const recusar = (cookie: string) => postar(`/trocas/${abertas[0].id}/recusar`, {}, cookie);
      expect((await recusar(outro)).statusCode).toBe(404);
      expect((await recusar(lia)).json().abertas).toEqual([]);
      expect(cartasDe(0)).toEqual({ [MOTOR]: 20 });
    });
  });
});

describe('progressão diária', () => {
  // 15h em Brasília: o dia vira 9 horas depois.
  const INICIO = Date.UTC(2026, 11, 10, 18);
  let instante: number;

  async function entrar() {
    instante = INICIO;
    await criarApp({ agora: () => new Date(instante) });
    return cookieDe(await cadastrar());
  }

  async function painel(cookie: string) {
    return (await app.inject({ method: 'GET', url: '/conta/diario', headers: { cookie } })).json();
  }

  function comBauDaCorrida(tipo: 'comum' | 'ouro', id = 'v1') {
    for (const guardada of carteiras.carteiras.values()) {
      const diario = guardada.inventario.diario ?? diarioVazio();
      const vagas = [...diario.vagas, { id, tipo, ganhoEm: instante, abreEm: null }];
      guardada.inventario = { ...guardada.inventario, diario: { ...diario, vagas } };
    }
  }

  it('pede conta e recusa outra origem', async () => {
    const cookie = await entrar();

    expect((await app.inject({ method: 'GET', url: '/conta/diario' })).statusCode).toBe(401);
    expect((await postar('/diario/check-in', {})).statusCode).toBe(401);
    const deFora = await app.inject({
      method: 'POST',
      url: '/conta/diario/check-in',
      payload: {},
      headers: { origin: 'https://outro.exemplo', cookie },
    });
    expect(deFora.statusCode).toBe(403);
  });

  it('o baú grátis abre uma vez a cada 24 horas do servidor', async () => {
    const cookie = await entrar();
    const abrir = () => postar('/diario/bau', { tipo: 'diario' }, cookie);

    expect((await painel(cookie)).bauGratis.pronto).toBe(true);
    const primeiro = (await abrir()).json();
    expect(primeiro.abertura.bau).toBe('diario');
    expect(primeiro.diario.bauGratis).toEqual({ pronto: false, prontoEm: INICIO + 24 * HORA });

    instante += 24 * HORA - 1;
    expect((await abrir()).json()).toMatchObject({ codigo: 'BAU_AINDA_NAO' });
    instante += 1;
    expect((await abrir()).statusCode).toBe(200);
  });

  describe('inventário de 50', () => {
    const CHAVE = 'asa-dianteira:carga';
    const vender = (cookie: string, item: object) =>
      postar('/inventario/vender', { itens: [{ chave: CHAVE, inteira: false, ...item }] }, cookie);

    async function cheio() {
      const cookie = await entrar();
      await postar('/loja/comprar', { categoria: 'asa-dianteira', peca: 'carga' }, cookie);
      darCartas({ [CHAVE]: 49 });
      return cookie;
    }

    it('cheio, não abre baú nem compra, e nada se perde', async () => {
      const cookie = await cheio();
      const freios = { categoria: 'freios', peca: 'ventilados' };

      expect((await postar('/diario/bau', { tipo: 'diario' }, cookie)).json()).toMatchObject({
        codigo: 'INVENTARIO_CHEIO',
      });
      expect((await postar('/diario/bau', { tipo: 'guardado' }, cookie)).json()).toMatchObject({
        codigo: 'INVENTARIO_CHEIO',
      });
      expect((await postar('/loja/comprar', freios, cookie)).json()).toMatchObject({
        codigo: 'INVENTARIO_CHEIO',
      });
      expect((await painel(cookie)).bauGratis.pronto).toBe(true);
      // Créditos não ocupam lugar: o check-in de hoje segue valendo.
      expect((await postar('/diario/check-in', {}, cookie)).statusCode).toBe(200);
    });

    it('vender uma repetida já abre espaço para o baú', async () => {
      const cookie = await cheio();
      const vendida = (await vender(cookie, { repetidas: 1 })).json();

      expect(vendida.inventario.oficina.cartas[CHAVE]).toBe(48);
      expect(vendida.creditos).toBeGreaterThan(300);
      expect((await postar('/diario/bau', { tipo: 'diario' }, cookie)).statusCode).toBe(200);
    });

    it('não vende mais do que tem, nem em duas partes: ou sai tudo, ou nada', async () => {
      const cookie = await cheio();
      const metade = { chave: CHAVE, repetidas: 30, inteira: false };
      const demais = await postar('/inventario/vender', { itens: [metade, metade] }, cookie);

      expect(demais.statusCode).toBe(409);
      const { inventario } = (
        await app.inject({ method: 'GET', url: '/conta/carteira', headers: { cookie } })
      ).json();
      expect(inventario.oficina.cartas[CHAVE]).toBe(49);
      expect((await vender('', { repetidas: 1 })).statusCode).toBe(401);
    });

    it('a venda automática fica guardada e vende o que sai do baú', async () => {
      const cookie = await entrar();
      const escolha = { raridades: ['comum', 'rara', 'epica'], guardarDosCarros: false };
      const guardada = await postar('/inventario/autovenda', escolha, cookie);
      expect(guardada.json().inventario.autovenda).toEqual(escolha);
      expect(
        (await postar('/inventario/autovenda', { ...escolha, raridades: ['mitica'] }, cookie))
          .statusCode,
      ).toBe(400);

      let vendidas = 0;
      for (let vez = 0; vez < 25; vez += 1) {
        const { abertura } = (await postar('/diario/bau', { tipo: 'diario' }, cookie)).json();
        vendidas += abertura.cartas.filter((carta: { vendida?: number }) => carta.vendida).length;
        instante += 24 * HORA;
      }
      expect(vendidas).toBeGreaterThan(0);
    });
  });

  it('dois pedidos juntos não abrem o baú grátis duas vezes', async () => {
    const cookie = await entrar();
    const respostas = await Promise.all(
      [1, 2, 3].map(() => postar('/diario/bau', { tipo: 'diario' }, cookie)),
    );

    expect(respostas.map(({ statusCode }) => statusCode).sort()).toEqual([200, 409, 409]);
  });

  it('o check-in anda um dia por vez, dá o lendário no 7º e recomeça para quem falta', async () => {
    const cookie = await entrar();
    const resgatar = () => postar('/diario/check-in', {}, cookie);

    const primeiro = (await resgatar()).json();
    expect(primeiro).toMatchObject({
      premio: { tipo: 'creditos', quantos: 60 },
      carteira: { creditos: 860 },
      diario: { checkIn: { dia: 1, resgatado: true } },
    });
    expect((await resgatar()).json()).toMatchObject({ codigo: 'JA_RESGATOU_HOJE' });

    let ultimo = primeiro;
    for (let dia = 2; dia <= 7; dia += 1) {
      instante += 24 * HORA;
      ultimo = (await resgatar()).json();
      expect(ultimo.diario.checkIn).toMatchObject({ dia, sequencia: dia });
    }
    expect(ultimo.abertura.bau).toBe('lendario');
    expect(['epica', 'lendaria', 'mitica']).toContain(ultimo.abertura.cartas[0].raridade);

    instante += 48 * HORA;
    expect((await painel(cookie)).checkIn).toMatchObject({ dia: 1, resgatado: false });
    expect((await resgatar()).json().diario.checkIn).toMatchObject({ dia: 1, sequencia: 1 });
  });

  it('o Baú do Patrocinador só abre com os 3 contratos cumpridos', async () => {
    const cookie = await entrar();

    expect((await painel(cookie)).contratos.lista).toHaveLength(3);
    expect((await postar('/diario/bau', { tipo: 'patrocinador' }, cookie)).json()).toMatchObject({
      codigo: 'FALTA_CONTRATO',
    });
  });

  it('os baús da corrida abrem na hora, um por um ou todos de uma vez', async () => {
    const cookie = await entrar();
    await postar('/diario/check-in', {}, cookie);
    comBauDaCorrida('comum', 'v1');
    comBauDaCorrida('ouro', 'v2');
    comBauDaCorrida('comum', 'v3');

    const um = (await postar('/diario/bau', { tipo: 'vaga', id: 'v1' }, cookie)).json();
    expect(um).toMatchObject({ abertura: { bau: 'comum' } });
    expect(um.diario.vagas).toEqual([
      { id: 'v2', tipo: 'ouro' },
      { id: 'v3', tipo: 'comum' },
    ]);
    expect((await postar('/diario/bau', { tipo: 'vaga', id: 'v1' }, cookie)).json()).toMatchObject({
      codigo: 'SEM_BAU',
    });

    // Os 2 da corrida e os 3 de boas-vindas.
    const todos = (await postar('/diario/bau', { tipo: 'todos' }, cookie)).json();
    expect(todos.abertura.cartas.length).toBeGreaterThanOrEqual(6 + 3 + 3);
    expect(todos.diario.vagas).toEqual([]);
    expect(todos.carteira.inventario.oficina.baus).toEqual([]);
    expect((await postar('/diario/bau', { tipo: 'todos' }, cookie)).json()).toMatchObject({
      codigo: 'SEM_BAU',
    });
  });

  it('o giro cobra a leva, traz um item por giro e não gira sem créditos', async () => {
    const cookie = await entrar();
    await painel(cookie);
    const girar = (nivel: string, quantos: number) =>
      postar('/diario/giro', { nivel, quantos }, cookie);

    const dez = (await girar('normal', 10)).json();
    expect(dez).toMatchObject({ abertura: { bau: 'giro-normal' }, carteira: { creditos: 600 } });
    expect(dez.abertura.cartas).toHaveLength(10);
    expect(dez.carteira.inventario.oficina.giros).toMatchObject({ gasto: 200 });

    expect((await girar('diamante', 50)).json()).toMatchObject({
      codigo: 'CREDITOS_INSUFICIENTES',
    });
    expect((await girar('normal', 7)).statusCode).toBe(400);
    expect((await postar('/diario/giro', { nivel: 'normal', quantos: 1 })).statusCode).toBe(401);
  });

  it('a loja do dia vende até acabar o estoque e troca na virada do dia', async () => {
    const cookie = await entrar();
    await postar('/loja/comprar', { categoria: 'asa-dianteira', peca: 'carga' }, cookie);
    for (const guardada of carteiras.carteiras.values()) guardada.creditos = 10_000;
    instante += 24 * HORA;
    const { ofertas } = await painel(cookie);
    const cartas = ofertas.find((oferta: { tipo: string }) => oferta.tipo === 'cartas');
    const nova = ofertas.find((oferta: { tipo: string }) => oferta.tipo === 'peca');
    const comprar = (id: string) => postar('/diario/oferta', { id }, cookie);

    expect(ofertas).toHaveLength(4);
    for (let vez = 1; vez <= cartas.estoque; vez += 1) {
      expect((await comprar(cartas.id)).json().carteira).toMatchObject({
        creditos: 10_000 - vez * cartas.preco,
        inventario: { oficina: { cartas: { 'asa-dianteira:carga': vez } } },
      });
    }
    expect((await comprar(cartas.id)).json()).toMatchObject({ codigo: 'OFERTA_ESGOTADA' });

    // A 1ª compra cumpriu a missão da garagem de hoje: o prêmio espera o toque.
    const [premio] = (await painel(cookie)).premios;
    expect(premio).toMatchObject({ missao: 'melhorar-peca', recebidoEm: null });
    const receber = (corpo: object) => postar('/diario/receber', corpo, cookie);
    const respostas = await Promise.all([receber({ id: premio.id }), receber({ id: premio.id })]);
    expect(respostas.map(({ statusCode }) => statusCode).sort()).toEqual([200, 409]);
    const recebeu = respostas.find(({ statusCode }) => statusCode === 200)?.json();
    expect(recebeu).toMatchObject({
      carteira: { creditos: 10_050 - cartas.estoque * cartas.preco },
      recebido: { quantos: 1, creditos: 50, xp: 100, nivel: 2, trofeus: 2 },
      diario: { premios: [{ id: premio.id, recebidoEm: expect.any(Number) }] },
    });
    expect((await receber({})).json()).toMatchObject({ codigo: 'JA_RECEBEU' });
    expect((await comprar(nova.id)).json().carteira.inventario.pecas).toMatchObject({
      [`${nova.categoria}:${nova.peca}`]: 1,
    });

    instante += 24 * HORA;
    expect((await comprar(cartas.id)).json()).toMatchObject({ codigo: 'OFERTA_EXPIRADA' });
  });
});

describe('corridas ao vivo', () => {
  const carro = {
    versao: 1,
    nome: 'Vermelhinho',
    base: { ano: 2026, equipe: 'ferrari' },
    pecas: {},
    pintura: null,
    volante: null,
  };
  /** A corrida curta em Interlagos (o padrão lá passa de 40 voltas). */
  const VOLTAS = voltasDaCorrida('interlagos', 'curta');
  const largada = {
    modo: 'treino',
    vaga: 0,
    circuito: 'interlagos',
    tamanho: 'curta',
    pneu: 'medio',
    motor: 'normal',
    classificacao: false,
  };
  const decisao = { box: null, motor: 'normal', boost: false };

  async function confirmar() {
    const link = new URL(emails.at(-1)?.link ?? '');
    await app.inject({ method: 'GET', url: link.pathname.replace(/^\/api/, '') + link.search });
  }

  async function piloto(apelido: string, equipe = 'ferrari') {
    const cookie = cookieDe(
      await cadastrar({ email: `${apelido}@exemplo.com`, username: apelido, newsletter: false }),
    );
    await confirmar();
    await app.inject({
      method: 'PUT',
      url: '/conta/garagem',
      payload: {
        vagas: [{ ...carro, nome: `Carro de ${apelido}`, base: { ano: 2026, equipe } }, null],
        exposto: 0,
      },
      headers: { origin: SITE, cookie },
    });
    return cookie;
  }

  /** As seis chances da classificação com a equipe decidindo. */
  async function classificar(id: string, cookie: string) {
    let resposta = null;
    for (let passo = 0; passo < 6; passo += 1) {
      resposta = (await postar(`/corridas/${id}/classificacao`, { decisao: null }, cookie)).json();
    }
    return resposta;
  }

  async function correr(cookie: string, pedido: object = largada) {
    const inicio = (await postar('/corridas', pedido, cookie)).json();
    const fim = (await postar(`/corridas/${inicio.id}/fim`, {}, cookie)).json();
    return { inicio, ...fim };
  }

  async function correrNaOficina(sorteio: number) {
    // Sorteio e data fixos: os rivais do grid mudam com o dia, e com eles a corrida.
    await criarApp({ sortear: () => sorteio, agora: () => new Date('2026-12-30T12:00:00Z') });
    const cookie = await piloto('Mello');
    await postar('/loja/comprar', { categoria: 'asa-traseira', peca: 'arrasto' }, cookie);
    await app.inject({
      method: 'PUT',
      url: '/conta/garagem',
      payload: { vagas: [{ ...carro, pecas: { 'asa-traseira': 'arrasto' } }, null], exposto: 0 },
      headers: { origin: SITE, cookie },
    });

    return { cookie, oficina: (await correr(cookie)).fim.oficina };
  }

  it('Oficina: a corrida guarda um baú e dá rodagem às peças do carro', async () => {
    const { cookie, oficina } = await correrNaOficina(0.5);

    expect(oficina).toMatchObject({ bau: expect.any(String), semVaga: false, vagas: 1 });
    expect(oficina.maestria).toEqual([
      expect.objectContaining({
        categoria: 'asa-traseira',
        peca: 'arrasto',
        antes: 0,
        voltas: VOLTAS,
      }),
    ]);

    for (const guardada of carteiras.carteiras.values()) {
      const diario = guardada.inventario.diario ?? diarioVazio();
      const cheia = Array.from({ length: MAXIMO_DE_BAUS_DE_CORRIDA }, (_vaga, indice) => ({
        id: `cheia-${indice}`,
        tipo: 'comum' as const,
        ganhoEm: 0,
        abreEm: null,
      }));
      guardada.inventario = { ...guardada.inventario, diario: { ...diario, vagas: cheia } };
    }
    const segunda = await correr(cookie);
    expect(segunda.fim.oficina).toMatchObject({ bau: null, semVaga: true, vagas: 60 });
  });

  it('Oficina: quem abandona não ganha baú, só a rodagem das voltas que andou', async () => {
    // Com este sorteio o carro abandona na volta 2.
    const { oficina } = await correrNaOficina(0.7);

    expect(oficina).toMatchObject({ bau: null, semVaga: false, vagas: 0 });
    expect(oficina.maestria).toEqual([
      expect.objectContaining({ peca: 'arrasto', antes: 0, voltas: 2, depois: 2 }),
    ]);
  });

  it('Oficina: quem abandona depois da metade da corrida leva o baú comum', async () => {
    // Com este sorteio o carro abandona na volta 12 de 15.
    const { oficina } = await correrNaOficina(0.52);

    expect(oficina).toMatchObject({ bau: 'comum', vagas: 1 });
    expect(oficina.maestria).toEqual([expect.objectContaining({ voltas: 12 })]);
  });

  it('o token de piloto soma no carro que larga; o do Senna, mais ainda com chuva', async () => {
    await criarApp();
    const cookie = await piloto('Mello');
    const [dono] = carteiras.carteiras.keys();
    if (!dono) throw new Error('sem carteira');

    async function curvasNaLargada(emUso: string | null, clima: 'seco' | 'forte') {
      const guardada = carteiras.carteiras.get(dono as string);
      if (!guardada) throw new Error('sem carteira');
      guardada.inventario = {
        ...guardada.inventario,
        piloto: {
          trofeus: 0,
          tokens: { leclerc: 1, senna: 1 },
          garantia: { lendaria: 0, mitica: 0 },
          ...(emUso ? { emUso } : {}),
        },
      };
      const inicio = await postar('/corridas', { ...largada, clima }, cookie);
      expect(inicio.statusCode).toBe(200);
      await postar(`/corridas/${inicio.json().id}/volta`, { decisao }, cookie);
      const guardadas = corridas.emAndamentoPorUsuario.get(dono as string)?.dados as {
        carros: { atributos: { curva: number } }[];
      };
      return guardadas.carros[0]?.atributos.curva ?? 0;
    }

    const semToken = await curvasNaLargada(null, 'seco');
    expect((await curvasNaLargada('leclerc', 'seco')) - semToken).toBe(3);
    expect((await curvasNaLargada('senna', 'seco')) - semToken).toBe(6);
    expect((await curvasNaLargada('senna', 'forte')) - semToken).toBe(10);
  });

  it('larga com o grid cheio e anda volta a volta com as suas decisões', async () => {
    await criarApp();
    const cookie = await piloto('Mello');

    const inicio = await postar('/corridas', largada, cookie);
    expect(inicio.statusCode).toBe(200);
    const corrida = inicio.json();
    expect(corrida).toMatchObject({ voltas: VOLTAS, voce: 0, rival: null, circuito: 'interlagos' });
    // Você + os 20 pilotos do kart (2 por equipe), cada um com sigla e número.
    expect(corrida.carros).toHaveLength(21);
    expect(corrida.carros[0]).toMatchObject({ id: expect.any(String), veiculo: 'kart-padrao' });
    expect(corrida.carros[1].piloto).toMatchObject({ sigla: expect.stringMatching(/^[A-Z]{3}$/) });
    expect(corrida.clima).toBe('pista');
    expect(corrida.carros.slice(1).every((c: { id: string }) => c.id.startsWith('oficial:'))).toBe(
      true,
    );
    expect(corrida.voltasDaCorrida).toHaveLength(1);
    expect(JSON.stringify(corrida)).not.toContain('semente');

    const primeira = (
      await postar(
        `/corridas/${corrida.id}/volta`,
        { decisao: { ...decisao, box: 'duro' } },
        cookie,
      )
    ).json();
    expect(primeira.fim).toBeNull();
    expect(primeira.volta.volta).toBe(1);
    expect(primeira.volta.carros[0]).toMatchObject({
      composto: 'duro',
      desgaste: expect.any(Number),
    });
    expect(primeira.volta.carros[0].box).toBeGreaterThan(10);

    let ultima = primeira;
    for (let volta = 2; volta <= VOLTAS; volta += 1) {
      ultima = (await postar(`/corridas/${corrida.id}/volta`, { decisao }, cookie)).json();
    }
    expect(ultima.volta.volta).toBe(VOLTAS);
    // A última volta não fecha: o resultado vem no /fim, quando a tela chega ao fim.
    expect(ultima.fim).toBeNull();
    const fechada = (await postar(`/corridas/${corrida.id}/fim`, {}, cookie)).json();
    expect(fechada.voltas).toEqual([]);
    expect(fechada.fim).toMatchObject({ tipo: 'treino', total: 21, id: null, pontosGanhos: null });
    // Corrida curta: ~1/3 do prêmio da padrão.
    expect(fechada.fim.creditosGanhos).toBeGreaterThanOrEqual(3);
    expect(fechada.fim.creditosGanhos).toBeLessThanOrEqual(40);
    expect(fechada.fim.venceu).toBe(fechada.fim.posicao === 1);

    const depois = await postar(`/corridas/${corrida.id}/volta`, { decisao }, cookie);
    expect([200, 404]).toContain(depois.statusCode);
  });

  it('sem carro na vaga, corre o Kart da escola', async () => {
    await criarApp();
    const mello = await piloto('Mello');
    const resposta = await postar('/corridas', { ...largada, vaga: 1 }, mello);
    expect(resposta.statusCode).toBeLessThan(300);
    expect(resposta.body).toContain('kart-padrao');
  });

  it('recusa pista que não existe, corrida dos outros e quem não entrou', async () => {
    await criarApp();
    const mello = await piloto('Mello');
    const gabi = await piloto('Gabi');

    expect((await postar('/corridas', { ...largada, circuito: 'lua' }, mello)).statusCode).toBe(
      404,
    );
    expect((await postar('/corridas', largada)).statusCode).toBe(401);

    const { id } = (await postar('/corridas', largada, mello)).json();
    expect((await postar(`/corridas/${id}/volta`, { decisao }, gabi)).json()).toMatchObject({
      codigo: 'CORRIDA_ENCERRADA',
    });
  });

  it('largar de novo termina a corrida anterior no piloto automático', async () => {
    await criarApp();
    const cookie = await piloto('Mello');

    const primeira = (await postar('/corridas', largada, cookie)).json();
    await postar('/corridas', largada, cookie);

    expect((await postar(`/corridas/${primeira.id}/volta`, { decisao }, cookie)).statusCode).toBe(
      200,
    );
    const carteira = (
      await app.inject({ method: 'GET', url: '/conta/carteira', headers: { cookie } })
    ).json();
    expect(carteira.creditos).toBeGreaterThan(800);
  });

  it('depois de 10 corridas no dia, o prêmio cai para 10%', async () => {
    await criarApp();
    const cookie = await piloto('Mello');
    const premios: number[] = [];

    for (let vez = 0; vez < 11; vez += 1) {
      premios.push((await correr(cookie)).fim.creditosGanhos);
    }

    // Curtas: ~1/3 do prêmio (3 a 13); a 11ª cai para 10% (1 ou 2).
    expect(premios.slice(0, 10).every((premio) => premio >= 3)).toBe(true);
    expect(premios[10]).toBeLessThanOrEqual(2);
  });

  it('valendo: sem ninguém na liga, corre contra um piloto do computador por metade', async () => {
    await criarApp();
    const mello = await piloto('Mello');

    const { inicio, fim } = await correr(mello, { ...largada, modo: 'valendo' });

    expect(inicio.carros).toHaveLength(21);
    expect(inicio.rival).toBeGreaterThan(0);
    expect(inicio.carros[inicio.rival].dono).toBeNull();
    expect(fim).toMatchObject({ tipo: 'ranking', adversario: null });
    expect(fim.piloto).toBe(inicio.carros[inicio.rival].piloto.nome);
    expect(fim.pontosGanhos).toBe(fim.venceu ? 15 : 0);
  });

  /** Guarda um carro na garagem como a tela faz. */
  function guardarNaGaragem(cookie: string, garagem: object) {
    return app.inject({
      method: 'PUT',
      url: '/conta/garagem',
      payload: garagem,
      headers: { origin: SITE, cookie },
    });
  }

  function comPontos(pontos: number, colecao: Record<string, number> = {}) {
    for (const guardada of carteiras.carteiras.values()) {
      guardada.pontos = pontos;
      guardada.inventario = {
        ...guardada.inventario,
        colecao: { ...guardada.inventario.colecao, ...colecao },
      };
    }
  }

  const daColecao = (id: string) => montarDaColecao(carroPorId(id) as CarroDoJogo);

  it('carro do Senna: expõe na hora, mas só corre no rank F1', async () => {
    await criarApp({ veiculoPronto: () => true });
    const cookie = await piloto('Mello');
    const lotus = daColecao('carro:senna-lotus-98t');
    const garagem = { vagas: [lotus, null], exposto: 0 };

    expect((await guardarNaGaragem(cookie, garagem)).json()).toMatchObject({
      codigo: 'BASE_NAO_LIBERADA',
    });
    comPontos(0, { 'carro:senna-lotus-98t': 1 });
    expect((await guardarNaGaragem(cookie, garagem)).statusCode).toBe(200);

    const cedo = await postar('/corridas', largada, cookie);
    expect(cedo.statusCode).toBe(409);
    expect(cedo.json()).toMatchObject({
      codigo: 'RANK_BAIXO',
      mensagem: 'Exponha no perfil agora — alcance o Rank F1 para pilotar!',
    });

    comPontos(1500);
    const { inicio } = await correr(cookie, { ...largada, modo: 'valendo' });
    expect(inicio.carros[0]).toMatchObject({ veiculo: 'senna-lotus-98t' });
  });

  it('subiu de liga sem ter um F1: larga com o F1 da escola, com a garagem vazia ou só com o kart', async () => {
    await criarApp();
    const cookie = await piloto('Mello');
    comPontos(300, { 'carro:kart-padrao': 1 });

    for (const vagas of [[null], [daColecao('carro:kart-padrao')]]) {
      const garagem = { vagas, exposto: vagas[0] ? 0 : null };
      expect((await guardarNaGaragem(cookie, garagem)).statusCode).toBe(200);
      const { inicio } = await correr(cookie, { ...largada, modo: 'valendo' });
      expect(inicio.carros[0]).toMatchObject({ nome: 'F1 da escola' });
      expect(inicio.carros[0].veiculo).toBeUndefined();
    }
  });

  it('valendo na liga do Kart: entra o kart da garagem, contra karts', async () => {
    await criarApp({ veiculoPronto: () => true });
    const cookie = await piloto('Mello');
    const kart = daColecao('carro:kart-padrao');
    const lotus = daColecao('carro:senna-lotus-98t');
    comPontos(0, { 'carro:senna-lotus-98t': 1 });
    const garagem = { vagas: [{ ...carro, base: { ano: 2026, equipe: 'ferrari' } }, kart, lotus] };
    expect(
      (await guardarNaGaragem(cookie, { ...garagem, exposto: 2, escalados: { KART: 1 } })).json(),
    ).toMatchObject({ exposto: 2, escalados: { KART: 1 } });

    const { inicio } = await correr(cookie, { ...largada, modo: 'valendo' });
    expect(inicio.carros.map((item: { veiculo?: string }) => item.veiculo)).toEqual(
      inicio.carros.map(() => 'kart-padrao'),
    );
  });

  it('subir de liga entrega o carro da liga e um baú de ouro aberto, uma vez só', async () => {
    let sorteio = 0.05;
    await criarApp({ veiculoPronto: () => true, sortear: () => sorteio });
    const cookie = await piloto('Mello');

    for (let vez = 0; vez < 12; vez += 1) {
      sorteio = 0.05 + vez * 0.07;
      comPontos(299);
      // Com ordens a cada volta: quem não manda nada cai para o fundo do grid.
      const { id } = (await postar('/corridas', { ...largada, modo: 'valendo' }, cookie)).json();
      const sair = { sair: true, pneu: 'novo', vacuo: null };
      for (let chance = 0; chance < 6; chance += 1) {
        await postar(`/corridas/${id}/classificacao`, { decisao: sair }, cookie);
      }
      for (let volta = 0; volta < VOLTAS; volta += 1) {
        const motor = volta % 2 ? 'normal' : 'ataque';
        await postar(`/corridas/${id}/volta`, { decisao: { ...decisao, motor } }, cookie);
      }
      const { fim } = (await postar(`/corridas/${id}/fim`, {}, cookie)).json();
      if (!fim.venceu) {
        expect(fim.subiuDeLiga).toBeUndefined();
        continue;
      }
      expect(fim.subiuDeLiga).toMatchObject({
        liga: 'F4',
        carro: 'carro:f4-padrao',
        abertura: { bau: 'ouro' },
      });
      const jornada = await app.inject({
        method: 'GET',
        url: '/conta/jornada',
        headers: { cookie },
      });
      expect(jornada.json()).toMatchObject({ divisao: 'f4' });

      // Quem perde não cai de liga.
      const outra = await correr(cookie, { ...largada, modo: 'valendo' });
      expect(outra.fim.subiuDeLiga).toBeUndefined();
      expect([15, 0, -10, -14, -20]).toContain(outra.fim.pontosGanhos);
      return;
    }
    throw new Error('Nenhuma vitória em 12 corridas.');
  });

  it('valendo: o outro usuário entra no grid, os pontos vêm da posição e o replay fica guardado', async () => {
    await criarApp();
    await piloto('Gabi', 'mercedes');
    const mello = await piloto('Mello');

    const { inicio, voltas, fim } = await correr(mello, { ...largada, modo: 'valendo' });

    expect(inicio.carros).toHaveLength(22);
    expect(inicio.rival).toBe(1);
    expect(inicio.carros[1]).toMatchObject({ dono: 'Gabi', veiculo: 'kart-padrao' });
    expect(voltas).toHaveLength(VOLTAS);
    const chegada = voltas.at(-1).ordem;
    expect(fim.venceu).toBe(chegada.indexOf(0) < chegada.indexOf(1));
    expect(fim).toMatchObject({ tipo: 'ranking', adversario: 'Gabi', total: 22 });
    expect(fim.pontosGanhos).toBe(fim.venceu ? 30 : 0);

    const replay = (await app.inject({ method: 'GET', url: `/corridas/${fim.id}` })).json();
    expect(replay).toMatchObject({ piloto: 'Mello', adversario: 'Gabi', tipo: 'ranking' });
    expect(replay.corrida.voltasDaCorrida.slice(1)).toEqual(voltas);
    expect(replay.corrida.carros[1].dono).toBe('Gabi');

    const ranking = (await app.inject({ method: 'GET', url: '/ranking' })).json();
    expect(ranking.pilotos).toEqual([
      { apelido: 'Mello', pontos: fim.pontosGanhos, vitorias: fim.venceu ? 1 : 0, corridas: 1 },
    ]);

    const perfil = (await app.inject({ method: 'GET', url: '/perfis/gabi' })).json();
    expect(perfil.corridas.historico).toEqual([
      expect.objectContaining({ contra: 'Mello', largou: false, venceu: !fim.venceu }),
    ]);
  });

  it('o replay refaz as decisões de quem jogou', async () => {
    await criarApp();
    await piloto('Gabi', 'mercedes');
    const mello = await piloto('Mello');

    const { id } = (await postar('/corridas', { ...largada, modo: 'valendo' }, mello)).json();
    // Sem a classificação não dá para largar (nem reagir às luzes).
    const cedo = await postar(`/corridas/${id}/luzes/reacao`, { reacao: 0.2 }, mello);
    expect(cedo.statusCode).toBe(409);
    expect(cedo.json().codigo).toBe('FALTA_A_CLASSIFICACAO');
    await classificar(id, mello);
    const voltas = [];
    for (let volta = 1; volta <= VOLTAS; volta += 1) {
      const escolha = {
        box: volta === 5 ? 'macio' : null,
        motor: volta > 9 ? 'ataque' : 'normal',
        boost: true,
      };
      voltas.push((await postar(`/corridas/${id}/volta`, { decisao: escolha }, mello)).json());
    }
    const { fim } = (await postar(`/corridas/${id}/fim`, {}, mello)).json();

    const replay = (await app.inject({ method: 'GET', url: `/corridas/${fim.id}` })).json();
    expect(replay.corrida.voltasDaCorrida.slice(1)).toEqual(voltas.map((item) => item.volta));
    // O box da volta 5 aparece no replay (a não ser que o carro tenha quebrado antes: a semente é sorteada).
    const naQuinta = replay.corrida.voltasDaCorrida[5].carros[0];
    if (naQuinta.tempo !== null) expect(naQuinta.composto).toBe('macio');
  });

  it('a classificação dá o grid: valendo não larga sem ela e o replay guarda o grid', async () => {
    await criarApp();
    await piloto('Gabi', 'mercedes');
    const mello = await piloto('Mello');

    const corrida = (await postar('/corridas', { ...largada, modo: 'valendo' }, mello)).json();
    // Valendo sempre tem classificação, mesmo pedindo para largar sem ela.
    expect(corrida.preparacao).toEqual({ classificacao: true, luzes: true });
    const cedo = await postar(`/corridas/${corrida.id}/volta`, { decisao }, mello);
    expect(cedo.statusCode).toBe(409);
    expect(cedo.json().codigo).toBe('FALTA_A_CLASSIFICACAO');

    const escolha = { sair: true, pneu: 'novo', vacuo: null };
    const q1 = (
      await postar(`/corridas/${corrida.id}/classificacao`, { decisao: escolha }, mello)
    ).json();
    expect(q1.sessao.sessao).toBe('Q1');
    expect(q1.sessao.tempos).toHaveLength(22);
    expect(q1.sessao.eliminados).toHaveLength(0);
    expect(q1.previa).toMatchObject({ passo: 1, jogos: 3, podeFicar: true });
    // O rival do dia aparece com o bônus da corrida curta.
    if (q1.previa.rival) expect(q1.previa.rival.bonus).toBe(3);
    expect(q1.largada).toBeNull();
    const meu = q1.sessao.tempos.find((item: { carro: number }) => item.carro === 0);
    expect(meu).toMatchObject({ escolhida: true, decisao: escolha });

    // A freada no ponto melhora a volta, uma vez só.
    const acao = { bateria: null, freada: 0 };
    const agir = () => postar(`/corridas/${corrida.id}/classificacao/acao`, { acao }, mello);
    const melhor = (await agir()).json();
    const novo = melhor.sessao.tempos.find((item: { carro: number }) => item.carro === 0);
    expect(novo.tempo).toBeLessThan(meu.tempo);
    expect((await agir()).json().codigo).toBe('VOLTA_ENCERRADA');

    const q1b = (
      await postar(`/corridas/${corrida.id}/classificacao`, { decisao: null }, mello)
    ).json();
    expect(q1b.sessao.eliminados).toHaveLength(5);
    for (let passo = 2; passo < 5; passo += 1) {
      await postar(`/corridas/${corrida.id}/classificacao`, { decisao: null }, mello);
    }
    const q3 = (
      await postar(`/corridas/${corrida.id}/classificacao`, { decisao: null }, mello)
    ).json();
    expect(q3.sessao.sessao).toBe('Q3');
    expect(q3.sessao.tempos).toHaveLength(10);
    // O grid da largada sai da classificação: o pole é o mais rápido do Q3.
    const pole = q3.sessao.tempos[0].carro;
    expect(q3.largada.ordem[0]).toBe(pole);
    expect(q3.largada.ordem.slice(10)).toEqual(expect.arrayContaining(q1b.sessao.eliminados));

    const depois = await postar(`/corridas/${corrida.id}/classificacao`, { decisao: null }, mello);
    expect(depois.json().codigo).toBe('CLASSIFICACAO_ENCERRADA');

    const primeira = (await postar(`/corridas/${corrida.id}/volta`, { decisao }, mello)).json();
    const { fim } = (await postar(`/corridas/${corrida.id}/fim`, {}, mello)).json();
    const replay = (await app.inject({ method: 'GET', url: `/corridas/${fim.id}` })).json();
    expect(replay.corrida.voltasDaCorrida[0]).toEqual(q3.largada);
    expect(replay.corrida.voltasDaCorrida[1]).toEqual(primeira.volta);
  });

  it('as luzes: a resposta só chega quando apagam, e apertar antes queima a largada', async () => {
    await criarApp();
    const cookie = await piloto('Mello');

    // Treino pode largar sem classificação, mas as luzes continuam.
    const corrida = (await postar('/corridas', largada, cookie)).json();
    expect(corrida.preparacao).toEqual({ classificacao: false, luzes: true });
    expect(
      (await postar(`/corridas/${corrida.id}/classificacao`, { decisao: null }, cookie)).json()
        .codigo,
    ).toBe('CLASSIFICACAO_ENCERRADA');

    const luzes = postar(`/corridas/${corrida.id}/luzes`, {}, cookie);
    // Apertou antes de apagar: queimou.
    const queimou = (
      await postar(`/corridas/${corrida.id}/luzes/reacao`, { reacao: 0.2 }, cookie)
    ).json();
    expect(queimou).toEqual({ reacao: null, queimou: true, ganho: 0 });
    expect((await luzes).json()).toEqual({ apagou: true });

    // A punição de 5 s entra no fim: aviso na 1ª volta e punição na última.
    const voltas = [];
    for (let volta = 1; volta <= VOLTAS; volta += 1) {
      voltas.push((await postar(`/corridas/${corrida.id}/volta`, { decisao }, cookie)).json());
    }
    const eventos = voltas.flatMap((item) => item.volta.eventos);
    expect(
      eventos.some(
        (e: { tipo: string; carro: number }) => e.tipo === 'largada-queimada' && e.carro === 0,
      ),
    ).toBe(true);
    // Quem abandona antes da quadriculada não recebe a punição (não tem tempo final).
    const terminou = voltas.at(-1).volta.carros[0].tempo !== null;
    expect(
      eventos.some((e: { tipo: string; carro: number }) => e.tipo === 'punicao' && e.carro === 0),
    ).toBe(terminou);
  });

  it('uma boa reação às luzes ganha tempo na 1ª volta', async () => {
    await criarApp();
    const cookie = await piloto('Mello');
    const corrida = (await postar('/corridas', largada, cookie)).json();

    await postar(`/corridas/${corrida.id}/luzes`, {}, cookie);
    await new Promise((resolver) => setTimeout(resolver, 150));
    const reacao = (
      await postar(`/corridas/${corrida.id}/luzes/reacao`, { reacao: 0.12 }, cookie)
    ).json();
    // A tela mede a reação; o servidor só confere que não se afasta do que viu passar.
    expect(reacao.queimou).toBe(false);
    expect(reacao.reacao).toBeCloseTo(0.12, 2);
    expect(reacao.ganho).toBeCloseTo(0.3, 2);

    // A segunda reação não muda nada.
    const outra = (
      await postar(`/corridas/${corrida.id}/luzes/reacao`, { reacao: 0.3 }, cookie)
    ).json();
    expect(outra).toEqual(reacao);
  });

  it('o box vale na hora: refaz a volta em que o carro está e a corrida segue dali', async () => {
    // Sorteio fixo: em algumas corridas o carro bate antes de chegar ao box.
    await criarApp({ sortear: () => 0.5 });
    const cookie = await piloto('Mello');
    const { id } = (await postar('/corridas', largada, cookie)).json();
    const voltas = [];
    for (let volta = 1; volta <= 3; volta += 1) {
      voltas.push((await postar(`/corridas/${id}/volta`, { decisao }, cookie)).json().volta);
    }

    // Mudar sem mudar nada dá a mesma corrida (mesma semente, mesmas decisões).
    const igual = await postar(`/corridas/${id}/decisao`, { volta: 3, decisao: {} }, cookie);
    expect(igual.statusCode).toBe(200);
    expect(igual.json().voltas).toEqual([voltas[2]]);

    // Volta velha demais não muda; a que ainda não andou também não.
    for (const volta of [1, 4]) {
      const recusada = await postar(
        `/corridas/${id}/decisao`,
        { volta, decisao: { boost: true } },
        cookie,
      );
      expect(recusada.statusCode).toBe(409);
      expect(recusada.json().codigo).toBe('VOLTA_JA_PASSOU');
    }

    // O box na volta 3 (que já tinha chegado) e as voltas 2 e 3 refeitas.
    const box = (
      await postar(`/corridas/${id}/decisao`, { volta: 3, decisao: { box: 'duro' } }, cookie)
    ).json();
    expect(box.voltas).toHaveLength(1);
    expect(box.voltas[0].volta).toBe(3);
    expect(box.voltas[0].carros[0].composto).toBe('duro');
    // O tempo perdido no box varia (com safety car na pista custa menos).
    expect(box.voltas[0].carros[0].box).toBeGreaterThan(0);

    // O que vem depois segue da corrida refeita, e o replay guarda a mudança.
    const quarta = (await postar(`/corridas/${id}/volta`, { decisao }, cookie)).json().volta;
    expect(quarta.carros[0].composto).toBe('duro');
  });

  it('Pit Pop: a parada jogada muda o tempo parado e o servidor confere a jogada', async () => {
    // Sorteio fixo: em algumas corridas o carro bate na volta 1 e não chega ao box.
    await criarApp({ sortear: () => 0.5 });
    const cookie = await piloto('Mello');
    const { id } = (await postar('/corridas', largada, cookie)).json();
    await postar(`/corridas/${id}/volta`, { decisao }, cookie);
    // A jogada não vale junto com a volta (ainda nem chegou na tela): fica de fora.
    const perfeita = { toques: [0.01, -0.02, 0.0, 0.03] };
    const comBox = (
      await postar(
        `/corridas/${id}/volta`,
        { decisao: { ...decisao, box: 'duro', parada: perfeita } },
        cookie,
      )
    ).json().volta;
    const parada = comBox.eventos.find(
      (evento: { tipo: string; carro?: number }) => evento.tipo === 'parada' && evento.carro === 0,
    );
    expect(parada.jogada).toBeUndefined();

    // Sem parada na volta 1: recusa.
    const semParada = await postar(
      `/corridas/${id}/decisao`,
      { volta: 1, decisao: { parada: perfeita } },
      cookie,
    );
    expect(semParada.statusCode).toBe(409);
    expect(semParada.json().codigo).toBe('SEM_PARADA');

    // Rápido demais (o anel nem fechou): recusa, como a largada queimada.
    const cedo = await postar(
      `/corridas/${id}/decisao`,
      { volta: 2, decisao: { parada: perfeita } },
      cookie,
    );
    expect(cedo.statusCode).toBe(409);
    expect(cedo.json().codigo).toBe('PARADA_CEDO_DEMAIS');

    // Erro fora da janela: nem entra.
    const fora = await postar(
      `/corridas/${id}/decisao`,
      { volta: 2, decisao: { parada: { toques: [0.5, 0, 0, 0] } } },
      cookie,
    );
    expect(fora.statusCode).toBe(400);

    await new Promise((resolver) => setTimeout(resolver, 2100));
    const jogou = await postar(
      `/corridas/${id}/decisao`,
      { volta: 2, decisao: { parada: perfeita } },
      cookie,
    );
    expect(jogou.statusCode).toBe(200);
    const refeita = jogou.json().voltas[0];
    const nova = refeita.eventos.find(
      (evento: { tipo: string; carro?: number }) => evento.tipo === 'parada' && evento.carro === 0,
    );
    // 4 perfeitas: 0,9 × o tempo da equipe (mecânicos 50 → 2,6 s).
    expect(nova.jogada).toBe(true);
    expect(nova.parado).toBeCloseTo(2.6 * 0.9, 1);
    expect(nova.lenta).toBeUndefined();

    // Uma vez só por parada.
    const deNovo = await postar(
      `/corridas/${id}/decisao`,
      { volta: 2, decisao: { parada: { toques: [null, null, null, null] } } },
      cookie,
    );
    expect(deNovo.statusCode).toBe(409);
    expect(deNovo.json().codigo).toBe('PARADA_JA_FOI');
  });

  it('o boost na última volta ainda vale antes do resultado', async () => {
    await criarApp();
    await piloto('Gabi', 'mercedes');
    const mello = await piloto('Mello');
    const { id } = (await postar('/corridas', { ...largada, modo: 'valendo' }, mello)).json();
    await classificar(id, mello);
    for (let volta = 1; volta <= VOLTAS; volta += 1) {
      await postar(`/corridas/${id}/volta`, { decisao }, mello);
    }

    const mudou = await postar(
      `/corridas/${id}/decisao`,
      { volta: VOLTAS, decisao: { boost: true } },
      mello,
    );
    expect(mudou.statusCode).toBe(200);
    const ultima = mudou.json().voltas[0];
    const { fim } = (await postar(`/corridas/${id}/fim`, {}, mello)).json();
    const replay = (await app.inject({ method: 'GET', url: `/corridas/${fim.id}` })).json();
    expect(replay.corrida.voltasDaCorrida[VOLTAS]).toEqual(ultima);

    // Depois do resultado, nada muda.
    const tarde = await postar(
      `/corridas/${id}/decisao`,
      { volta: VOLTAS, decisao: { boost: false } },
      mello,
    );
    expect(tarde.statusCode).toBe(409);
  });

  it('desafio da semana: mesma pista e clima para todos, 3 tentativas e o ranking', async () => {
    await criarApp();
    const mello = await piloto('Mello');
    const gabi = await piloto('Gabi', 'mercedes');
    const ver = async (cookie: string) =>
      (await app.inject({ method: 'GET', url: '/conta/semana', headers: { cookie } })).json();

    const antes = await ver(mello);
    expect(antes).toMatchObject({ tentativas: { usadas: 0, restantes: 3 } });
    expect(antes.premios).toEqual([500, 300, 150]);
    expect((await ver(gabi)).circuito).toBe(antes.circuito);

    const semana = { ...largada, modo: 'semana', circuito: 'lua' };
    for (let vez = 1; vez <= 3; vez += 1) {
      const inicio = (await postar('/corridas', semana, mello)).json();
      expect(inicio.circuito).toBe(antes.circuito);
      expect(inicio.clima).toBe(antes.clima);
      expect(inicio.preparacao.classificacao).toBe(true);
      await classificar(inicio.id, mello);
      const { fim } = (await postar(`/corridas/${inicio.id}/fim`, {}, mello)).json();
      expect(fim).toMatchObject({ tipo: 'semana', semana: { tentativa: vez, restantes: 3 - vez } });
    }
    const quarta = await postar('/corridas', semana, mello);
    expect(quarta.statusCode).toBe(409);
    expect(quarta.json().codigo).toBe('SEM_TENTATIVAS');

    const depois = await ver(gabi);
    expect(depois.ranking).toHaveLength(1);
    expect(depois.ranking[0]).toMatchObject({ apelido: 'Mello', voce: false });
    expect(depois.tentativas.usadas).toBe(0);
  });

  it('desafio da semana: o god mode passa de 3, sem mexer no ranking', async () => {
    await criarApp({ emailsDoGodMode: ['mello@exemplo.com'] });
    const mello = await piloto('Mello');
    const ligar = await app.inject({
      method: 'PUT',
      url: '/conta/god-mode',
      payload: { ligado: true },
      headers: { origin: SITE, cookie: mello },
    });
    expect(ligar.statusCode).toBe(200);
    const semana = { ...largada, modo: 'semana' };
    const correr = async () => {
      const inicio = (await postar('/corridas', semana, mello)).json();
      await classificar(inicio.id, mello);
      return (await postar(`/corridas/${inicio.id}/fim`, {}, mello)).json().fim.semana;
    };
    for (let vez = 1; vez <= 3; vez += 1) expect((await correr()).contou).toBeUndefined();
    const ver = async () =>
      (
        await app.inject({ method: 'GET', url: '/conta/semana', headers: { cookie: mello } })
      ).json();
    const antes = await ver();

    expect(await correr()).toMatchObject({ contou: false, tentativa: 3, restantes: 0 });
    const depois = await ver();
    expect(depois.tentativas).toEqual(antes.tentativas);
    expect(depois.ranking).toEqual(antes.ranking);
  });

  it(
    'modo carreira: começa no Kart, 6 GPs com rival, pontos e a corrida de promoção',
    { timeout: 20_000 },
    async () => {
      await criarApp();
      const cookie = await piloto('Mello');
      const ver = async () =>
        (await app.inject({ method: 'GET', url: '/conta/carreira', headers: { cookie } })).json();

      expect((await ver()).carreira).toBeNull();
      const semCarreira = await postar('/corridas', { ...largada, modo: 'carreira' }, cookie);
      expect(semCarreira.json().codigo).toBe('SEM_CARREIRA');

      const fechada = await postar('/carreira', { vaga: 0, divisao: 'f2' }, cookie);
      expect(fechada.statusCode).toBe(403);
      expect(fechada.json().codigo).toBe('DIVISAO_BLOQUEADA');

      const criada = (await postar('/carreira', { vaga: 0 }, cookie)).json();
      expect(criada).toMatchObject({ divisao: 'kart', metaDePontos: 60, promocao: 'nenhuma' });
      expect(criada.calendario).toHaveLength(6);
      expect(criada.rival.id).toMatch(/^kart_/);
      expect((await postar('/carreira', { vaga: 0 }, cookie)).statusCode).toBe(409);

      const fins = [];
      for (let gp = 0; ; gp += 1) {
        const inicio = (await postar('/corridas', { ...largada, modo: 'carreira' }, cookie)).json();
        const promocao = gp === 6;
        expect(inicio.carreira).toMatchObject({
          gp,
          total: promocao ? 7 : 6,
          divisao: 'kart',
          objetivo: { tipo: expect.any(String) },
        });
        if (!promocao) expect(inicio.circuito).toBe(criada.calendario[gp]);
        else expect(criada.calendario).not.toContain(inicio.circuito);
        expect(Boolean(inicio.carreira.promocao)).toBe(promocao);
        // No Kart: pilotos do Kart, nome de verdade da equipe e o carro da F1 parecida.
        const rival = inicio.carros[inicio.carreira.rival];
        expect(rival.piloto.id).toBe(criada.rival.id);
        expect(rival.nomeDaEquipe).toEqual(expect.any(String));
        expect(rival.equipe).not.toMatch(/^kart-/);
        await classificar(inicio.id, cookie);
        const { fim } = (await postar(`/corridas/${inicio.id}/fim`, {}, cookie)).json();
        fins.push(fim);
        expect(fim.carreira.gp).toBe(gp);
        if (fim.carreira.terminada) break;
        expect(gp).toBeLessThan(6);
      }
      const fim = fins.at(-1);
      expect(fim.carreira.posicaoNoCampeonato).toBeGreaterThan(0);
      expect(['promovido', 'falhou']).toContain(fim.carreira.promocao);
      expect((await ver()).carreira).toBeNull();

      const jornada = (
        await app.inject({ method: 'GET', url: '/conta/jornada', headers: { cookie } })
      ).json();
      expect(jornada.divisao).toBe(fim.carreira.promocao === 'promovido' ? 'f4' : 'kart');

      const campeoes = (await app.inject({ method: 'GET', url: '/carreira/campeoes' })).json();
      expect(campeoes.campeoes[0]).toMatchObject({
        apelido: 'Mello',
        posicao: fim.carreira.posicaoNoCampeonato,
      });
    },
  );

  it('jornada: contratos (um troca por dia), rival do mês e o duelo no fim da corrida', async () => {
    await criarApp();
    const cookie = await piloto('Mello');
    const ver = async () =>
      (await app.inject({ method: 'GET', url: '/conta/jornada', headers: { cookie } })).json();

    const antes = await ver();
    expect(antes).toMatchObject({
      divisao: 'kart',
      contratos: { trocasRestantes: 1, cumpridos: 0 },
    });
    expect(antes.contratos.ativos).toHaveLength(3);
    expect(antes.rival).toMatchObject({ tipo: 'piloto', vitorias: 0, derrotas: 0 });

    const primeiro = antes.contratos.ativos[0].id;
    const trocada = (await postar('/contratos/trocar', { id: primeiro }, cookie)).json();
    expect(trocada.contratos.trocasRestantes).toBe(0);
    expect(trocada.contratos.ativos.map((c: { id: string }) => c.id)).not.toContain(primeiro);
    const outra = await postar('/contratos/trocar', { id: trocada.contratos.ativos[1].id }, cookie);
    expect(outra.statusCode).toBe(409);

    const inicio = (await postar('/corridas', largada, cookie)).json();
    await classificar(inicio.id, cookie);
    const { fim } = (await postar(`/corridas/${inicio.id}/fim`, {}, cookie)).json();
    const { premios } = (
      await app.inject({ method: 'GET', url: '/conta/diario', headers: { cookie } })
    ).json();
    const deContratos = premios.filter((p: { origem: string }) => p.origem === 'contrato');
    expect(deContratos).toHaveLength(fim.jornada.contratos.length);
    expect(fim.jornada.rival).toMatchObject({ nome: antes.rival.nome });
    const depois = await ver();
    expect(depois.rival.vitorias + depois.rival.derrotas).toBe(1);
    expect(depois.contratos.ativos).toHaveLength(3);
    expect(depois.contratos.cumpridos).toBe(fim.jornada.contratos.length);

    const perfil = (await app.inject({ method: 'GET', url: '/perfis/mello' })).json();
    expect(perfil.nivel).toBeGreaterThanOrEqual(1);
    expect(perfil.rival).toMatchObject({ nome: antes.rival.nome });
  });

  it('volta de onde parou: a corrida no meio continua depois de um F5', async () => {
    await criarApp();
    const cookie = await piloto('Mello');
    const ver = async () =>
      (
        await app.inject({ method: 'GET', url: '/conta/corridas/atual', headers: { cookie } })
      ).json();

    expect((await ver()).corrida).toBeNull();
    const { id } = (await postar('/corridas', largada, cookie)).json();
    const andadas = [];
    for (let volta = 1; volta <= 3; volta += 1) {
      andadas.push((await postar(`/corridas/${id}/volta`, { decisao }, cookie)).json().volta);
    }

    const { corrida } = await ver();
    expect(corrida).toMatchObject({ id, voltas: VOLTAS, voce: 0 });
    expect(corrida.preparacao).toBeUndefined();
    expect(corrida.voltasDaCorrida.slice(1)).toEqual(andadas);
    const quarta = (await postar(`/corridas/${id}/volta`, { decisao }, cookie)).json();
    expect(quarta.volta.volta).toBe(4);

    // Terminou: não há mais o que retomar.
    await postar(`/corridas/${id}/fim`, {}, cookie);
    expect((await ver()).corrida).toBeNull();
  });

  it('corrida pausada antes de uma atualização continua no motor em que largou', async () => {
    await criarApp();
    const cookie = await piloto('Mello');
    const { id } = (await postar('/corridas', largada, cookie)).json();
    await postar(`/corridas/${id}/volta`, { decisao }, cookie);
    const [guardada] = corridas.emAndamentoPorUsuario.values();
    const dados = guardada?.dados as { versao?: number };
    expect(dados.versao).toBe(34);

    // As guardadas antes da chuva que para não diziam a versão.
    delete dados.versao;
    await reiniciar();
    const volta = await postar(`/corridas/${id}/volta`, { decisao }, cookie);
    expect(volta.json().volta.volta).toBe(2);
    const [depois] = corridas.emAndamentoPorUsuario.values();
    expect((depois?.dados as { versao?: number }).versao).toBe(28);
  });

  it('largar outra corrida termina a que ficou no meio', async () => {
    await criarApp();
    const cookie = await piloto('Mello');
    const primeira = (await postar('/corridas', largada, cookie)).json();
    await postar(`/corridas/${primeira.id}/volta`, { decisao }, cookie);
    const segunda = (await postar('/corridas', largada, cookie)).json();
    const { corrida } = (
      await app.inject({ method: 'GET', url: '/conta/corridas/atual', headers: { cookie } })
    ).json();
    expect(corrida.id).toBe(segunda.id);
  });

  it('carreira: o carro fica travado e os pontos vão para os construtores', async () => {
    await criarApp();
    const cookie = await piloto('Mello');
    const criada = (await postar('/carreira', { vaga: 0 }, cookie)).json();
    expect(criada.carroTravado).toBe(true);

    // Trocar o carro na garagem não muda o carro da carreira.
    await app.inject({
      method: 'PUT',
      url: '/conta/garagem',
      payload: {
        vagas: [{ ...carro, nome: 'Outro', base: { ano: 2026, equipe: 'mercedes' } }, null],
        exposto: 0,
      },
      headers: { origin: SITE, cookie },
    });
    const inicio = (await postar('/corridas', { ...largada, modo: 'carreira' }, cookie)).json();
    expect(inicio.carros[0]).toMatchObject({ nome: 'Kart da escola', veiculo: 'kart-padrao' });
    await classificar(inicio.id, cookie);
    const { fim } = (await postar(`/corridas/${inicio.id}/fim`, {}, cookie)).json();
    expect(fim.carreira.posicaoDaEquipe).toBeGreaterThan(0);

    const { carreira } = (
      await app.inject({ method: 'GET', url: '/conta/carreira', headers: { cookie } })
    ).json();
    const sua = carreira.construtores.find((linha: { sua: boolean }) => linha.sua);
    expect(sua.equipe).toBe('Kart da escola');
    const total = carreira.construtores.reduce(
      (soma: number, linha: { pontos: number }) => soma + linha.pontos,
      0,
    );
    const pilotos = carreira.campeonato.reduce(
      (soma: number, linha: { pontos: number }) => soma + linha.pontos,
      0,
    );
    expect(total).toBe(pilotos);
  });

  it('recompensas: XP, missões do dia, sequência e nível', async () => {
    // Sorteio fixo: o carro termina a corrida (quem abandona não ganha troféu).
    await criarApp({ sortear: () => 0.5 });
    const cookie = await piloto('Mello');
    const ver = async () =>
      (await app.inject({ method: 'GET', url: '/conta/progresso', headers: { cookie } })).json();

    const antes = await ver();
    expect(antes).toMatchObject({ xp: 0, nivel: 1, sequencia: 0, creditosDeHoje: 0 });
    expect(antes.missoes).toHaveLength(3);

    const { fim } = await correr(cookie);
    expect(fim.recompensas).toMatchObject({
      sequencia: { dias: 1, creditos: 10 },
      nivelAntes: 1,
      progresso: { sequencia: 1 },
    });
    const depois = await ver();
    expect(depois.xp).toBe(fim.recompensas.xp);
    expect(depois.sequencia).toBe(1);

    // O resultado e as voltas limpas dão XP, e a corrida dá troféu para a roleta.
    expect(fim.recompensas.resultado.xp).toBeGreaterThan(0);
    expect(fim.recompensas.limpas.xp).toBeLessThanOrEqual(60);
    const { trofeus, pontos } = fim.recompensas.piloto;
    expect(trofeus).toBeGreaterThanOrEqual(1);
    expect(pontos).toBe((depois.nivel - 1) * 3);
    expect(daConta().inventario.piloto?.trofeus).toBe(1 + trofeus);

    // O bônus da sequência é só na primeira corrida do dia.
    const segunda = await correr(cookie);
    expect(segunda.fim.recompensas.sequencia).toBeNull();
  });

  it('os atributos e os tokens vão para a pista, e o treino fácil paga menos', async () => {
    await criarApp({ sortear: () => 0.5 });
    const cookie = await piloto('Mello');
    const { inventario } = daConta();
    expect((await postar('/diario/atributo', { atributo: 'pace' }, cookie)).json()).toMatchObject({
      codigo: 'FALTAM_PONTOS',
    });
    inventario.piloto = {
      trofeus: 0,
      tokens: { senna: 1, alonso: 1 },
      emUso: 'alonso',
      pontos: { pace: 5 },
    };
    // Só um token corre por vez: não há segundo slot.
    expect((await postar('/diario/token', { token: 'senna', slot: 1 }, cookie)).statusCode).toBe(
      400,
    );

    const { inicio, fim } = await correr(cookie, { ...largada, dificuldade: 'lenda' });
    const [meu, rival] = inicio.carros;
    expect(meu.modificadores.habilidades).toEqual(['iron-defense']);
    expect(meu.modificadores.stats.pace).toBe(55);
    expect(rival.modificadores.stats.pace).toBeGreaterThan(80);
    expect(fim.recompensas.piloto.trofeus).toBeGreaterThanOrEqual(1);

    expect((await postar('/diario/atributo', { atributo: null }, cookie)).json()).toMatchObject({
      carteira: { inventario: { piloto: { pontos: {} } } },
    });
  });

  it('a asa ativa (sem DRS) e o acerto chegam ao motor e o replay refaz igual', async () => {
    await criarApp();
    await piloto('Gabi', 'mercedes');
    const mello = await piloto('Mello');
    const acerto = { asa: 2, altura: 4, suspensao: 3 };
    const { id } = (
      await postar('/corridas', { ...largada, modo: 'valendo', acerto }, mello)
    ).json();
    await classificar(id, mello);
    const voltas = [];
    for (let volta = 1; volta <= VOLTAS; volta += 1) {
      const comDrs = { ...decisao, drs: 1, ataque: 'fora', defesa: 'dentro' };
      voltas.push((await postar(`/corridas/${id}/volta`, { decisao: comDrs }, mello)).json().volta);
    }
    expect(voltas.every((volta) => volta.carros[0].boosts === 0)).toBe(true);
    // Versão 14: asa ativa de 2026. O DRS pedido é ignorado e nem aparece nas voltas.
    expect(voltas.every((volta) => volta.carros[0].drs === undefined)).toBe(true);
    expect(voltas.some((volta) => volta.carros[0].kmh !== undefined)).toBe(true);
    const { fim } = (await postar(`/corridas/${id}/fim`, {}, mello)).json();
    const replay = (await app.inject({ method: 'GET', url: `/corridas/${fim.id}` })).json();
    expect(replay.corrida.voltasDaCorrida.slice(1)).toEqual(voltas);
  });

  it('não acha corrida que não existe', async () => {
    await criarApp();

    expect(
      (await app.inject({ method: 'GET', url: '/corridas/00000000-0000-4000-8000-000000000000' }))
        .statusCode,
    ).toBe(404);
    expect((await app.inject({ method: 'GET', url: '/corridas/abc' })).statusCode).toBe(400);
  });

  async function creditos(cookie: string) {
    const carteira = await app.inject({
      method: 'GET',
      url: '/conta/carteira',
      headers: { cookie },
    });
    return carteira.json().creditos as number;
  }

  it('amigo pelo apelido: não mexe nos pontos e mostra o placar da dupla', async () => {
    await criarApp();
    const gabi = await piloto('Gabi', 'mercedes');
    const mello = await piloto('Mello');
    const antesDaGabi = await creditos(gabi);

    const fins = [];
    for (let i = 0; i < 4; i += 1) {
      fins.push((await correr(mello, { ...largada, modo: 'amigo', apelido: '@gabi' })).fim);
    }

    expect(fins[0]).toMatchObject({ tipo: 'desafio', adversario: 'Gabi', pontosGanhos: null });
    // Corrida curta em Interlagos: 1/3 dos 20 do desafio.
    expect(fins[0].creditosGanhos).toBe(6);
    expect(fins[3].creditosGanhos).toBe(0);
    const vitorias = fins.filter((fim) => fim.venceu).length;
    expect(fins[3].placar).toEqual({ voce: vitorias, adversario: 4 - vitorias });
    expect(await creditos(gabi)).toBe(antesDaGabi + 18);
    expect((await app.inject({ method: 'GET', url: '/ranking' })).json().pilotos).toEqual([]);
  });

  it('não deixa desafiar o próprio carro nem perfil sem carro exposto', async () => {
    await criarApp();
    const mello = await piloto('Mello');

    const proprio = await postar(
      '/corridas',
      { ...largada, modo: 'amigo', apelido: 'mello' },
      mello,
    );
    expect(proprio.statusCode).toBe(409);

    const ninguem = await postar(
      '/corridas',
      { ...largada, modo: 'amigo', apelido: 'ninguem' },
      mello,
    );
    expect(ninguem.json()).toMatchObject({ codigo: 'SEM_CARRO_EXPOSTO' });
  });

  it('cria um link de desafio que o amigo abre e aceita com o carro dele', async () => {
    await criarApp();
    const mello = await piloto('Mello');
    const gabi = await piloto('Gabi', 'mercedes');

    const desafio = (
      await postar(
        '/desafios',
        { vaga: 0, circuito: 'monza', pneu: 'macio', motor: 'ataque' },
        mello,
      )
    ).json();
    expect(desafio).toMatchObject({
      criador: 'Mello',
      circuito: 'monza',
      carro: { nome: 'Kart da escola' },
    });
    expect(
      (await app.inject({ method: 'GET', url: `/desafios/${desafio.codigo}` })).json(),
    ).toEqual(desafio);

    const link = { ...largada, modo: 'link', codigo: desafio.codigo };
    expect((await postar('/corridas', link, mello)).statusCode).toBe(409);

    const { inicio, fim } = await correr(gabi, link);
    expect(inicio.circuito).toBe('monza');
    expect(inicio.carros[1]).toMatchObject({ dono: 'Mello', nome: 'Kart da escola' });
    expect(fim).toMatchObject({ tipo: 'desafio', adversario: 'Mello' });
    expect(fim.placar).toEqual(
      fim.venceu ? { voce: 1, adversario: 0 } : { voce: 0, adversario: 1 },
    );

    const replay = (await app.inject({ method: 'GET', url: `/corridas/${fim.id}` })).json();
    expect(replay).toMatchObject({ tipo: 'desafio', piloto: 'Gabi', adversario: 'Mello' });

    expect((await app.inject({ method: 'GET', url: '/desafios/naoexiste' })).statusCode).toBe(404);
  });
});
