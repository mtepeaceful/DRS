import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  avisoDoCarro,
  carroEscalado,
  divisaoDosPontos,
  nomeDaCategoria,
  carroDoMontado,
  diaDaCorrida,
  type Dificuldade as NivelDosRivais,
  divisaoDaCategoria,
  pisoDaLiga,
  pistaDoDia,
  quemCorre,
  rankDosPontos,
  type FimDaCorridaDTO,
  PONTOS_DA_DERROTA,
  PONTOS_DA_VITORIA,
  PREMIOS,
  proximaDivisao,
  circuitoDaCorrida,
  type TamanhoDaCorrida,
} from '@drs/contracts';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { useGodMode, useUsuario } from '../conta/api';
import { useMensagemDaConta } from '../conta/mensagens';
import { useMeusCarros } from '../montagem/meus-carros';
import { SaldoDaGaragem } from '../montagem/SaldoDaGaragem';
import {
  campeoesDaCarreira,
  gridDaCorrida,
  useAtualizarCarteira,
  useAtualizarTemporada,
  useCarreira,
  useCriarCarreira,
  useCriarDesafio,
  useCriarSala,
  useDesafioDaSemana,
  useJornada,
} from './api';
import { useProgresso } from './progresso';
import { PainelDaJornada } from '../jornada/PainelDaJornada';
import { PainelDaCarreira, PainelDaSemana } from './PainelDaTemporada';
import { Compartilhar } from '../perfil/Compartilhar';
import { useCarteira } from '../montagem/loja';
import { caminhoDoPerfil } from '../perfil/caminho';
import { TelaDaCorrida } from './ao-vivo/TelaDaCorrida';
import { type FonteDaCorrida, largarNoNavegador, largarNoServidor } from './ao-vivo/fonte';
import { useProtegerCorrida } from './ao-vivo/protegerCorrida';
import { CartaoDaCorridaPausada } from './CorridaPausada';
import { resumoDaPausada, useCorridaPausada } from './pausada';
import { setasNasAbas } from '../../shared/lib/setasNasAbas';
import { useConfirmar } from '../../shared/ui/Confirmar';
import { ChipDoProgresso } from './Recompensas';
import { Dificuldade } from './Dificuldade';
import { PilotoDaLargada } from './PilotoDaLargada';
import { type Largada, Preparacao } from './Preparacao';
import { ResultadoFinal } from './ResultadoFinal';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Corrida',
    treino: 'Treino contra os pilotos oficiais',
    treinoResumo: `O prêmio vai de ${PREMIOS.treino.primeiro} créditos (1º lugar) a ${PREMIOS.treino.ultimo} (último) na corrida padrão; a curta paga 1/3. Cheio nas 10 primeiras corridas do dia.`,
    largar: 'Largar',
    semClassificacao: 'Largar sem classificação',
    semClassificacaoDica:
      'Pula o Q1, Q2 e Q3 e larga no grid sorteado. Valendo e desafios sempre têm classificação.',
    correndo: 'Preparando o grid…',
    semConta: 'Sem conta, a corrida roda só neste navegador e não vale créditos.',
    entrar: 'Entre para ganhar créditos',
    deNovo: 'Correr de novo',
    proximoGp: (gp: number) => `Ir para o GP ${gp}`,
    verCarreira: 'Ver os campeões e começar outra',
    proximaTentativa: (restantes: number) =>
      `Próxima tentativa (${restantes === 1 ? 'última' : `faltam ${restantes}`})`,
    verSemana: 'Ver o ranking da semana',
    proximaValendo: 'Próxima corrida valendo',
    ligaDeAgora: (liga: string) => `Você está na liga ${liga}.`,
    seuCarroEspera: (carro: string) => `${carro} corre quando você chegar à F1`,
    faltamPontos: (n: string) => `faltam ${n} pontos.`,
    kartDaEscola: (carro: string) => `Você corre com o ${carro}, é grátis.`,
    personalizar: 'Personalizar',
    menosOpcoes: 'Menos opções',
    corridaRapida: 'Corrida rápida',
    rapidaResumo: 'Poucas voltas. Corra, ganhe créditos e um baú.',
    desafiarDeNovo: (apelido: string) => `Desafiar @${apelido} de novo`,
    garagem: 'Gastar os créditos na garagem',
    modos: 'Tipo de corrida',
    abaTreino: 'Treino',
    abaValendo: 'Valendo pontos',
    valendo: 'Valendo pontos contra outro usuário',
    valendoResumo: `Um rival da sua liga entra no grid. Chegou na frente dele: +${PONTOS_DA_VITORIA} pontos. Atrás: −${PONTOS_DA_DERROTA}, mas você nunca cai de liga. Créditos pela sua posição: de ${PREMIOS.ranking.primeiro} (1º) a ${PREMIOS.ranking.ultimo} (último).`,
    seusPontos: (pontos: number, divisao: string) =>
      `Você tem ${pontos} pontos · divisão ${divisao}`,
    faltam: (faltam: number, divisao: string) => `Faltam ${faltam} para a ${divisao}.`,
    precisaConta: 'Para correr valendo pontos, entre na sua conta.',
    acharAdversario: 'Achar adversário e largar',
    voltar: 'Mudar o carro ou a pista',
    verReplay: 'Link do replay',
    perfilDo: (apelido: string) => `Perfil de @${apelido}`,
    ranking: 'Ver o ranking',
    abaAmigo: 'Contra um amigo',
    amigo: 'Desafio entre amigos',
    amigoResumo:
      'O carro do amigo entra no grid com os oficiais, na mesma categoria do seu. Quem chegar na frente leva o placar. Não mexe no ranking: vale 20 créditos para cada um nos 3 primeiros desafios do dia da dupla.',
    apelidoDoAmigo: 'Apelido do amigo',
    desafiar: (apelido: string) => (apelido ? `Desafiar @${apelido}` : 'Desafiar'),
    ouLink:
      'Ou mande um link: o amigo corre com o carro dele contra este seu carro, nesta pista, com os oficiais no grid.',
    criarLink: 'Criar link de desafio',
    criandoLink: 'Criando o link…',
    linkPronto: 'Link pronto. Vale por 7 dias e pode ser aceito mais de uma vez.',
    precisaContaAmigo: 'Para desafiar um amigo, entre na sua conta.',
    desafioDe: 'Desafio do DRS',
    salaTitulo: 'Novo: sala ao vivo',
    salaTexto:
      'Corram juntos, ao mesmo tempo: crie uma sala, mande o link e até 5 amigos entram, veem o seu perfil e o seu carro, escolhem o deles e acompanham a mesma corrida.',
    criarSala: 'Criar sala ao vivo',
    criandoSala: 'Criando a sala…',
    abaSemana: 'Desafio da semana',
    semana: 'Desafio da semana',
    semanaResumo: `Toda segunda sai uma pista e um clima iguais para todo mundo. Você tem 3 tentativas; vale a melhor. Créditos pela posição: de ${PREMIOS.semana.primeiro} (1º) a ${PREMIOS.semana.ultimo} (último).`,
    correrSemana: 'Correr a tentativa',
    correrTeste: 'Correr um teste',
    semTentativas: (quando: string) =>
      `Você usou as 3 tentativas desta semana. O próximo desafio abre ${quando}.`,
    testeDaSemana: 'God mode: pode correr de novo. Esta corrida não entra no ranking.',
    carregandoSemana: 'Carregando o desafio…',
    erroDaSemana: 'Não deu para carregar o desafio.',
    tentarDeNovo: 'Tentar de novo',
    abaCarreira: 'Carreira',
    jornada: 'Sua jornada',
    retomada: 'Continuando de onde parou',
    carreira: 'Modo carreira',
    carroDaTemporada: 'Seu carro na temporada',
    carreiraResumo: `Do Kart à F1: 6 GPs por temporada, pontos da F1, rival fixo e corrida de promoção. Créditos por GP: de ${PREMIOS.carreira.primeiro} (1º) a ${PREMIOS.carreira.ultimo} (último), mais o bônus do objetivo.`,
    correrGp: 'Largar o GP',
    novaPorCima: 'Largar uma corrida nova?',
    novaPorCimaTexto: (pista: string, volta: number, total: number) =>
      `A corrida pausada em ${pista}${volta > 0 ? ` (volta ${volta}/${total})` : ''} vai terminar no piloto automático, e o resultado dela conta: créditos, pontos, tentativa da semana ou GP da carreira.`,
    novaPorCimaSim: 'Largar a nova',
    novaPorCimaNao: 'Voltar',
  },
  en: {
    titulo: 'Race',
    treino: 'Practice against the official drivers',
    treinoResumo: `The prize goes from ${PREMIOS.treino.primeiro} credits (P1) to ${PREMIOS.treino.ultimo} (last) in a standard race; a short one pays 1/3. Full prize for your first 10 races of the day.`,
    largar: 'Start the race',
    semClassificacao: 'Start without qualifying',
    semClassificacaoDica:
      'Skips Q1, Q2 and Q3 and starts on a drawn grid. Ranked races and challenges always have qualifying.',
    correndo: 'Setting up the grid…',
    semConta: 'Without an account, the race runs only in this browser and earns no credits.',
    entrar: 'Sign in to earn credits',
    deNovo: 'Race again',
    proximoGp: (gp: number) => `Go to GP ${gp}`,
    verCarreira: 'See the champions and start another',
    proximaTentativa: (restantes: number) =>
      `Next try (${restantes === 1 ? 'last one' : `${restantes} left`})`,
    verSemana: 'See the weekly ranking',
    proximaValendo: 'Next ranked race',
    ligaDeAgora: (liga: string) => `You are in the ${liga} league.`,
    seuCarroEspera: (carro: string) => `${carro} races when you reach F1`,
    faltamPontos: (n: string) => `${n} points to go.`,
    kartDaEscola: (carro: string) => `You race the ${carro}, for free.`,
    personalizar: 'Customize',
    menosOpcoes: 'Fewer options',
    corridaRapida: 'Quick race',
    rapidaResumo: 'A few laps. Race, earn credits and a crate.',
    desafiarDeNovo: (apelido: string) => `Challenge @${apelido} again`,
    garagem: 'Spend the credits in the garage',
    modos: 'Race type',
    abaTreino: 'Practice',
    abaValendo: 'For points',
    valendo: 'For points against another user',
    valendoResumo: `A rival from your league joins the grid. Finish ahead of them: +${PONTOS_DA_VITORIA} points. Behind: −${PONTOS_DA_DERROTA}, but you never drop a league. Credits by your position: from ${PREMIOS.ranking.primeiro} (P1) to ${PREMIOS.ranking.ultimo} (last).`,
    seusPontos: (pontos: number, divisao: string) =>
      `You have ${pontos} points · ${divisao} division`,
    faltam: (faltam: number, divisao: string) => `${faltam} to go for ${divisao}.`,
    precisaConta: 'To race for points, sign in to your account.',
    acharAdversario: 'Find an opponent and start',
    voltar: 'Change car or track',
    verReplay: 'Replay link',
    perfilDo: (apelido: string) => `@${apelido}’s profile`,
    ranking: 'See the ranking',
    abaAmigo: 'Against a friend',
    amigo: 'Friends challenge',
    amigoResumo:
      'The car on show in your friend’s profile joins the grid with the official cars. Whoever finishes ahead takes the score. It does not touch the ranking: 20 credits each for the pair’s first 3 challenges of the day.',
    apelidoDoAmigo: 'Friend’s username',
    desafiar: (apelido: string) => (apelido ? `Challenge @${apelido}` : 'Challenge'),
    ouLink:
      'Or send a link: your friend races their car against this car of yours, on this track, with the official cars on the grid.',
    criarLink: 'Create a challenge link',
    criandoLink: 'Creating the link…',
    linkPronto: 'Link ready. It lasts 7 days and can be accepted more than once.',
    precisaContaAmigo: 'To challenge a friend, sign in to your account.',
    desafioDe: 'DRS challenge',
    salaTitulo: 'New: live room',
    salaTexto:
      'Race together, at the same time: create a room, send the link and up to 5 friends join, see your profile and car, pick their own and follow the same race.',
    criarSala: 'Create a live room',
    criandoSala: 'Creating the room…',
    abaSemana: 'Weekly challenge',
    semana: 'Weekly challenge',
    semanaResumo: `Every Monday brings a track and weather that are the same for everyone. You get 3 tries; the best counts. Credits by position: from ${PREMIOS.semana.primeiro} (P1) to ${PREMIOS.semana.ultimo} (last).`,
    correrSemana: 'Race your try',
    correrTeste: 'Race a test run',
    semTentativas: (quando: string) =>
      `You used all 3 tries this week. The next challenge opens ${quando}.`,
    testeDaSemana: 'God mode: you can race again. This run does not enter the ranking.',
    carregandoSemana: 'Loading the challenge…',
    erroDaSemana: 'Could not load the challenge.',
    tentarDeNovo: 'Try again',
    abaCarreira: 'Career',
    jornada: 'Your journey',
    retomada: 'Picking up where you left off',
    carreira: 'Career mode',
    carroDaTemporada: 'Your car this season',
    carreiraResumo: `From karting to F1: 6 GPs a season, F1 points, a fixed rival and a promotion race. Credits per GP: from ${PREMIOS.carreira.primeiro} (P1) to ${PREMIOS.carreira.ultimo} (last), plus the objective bonus.`,
    correrGp: 'Start the GP',
    novaPorCima: 'Start a new race?',
    novaPorCimaTexto: (pista: string, volta: number, total: number) =>
      `The paused race at ${pista}${volta > 0 ? ` (lap ${volta}/${total})` : ''} will finish on autopilot, and its result counts: credits, points, weekly try or career GP.`,
    novaPorCimaSim: 'Start the new one',
    novaPorCimaNao: 'Go back',
  },
};

interface NaPista {
  fonte: FonteDaCorrida;
  chave: number;
  /** Abre já terminando no automático (o "Terminar" da corrida pausada). */
  terminar?: boolean;
}

type ModoDaPagina = 'treino' | 'valendo' | 'amigo' | 'semana' | 'carreira';

/** O modo da página de cada tipo de corrida (para o "de novo" seguir no mesmo modo). */
const MODO_DO_TIPO: Record<FimDaCorridaDTO['tipo'], ModoDaPagina> = {
  treino: 'treino',
  ranking: 'valendo',
  desafio: 'amigo',
  semana: 'semana',
  carreira: 'carreira',
};

export function CorridaPage() {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const locale = useLocale();
  const id = useId();
  const conectado = Boolean(useUsuario().data);
  const { vagas, exposto, escalados, carregando: carregandoCarros } = useMeusCarros();
  const [parametros, setParametros] = useSearchParams();
  // ?vaga= vem do "Correr com ele", na lista de carros.
  const [vaga, setVaga] = useState<number | null>(() => {
    const pedida = parametros.get('vaga');
    return pedida !== null && /^\d{1,2}$/.test(pedida) ? Number(pedida) : null;
  });
  // A corrida rápida já vem pronta: a pista do dia e a duração curta.
  const [circuito, setCircuito] = useState(() => pistaDoDia(diaDaCorrida(new Date())));
  const [tamanhoEscolhido, setTamanho] = useState<TamanhoDaCorrida | null>(null);
  const [personalizando, setPersonalizando] = useState(false);
  const [largada, setLargada] = useState<Largada>({
    pneu: 'medio',
    motor: 'normal',
    clima: 'pista',
  });
  const [naPista, setNaPista] = useState<NaPista | null>(null);
  const [semClassificacao, setSemClassificacao] = useState(true);
  const [dificuldade, setDificuldade] = useState<NivelDosRivais>('liga');
  const [fim, setFim] = useState<{ fim: FimDaCorridaDTO; abandonou: boolean } | null>(null);
  const [largando, setLargando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const carteira = useCarteira();
  const queryClient = useQueryClient();
  const atualizarCarteira = useAtualizarCarteira();
  const criarDesafio = useCriarDesafio();
  const criarSala = useCriarSala();
  const navigate = useNavigate();
  const pedido = parametros.get('modo');
  const modo =
    pedido === 'valendo' || pedido === 'amigo' || pedido === 'semana' || pedido === 'carreira'
      ? pedido
      : 'treino';
  const tamanho = tamanhoEscolhido ?? (modo === 'treino' ? 'curta' : 'normal');
  const resumida = modo === 'treino' && !personalizando;
  const consultaDaSemana = useDesafioDaSemana(conectado && modo === 'semana');
  const semana = consultaDaSemana.data;
  const carreira = useCarreira(conectado && modo === 'carreira').data;
  const progresso = useProgresso(conectado).data;
  const jornada = useJornada(conectado).data;
  const godMode = useGodMode();
  const semTentativas = semana?.tentativas.restantes === 0;
  /** No god mode, o desafio da semana não tem limite (o que passa de 3 não conta). */
  const testeDaSemana = semTentativas && Boolean(carteira?.godMode);
  const campeoes = useQuery({ ...campeoesDaCarreira, enabled: modo === 'carreira' }).data;
  const criarCarreira = useCriarCarreira();
  const atualizarTemporada = useAtualizarTemporada();
  /** Recomeçar volta à tela do começo: dá para trocar o carro e a divisão. */
  const [recomecando, setRecomecando] = useState(false);
  const carreiraAtiva = carreira && !carreira.terminada && !recomecando ? carreira : null;
  // Na semana e na carreira, a pista (e o clima da semana) vêm prontos.
  const pistaDoModo =
    modo === 'semana'
      ? semana?.circuito
      : modo === 'carreira'
        ? carreiraAtiva?.calendario[carreiraAtiva.gp]
        : undefined;
  const circuitoNaTela = pistaDoModo ?? circuito;
  const tamanhoFixo = modo === 'semana' || modo === 'carreira';
  const [amigo, setAmigo] = useState(parametros.get('contra') ?? '');
  const apelidoDoAmigo = amigo.trim().replace(/^@/, '');
  const mensagem = useMensagemDaConta();
  // Sem escolha, corre o carro escalado para a liga da corrida.
  const garagem = { vagas, exposto, escalados };
  const rank = rankDosPontos(carteira?.pontos ?? 0);
  const escalado = carroEscalado(garagem, rank);
  // Quem só tem um carro que ainda não pode pilotar começa numa vaga vazia: vai o carro da liga.
  const corre = (indice: number) =>
    quemCorre(garagem, indice, rank, 'treino', { livre: carteira?.godMode }).carro !== null;
  const guardada = vagas.findIndex((item, indice) => item && corre(indice));
  const primeira = Math.max(
    0,
    escalado && vagas.includes(escalado)
      ? vagas.indexOf(escalado)
      : guardada === -1
        ? vagas.indexOf(null)
        : guardada,
  );
  const vagaEscolhida =
    modo === 'carreira' && carreiraAtiva ? carreiraAtiva.vaga : (vaga ?? primeira);
  const carro = vagas[vagaEscolhida] ?? null;
  // Na carreira, o carro é o travado (o do dia em que ela começou), não o da garagem hoje.
  const carroDaCarreira = modo === 'carreira' ? (carreiraAtiva?.carroMontado ?? null) : null;
  // Quem vai para a pista com esta escolha (a mesma conta do servidor). Sem conta ou sem
  // carro guardado, vai o carro da liga: ninguém fica sem correr.
  const pronto = !conectado || carteira !== null;
  const escolha =
    pronto && !carregandoCarros && !carroDaCarreira
      ? quemCorre(garagem, vagaEscolhida, rank, modo, {
          ...(carteira ? { inventario: carteira.inventario, livre: carteira.godMode } : {}),
        })
      : null;
  const bloqueio = escolha && !escolha.carro ? avisoDoCarro(escolha.situacao, idioma) : null;
  const substituto = escolha?.carro && escolha.carro !== carro ? escolha.carro : null;
  const naLargada = carroDaCarreira ?? (escolha ? escolha.carro : carro);

  // A corrida que ficou no meio (saiu, F5, fechou a aba) não abre sozinha: vira o
  // cartão "corrida pausada", com retomar, terminar no automático ou nova corrida.
  const consultaDaPausada = useCorridaPausada(conectado && !naPista);
  // Enquanto pergunta de novo (voltou de uma corrida), não mostra o cartão velho.
  const pausada = consultaDaPausada.isFetching ? null : (consultaDaPausada.data ?? null);
  const [novaEscolhida, setNovaEscolhida] = useState(false);
  const [janela, confirmar] = useConfirmar();
  const chaves = useRef(0);
  function abrirPausada(fonte: FonteDaCorrida, terminar = false) {
    chaves.current += 1;
    setFim(null);
    setNovaEscolhida(false);
    setNaPista({ fonte, chave: chaves.current, ...(terminar ? { terminar } : {}) });
  }

  // Vindo do cartão em Jogar: ?pausada=retomar, terminar ou nova.
  const pedidoDaPausada = parametros.get('pausada');
  useEffect(() => {
    if (!pedidoDaPausada || !conectado) return;
    // Segue o pedido que veio na URL (de Jogar) uma vez, e tira ele da URL.
    if (pausada) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (pedidoDaPausada === 'retomar') abrirPausada(pausada);
      if (pedidoDaPausada === 'terminar') abrirPausada(pausada, true);
      if (pedidoDaPausada === 'nova') setNovaEscolhida(true);
    }
    const sem = new URLSearchParams(parametros);
    sem.delete('pausada');
    setParametros(sem, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedidoDaPausada, pausada, conectado]);

  const pedidoDeSaida = useProtegerCorrida(
    Boolean(naPista) && !fim,
    Boolean(naPista?.fonte.guardada),
  );

  async function largar(modoDaVez: ModoDaPagina = modo, apelidoDaVez = apelidoDoAmigo) {
    // Uma corrida por vez: largar outra fecha a pausada no automático, então pergunta antes.
    if (pausada && conectado && !naPista) {
      const r = resumoDaPausada(pausada);
      const sim = await confirmar({
        titulo: t.novaPorCima,
        texto: <p>{t.novaPorCimaTexto(r.pista, r.volta, r.total)}</p>,
        confirmar: t.novaPorCimaSim,
        cancelar: t.novaPorCimaNao,
      });
      if (!sim) return;
    }
    setFim(null);
    setErro(null);
    setLargando(true);

    try {
      const fonte = conectado
        ? await largarNoServidor({
            modo: modoDaVez,
            vaga: vagaEscolhida,
            circuito: circuitoNaTela,
            tamanho,
            ...largada,
            ...(modoDaVez === 'carreira' ? { clima: 'pista' as const } : {}),
            ...(modoDaVez === 'amigo' ? { apelido: apelidoDaVez } : {}),
            ...(modoDaVez === 'treino' ? { classificacao: !semClassificacao, dificuldade } : {}),
          })
        : // Sem conta, o treino roda aqui mesmo, com as mesmas regras e sem créditos.
          naLargada &&
          (await largarNoNavegador(
            naLargada,
            {
              circuito,
              tamanho,
              ...largada,
              classificacao: !semClassificacao,
              dificuldade,
            },
            await queryClient.fetchQuery(gridDaCorrida),
          ));
      if (fonte) {
        setNovaEscolhida(false);
        chaves.current += 1;
        setNaPista({ fonte, chave: chaves.current });
      }
    } catch (falha) {
      setErro(falha);
    } finally {
      setLargando(false);
    }
  }

  const aoTerminar = useCallback(
    (resultado: FimDaCorridaDTO | null, abandonou: boolean) => {
      if (!resultado) return;
      setFim({ fim: resultado, abandonou });
      if (conectado) atualizarCarteira(resultado);
      if (resultado.semana || resultado.carreira || resultado.jornada) atualizarTemporada();
    },
    [conectado, atualizarCarteira, atualizarTemporada],
  );

  const adversario = fim?.fim.adversario;
  const nomeDaPista = naPista
    ? (circuitoDaCorrida(naPista.fonte.corrida.circuito)?.nome ?? '')
    : '';
  const nomesDosModos = {
    treino: t.abaTreino,
    valendo: t.abaValendo,
    amigo: t.abaAmigo,
    semana: t.abaSemana,
    carreira: t.abaCarreira,
  };
  const nomeDoModo = nomesDosModos[modo];
  // A retomada diz o modo dela (pode ser outro que o da aba aberta).
  const modoDaRetomada = naPista?.fonte.tipo
    ? nomesDosModos[MODO_DO_TIPO[naPista.fonte.tipo]]
    : null;

  // Sem uma temporada em andamento, a tela é só o começo dela: a divisão, o carro e o botão.
  const comecandoCarreira = modo === 'carreira' && !carreiraAtiva;
  const painelDaCarreira = modo === 'carreira' && (
    <>
      <PainelDaCarreira
        carreira={carreira}
        campeoes={campeoes?.campeoes ?? []}
        conectado={conectado}
        podeComecar={Boolean(naLargada)}
        comecando={criarCarreira.isPending}
        liberada={jornada?.divisao ?? null}
        todasAbertas={godMode.ligado}
        escolhaDoCarro={
          vagas.filter(Boolean).length > 1 && (
            <div className={styles.grupo}>
              <label htmlFor={`${id}-carro-da-carreira`} className={styles.legenda}>
                {t.carroDaTemporada}
              </label>
              <select
                id={`${id}-carro-da-carreira`}
                className={styles.lista}
                value={vagaEscolhida}
                onChange={(evento) => setVaga(Number(evento.target.value))}
              >
                {vagas.map(
                  (item, indice) =>
                    item && (
                      <option key={indice} value={indice}>
                        {item.nome}
                      </option>
                    ),
                )}
              </select>
            </div>
          )
        }
        recomecando={recomecando}
        aoRecomecar={setRecomecando}
        aoComecar={(recomecar, divisao) =>
          criarCarreira.mutate(
            { vaga: vagaEscolhida, recomecar, divisao },
            { onSuccess: () => setRecomecando(false) },
          )
        }
      />
      {criarCarreira.isError && (
        <p className={styles.erro} role="alert">
          {mensagem(criarCarreira.error)}
        </p>
      )}
    </>
  );

  // O botão do fim leva para a próxima: o próximo GP, a próxima tentativa, outra corrida.
  const seguir = ((): { modo: ModoDaPagina; largar: boolean; texto: string } => {
    const resultado = fim?.fim;
    const modoDoFim = resultado ? MODO_DO_TIPO[resultado.tipo] : modo;
    if (resultado?.carreira) {
      return resultado.carreira.terminada
        ? { modo: 'carreira', largar: false, texto: t.verCarreira }
        : { modo: 'carreira', largar: true, texto: t.proximoGp(resultado.carreira.gp + 2) };
    }
    if (resultado?.semana) {
      return resultado.semana.restantes > 0
        ? {
            modo: 'semana',
            largar: true,
            texto: t.proximaTentativa(resultado.semana.restantes),
          }
        : carteira?.godMode
          ? { modo: 'semana', largar: true, texto: t.correrTeste }
          : { modo: 'semana', largar: false, texto: t.verSemana };
    }
    if (modoDoFim === 'valendo') return { modo: modoDoFim, largar: true, texto: t.proximaValendo };
    if (modoDoFim === 'amigo' && resultado?.adversario) {
      return { modo: modoDoFim, largar: true, texto: t.desafiarDeNovo(resultado.adversario) };
    }
    return { modo: modoDoFim, largar: true, texto: t.deNovo };
  })();

  const botaoDeLargar = (
    <>
      {modo === 'amigo' && (
        <div className={styles.grupo}>
          <label htmlFor={`${id}-amigo`} className={styles.legenda}>
            {t.apelidoDoAmigo}
          </label>
          <input
            id={`${id}-amigo`}
            className={styles.campo}
            value={amigo}
            maxLength={40}
            autoComplete="off"
            placeholder="@"
            onChange={(evento) => setAmigo(evento.target.value)}
          />
        </div>
      )}

      {modo === 'treino' && (
        <Dificuldade
          escolhida={dificuldade}
          aoEscolher={setDificuldade}
          divisao={
            conectado && naLargada
              ? divisaoDaCategoria(carroDoMontado(naLargada)?.categoria ?? 'F1')
              : null
          }
        />
      )}

      {conectado && carteira && <PilotoDaLargada carteira={carteira} />}

      {modo === 'treino' && personalizando && (
        <label className={styles.opcaoDeLinha}>
          <input
            type="checkbox"
            checked={semClassificacao}
            onChange={(evento) => setSemClassificacao(evento.target.checked)}
          />
          <span>
            <strong>{t.semClassificacao}</strong>
            <span className={styles.detalhe}>{t.semClassificacaoDica}</span>
          </span>
        </label>
      )}

      {!conectado && (
        <p className={styles.detalhe}>
          {
            {
              treino: t.semConta,
              valendo: t.precisaConta,
              amigo: t.precisaContaAmigo,
              semana: t.precisaConta,
              carreira: t.precisaConta,
            }[modo]
          }{' '}
          <Link to="/entrar?voltar=/corrida" className={styles.link}>
            {t.entrar} →
          </Link>
        </p>
      )}

      <button
        type="button"
        className={botao.primario}
        disabled={
          !naLargada ||
          largando ||
          (modo !== 'treino' && !conectado) ||
          bloqueio !== null ||
          (modo === 'amigo' && !apelidoDoAmigo) ||
          (modo === 'semana' && (!semana || (semTentativas && !testeDaSemana))) ||
          (modo === 'carreira' && !carreiraAtiva)
        }
        onClick={() => void largar()}
      >
        {largando
          ? t.correndo
          : {
              treino: t.largar,
              valendo: t.acharAdversario,
              amigo: t.desafiar(apelidoDoAmigo),
              semana: testeDaSemana ? t.correrTeste : t.correrSemana,
              carreira: t.correrGp,
            }[modo]}
      </button>
      {/* Botão apagado no desafio da semana sempre vem com o motivo. */}
      {modo === 'semana' && conectado && (
        <>
          {!semana && consultaDaSemana.isError && (
            <div role="alert">
              <p className={styles.erro}>
                {t.erroDaSemana} {mensagem(consultaDaSemana.error)}
              </p>
              <button
                type="button"
                className={botao.secundario}
                disabled={consultaDaSemana.isFetching}
                onClick={() => void consultaDaSemana.refetch()}
              >
                {t.tentarDeNovo}
              </button>
            </div>
          )}
          {!semana && !consultaDaSemana.isError && (
            <p className={styles.detalhe} role="status">
              {t.carregandoSemana}
            </p>
          )}
          {semana && semTentativas && (
            <p className={styles.detalhe} role="status">
              {testeDaSemana
                ? t.testeDaSemana
                : t.semTentativas(
                    new Date(semana.terminaEm).toLocaleString(locale, {
                      weekday: 'long',
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                  )}
            </p>
          )}
        </>
      )}
      {modo === 'treino' && (
        <button
          type="button"
          className={styles.personalizar}
          aria-expanded={personalizando}
          onClick={() => setPersonalizando(!personalizando)}
        >
          {personalizando ? t.menosOpcoes : t.personalizar}
        </button>
      )}
      {erro !== null && (
        <p className={styles.erro} role="alert">
          {mensagem(erro)}
        </p>
      )}
    </>
  );

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>

      <header className={styles.topoDaLargada}>
        <h1 className={styles.tituloDaLargada}>{t.titulo}</h1>
        <SaldoDaGaragem />
      </header>

      {janela}
      {pausada && !naPista && (
        <CartaoDaCorridaPausada
          fonte={pausada}
          compacta={novaEscolhida}
          aoRetomar={() => abrirPausada(pausada)}
          aoTerminar={() => abrirPausada(pausada, true)}
          aoNova={() => setNovaEscolhida(true)}
        />
      )}

      <section className={styles.cartao} aria-labelledby={`${id}-modo`}>
        <div className={styles.linhaDosModos}>
          <div
            className={styles.modosNumaLinha}
            role="tablist"
            aria-label={t.modos}
            onKeyDown={setasNasAbas}
          >
            {(['treino', 'valendo', 'amigo', 'semana', 'carreira'] as const).map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={modo === item}
                tabIndex={modo === item ? 0 : -1}
                className={modo === item ? styles.modoAtivo : styles.modo}
                onClick={() => {
                  setNaPista(null);
                  setFim(null);
                  setParametros(item === 'treino' ? {} : { modo: item }, { replace: true });
                }}
              >
                {
                  {
                    treino: t.abaTreino,
                    valendo: t.abaValendo,
                    amigo: t.abaAmigo,
                    semana: t.abaSemana,
                    carreira: t.abaCarreira,
                  }[item]
                }
              </button>
            ))}
          </div>
          {progresso && <ChipDoProgresso progresso={progresso} />}
        </div>
        <div className={styles.sobreOModo}>
          <h2 id={`${id}-modo`} className={styles.tituloDoCartao}>
            {
              {
                treino: personalizando ? t.treino : t.corridaRapida,
                valendo: t.valendo,
                amigo: t.amigo,
                semana: t.semana,
                carreira: t.carreira,
              }[modo]
            }
          </h2>
          <p className={styles.detalhe}>
            {
              {
                treino: personalizando ? t.treinoResumo : t.rapidaResumo,
                valendo: t.valendoResumo,
                amigo: t.amigoResumo,
                semana: t.semanaResumo,
                carreira: t.carreiraResumo,
              }[modo]
            }
          </p>
          {modo === 'valendo' && carteira && (
            <p className={styles.pontos}>
              <strong>
                {t.seusPontos(carteira.pontos, divisaoDosPontos(carteira.pontos).nome)}
              </strong>{' '}
              {(() => {
                const proxima = proximaDivisao(carteira.pontos);
                return proxima ? t.faltam(proxima.faltam, proxima.divisao.nome) : null;
              })()}{' '}
              <Link to="/ranking" className={styles.link}>
                {t.ranking} →
              </Link>
            </p>
          )}
        </div>

        {comecandoCarreira ? (
          painelDaCarreira
        ) : (
          <Preparacao
            vagas={vagas}
            naPista={carroDaCarreira ?? substituto}
            carregando={carregandoCarros}
            travado={Boolean(carroDaCarreira)}
            vaga={vagaEscolhida}
            aoEscolherVaga={modo === 'carreira' && carreiraAtiva ? undefined : setVaga}
            circuito={circuitoNaTela}
            aoEscolherCircuito={pistaDoModo ? undefined : setCircuito}
            tamanho={tamanho}
            aoEscolherTamanho={tamanhoFixo ? undefined : setTamanho}
            largada={largada}
            aoEscolherLargada={setLargada}
            resumida={resumida}
            semClima={modo === 'semana' || modo === 'carreira'}
          >
            {bloqueio && (
              <p className={styles.erro} role="status">
                {bloqueio}
              </p>
            )}
            {substituto && (
              <p className={styles.detalhe} role="status">
                {t.ligaDeAgora(nomeDaCategoria(rank, idioma))}{' '}
                {carro && rank !== 'F1' && carroDoMontado(carro)?.categoria === 'F1'
                  ? `${t.seuCarroEspera(carro.nome)}: ${t.faltamPontos(
                      (pisoDaLiga('F1') - (carteira?.pontos ?? 0)).toLocaleString(locale),
                    )}`
                  : t.kartDaEscola(substituto.nome)}
              </p>
            )}
            {botaoDeLargar}
          </Preparacao>
        )}
      </section>

      <div className={styles.abaixoDaLargada}>
        {modo === 'amigo' && (
          <section className={styles.cartao} aria-label={t.salaTitulo}>
            <div className={styles.salaAoVivo}>
              <p className={styles.legenda}>{t.salaTitulo}</p>
              <p className={styles.detalhe}>{t.salaTexto}</p>
              {conectado ? (
                <button
                  type="button"
                  className={botao.primario}
                  disabled={criarSala.isPending}
                  onClick={() =>
                    criarSala.mutate(
                      { circuito, clima: largada.clima, tamanho },
                      { onSuccess: ({ codigo }) => void navigate(`/sala/${codigo}`) },
                    )
                  }
                >
                  {criarSala.isPending ? t.criandoSala : t.criarSala}
                </button>
              ) : (
                <Link to="/entrar?voltar=/corrida?modo=amigo" className={botao.secundario}>
                  {t.entrar}
                </Link>
              )}
              {criarSala.isError && (
                <p className={styles.erro} role="alert">
                  {mensagem(criarSala.error)}
                </p>
              )}
            </div>

            {conectado && (
              <div className={styles.linkDoDesafio}>
                <p className={styles.detalhe}>{t.ouLink}</p>
                <button
                  type="button"
                  className={botao.secundario}
                  disabled={!naLargada || criarDesafio.isPending}
                  onClick={() => criarDesafio.mutate({ vaga: vagaEscolhida, circuito, ...largada })}
                >
                  {criarDesafio.isPending ? t.criandoLink : t.criarLink}
                </button>
                {criarDesafio.data && (
                  <>
                    <p className={styles.detalhe}>
                      {t.linkPronto}{' '}
                      <Link to={`/desafio/${criarDesafio.data.codigo}`} className={styles.link}>
                        {new URL(
                          `/desafio/${criarDesafio.data.codigo}`,
                          window.location.origin,
                        ).toString()}
                      </Link>
                    </p>
                    <div className={styles.acoes}>
                      <Compartilhar
                        caminho={`/desafio/${criarDesafio.data.codigo}`}
                        titulo={t.desafioDe}
                      />
                    </div>
                  </>
                )}
                {criarDesafio.isError && (
                  <p className={styles.erro} role="alert">
                    {mensagem(criarDesafio.error)}
                  </p>
                )}
              </div>
            )}
          </section>
        )}

        {(modo === 'semana' || (modo === 'carreira' && carreiraAtiva)) && (
          <section className={styles.cartao} aria-label={nomeDoModo}>
            {modo === 'semana' && <PainelDaSemana semana={semana} conectado={conectado} />}
            {painelDaCarreira}
          </section>
        )}

        {conectado && jornada && !naPista && (
          <section className={styles.cartao} aria-label={t.jornada}>
            <p className={styles.legenda}>{t.jornada}</p>
            <PainelDaJornada jornada={jornada} />
          </section>
        )}

        {naPista && (
          <TelaDaCorrida
            key={naPista.chave}
            fonte={naPista.fonte}
            titulo={`${naPista.fonte.retomada ? (modoDaRetomada ?? t.retomada) : nomeDoModo} · ${nomeDaPista}`}
            pedidoDeSaida={pedidoDeSaida}
            terminarAoAbrir={naPista.terminar}
            nomeDaPista={nomeDaPista}
            aoTerminar={aoTerminar}
            aoSair={() => {
              // Volta para o modo da corrida que acabou (a retomada pode ser de outro modo).
              if (fim && seguir.modo !== modo) {
                setParametros(seguir.modo === 'treino' ? {} : { modo: seguir.modo }, {
                  replace: true,
                });
              }
              setNaPista(null);
              setFim(null);
            }}
          >
            {fim && (
              <ResultadoFinal fim={fim.fim} abandonou={fim.abandonou} comPremio={conectado}>
                {(adversario || fim.fim.id) && (
                  <p className={styles.detalhe}>
                    {adversario && (
                      <Link to={caminhoDoPerfil(adversario)} className={styles.link}>
                        {t.perfilDo(adversario)}
                      </Link>
                    )}
                    {adversario && fim.fim.id && ' · '}
                    {fim.fim.id && (
                      <Link to={`/corrida/${fim.fim.id}`} className={styles.link}>
                        {t.verReplay}
                      </Link>
                    )}
                  </p>
                )}
                <div className={styles.acoes}>
                  {seguir.largar ? (
                    <button
                      type="button"
                      className={botao.primario}
                      disabled={largando}
                      onClick={() => {
                        // A próxima corrida segue no mesmo modo (o da corrida que acabou).
                        if (seguir.modo !== modo) {
                          setParametros(seguir.modo === 'treino' ? {} : { modo: seguir.modo }, {
                            replace: true,
                          });
                        }
                        void largar(seguir.modo, fim.fim.adversario ?? apelidoDoAmigo);
                      }}
                    >
                      {largando ? t.correndo : seguir.texto}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={botao.primario}
                      onClick={() => {
                        setParametros({ modo: seguir.modo }, { replace: true });
                        setNaPista(null);
                        setFim(null);
                      }}
                    >
                      {seguir.texto}
                    </button>
                  )}
                  {conectado && (
                    <Link to="/garagem" className={botao.secundario}>
                      {t.garagem}
                    </Link>
                  )}
                </div>
              </ResultadoFinal>
            )}
          </TelaDaCorrida>
        )}
      </div>
    </>
  );
}
