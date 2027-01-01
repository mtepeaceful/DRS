import {
  type CorridaAoVivoDTO,
  type DecisaoDaClassificacao,
  CHANCES_POR_SESSAO,
  PASSAM_DA_SESSAO,
  PASSOS_DA_CLASSIFICACAO,
  type PreviaDaChance,
  type ResultadoDaSessao,
  SESSOES_DA_CLASSIFICACAO,
  TEMPO_PARA_DECIDIR,
  circuitoDaCorrida,
  VEICULO_PADRAO,
  VEICULOS,
  semEletrico,
} from '@drs/contracts';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { escolhaDeQualidade, nivelDo3d } from '../../garagem/nivel-do-3d';
import { cenarioDaPista, horaDaPista } from './cenario';
import { useLocale, useTextos } from '../../../shared/i18n/idioma';
import { mundoDa, pistaDoCircuito, pistaEmEscalaReal } from '../pista';
import {
  type CameraDaCorrida,
  type CarroNoDesenho,
  desenharCorrida,
  ondeOCarroAparece,
  vistaDaCamera,
} from './desenhar';
import { fotoDoCarro, fotosDoSolDoCarro } from './pitPopNaTela';
import { aproximacaoDaProva, ESCALA_DO_CARRO, medidas2d, veiculoDaCorrida } from './veiculo2d';
import { abrirPonte, ehTeclaDo3D } from '../primeira-pessoa/ponte';
import { nivelDaCorrida } from '../primeira-pessoa/nivel-da-corrida';
import {
  ajustarVolta,
  type CarroNaSessao,
  cruzaramAte,
  CHEGADA_LANCADA,
  SOME_DEPOIS_DA_LINHA,
  focoDaSessao,
  montarSessao,
  ondeNaSessao,
  ritmoNaSala,
  type SessaoNaPista,
} from './sessao-na-pista';
import type { PreparacaoDaCorrida } from './fonte';
import { Radio } from './Radio';
import type { MensagemDoRadio } from './radio';
import { BotaoDaVolta } from './BotaoDaVolta';
import { EscolhaDaChance } from './EscolhaDaChance';
import {
  escolhaInicial,
  lugarDoPonteiro,
  type Momento,
  type Retorno,
  VoltaJogada,
} from './volta-jogada';
import { useDeslizarLinhas } from '../../../shared/lib/useDeslizarLinhas';
import styles from './TelaDaCorrida.module.css';
import { useApelido } from '../../conta/api';
import {
  centroQueSegue,
  escalaDoZoom,
  novaCameraQueSegue,
  passoDoZoom,
  ZOOM_LONGE,
  zoomPelaVelocidade,
} from './cameraCalma';
import { pontoNaLinhaIdeal } from './linhaIdeal';
import {
  PASSO_DO_ZOOM,
  aplicarZoom,
  novaCameraLivre,
  useCameraLivre,
  zoomPreso,
} from './cameraLivre';

const TEXTOS = {
  pt: {
    classificacao: 'Classificação',
    chance: (chance: number): string => (chance === 1 ? '1ª chance' : '2ª chance'),
    passam: (sessao: number, cortados: number, naPista: number) =>
      sessao === 2
        ? `Os 10 disputam a pole · ${naPista} na disputa`
        : `Saem os ${cortados} mais lentos · ${naPista} na disputa`,
    pular: 'Pular para o grid',
    velocidade: 'Velocidade',
    tempos: (sessao: string) => `Tempos do ${sessao}`,
    corte: (proxima: string) => `CORTE · ${proxima}`,
    naPista: 'na pista',
    nosBoxes: 'nos boxes',
    semTempo: 'sem tempo',
    fora: 'Fora',
    anulada: 'anulada',
    estrago: { chuva: 'Chuva', vermelha: 'Bandeira vermelha' },
    esperandoOutros: 'Esperando os outros escolherem…',
    voceFora: (posicao: number) => `Você está fora e larga em ${posicao}º. Acompanhe a disputa.`,
    voce: 'Você',
    mapa: (pista: string) => `Volta rápida em ${pista}: carros na pista`,
    pistaInteira: 'Ver a pista inteira',
    seguirAVolta: 'Seguir a volta rápida',
    aproximar: 'Aproximar',
    afastar: 'Afastar',
    dicaDaCamera: 'Arraste para mover · roda ou pinça para zoom · 2 cliques aproxima',
    ver3d: 'Visão 3D',
    ver3dDica: 'Mostra esta sessão em 3D, no mesmo tempo, com as câmeras da corrida.',
    ver2d: 'Voltar ao 2D',
    carregando3d: 'Carregando 3D…',
    rotulo3d: 'A classificação em 3D',
    noBox: 'No box',
    chegando: 'Abrindo a volta',
    situacao: (posicao: number, folga: string | null, dentro: boolean, ultima: boolean) =>
      `Você está em ${posicao}º${
        folga === null
          ? ''
          : ultima
            ? `, a ${folga} da pole`
            : dentro
              ? `, ${folga} à frente do corte`
              : `, a ${folga} de passar`
      }`,
    semTempoAinda: 'Você ainda não tem tempo nesta sessão',
    suaVolta: 'É a sua volta: solte a bateria na maior reta e freie no verde.',
    suaVoltaAutomatica: 'É a sua volta. A equipe cuida da bateria e da freada.',
    suaVoltaDeKart: 'É a sua volta: freie no verde.',
    suaVoltaAutomaticaDeKart: 'É a sua volta. A equipe cuida da freada.',
    outros: 'Os outros estão na pista.',
    // Narração
    inicio: [
      (cortados: number) =>
        `Q1: duas chances para marcar tempo. Os ${cortados} mais lentos ficam de fora.`,
      () => 'Q2: mais duas chances. Os 10 melhores vão para o Q3.',
      () => 'Q3: os 10 disputam a pole position.',
    ],
    segundaChance: (sessao: string) => `Segunda chance do ${sessao}: a pista está mais rápida.`,
    choveu: 'Está chovendo! Ninguém deve melhorar agora.',
    vermelhaNarrada: (sessao: string) =>
      `Bandeira vermelha no ${sessao}! As voltas desta chance não valem.`,
    anuladaDe: (nomes: string) => `Volta anulada por limite de pista: ${nomes}.`,
    fimDaSessao: (sessao: string, nomes: string, de: number, ate: number) =>
      `Fim do ${sessao}: ${nomes} largam do ${de}º ao ${ate}º.`,
    pole: (nome: string, tempo: string) => `Pole position: ${nome}, ${tempo}!`,
    suaAnulada: 'Sua volta foi anulada: limite de pista.',
    suaAnuladaNoVacuo: (nome: string) => `${nome} errou e levou a nossa volta junto.`,
    passou: (sessao: string, posicao: number) => `Passamos para o ${sessao} em ${posicao}º.`,
    caiu: (posicao: number) => `Ficamos de fora: você larga em ${posicao}º.`,
    largaEm: (posicao: number) =>
      posicao === 1 ? 'Pole position! Você larga em 1º.' : `Você larga em ${posicao}º.`,
    pneuDaLargada: (jogos: number) =>
      jogos === 0
        ? 'Acabaram os pneus novos: você larga com pneu já gasto.'
        : jogos === 1
          ? 'Sobrou um jogo novo para a largada.'
          : `Sobraram ${jogos} jogos novos: o seu primeiro pneu vai durar mais.`,
    venceuORival: (nome: string, bonus: number) =>
      `Você larga na frente de ${nome}, o rival do dia!${bonus > 0 ? ` +${bonus} créditos no fim da corrida.` : ''}`,
  },
  en: {
    classificacao: 'Qualifying',
    chance: (chance: number): string => (chance === 1 ? '1st run' : '2nd run'),
    passam: (sessao: number, cortados: number, naPista: number) =>
      sessao === 2
        ? `Top 10 fight for pole · ${naPista} still in`
        : `The ${cortados} slowest go out · ${naPista} still in`,
    pular: 'Skip to the grid',
    velocidade: 'Speed',
    tempos: (sessao: string) => `${sessao} times`,
    corte: (proxima: string) => `CUT · ${proxima}`,
    naPista: 'on track',
    nosBoxes: 'in the pits',
    semTempo: 'no time',
    fora: 'Out',
    anulada: 'deleted',
    estrago: { chuva: 'Rain', vermelha: 'Red flag' },
    esperandoOutros: 'Waiting for the others to choose…',
    voceFora: (posicao: number) => `You are out and start P${posicao}. Watch the fight.`,
    voce: 'You',
    mapa: (pista: string) => `Flying lap at ${pista}: cars on track`,
    pistaInteira: 'See the whole track',
    seguirAVolta: 'Follow the flying lap',
    aproximar: 'Zoom in',
    afastar: 'Zoom out',
    dicaDaCamera: 'Drag to move · wheel or pinch to zoom · double-click zooms in',
    ver3d: '3D view',
    ver3dDica: 'Shows this session in 3D, at the same time, with the race cameras.',
    ver2d: 'Back to 2D',
    carregando3d: 'Loading 3D…',
    rotulo3d: 'Qualifying in 3D',
    noBox: 'In the pits',
    chegando: 'Starting the lap',
    situacao: (posicao: number, folga: string | null, dentro: boolean, ultima: boolean) =>
      `You are P${posicao}${
        folga === null
          ? ''
          : ultima
            ? `, ${folga} off pole`
            : dentro
              ? `, ${folga} clear of the cut`
              : `, ${folga} short of the cut`
      }`,
    semTempoAinda: 'You have no time in this session yet',
    suaVolta: 'This is your lap: battery on the longest straight, brake on green.',
    suaVoltaAutomatica: 'This is your lap. The team handles the battery and the braking.',
    suaVoltaDeKart: 'This is your lap: brake on green.',
    suaVoltaAutomaticaDeKart: 'This is your lap. The team handles the braking.',
    outros: 'The others are on track.',
    inicio: [
      (cortados: number) => `Q1: two runs to set a time. The ${cortados} slowest are out.`,
      () => 'Q2: two more runs. The top 10 go to Q3.',
      () => 'Q3: the top 10 fight for pole position.',
    ],
    segundaChance: (sessao: string) => `Second run in ${sessao}: the track is faster now.`,
    choveu: 'It is raining! Nobody should improve now.',
    vermelhaNarrada: (sessao: string) =>
      `Red flag in ${sessao}! The laps in this run do not count.`,
    anuladaDe: (nomes: string) => `Lap deleted for track limits: ${nomes}.`,
    fimDaSessao: (sessao: string, nomes: string, de: number, ate: number) =>
      `End of ${sessao}: ${nomes} start from P${de} to P${ate}.`,
    pole: (nome: string, tempo: string) => `Pole position: ${nome}, ${tempo}!`,
    suaAnulada: 'Your lap was deleted: track limits.',
    suaAnuladaNoVacuo: (nome: string) => `${nome} made a mistake and ruined our lap too.`,
    passou: (sessao: string, posicao: number) => `Through to ${sessao} in P${posicao}.`,
    caiu: (posicao: number) => `We are out: you start P${posicao}.`,
    largaEm: (posicao: number) =>
      posicao === 1 ? 'Pole position! You start P1.' : `You start P${posicao}.`,
    pneuDaLargada: (jogos: number) =>
      jogos === 0
        ? 'No new tyres left: you start on worn ones.'
        : jogos === 1
          ? 'One new set left for the start.'
          : `${jogos} new sets left: your first tyre will last longer.`,
    venceuORival: (nome: string, bonus: number) =>
      `You start ahead of ${nome}, your rival of the day!${bonus > 0 ? ` +${bonus} credits at the end of the race.` : ''}`,
  },
};

/** Velocidades da classificação (fora da sala), como na corrida: 1× é o tempo de verdade. */
const VELOCIDADES = [1, 2, 4, 8] as const;
/** O seu carro nunca aparece menor que isto na câmera que segue (px da tela). */
const CARRO_NA_TELA = 28;
/** Com o seu carro fora da pista, a sessão anda nesta velocidade (sozinho). */
const VELOCIDADE_DOS_OUTROS = 8;
/** Com o botão da sua volta na mão, mais rápido que isto não dá para jogar. */
const MAXIMO_JOGANDO = 4;
/** O aviso do que a sua ação rendeu fica isto na tela (ms de verdade). */
const TEMPO_DO_RETORNO = 2200;
/** O vácuo e o rival do dia aparecem depois destas classificações: uma novidade por vez. */
const CLASSIFICACOES_PARA_TUDO = 2;
const CHAVE_DAS_FEITAS = 'drs:classificacoes-feitas';
const CHAVE_DA_AUTOMATICA = 'drs:volta-automatica';

const ler = (chave: string) => {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
};
const gravar = (chave: string, valor: string) => {
  try {
    localStorage.setItem(chave, valor);
  } catch {
    // Sem espaço ou sem permissão: vale só agora.
  }
};

/** O seu lugar na sessão e a distância até o corte (até a pole, no Q3). */
function situacaoNaSessao({ tempos }: ResultadoDaSessao, sessao: number, voce: number) {
  const lugar = tempos.findIndex((item) => item.carro === voce);
  const meu = tempos[lugar]?.tempo ?? null;
  if (meu === null) return null;
  const passam = PASSAM_DA_SESSAO[sessao] ?? tempos.length;
  const dentro = lugar < passam;
  const outro = sessao === 2 ? tempos[0] : tempos[dentro ? passam : passam - 1];
  const folga =
    outro && outro.carro !== voce && outro.tempo !== null ? Math.abs(outro.tempo - meu) : null;
  return { posicao: lugar + 1, dentro, folga };
}

interface Props {
  corrida: CorridaAoVivoDTO;
  preparacao: PreparacaoDaCorrida;
  nomeDaPista: string;
  cores: readonly string[];
  nome: (indice?: number) => string;
  /** Chamado com o grid pronto (a largada já trocou na fonte). */
  aoTerminar: () => void;
}

const cortadosNa = (sessao: number, naDisputa: number) =>
  Math.max(0, naDisputa - (PASSAM_DA_SESSAO[sessao] ?? naDisputa));

function reduzido() {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** A classificação na tela: a escolha antes de cada sessão, a volta rápida de todos e o corte. */
export function ClassificacaoNaTela({
  corrida,
  preparacao,
  nomeDaPista,
  cores,
  nome,
  aoTerminar,
}: Props) {
  const t = useTextos(TEXTOS);
  // O seu carro aparece com o seu apelido (sem conta, "Você").
  const apelido = useApelido();
  const meuNome = apelido ? `@${apelido}` : t.voce;
  const locale = useLocale();
  const voce = corrida.voce ?? 0;
  const kart = semEletrico(corrida.carros[voce]?.veiculo);
  // Na escala real, como a corrida (o mini-mapa usa o traçado cru).
  const pistaBase = pistaDoCircuito(corrida.circuito);
  const pista = pistaBase ? pistaEmEscalaReal(pistaBase) : null;
  const [passo, setPasso] = useState(preparacao.passo);
  const numero = Math.min(2, Math.floor(passo / CHANCES_POR_SESSAO));
  const [fase, setFase] = useState<'esperando' | 'decidindo' | 'correndo'>('esperando');
  const [naDisputa, setNaDisputa] = useState<number[]>(() => corrida.carros.map((_, i) => i));
  /** Quem caiu em cada sessão (Q1 e Q2). */
  const [eliminados, setEliminados] = useState<readonly (readonly number[])[]>([[], [], []]);
  const [resultado, setResultado] = useState<ResultadoDaSessao | null>(null);
  /** A primeira chance da mesma sessão: os tempos que já valem. */
  const [anterior, setAnterior] = useState<ResultadoDaSessao | null>(null);
  /** O último resultado de cada passo: a sua ação ainda pode mudar o que já chegou. */
  const resultados = useRef(new Map<number, ResultadoDaSessao>());
  const passoAtual = useRef(passo);
  const [revelados, setRevelados] = useState<Set<number>>(new Set());
  const [porSair, setPorSair] = useState('');
  const [previa, setPrevia] = useState<PreviaDaChance | null>(null);
  const [escolha, setEscolha] = useState<DecisaoDaClassificacao | null>(null);
  const [restante, setRestante] = useState(TEMPO_PARA_DECIDIR);
  const [pausado, setPausado] = useState(false);
  const [completa] = useState(() => Number(ler(CHAVE_DAS_FEITAS) ?? 0) >= CLASSIFICACOES_PARA_TUDO);
  const [automatica, setAutomatica] = useState(() => ler(CHAVE_DA_AUTOMATICA) === '1');
  const automaticaAgora = useRef(automatica);
  /** A sua volta: o botão da bateria e da freada. */
  const jogada = useRef<VoltaJogada | null>(null);
  const instanteAgora = useRef(0);
  const ponteiro = useRef<HTMLSpanElement | null>(null);
  const [botao, setBotao] = useState<Momento['botao']>(null);
  const [naMaiorReta, setNaMaiorReta] = useState(false);
  const [retorno, setRetorno] = useState<Retorno | null>(null);
  const [minhaVez, setMinhaVez] = useState(false);
  const acaoPendente = useRef<Promise<void>>(Promise.resolve());
  const [estragoNaTela, setEstragoNaTela] = useState<ResultadoDaSessao['estrago']>(null);
  const estragoAgora = useRef(estragoNaTela);
  useEffect(() => {
    estragoAgora.current = estragoNaTela;
  }, [estragoNaTela]);
  const [mensagens, setMensagens] = useState<MensagemDoRadio[]>([]);
  const mexeu = useRef(false);
  const escolhaAtual = useRef<DecisaoDaClassificacao | null>(null);
  const decidir = useRef<((decisao: DecisaoDaClassificacao | null) => void) | null>(null);
  const terminarAnimacao = useRef<(() => void) | null>(null);
  const pulando = useRef(false);
  // O relógio da sessão (s): anda no ritmo da velocidade escolhida (na sala, no do servidor).
  const [velocidade, setVelocidade] = useState<(typeof VELOCIDADES)[number]>(2);
  const velocidadeAtual = useRef<number>(velocidade);
  const velocidadeEscolhida = useRef<number>(velocidade);
  /** Escolheu a velocidade enquanto olhava os outros: vale até o fim desta chance. */
  const olhandoOsOutros = useRef(false);
  const relogio = useRef(0);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const caixa = useRef<HTMLDivElement | null>(null);
  const animacao = useRef<{ inicio: number; sessao: SessaoNaPista; ritmo: number } | null>(null);
  // A câmera segue quem está na volta rápida (você, quando é a sua vez); Z mostra a pista inteira.
  const camera = useRef<CameraDaCorrida | null>(null);
  const cameraQueSegue = useRef(novaCameraQueSegue());
  const [pistaInteira, setPistaInteira] = useState(false);
  const pistaInteiraAtual = useRef(pistaInteira);
  useEffect(() => {
    pistaInteiraAtual.current = pistaInteira;
  }, [pistaInteira]);
  // O 3D aparece no lugar da pista, no mesmo relógio (como na corrida).
  const [em3d, setEm3d] = useState(false);
  const em3dAgora = useRef(em3d);
  useEffect(() => {
    em3dAgora.current = em3d;
  }, [em3d]);
  const [montar3d, setMontar3d] = useState(false);
  const [pronto3d, setPronto3d] = useState(false);
  const quadro3d = useRef<HTMLIFrameElement | null>(null);
  /** Onde cada carro está agora (null: no box): o 2D desenha e o 3D lê. */
  const naSessaoAgora = useRef<(CarroNaSessao | null)[]>([]);
  const foco = useRef<number | null>(null);
  /** O carro que você escolheu nas setas do 3D (null: a sessão escolhe). */
  const focoEscolhido = useRef<number | null>(null);
  const painelDo3d = useRef({ posicao: '', volta: '' });
  /** O cronômetro por cima da pista (no 2D e no 3D), escrito a cada quadro. */
  /** Os carros que o 3D carregou (null: ainda nenhum). */
  const comModelo = useRef<ReadonlySet<number> | null>(null);
  const cronometro = useRef<HTMLParagraphElement | null>(null);
  // Os mesmos controles da corrida: arrastar, roda, pinça, 2 cliques e os botões + e −.
  const cameraLivre = useRef(novaCameraLivre());
  const zoomQueSegue = useRef<number | null>(null);
  const [livreNaTela, setLivreNaTela] = useState(false);
  const [dicaDaCamera, setDicaDaCamera] = useState(true);
  const soltarCamera = useCallback(() => {
    setLivreNaTela(true);
    setDicaDaCamera(false);
  }, []);
  const seguindoAgora = useCallback(() => !pistaInteiraAtual.current, []);
  useCameraLivre({
    canvas,
    estado: cameraLivre,
    atual: camera,
    seguindo: seguindoAgora,
    aoSoltar: soltarCamera,
    aoMexer: () => setDicaDaCamera(false),
  });
  // Z e o botão: seguindo ↔ pista inteira; com a câmera solta, volta a seguir.
  const trocarVista = useCallback(() => {
    const estavaSolta = cameraLivre.current.livre !== null;
    cameraLivre.current = novaCameraLivre();
    setLivreNaTela(false);
    setPistaInteira((atual) => (estavaSolta ? false : !atual));
  }, []);
  const darZoom = useCallback(
    (fator: number) => {
      const elemento = canvas.current;
      if (!elemento) return;
      aplicarZoom(
        { estado: cameraLivre, atual: camera, seguindo: seguindoAgora, aoSoltar: soltarCamera },
        fator,
        elemento.width,
        elemento.height,
      );
      setDicaDaCamera(false);
    },
    [soltarCamera, seguindoAgora],
  );
  useEffect(() => {
    const tecla = (evento: KeyboardEvent) => {
      const alvo = evento.target as HTMLElement | null;
      if (alvo?.closest?.('input, textarea, select')) return;
      // No 3D, o zoom é o da câmera dele.
      if (em3dAgora.current) return;
      const k = evento.key;
      if (k === 'z' || k === 'Z') trocarVista();
      else if (k === '+' || k === '=') darZoom(PASSO_DO_ZOOM);
      else if (k === '-' || k === '_') darZoom(1 / PASSO_DO_ZOOM);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [trocarVista, darZoom]);

  const fraseDaSituacao = (tabela: ResultadoDaSessao, sessao: number) => {
    const minha = situacaoNaSessao(tabela, sessao, voce);
    if (!minha) return `${t.semTempoAinda}.`;
    const { posicao, folga, dentro } = minha;
    const distancia =
      folga === null
        ? null
        : `${folga.toLocaleString(locale, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} s`;
    return `${t.situacao(posicao, distancia, dentro, sessao === 2)}.`;
  };

  const falar = useCallback((nova: Omit<MensagemDoRadio, 'id'>) => {
    setMensagens((atual) => [...atual, { ...nova, id: `${atual.length}-${nova.quem}` }]);
  }, []);

  const tempoNaTela = useCallback(
    (segundos: number) => {
      const minutos = Math.floor(segundos / 60);
      const resto = (segundos - minutos * 60).toLocaleString(locale, {
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
        minimumIntegerDigits: 2,
      });
      return `${minutos}:${resto}`;
    },
    [locale],
  );
  const diferenca = useCallback(
    (segundos: number) =>
      `${segundos >= 0 ? '+' : '−'}${Math.abs(segundos).toLocaleString(locale, {
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
      })}`,
    [locale],
  );

  // Os tempos de uma chance mudam depois da sua ação (ou da de um amigo, na sala).
  useEffect(
    () =>
      preparacao.ouvirTempos((qual, novo) => {
        resultados.current.set(qual, novo);
        if (qual === passoAtual.current) setResultado(novo);
      }),
    [preparacao],
  );

  // A sequência: escolher, correr a chance, mostrar a volta de todos; na segunda, cortar.
  useEffect(() => {
    let ativo = true;
    // Espera no relógio da animação: no 2× a sessão passa na metade do tempo.
    const dormirAte = (alvo: () => number) =>
      new Promise<void>((resolver) => {
        if (pulando.current || relogio.current >= alvo()) {
          resolver();
          return;
        }
        const tempo = window.setInterval(() => {
          if (relogio.current >= alvo()) {
            window.clearInterval(tempo);
            resolver();
          }
        }, 50);
        terminarAnimacao.current = () => {
          window.clearInterval(tempo);
          resolver();
        };
      });
    const dormir = (ms: number) => {
      const alvo = relogio.current + ms / 1000;
      return dormirAte(() => alvo);
    };
    /** O corte depois da segunda chance, com o resultado mais novo. */
    const cortar = (qual: number) => {
      const r = resultados.current.get(qual);
      if (!r) return;
      const fora = new Set(r.eliminados);
      setNaDisputa(r.tempos.map((item) => item.carro).filter((carro) => !fora.has(carro)));
      if (r.chance === CHANCES_POR_SESSAO) {
        const sessao = Math.floor(qual / CHANCES_POR_SESSAO);
        setEliminados((atual) => atual.map((lista, i) => (i === sessao ? r.eliminados : lista)));
      }
    };
    let rival: { carro: number; bonus: number } | null = null;

    async function rodar() {
      for (let atual = preparacao.passo; atual < PASSOS_DA_CLASSIFICACAO; atual += 1) {
        if (!ativo) return;
        const sessao = Math.floor(atual / CHANCES_POR_SESSAO);
        const segunda = atual % CHANCES_POR_SESSAO === 1;
        const nomeDela = SESSOES_DA_CLASSIFICACAO[sessao] ?? 'Q3';
        const minhaPrevia = await preparacao.esperarADecisao(atual);
        if (!ativo) return;
        // Na sala, a ação de um amigo pode ter chegado depois do corte na tela.
        cortar(atual - 1);
        passoAtual.current = atual;
        setPasso(atual);
        setAnterior(segunda ? (resultados.current.get(atual - 1) ?? null) : null);
        setResultado(null);
        setRevelados(new Set());
        setEstragoNaTela(null);
        setPrevia(minhaPrevia);
        if (minhaPrevia?.rival)
          rival ??= { carro: minhaPrevia.rival.carro, bonus: minhaPrevia.rival.bonus };

        let decisao: DecisaoDaClassificacao | null = null;
        if (!pulando.current) {
          const vivos = resultados.current.get(atual - 1);
          const quantos = vivos
            ? vivos.tempos.length - vivos.eliminados.length
            : corrida.carros.length;
          falar({
            quem: 'fia',
            volta: 0,
            texto: segunda
              ? t.segundaChance(nomeDela)
              : (t.inicio[sessao]?.(cortadosNa(sessao, quantos)) ?? ''),
          });
        }
        if (minhaPrevia && !pulando.current) {
          mexeu.current = false;
          escolhaAtual.current = escolhaInicial(minhaPrevia);
          setEscolha(escolhaAtual.current);
          setRestante(TEMPO_PARA_DECIDIR);
          setPausado(false);
          setFase('decidindo');
          decisao = await new Promise<DecisaoDaClassificacao | null>((resolver) => {
            decidir.current = resolver;
          });
          decidir.current = null;
          if (!ativo) return;
        }

        setFase('esperando');
        const resposta = await preparacao.classificar(atual, decisao);
        if (!ativo) return;
        // Se a sala já refez os tempos, vale o mais novo.
        if (!resultados.current.has(atual)) resultados.current.set(atual, resposta.sessao);
        const chegou = resultados.current.get(atual) ?? resposta.sessao;
        setResultado(chegou);
        setNaDisputa(chegou.tempos.map((item) => item.carro));
        setFase('correndo');

        const naPista = montarSessao(chegou.tempos, voce);
        const minhaVolta = naPista.voltas.get(voce);
        if (chegou.estrago === 'chuva') {
          setEstragoNaTela('chuva');
          if (!pulando.current) falar({ quem: 'fia', volta: 0, texto: t.choveu, urgente: true });
        }
        if (pulando.current || reduzido()) {
          setRevelados(new Set(naPista.ordem));
          await dormir(1500);
        } else {
          focoEscolhido.current = null;
          olhandoOsOutros.current = false;
          jogada.current =
            minhaVolta && !automaticaAgora.current
              ? new VoltaJogada(corrida.circuito, minhaVolta, kart)
              : null;
          const inicio = relogio.current;
          animacao.current = { inicio, sessao: naPista, ritmo: ritmoNaSala(naPista) };
          if (chegou.estrago === 'vermelha') {
            // A bandeira sai com todos na pista: as voltas desta chance não valem.
            await dormirAte(() => inicio + naPista.duracao * 0.5);
            if (!ativo) return;
            setEstragoNaTela('vermelha');
            if (!pulando.current)
              falar({
                quem: 'fia',
                volta: 0,
                texto: t.vermelhaNarrada(nomeDela),
                urgente: true,
              });
          }
          await dormirAte(() => inicio + naPista.duracao);
        }
        animacao.current = null;
        jogada.current = null;
        setBotao(null);
        await acaoPendente.current;
        if (!ativo) return;
        setRevelados(new Set(naPista.ordem));
        const r = resultados.current.get(atual) ?? resposta.sessao;

        // A narração do fim da chance.
        if (!pulando.current) {
          const anuladas = r.tempos.filter((item) => item.anulada && item.carro !== voce);
          if (anuladas.length > 0) {
            falar({
              quem: 'fia',
              volta: 0,
              texto: t.anuladaDe(
                anuladas
                  .slice(0, 3)
                  .map((item) => nome(item.carro))
                  .join(', '),
              ),
            });
          }
          const meu = r.tempos.find((item) => item.carro === voce);
          if (meu?.anulada) {
            const daFrente = r.tempos.find((item) => item.carro === meu.decisao.vacuo);
            falar({
              quem: 'equipe',
              volta: 0,
              texto: daFrente?.anulada ? t.suaAnuladaNoVacuo(nome(daFrente.carro)) : t.suaAnulada,
            });
          }
          const pole = r.tempos[0];
          if (r.eliminados.length > 0) {
            const de = r.tempos.length - r.eliminados.length + 1;
            falar({
              quem: 'fia',
              volta: 0,
              texto: t.fimDaSessao(
                r.sessao,
                r.eliminados.map((carro) => nome(carro)).join(', '),
                de,
                r.tempos.length,
              ),
            });
          } else if (atual === PASSOS_DA_CLASSIFICACAO - 1 && pole && pole.tempo !== null) {
            falar({
              quem: 'fia',
              volta: 0,
              texto: t.pole(nome(pole.carro), tempoNaTela(pole.tempo)),
            });
          }
          if (meu) {
            const lugar = r.tempos.indexOf(meu) + 1;
            const saiu = r.eliminados.includes(voce);
            const acabou = saiu || atual === PASSOS_DA_CLASSIFICACAO - 1;
            if (!segunda) falar({ quem: 'equipe', volta: 0, texto: fraseDaSituacao(r, sessao) });
            else if (acabou) {
              falar({
                quem: 'equipe',
                volta: 0,
                texto: saiu ? t.caiu(lugar) : t.largaEm(lugar),
              });
              falar({ quem: 'equipe', volta: 0, texto: t.pneuDaLargada(meu.jogos) });
            } else {
              falar({
                quem: 'equipe',
                volta: 0,
                texto: t.passou(SESSOES_DA_CLASSIFICACAO[sessao + 1] ?? '', lugar),
              });
            }
          }
          // O rival ficou para trás: caiu antes, ou marcou um tempo pior no Q3.
          const lugarDele = r.tempos.findIndex((item) => item.carro === rival?.carro);
          const meuLugar = r.tempos.findIndex((item) => item.carro === voce);
          const euCai = r.eliminados.includes(voce);
          const eleCaiu = rival !== null && r.eliminados.includes(rival.carro);
          if (
            completa &&
            rival &&
            lugarDele >= 0 &&
            meuLugar >= 0 &&
            meuLugar < lugarDele &&
            (eleCaiu || euCai || atual === PASSOS_DA_CLASSIFICACAO - 1)
          ) {
            falar({
              quem: 'equipe',
              volta: 0,
              texto: t.venceuORival(nome(rival.carro), rival.bonus),
            });
          }
        }

        cortar(atual);
        if (atual < PASSOS_DA_CLASSIFICACAO - 1) await dormir(segunda ? 1800 : 900);
      }
      if (!ativo) return;
      if (!pulando.current)
        gravar(CHAVE_DAS_FEITAS, String(Number(ler(CHAVE_DAS_FEITAS) ?? 0) + 1));
      await dormir(1800);
      if (ativo) aoTerminar();
    }

    void rodar().catch(() => {
      // Se a conexão falhar, a corrida larga com o grid que tiver (a fonte refaz no servidor).
      if (ativo) aoTerminar();
    });
    return () => {
      ativo = false;
      decidir.current?.(null);
      terminarAnimacao.current?.();
    };
    // Roda uma vez por classificação.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preparacao]);

  // O prazo da escolha (dá para pausar fora da sala).
  useEffect(() => {
    if (fase !== 'decidindo' || pausado) return;
    if (restante <= 0) {
      decidir.current?.(mexeu.current ? escolhaAtual.current : null);
      return;
    }
    const tempo = window.setTimeout(() => setRestante((valor) => valor - 1), 1000);
    return () => window.clearTimeout(tempo);
  }, [fase, restante, pausado]);

  // Um aperto (botão, toque ou Espaço): a bateria ou a freada, o que for da vez.
  const apertar = useCallback(() => {
    const anim = animacao.current;
    if (!anim || !jogada.current) return false;
    const rendeu = jogada.current.apertar(instanteAgora.current, velocidadeAtual.current);
    if (rendeu) setRetorno(rendeu);
    return rendeu !== null;
  }, []);
  useEffect(() => {
    if (!retorno) return;
    const tempo = window.setTimeout(() => setRetorno(null), TEMPO_DO_RETORNO);
    return () => window.clearTimeout(tempo);
  }, [retorno]);
  useEffect(() => {
    if (!botao) return;
    const tecla = (evento: KeyboardEvent) => {
      if (evento.key !== ' ' || evento.repeat) return;
      if ((evento.target as HTMLElement | null)?.closest?.('dialog, input, textarea, select'))
        return;
      // Espaço é da volta: não aciona de novo o último botão clicado.
      evento.preventDefault();
      apertar();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [botao, apertar]);

  // O mesmo cenário da corrida (zebras, brita, arquibancadas…); no PC fraco, só o essencial.
  const leve = useMemo(
    () =>
      escolhaDeQualidade() === 'leve' ||
      (typeof navigator !== 'undefined' && (navigator.hardwareConcurrency ?? 4) <= 2),
    [],
  );
  const cenario = useMemo(() => {
    // Sem Path2D (fora do navegador), fica a pista simples.
    if (typeof Path2D === 'undefined') return undefined;
    const real = circuitoDaCorrida(corrida.circuito);
    return pista && real
      ? cenarioDaPista(pista, corrida.circuito, real.comprimento ?? 5, leve, corrida.pitCompleto)
      : undefined;
  }, [pista, corrida.circuito, corrida.pitCompleto, leve]);

  const fotos = useMemo(
    () =>
      corrida.carros.map((carro) => ({
        ...veiculoDaCorrida(carro),
        // A sua pintura (e a dos outros jogadores) entra na foto; sem ela, as fotos do sol da equipe.
        foto: fotoDoCarro(carro),
        sol:
          carro.pintura || carro.adesivos
            ? null
            : fotosDoSolDoCarro(carro, horaDaPista(corrida.circuito)),
      })),
    [corrida.carros, corrida.circuito],
  );

  // A volta rápida de todos no mapa: o tempo aparece quando o carro cruza a linha.
  useEffect(() => {
    let quadro = 0;
    let antes = 0;
    const circuito = circuitoDaCorrida(corrida.circuito);
    const aproximacao = aproximacaoDaProva(fotos);
    const meuComprimento = medidas2d(fotos[voce]?.veiculo ?? VEICULOS[VEICULO_PADRAO]).comprimento;
    const passo = (agora: number) => {
      const segundos = antes ? Math.min(0.1, (agora - antes) / 1000) : 0;
      // O relógio da sessão anda na velocidade escolhida (aba escondida: no máximo 0,25 s por vez).
      const vez = animacao.current;
      const rodando = vez ? relogio.current - vez.inicio : 0;
      const minha = vez?.sessao.voltas.get(voce);
      const estouNela =
        minha !== undefined && rodando <= minha.abre + minha.tempo + SOME_DEPOIS_DA_LINHA;
      velocidadeAtual.current = preparacao.sincronizada
        ? (vez?.ritmo ?? 1)
        : vez && !estouNela && !olhandoOsOutros.current
          ? Math.max(VELOCIDADE_DOS_OUTROS, velocidadeEscolhida.current)
          : vez && jogada.current
            ? Math.min(MAXIMO_JOGANDO, velocidadeEscolhida.current)
            : velocidadeEscolhida.current;
      relogio.current +=
        (antes ? Math.min(0.25, (agora - antes) / 1000) : 0) * velocidadeAtual.current;
      antes = agora;
      const anim = animacao.current;
      const instante = anim ? relogio.current - anim.inicio : 0;
      instanteAgora.current = instante;
      if (anim) {
        // A sua ação mudou o tempo da volta: o carro chega nele aos poucos.
        for (const item of resultados.current.get(passoAtual.current)?.tempos ?? []) {
          if (item.volta !== null)
            ajustarVolta(anim.sessao, item.carro, item.volta, segundos * velocidadeAtual.current);
        }
        setMinhaVez(estouNela);
        const minhaJogada = estragoAgora.current === 'vermelha' ? null : jogada.current;
        if (minhaJogada) {
          const momento = minhaJogada.momento(instante, velocidadeAtual.current);
          setBotao(momento.botao);
          setNaMaiorReta(momento.naMaiorReta);
          if (ponteiro.current && momento.ponteiro !== null)
            ponteiro.current.style.left = `${lugarDoPonteiro(momento.ponteiro)}%`;
          const acao = minhaJogada.entregar(instante);
          if (acao) {
            // Se a chance já fechou no servidor, valem os tempos que estão na tela.
            acaoPendente.current = preparacao.agir(passoAtual.current, acao).catch(() => undefined);
          }
        } else setBotao(null);
      }
      const elemento = canvas.current;
      const contexto = elemento?.getContext?.('2d') ?? null;
      // Cada carro tem sempre o mesmo índice: antes a lista era só de quem estava na pista, e
      // quando um cruzava a linha os outros herdavam o lugar e o giro do vizinho e pulavam.
      const agoraNaPista = corrida.carros.map((_, carro) =>
        anim && pista && circuito
          ? ondeNaSessao(pista, circuito, anim.sessao, carro, instante)
          : null,
      );
      naSessaoAgora.current = agoraNaPista;
      if (anim) {
        const cruzaram = cruzaramAte(anim.sessao, instante);
        setRevelados((atual) => (atual.size === cruzaram.length ? atual : new Set(cruzaram)));
        foco.current = focoDaSessao(
          anim.sessao,
          voce,
          instante,
          foco.current,
          (carro) => !em3dAgora.current || (comModelo.current?.has(carro) ?? true),
        );
        // Quem ainda não saiu dos boxes (texto: só redesenha a tabela quando muda).
        const { ordem, voltas } = anim.sessao;
        setPorSair(
          ordem
            .filter((carro) => instante < (voltas.get(carro)?.abre ?? 0) - CHEGADA_LANCADA)
            .join(','),
        );
      } else {
        foco.current = voce;
      }
      const noFoco = focoEscolhido.current ?? foco.current;
      const voltaDoFoco = anim?.sessao.voltas.get(noFoco);
      const faseDoFoco = agoraNaPista[noFoco]?.fase;
      painelDo3d.current = {
        posicao: noFoco === voce ? meuNome : nome(noFoco),
        volta:
          !faseDoFoco || !voltaDoFoco
            ? t.noBox
            : faseDoFoco === 'chegando'
              ? t.chegando
              : tempoNaTela(Math.min(instante - voltaDoFoco.abre, voltaDoFoco.tempo)),
      };
      if (cronometro.current) {
        const [quem, tempo] = cronometro.current.children;
        if (quem) quem.textContent = painelDo3d.current.posicao;
        if (tempo) tempo.textContent = painelDo3d.current.volta;
        cronometro.current.hidden = !faseDoFoco;
      }
      // Com o 3D na tela, o 2D só conta o tempo.
      if (elemento && contexto && pista && !(em3dAgora.current && pronto3d)) {
        // A memória das molas é da sessão: a corrida (e a sessão seguinte) começam limpas.
        const memoria = anim?.sessao ?? pista;
        const carros: CarroNoDesenho[] = corrida.carros.map((dados, carro) => {
          const onde = agoraNaPista[carro];
          return {
            ...fotos[carro],
            cor: cores[carro] ?? '#fff',
            rotulo: carro === voce ? meuNome.toUpperCase() : null,
            destaque: carro === voce ? 'voce' : null,
            boost: false,
            curto: dados.piloto?.sigla ?? null,
            kmh: onde?.kmh ?? 0,
            alfa: onde?.alfa ?? 0,
            escondido: !onde || onde.alfa <= 0,
          };
        });
        const posicoes = agoraNaPista.map((onde) => ({
          progresso: onde?.progresso ?? 0,
          noBox: false,
          ativo: Boolean(onde && onde.alfa > 0),
        }));
        const meu = agoraNaPista[voce];
        // A câmera segue você na sua volta; fora dela mostra a pista inteira (todos cruzando a linha).
        // A mesma câmera da corrida: presa no seu carro, olhando um pouco à frente.
        const seguir = meu && meu.alfa > 0 && !pistaInteiraAtual.current && !reduzido();
        const kmh = meu?.kmh ?? 0;
        const [centroX, centroY] = centroQueSegue(
          cameraQueSegue.current,
          seguir
            ? {
                carro: ondeOCarroAparece(pista, voce, meu.progresso, memoria),
                frente: pontoNaLinhaIdeal(pista, meu.progresso + 0.01),
                kmh,
              }
            : null,
          [mundoDa(pista) / 2, mundoDa(pista) / 2],
          segundos,
          zoomQueSegue.current ?? undefined,
        );
        // Mais perto se o seu carro ficaria pequeno demais (kart, tela baixa): abaixo de uns
        // 11 px o desenho troca o carro por uma bolinha, e ele piscava entre um e outro.
        const { escala } = vistaDaCamera(elemento.width, elemento.height, {
          x: 0,
          y: 0,
          zoom: ZOOM_LONGE * escalaDoZoom(mundoDa(pista)),
          mundo: mundoDa(pista),
        });
        const densidade = elemento.width / Math.max(1, elemento.clientWidth);
        const minimo =
          (CARRO_NA_TELA * densidade) / (meuComprimento * 1.1 * ESCALA_DO_CARRO * escala);
        const fatorDoZoom = escalaDoZoom(mundoDa(pista)) * Math.max(1, aproximacao, minimo);
        const zoomAlvo = seguir ? zoomPelaVelocidade(kmh) * fatorDoZoom : 1;
        const antes = zoomQueSegue.current ?? zoomAlvo;
        zoomQueSegue.current = segundos
          ? passoDoZoom(antes, zoomAlvo, segundos, fatorDoZoom)
          : zoomAlvo;
        const livre = cameraLivre.current.livre;
        if (livre) {
          // Solta: fica onde você deixou.
          camera.current = livre;
          cameraQueSegue.current.centro = [livre.x, livre.y];
        } else {
          camera.current = {
            x: centroX,
            y: centroY,
            zoom: zoomPreso(
              zoomQueSegue.current * (seguir ? cameraLivre.current.zoomExtra : 1),
              mundoDa(pista),
            ),
            mundo: mundoDa(pista),
          };
        }
        desenharCorrida(
          contexto,
          elemento.width,
          elemento.height,
          pista,
          carros,
          posicoes,
          estragoAgora.current === 'chuva',
          {
            agora,
            relogio: relogio.current,
            memoria,
            parado: reduzido(),
            camera: camera.current,
            ...(cenario ? { cenario } : {}),
          },
        );
      }
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [
    pista,
    cores,
    voce,
    corrida.carros,
    corrida.circuito,
    meuNome,
    nome,
    cenario,
    fotos,
    pronto3d,
    t,
    tempoNaTela,
    preparacao,
  ]);

  // Fora do PC leve, o 3D carrega escondido enquanto você escolhe a estratégia.
  useEffect(() => {
    if (!pista || nivelDo3d() === 'leve') return;
    const espera = window.setTimeout(() => setMontar3d(true), 2500);
    return () => window.clearTimeout(espera);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!montar3d) return;
    return abrirPonte({
      corrida: {
        circuito: corrida.circuito,
        carros: corrida.carros,
        voltas: corrida.voltas,
        tempoDaVolta: corrida.tempoDaVolta,
      },
      voce,
      voltas: () => corrida.voltasDaCorrida,
      relogio: () => relogio.current,
      chuva: () => estragoAgora.current === 'chuva',
      visivel: () => em3dAgora.current,
      classificacao: () => ({ carros: naSessaoAgora.current, ...painelDo3d.current }),
      foco: () => focoEscolhido.current ?? foco.current,
      focar: (carro) => {
        focoEscolhido.current = carro ?? voce;
      },
      tecla: (evento) =>
        window.dispatchEvent(new KeyboardEvent('keydown', { key: evento.key, code: evento.code })),
      aoFicarPronto: (carros) => {
        comModelo.current = new Set(carros);
        setPronto3d(true);
      },
    });
  }, [montar3d, corrida, voce]);
  // As teclas de câmera do 3D valem com o foco fora dele.
  useEffect(() => {
    if (!em3d) return;
    const tecla = (evento: KeyboardEvent) => {
      if (!ehTeclaDo3D(evento) || evento.ctrlKey || evento.metaKey) return;
      if ((evento.target as HTMLElement | null)?.closest?.('dialog, input, textarea, select'))
        return;
      quadro3d.current?.contentWindow?.dispatchEvent(
        new KeyboardEvent('keydown', { key: evento.key }),
      );
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [em3d]);

  useEffect(() => {
    const elemento = canvas.current;
    const recipiente = caixa.current;
    if (!elemento || !recipiente || typeof ResizeObserver === 'undefined') return;
    const ajustar = () => {
      const densidade = Math.min(2, window.devicePixelRatio || 1);
      elemento.width = Math.round(recipiente.clientWidth * densidade);
      elemento.height = Math.round(recipiente.clientHeight * densidade);
    };
    ajustar();
    const observador = new ResizeObserver(ajustar);
    observador.observe(recipiente);
    return () => observador.disconnect();
  }, []);

  // Esc pausa o prazo (fora da sala).
  useEffect(() => {
    const tecla = (evento: KeyboardEvent) => {
      if ((evento.target as HTMLElement | null)?.closest?.('dialog')) return;
      if (evento.key === 'Escape' && fase === 'decidindo' && !preparacao.sincronizada) {
        setPausado((valor) => !valor);
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [fase, preparacao.sincronizada]);

  function pular() {
    pulando.current = true;
    decidir.current?.(null);
    terminarAnimacao.current?.();
  }

  function escolher(nova: DecisaoDaClassificacao) {
    mexeu.current = true;
    escolhaAtual.current = nova;
    setEscolha(nova);
  }

  function trocarVelocidade(nova: (typeof VELOCIDADES)[number]) {
    velocidadeEscolhida.current = nova;
    olhandoOsOutros.current = animacao.current !== null && !minhaVez;
    setVelocidade(nova);
  }

  const nomeDaSessao = SESSOES_DA_CLASSIFICACAO[numero] ?? 'Q3';
  const passam = PASSAM_DA_SESSAO[numero] ?? Number.POSITIVE_INFINITY;
  const cortados = cortadosNa(numero, naDisputa.length);
  const segundaChance = passo % CHANCES_POR_SESSAO === 1;
  const caidos = [...eliminados].reverse().flat();
  const posicaoFinal = [...naDisputa.filter((carro) => !caidos.includes(carro)), ...caidos].indexOf(
    voce,
  );

  // A torre: o tempo que cada um já mostrou (o desta chance só depois de cruzar a linha).
  const dela = new Map(resultado?.tempos.map((item) => [item.carro, item]));
  const antesDela = new Map(anterior?.tempos.map((item) => [item.carro, item.tempo]));
  const mostrou = (carro: number) => revelados.has(carro) || dela.get(carro)?.volta === null;
  const tempoDe = (carro: number) =>
    (mostrou(carro) ? dela.get(carro)?.tempo : antesDela.get(carro)) ?? null;
  const vivos = naDisputa.filter((carro) => !caidos.includes(carro));
  const linhas = vivos
    .map((carro, lugar) => ({ carro, tempo: tempoDe(carro), lugar }))
    .sort((a, b) => (a.tempo ?? 1e6) - (b.tempo ?? 1e6) || a.lugar - b.lugar);
  const melhor = linhas[0]?.tempo ?? null;
  const noBox = new Set(porSair.split(',').filter(Boolean).map(Number));
  const semTempo = (carro: number) => {
    const item = dela.get(carro);
    if (!item || item.volta === null) return t.nosBoxes;
    if (revelados.has(carro)) return t.semTempo;
    return noBox.has(carro) ? t.nosBoxes : t.naPista;
  };
  const linhasDosFora = caidos.map((carro) => ({ carro }));
  // Cada tempo que chega desliza a linha para o lugar dela; os cortados descem para o fim.
  const listaDaTorre = useRef<HTMLOListElement | null>(null);
  useDeslizarLinhas(
    listaDaTorre,
    [...linhas, ...linhasDosFora].map((linha) => linha.carro).join(','),
  );

  return (
    <div className={styles.classificacao}>
      <div className={styles.faixaDaSessao}>
        <ol className={styles.sessoes} aria-label={t.classificacao}>
          {SESSOES_DA_CLASSIFICACAO.map((sessao, indice) => (
            <li
              key={sessao}
              aria-current={indice === numero ? 'step' : undefined}
              className={
                indice < numero
                  ? styles.sessaoFeita
                  : indice === numero
                    ? styles.sessaoAtual
                    : styles.sessao
              }
            >
              {sessao}
              {indice === numero && ` · ${t.chance((passo % CHANCES_POR_SESSAO) + 1)}`}
              {indice < numero && <span aria-hidden="true"> ✓</span>}
            </li>
          ))}
        </ol>
        <p className={styles.detalheDaSessao}>{t.passam(numero, cortados, naDisputa.length)}</p>
        {estragoNaTela && (
          <span className={styles.chipVermelho} data-estrago={estragoNaTela}>
            {t.estrago[estragoNaTela]}
          </span>
        )}
        {!preparacao.sincronizada && (
          <div className={styles.velocidades} role="group" aria-label={t.velocidade}>
            {VELOCIDADES.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={velocidade === item}
                className={velocidade === item ? styles.velocidadeAtiva : styles.velocidade}
                onClick={() => trocarVelocidade(item)}
              >
                {item}×
              </button>
            ))}
          </div>
        )}
        {pista && (
          <button
            type="button"
            className={styles.botaoDaBarra}
            title={t.ver3dDica}
            aria-pressed={em3d}
            onClick={() => {
              setMontar3d(true);
              setEm3d((valor) => !valor);
            }}
          >
            {em3d ? t.ver2d : t.ver3d}
          </button>
        )}
        {!preparacao.sincronizada && (
          <button type="button" className={styles.botaoDaBarra} onClick={pular}>
            {t.pular}
          </button>
        )}
      </div>

      <Radio mensagens={mensagens} />

      <div ref={caixa} className={styles.mapaDaClassificacao}>
        <canvas
          ref={canvas}
          className={styles.canvas}
          role="img"
          aria-label={t.mapa(nomeDaPista)}
        />
        <div className={styles.vinheta} aria-hidden="true" />
        {montar3d && (
          <iframe
            ref={quadro3d}
            className={styles.primeiraPessoa}
            data-visivel={em3d ? 'sim' : 'nao'}
            data-pronto={pronto3d ? 'sim' : 'nao'}
            aria-hidden={!em3d}
            tabIndex={em3d ? 0 : -1}
            src={`/primeira-pessoa.html?de=tela&nivel=${nivelDaCorrida()}${locale.startsWith('en') ? '&lang=en' : ''}`}
            title={t.rotulo3d}
          />
        )}
        {em3d && !pronto3d && (
          <p className={styles.carregando3d} role="status">
            {t.carregando3d}
          </p>
        )}
        <BotaoDaVolta
          botao={botao}
          naMaiorReta={naMaiorReta}
          no3d={em3d}
          retorno={retorno}
          ponteiro={ponteiro}
          aoApertar={apertar}
        />
        <p ref={cronometro} className={styles.cronometro} hidden aria-hidden="true">
          <span />
          <strong />
        </p>
        {/* Na sua volta o botão dela fica embaixo: a roda, a pinça e o Z continuam valendo. */}
        <div className={styles.controlesDaCamera} hidden={em3d || botao !== null}>
          {dicaDaCamera && (
            <span className={styles.dicaDaCamera} aria-hidden="true">
              {t.dicaDaCamera}
            </span>
          )}
          <button
            type="button"
            className={styles.zoomDaCamera}
            aria-label={t.aproximar}
            title={`${t.aproximar} (+)`}
            onClick={() => darZoom(PASSO_DO_ZOOM)}
          >
            +
          </button>
          <button
            type="button"
            className={styles.zoomDaCamera}
            aria-label={t.afastar}
            title={`${t.afastar} (−)`}
            onClick={() => darZoom(1 / PASSO_DO_ZOOM)}
          >
            −
          </button>
          <button
            type="button"
            className={styles.botaoDaCamera}
            aria-pressed={pistaInteira || livreNaTela}
            onClick={trocarVista}
          >
            {pistaInteira || livreNaTela ? t.seguirAVolta : t.pistaInteira} <kbd>Z</kbd>
          </button>
        </div>
      </div>

      <section className={styles.torre} aria-label={t.tempos(nomeDaSessao)}>
        <h2 className={styles.tituloDaTorre}>{t.tempos(nomeDaSessao)}</h2>
        <ol ref={listaDaTorre} className={styles.linhasDaTorre}>
          {linhas.map((linha, posicao) => (
            <li key={linha.carro} data-linha={linha.carro} className={styles.itemDaTorre}>
              <div
                className={`${styles.linhaDaTorre} ${linha.carro === voce ? styles.linhaSua : ''} ${
                  posicao >= passam && linha.tempo !== null ? styles.linhaNoCorte : ''
                }`}
              >
                <span className={styles.posicaoNaTorre}>
                  {linha.tempo === null ? '' : posicao + 1}
                </span>
                <span
                  className={styles.corNaTorre}
                  style={{ background: cores[linha.carro] }}
                  aria-hidden="true"
                />
                <span className={styles.nomeNaTorre}>
                  {linha.carro === voce ? meuNome : nome(linha.carro)}
                </span>
                <span className={styles.tempoNaTorre}>
                  {linha.tempo === null
                    ? semTempo(linha.carro)
                    : posicao === 0 || melhor === null
                      ? tempoNaTela(linha.tempo)
                      : diferenca(linha.tempo - melhor)}
                  {revelados.has(linha.carro) && dela.get(linha.carro)?.anulada && (
                    <em className={styles.anulada}> {t.anulada}</em>
                  )}
                </span>
              </div>
              {Number.isFinite(passam) && posicao === passam - 1 && posicao < linhas.length - 1 && (
                <div className={styles.linhaDeCorte} role="separator">
                  {t.corte(SESSOES_DA_CLASSIFICACAO[numero + 1] ?? '')}
                </div>
              )}
            </li>
          ))}
          {linhasDosFora.map((linha, indice) => (
            <li key={linha.carro} data-linha={linha.carro} className={styles.itemDaTorre}>
              <div
                className={`${styles.linhaDaTorre} ${styles.linhaFora} ${linha.carro === voce ? styles.linhaSua : ''}`}
                // Os cortados escurecem um depois do outro, na ordem em que caem.
                style={{ transitionDelay: `${Math.min(indice, 8) * 60}ms` }}
              >
                <span className={styles.posicaoNaTorre}>{vivos.length + indice + 1}</span>
                <span
                  className={styles.corNaTorre}
                  style={{ background: cores[linha.carro] }}
                  aria-hidden="true"
                />
                <span className={styles.nomeNaTorre}>
                  {linha.carro === voce ? meuNome : nome(linha.carro)}
                </span>
                <span className={styles.tempoNaTorre}>{t.fora}</span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.dockDaClassificacao} data-fase={fase} aria-label={t.classificacao}>
        {fase === 'decidindo' && previa && escolha ? (
          <>
            {anterior && (
              <p className={styles.situacaoNoCorte}>{fraseDaSituacao(anterior, numero)}</p>
            )}
            <EscolhaDaChance
              previa={previa}
              escolha={escolha}
              aoEscolher={escolher}
              aoConfirmar={() => decidir.current?.(escolhaAtual.current)}
              nome={nome}
              restante={restante}
              pausado={pausado}
              aoPausar={preparacao.sincronizada ? undefined : () => setPausado((v) => !v)}
              completa={completa}
              automatica={automatica}
              aoTrocarAutomatica={(valor) => {
                automaticaAgora.current = valor;
                setAutomatica(valor);
                gravar(CHAVE_DA_AUTOMATICA, valor ? '1' : '0');
              }}
            />
          </>
        ) : (
          <p className={styles.estadoDaSessao} role="status">
            {caidos.includes(voce)
              ? t.voceFora(posicaoFinal + 1)
              : fase === 'esperando' && preparacao.sincronizada
                ? t.esperandoOutros
                : estragoNaTela === 'vermelha'
                  ? t.vermelhaNarrada(nomeDaSessao)
                  : fase === 'correndo'
                    ? minhaVez
                      ? automatica
                        ? kart
                          ? t.suaVoltaAutomaticaDeKart
                          : t.suaVoltaAutomatica
                        : kart
                          ? t.suaVoltaDeKart
                          : t.suaVolta
                      : t.outros
                    : segundaChance
                      ? t.segundaChance(nomeDaSessao)
                      : t.inicio[numero]?.(cortados)}
          </p>
        )}
      </section>
    </div>
  );
}
