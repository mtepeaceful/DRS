import type { MensagemDaSala } from '@drs/contracts';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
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
} from '../../src/infra/memoria/repositorios-em-memoria.js';
import { configuracaoDeTeste } from '../support/configuracao.js';

const SITE = 'http://localhost:5173';
const SENHA = 'uma-senha-bem-comprida';

let app: FastifyInstance;
let emails: EmailDaConta[];
const abertos: Awaited<ReturnType<FastifyInstance['injectWS']>>[] = [];

async function criarApp() {
  emails = [];
  const equipes = new EquipeRepositoryEmMemoria();
  const dadosDaConta = novoBancoDaConta();
  const garagens = new GaragemRepositoryEmMemoria(() => dadosDaConta.usuarios);
  const carteiras = new CarteiraRepositoryEmMemoria();
  app = await buildApp(
    {
      equipes,
      pilotos: new PilotoRepositoryEmMemoria(equipes),
      importacoes: new ImportacaoRepositoryEmMemoria(),
      campeoes: new CampeoesRepositoryEmMemoria(),
      garagens,
      carteiras,
      corridas: new CorridaRepositoryEmMemoria(() => dadosDaConta.usuarios, garagens, carteiras),
    },
    {
      ...configuracaoDeTeste,
      esperaDaVoltaNaSala: 50,
      esperaDoFimNaSala: 50,
      conta: {
        urlDoSite: SITE,
        autenticacao: criarAutenticacao({
          segredo: 'segredo-dos-testes-da-conta-com-folga-de-sobra',
          urlDoSite: SITE,
          banco: bancoDaContaEmMemoria(dadosDaConta),
          carteiro: { enviar: async (email) => void emails.push(email) },
          newsletter: {
            inscrever: async () => undefined,
            desinscrever: async () => undefined,
            esquecer: async () => undefined,
          },
          registrarFalha: () => undefined,
          limitarTentativas: false,
        }),
      },
    },
    // O injectWS não tem socket de verdade, e os proxies confiáveis leem o IP dele.
    { trustProxy: false },
  );
  await app.ready();
}

afterEach(async () => {
  for (const socket of abertos.splice(0)) socket.terminate();
  await app.close();
});

function postar(url: string, payload: object, cookie?: string) {
  return app.inject({
    method: 'POST',
    url: `/conta${url}`,
    payload,
    headers: { origin: SITE, ...(cookie ? { cookie } : {}) },
  });
}

function cookieDe(resposta: { headers: Record<string, unknown> }) {
  const cabecalho = resposta.headers['set-cookie'];
  const lista = Array.isArray(cabecalho) ? cabecalho : [String(cabecalho)];
  return lista.map((cookie) => String(cookie).split(';')[0]).join('; ');
}

async function piloto(apelido: string, equipe = 'ferrari') {
  const cookie = cookieDe(
    await postar('/sign-up/email', {
      name: apelido,
      username: apelido,
      email: `${apelido}@exemplo.com`,
      password: SENHA,
      newsletter: false,
    }),
  );
  const link = new URL(emails.at(-1)?.link ?? '');
  await app.inject({ method: 'GET', url: link.pathname.replace(/^\/api/, '') + link.search });
  await app.inject({
    method: 'PUT',
    url: '/conta/garagem',
    payload: {
      vagas: [
        {
          versao: 1,
          nome: `Carro de ${apelido}`,
          base: { ano: 2026, equipe },
          pecas: {},
          pintura: null,
          volante: null,
        },
        null,
      ],
      exposto: 0,
    },
    headers: { origin: SITE, cookie },
  });
  return cookie;
}

/** Uma pessoa na sala: o WebSocket e as mensagens que chegaram. */
async function entrar(codigo: string, cookie: string) {
  const { bilhete } = (await postar(`/salas/${codigo}/bilhete`, {}, cookie)).json();
  const recebidas: MensagemDaSala[] = [];
  const socket = await app.injectWS(
    `/salas/${codigo}/ao-vivo?bilhete=${bilhete}`,
    { headers: { origin: SITE } },
    {
      onInit: (ws) =>
        ws.on('message', (dados: Buffer) => recebidas.push(JSON.parse(dados.toString()))),
    },
  );
  abertos.push(socket);
  const mandar = (mensagem: object) => socket.send(JSON.stringify(mensagem));
  const esperar = async <T extends MensagemDaSala['tipo']>(
    tipo: T,
    teste: (mensagem: Extract<MensagemDaSala, { tipo: T }>) => boolean = () => true,
  ) => {
    await expect
      .poll(() => recebidas.some((m) => m.tipo === tipo && teste(m as never)), { timeout: 4000 })
      .toBe(true);
    return recebidas.filter((m) => m.tipo === tipo && teste(m as never)).at(-1) as Extract<
      MensagemDaSala,
      { tipo: T }
    >;
  };
  return { socket, recebidas, mandar, esperar };
}

type Pessoa = Awaited<ReturnType<typeof entrar>>;

/** A classificação (a equipe decide) e as luzes, com todos reagindo em 0,25 s. */
async function preparar(...pessoas: Pessoa[]) {
  for (let passo = 0; passo < 6; passo += 1) {
    for (const pessoa of pessoas) {
      await pessoa.esperar('decidir', (m) => m.passo === passo);
      pessoa.mandar({ tipo: 'classificacao', passo, decisao: null });
    }
    for (const pessoa of pessoas) await pessoa.esperar('sessao', (m) => m.passo === passo);
  }
  for (const pessoa of pessoas) await pessoa.esperar('apagar');
  await new Promise((resolver) => setTimeout(resolver, 260));
  for (const pessoa of pessoas) pessoa.mandar({ tipo: 'reacao', reacao: 0.25, queimou: false });
  return Promise.all(pessoas.map((pessoa) => pessoa.esperar('reacoes')));
}

const configuracao = { circuito: 'interlagos', clima: 'seco', tamanho: 'curta' };
const decisao = { box: null, motor: 'normal', boost: false };
const recebidasDe = (pessoa: Pessoa) => pessoa.recebidas;

// São 6 chances na classificação e a corrida inteira: passa de 4 s de verdade.
describe('sala ao vivo', { timeout: 20_000 }, () => {
  it('reúne os amigos no lobby, larga a mesma corrida e anda as voltas juntas', async () => {
    await criarApp();
    const mello = await piloto('Mello');
    const gabi = await piloto('Gabi', 'mclaren');

    const criada = await postar('/salas', configuracao, mello);
    expect(criada.statusCode).toBe(200);
    const { codigo } = criada.json();

    const resumo = (await app.inject({ method: 'GET', url: `/salas/${codigo}` })).json();
    expect(resumo).toMatchObject({ codigo, configuracao, jogadores: 0, fase: 'lobby' });

    const anfitriao = await entrar(codigo, mello);
    const amiga = await entrar(codigo, gabi);

    // Os dois se veem: apelido, carro escolhido, nota e números do perfil.
    const lobby = await amiga.esperar('sala', (m) => m.sala.jogadores.length === 2);
    expect(lobby.sala.eu).toBe(1);
    expect(lobby.sala.jogadores[0]).toMatchObject({
      apelido: 'Mello',
      anfitriao: true,
      conectado: true,
      vaga: 0,
      problema: null,
      carro: { nome: 'Kart da escola' },
      perfil: { pontos: expect.any(Number), corridas: 0 },
    });
    expect(lobby.sala.jogadores[1]).toMatchObject({ apelido: 'Gabi', anfitriao: false });
    expect(lobby.sala.placar).toEqual({ Mello: { voce: 0, ele: 0 } });

    // Só quem criou muda a corrida; a amiga vê na hora.
    amiga.mandar({ tipo: 'configuracao', configuracao: { ...configuracao, tamanho: 'longa' } });
    expect((await amiga.esperar('erro')).codigo).toBe('SO_O_ANFITRIAO');
    anfitriao.mandar({
      tipo: 'configuracao',
      configuracao: { ...configuracao, circuito: 'monza' },
    });
    await amiga.esperar('sala', (m) => m.sala.configuracao.circuito === 'monza');

    // Largar antes de a amiga ficar pronta não pode.
    anfitriao.mandar({ tipo: 'largar' });
    expect((await anfitriao.esperar('erro')).codigo).toBe('FALTA_FICAR_PRONTO');

    amiga.mandar({ tipo: 'carro', vaga: 0, pneu: 'macio', motor: 'ataque' });
    amiga.mandar({ tipo: 'pronto', pronto: true });
    await anfitriao.esperar('sala', (m) => m.sala.jogadores[1]?.pronto === true);
    anfitriao.mandar({ tipo: 'largar' });

    const largadaDele = await anfitriao.esperar('largada');
    const largadaDela = await amiga.esperar('largada');
    expect(largadaDele.corrida).toMatchObject({ circuito: 'monza', voce: 0, jogadores: [0, 1] });
    expect(largadaDela.corrida).toMatchObject({ voce: 1, rival: 0 });
    // Os dois carros + os 20 do grid do kart, a mesma largada para os dois e nada de semente.
    expect(largadaDele.corrida.carros).toHaveLength(22);
    expect(largadaDele.corrida.carros[1]).toMatchObject({ dono: 'Gabi' });
    expect(largadaDele.corrida.voltasDaCorrida).toEqual(largadaDela.corrida.voltasDaCorrida);
    expect(JSON.stringify(largadaDele)).not.toContain('semente');
    expect(largadaDele.corrida.preparacao).toEqual({ classificacao: true, luzes: true, passo: 0 });

    // Antes da classificação e das luzes, pedir volta não anda nada.
    anfitriao.mandar({ tipo: 'volta', numero: 1, decisao });

    // A classificação: os dois escolhem, a sessão corre igual para os dois.
    const escolha = await anfitriao.esperar('decidir', (m) => m.passo === 0);
    expect(escolha.previa).toMatchObject({ jogos: 4, podeFicar: true });
    anfitriao.mandar({
      tipo: 'classificacao',
      passo: 0,
      decisao: { sair: true, pneu: 'novo', vacuo: null },
    });
    amiga.mandar({ tipo: 'classificacao', passo: 0, decisao: null });
    const q1 = await amiga.esperar('sessao', (m) => m.passo === 0);
    expect(q1.sessao.tempos.find((t) => t.carro === 0)?.escolhida).toBe(true);
    expect(q1.sessao.tempos.find((t) => t.carro === 1)?.escolhida).toBe(false);
    expect(q1.sessao.eliminados).toHaveLength(0);
    const corte = await amiga.esperar('sessao', (m) => m.passo === 1);
    expect(corte.sessao.eliminados).toHaveLength(5);

    // Q2 e Q3 sem ninguém escolher: a equipe decide quando o prazo acaba.
    const q3 = await anfitriao.esperar('sessao', (m) => m.passo === 5);
    expect(q3.largada?.ordem[0]).toBe(q3.sessao.tempos[0]?.carro);

    // As luzes acendem e apagam juntas; quem aperta antes queima a largada.
    await anfitriao.esperar('luzes');
    anfitriao.mandar({ tipo: 'reacao', reacao: 0.2, queimou: true });
    await amiga.esperar('apagar');
    await new Promise((resolver) => setTimeout(resolver, 260));
    amiga.mandar({ tipo: 'reacao', reacao: 0.25, queimou: false });
    const reacoes = await anfitriao.esperar('reacoes');
    expect(reacoes.reacoes).toEqual([
      { carro: 0, reacao: null, queimou: true, ganho: 0 },
      { carro: 1, reacao: 0.25, queimou: false, ganho: 0.3 },
    ]);
    expect(recebidasDe(anfitriao).some((m) => m.tipo === 'volta')).toBe(false);

    // A volta só anda quando os dois pedem (ou depois da espera).
    anfitriao.mandar({ tipo: 'volta', numero: 1, decisao });
    amiga.mandar({ tipo: 'volta', numero: 1, decisao: { ...decisao, boost: false } });
    const primeiraDele = await anfitriao.esperar('volta', (m) => m.volta.volta === 1);
    const primeiraDela = await amiga.esperar('volta', (m) => m.volta.volta === 1);
    expect(primeiraDele.volta).toEqual(primeiraDela.volta);

    // Até o fim: a última volta chega sem o resultado.
    for (let numero = 2; numero <= 12; numero += 1) {
      anfitriao.mandar({ tipo: 'volta', numero, decisao });
      if (numero % 2 === 0) amiga.mandar({ tipo: 'volta', numero, decisao });
      await anfitriao.esperar('volta', (m) => m.volta.volta === numero);
    }
    expect((await amiga.esperar('volta', (m) => m.volta.volta === 12)).fim).toBeNull();

    // O boost na hora, na última volta: a volta é refeita para os dois.
    amiga.mandar({ tipo: 'decisao', volta: 12, decisao: { motor: 'ataque' } });
    const refeitaDele = await anfitriao.esperar('refeitas');
    const refeitaDela = await amiga.esperar('refeitas');
    expect(refeitaDele.voltas.map((volta) => volta.volta)).toEqual([12]);
    expect(refeitaDele.voltas).toEqual(refeitaDela.voltas);
    // O modo novo vale (a não ser que o carro dela tenha quebrado: a semente é sorteada).
    const carroDela = refeitaDele.voltas[0]?.carros[1];
    if (carroDela?.tempo !== null) expect(carroDela?.motor).toBe('ataque');

    // Depois da espera, cada um recebe o seu resultado.
    const fimDele = (await anfitriao.esperar('fim')).fim;
    const fimDela = (await amiga.esperar('fim')).fim;
    expect(fimDele).toMatchObject({ tipo: 'desafio', total: 22, adversario: 'Gabi' });
    expect(fimDela).toMatchObject({ tipo: 'desafio', adversario: 'Mello' });
    expect(fimDele?.venceu).toBe(!fimDela?.venceu);
    expect(fimDele?.sala?.map((linha) => linha.apelido).sort()).toEqual(['Gabi', 'Mello']);
    expect(fimDele?.placar).toEqual({
      voce: fimDele?.venceu ? 1 : 0,
      adversario: fimDele?.venceu ? 0 : 1,
    });

    // O replay refaz a mesma corrida com as decisões dos dois.
    const ultima = refeitaDele.voltas[0] as NonNullable<(typeof refeitaDele.voltas)[0]>;
    const replay = (await app.inject({ method: 'GET', url: `/corridas/${fimDele?.id}` })).json();
    expect(replay.corrida.voltasDaCorrida.at(-1)).toEqual(ultima);
    expect(replay.corrida.voltasDaCorrida[0]).toEqual(reacoes.largada);
    expect(replay.corrida.jogadores).toEqual([0, 1]);

    // A sala volta ao lobby, com o placar novo, para correr de novo.
    const deVolta = await amiga.esperar('sala', (m) => {
      const placar = m.sala.placar.Mello;
      return (
        m.sala.fase === 'lobby' && Boolean(placar) && (placar?.voce ?? 0) + (placar?.ele ?? 0) === 1
      );
    });
    expect(deVolta.sala.jogadores.every((jogador) => !jogador.pronto)).toBe(true);
  });

  it('recusa sala cheia, bilhete inválido e a corrida de quem chegou depois', async () => {
    await criarApp();
    const mello = await piloto('Mello');
    const { codigo } = (await postar('/salas', configuracao, mello)).json();
    await entrar(codigo, mello);

    for (let i = 1; i <= 5; i += 1) {
      await entrar(codigo, await piloto(`Amigo${i}`));
    }
    const setimo = await piloto('Setimo');
    const cheia = await postar(`/salas/${codigo}/bilhete`, {}, setimo);
    expect(cheia.statusCode).toBe(409);
    expect(cheia.json().codigo).toBe('SALA_CHEIA');

    const mensagens: MensagemDaSala[] = [];
    const socket = await app.injectWS(
      `/salas/${codigo}/ao-vivo?bilhete=inventado`,
      { headers: { origin: SITE } },
      {
        onInit: (ws) =>
          ws.on('message', (dados: Buffer) => mensagens.push(JSON.parse(dados.toString()))),
      },
    );
    abertos.push(socket);
    await expect
      .poll(() => mensagens[0])
      .toMatchObject({ tipo: 'erro', codigo: 'BILHETE_INVALIDO' });

    expect(
      (await postar('/salas', { ...configuracao, circuito: 'naoexiste' }, mello)).statusCode,
    ).toBe(404);
    expect((await app.inject({ method: 'GET', url: '/salas/naoexiste' })).statusCode).toBe(404);
    expect((await postar('/salas', configuracao)).statusCode).toBe(401);
  });

  it('segue a corrida no automático para quem caiu, e quem volta recebe tudo de novo', async () => {
    await criarApp();
    const mello = await piloto('Mello');
    const gabi = await piloto('Gabi', 'mercedes');
    const { codigo } = (await postar('/salas', configuracao, mello)).json();
    const anfitriao = await entrar(codigo, mello);
    const amiga = await entrar(codigo, gabi);
    await anfitriao.esperar('sala', (m) => m.sala.jogadores.length === 2);
    amiga.mandar({ tipo: 'pronto', pronto: true });
    await anfitriao.esperar('sala', (m) => m.sala.jogadores[1]?.pronto === true);
    anfitriao.mandar({ tipo: 'largar' });
    await amiga.esperar('largada');

    amiga.socket.terminate();
    await anfitriao.esperar('sala', (m) => m.sala.jogadores[1]?.conectado === false);

    // Sem a amiga, a classificação e as luzes andam só com ele.
    await preparar(anfitriao);

    // Sem a amiga, a volta anda só com o pedido dele.
    anfitriao.mandar({ tipo: 'volta', numero: 1, decisao });
    anfitriao.mandar({ tipo: 'volta', numero: 2, decisao });
    await anfitriao.esperar('volta', (m) => m.volta.volta === 1);
    anfitriao.mandar({ tipo: 'volta', numero: 2, decisao });
    await anfitriao.esperar('volta', (m) => m.volta.volta === 2);

    const deVolta = await entrar(codigo, gabi);
    const largada = await deVolta.esperar('largada');
    expect(largada.corrida.voce).toBe(1);
    expect(largada.corrida.voltasDaCorrida).toHaveLength(3);
    expect(largada.corrida.preparacao).toEqual({ classificacao: false, luzes: false, passo: 6 });
  });
});
