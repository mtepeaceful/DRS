import {
  type CorridaAoVivoDTO,
  type DecisaoDaClassificacao,
  EFEITOS_DA_CLASSIFICACAO,
  PASSAM_DA_SESSAO,
  type ResultadoDaSessao,
  SESSOES_DA_CLASSIFICACAO,
  TEMPO_PARA_DECIDIR,
  circuitoDaCorrida,
  VEICULO_PADRAO,
  VEICULOS,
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
  type CarroNaSessao,
  cruzaramAte,
  CHEGADA_LANCADA,
  focoDaSessao,
  montarSessao,
  ondeNaSessao,
  ritmoNaSala,
  type SessaoNaPista,
} from './sessao-na-pista';
import type { PreparacaoDaCorrida } from './fonte';
import { Radio } from './Radio';
import type { MensagemDoRadio } from './radio';
import { DICAS_DAS_PISTAS } from './dicasDasPistas';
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
    passam: (sessao: number, cortados: number, naPista: number) =>
      sessao === 2
        ? `Os 10 disputam a pole · ${naPista} na pista`
        : `Saem os ${cortados} mais lentos · ${naPista} na pista`,
    pular: 'Pular para o grid',
    velocidade: 'Velocidade',
    tempos: (sessao: string) => `Tempos do ${sessao}`,
    corte: (proxima: string) => `CORTE · ${proxima}`,
    naPista: 'na pista',
    nosBoxes: 'nos boxes',
    fora: 'Fora',
    anulada: 'anulada',
    vermelha: 'Bandeira vermelha',
    segundos: (n: number) => `${n} ${n === 1 ? 'segundo' : 'segundos'}`,
    pausado: 'Tempo pausado',
    pausar: 'Pausar o tempo',
    continuar: 'Continuar',
    saida: 'Hora de sair',
    cedo: 'Cedo',
    tarde: 'Tarde',
    saidaDica: (s: string) =>
      `Cedo: pista limpa, mas mais lenta. Tarde: ${s} mais rápida, mas a vermelha pode tirar a volta.`,
    volta: 'Volta',
    segura: 'Segura',
    limite: 'No limite',
    voltaDica: (s: string) => `No limite: ${s}, mas 1 em 5 é anulada pelo limite de pista.`,
    pneu: 'Pneu',
    novo: 'Macio novo',
    poupar: 'Poupar',
    pneuDica: (agora: string, depois: string) =>
      `Poupar: ${agora} agora, ${depois} no Q3 por jogo guardado.`,
    pneuQ3: (guardados: number, ganho: string) =>
      guardados > 0
        ? `Q3: macio novo, com ${guardados} ${guardados === 1 ? 'jogo guardado' : 'jogos guardados'} (${ganho}).`
        : 'Q3: macio novo para todo mundo.',
    pronto: 'Pronto',
    semEscolher: 'Sem escolher, a equipe decide.',
    esperandoOutros: 'Esperando os outros escolherem…',
    voceFora: (posicao: number) => `Você está fora e larga em ${posicao}º. Acompanhe a disputa.`,
    voce: 'Você',
    mapa: (pista: string) => `Volta rápida em ${pista}: carros na pista`,
    pistaInteira: 'Ver a pista inteira',
    seguirAVolta: 'Seguir a volta rápida',
    aproximar: 'Aproximar',
    afastar: 'Afastar',
    dicaDaCamera: 'Arraste para mover · roda ou pinça para zoom · 2 cliques aproxima',
    pertoDoCorte: 'Perto da linha de corte',
    marcaDoCorte: 'corte',
    ver3d: 'Visão 3D',
    ver3dDica: 'Mostra esta sessão em 3D, no mesmo tempo, com as câmeras da corrida.',
    ver2d: 'Voltar ao 2D',
    carregando3d: 'Carregando 3D…',
    rotulo3d: 'A classificação em 3D',
    noBox: 'No box',
    chegando: 'Abrindo a volta',
    // Narração
    inicio: [
      (cortados: number) =>
        `Q1: cada piloto tem uma volta rápida. Os ${cortados} mais lentos ficam de fora.`,
      () => 'Q2: mais uma volta rápida. Os 10 melhores vão para o Q3.',
      () => 'Q3: os 10 disputam a pole position.',
    ],
    escolha: 'Escolha a hora de sair, o tipo de volta e o pneu. Você tem 8 segundos.',
    vermelhaNarrada: (sessao: string) =>
      `Bandeira vermelha no fim do ${sessao}! Quem deixou para sair tarde perdeu a volta.`,
    anuladaDe: (nomes: string) => `Volta anulada por limite de pista: ${nomes}.`,
    fimDaSessao: (sessao: string, nomes: string, de: number, ate: number) =>
      `Fim do ${sessao}: ${nomes} largam do ${de}º ao ${ate}º.`,
    pole: (nome: string, tempo: string) => `Pole position: ${nome}, ${tempo}!`,
    suaAnulada: 'Sua volta foi anulada: limite de pista.',
    suaVermelha: 'A vermelha pegou a gente na volta rápida.',
    passou: (sessao: string, posicao: number, folga: string) =>
      `Passamos para o ${sessao} em ${posicao}º, ${folga} do corte.`,
    caiu: (posicao: number) => `Ficamos de fora: você larga em ${posicao}º.`,
    largaEm: (posicao: number) =>
      posicao === 1 ? 'Pole position! Você larga em 1º.' : `Você larga em ${posicao}º.`,
  },
  en: {
    classificacao: 'Qualifying',
    passam: (sessao: number, cortados: number, naPista: number) =>
      sessao === 2
        ? `Top 10 fight for pole · ${naPista} on track`
        : `The ${cortados} slowest go out · ${naPista} on track`,
    pular: 'Skip to the grid',
    velocidade: 'Speed',
    tempos: (sessao: string) => `${sessao} times`,
    corte: (proxima: string) => `CUT · ${proxima}`,
    naPista: 'on track',
    nosBoxes: 'in the pits',
    fora: 'Out',
    anulada: 'deleted',
    vermelha: 'Red flag',
    segundos: (n: number) => `${n} ${n === 1 ? 'second' : 'seconds'}`,
    pausado: 'Timer paused',
    pausar: 'Pause the timer',
    continuar: 'Resume',
    saida: 'When to go out',
    cedo: 'Early',
    tarde: 'Late',
    saidaDica: (s: string) =>
      `Early: clean but slower track. Late: ${s} faster, but a red flag can cost the lap.`,
    volta: 'Lap',
    segura: 'Safe',
    limite: 'On the limit',
    voltaDica: (s: string) => `On the limit: ${s}, but 1 in 5 is deleted for track limits.`,
    pneu: 'Tyre',
    novo: 'New soft',
    poupar: 'Save',
    pneuDica: (agora: string, depois: string) =>
      `Save: ${agora} now, ${depois} in Q3 per saved set.`,
    pneuQ3: (guardados: number, ganho: string) =>
      guardados > 0
        ? `Q3: new softs, with ${guardados} saved ${guardados === 1 ? 'set' : 'sets'} (${ganho}).`
        : 'Q3: new softs for everyone.',
    pronto: 'Ready',
    semEscolher: 'If you do not choose, the team decides.',
    esperandoOutros: 'Waiting for the others to choose…',
    voceFora: (posicao: number) => `You are out and start P${posicao}. Watch the fight.`,
    voce: 'You',
    mapa: (pista: string) => `Flying lap at ${pista}: cars on track`,
    pistaInteira: 'See the whole track',
    seguirAVolta: 'Follow the flying lap',
    aproximar: 'Zoom in',
    afastar: 'Zoom out',
    dicaDaCamera: 'Drag to move · wheel or pinch to zoom · double-click zooms in',
    pertoDoCorte: 'Near the cut line',
    marcaDoCorte: 'cut',
    ver3d: '3D view',
    ver3dDica: 'Shows this session in 3D, at the same time, with the race cameras.',
    ver2d: 'Back to 2D',
    carregando3d: 'Loading 3D…',
    rotulo3d: 'Qualifying in 3D',
    noBox: 'In the pits',
    chegando: 'Starting the lap',
    inicio: [
      (cortados: number) =>
        `Q1: every driver gets one flying lap. The ${cortados} slowest are out.`,
      () => 'Q2: one more flying lap. The top 10 go to Q3.',
      () => 'Q3: the top 10 fight for pole position.',
    ],
    escolha: 'Pick when to go out, the kind of lap and the tyre. You have 8 seconds.',
    vermelhaNarrada: (sessao: string) =>
      `Red flag at the end of ${sessao}! Whoever left it late lost the lap.`,
    anuladaDe: (nomes: string) => `Lap deleted for track limits: ${nomes}.`,
    fimDaSessao: (sessao: string, nomes: string, de: number, ate: number) =>
      `End of ${sessao}: ${nomes} start from P${de} to P${ate}.`,
    pole: (nome: string, tempo: string) => `Pole position: ${nome}, ${tempo}!`,
    suaAnulada: 'Your lap was deleted: track limits.',
    suaVermelha: 'The red flag caught us on the flying lap.',
    passou: (sessao: string, posicao: number, folga: string) =>
      `Through to ${sessao} in P${posicao}, ${folga} clear of the cut.`,
    caiu: (posicao: number) => `We are out: you start P${posicao}.`,
    largaEm: (posicao: number) =>
      posicao === 1 ? 'Pole position! You start P1.' : `You start P${posicao}.`,
  },
};

const DECISAO_PADRAO: DecisaoDaClassificacao = { saida: 'cedo', volta: 'segura', pneu: 'novo' };
/** Velocidades da classificação (fora da sala), como na corrida: 1× é o tempo de verdade. */
const VELOCIDADES = [1, 2, 4, 8] as const;
/** O seu carro nunca aparece menor que isto na câmera que segue (px da tela). */
const CARRO_NA_TELA = 28;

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
  const dicas = useTextos(DICAS_DAS_PISTAS);
  // O seu carro aparece com o seu apelido (sem conta, "Você").
  const apelido = useApelido();
  const meuNome = apelido ? `@${apelido}` : t.voce;
  const locale = useLocale();
  const voce = corrida.voce ?? 0;
  // Na escala real, como a corrida (o mini-mapa usa o traçado cru).
  const pistaBase = pistaDoCircuito(corrida.circuito);
  const pista = pistaBase ? pistaEmEscalaReal(pistaBase) : null;
  const [numero, setNumero] = useState(preparacao.sessao);
  const [fase, setFase] = useState<'esperando' | 'decidindo' | 'correndo'>('esperando');
  const [naDisputa, setNaDisputa] = useState<number[]>(() => corrida.carros.map((_, i) => i));
  const [eliminados, setEliminados] = useState<number[][]>([]);
  const [resultado, setResultado] = useState<ResultadoDaSessao | null>(null);
  const [revelados, setRevelados] = useState<Set<number>>(new Set());
  const [porSair, setPorSair] = useState('');
  const [escolha, setEscolha] = useState<DecisaoDaClassificacao>(DECISAO_PADRAO);
  const [restante, setRestante] = useState(TEMPO_PARA_DECIDIR);
  const [pausado, setPausado] = useState(false);
  const [mensagens, setMensagens] = useState<MensagemDoRadio[]>([]);
  const [guardados, setGuardados] = useState(0);
  const mexeu = useRef(false);
  const escolhaAtual = useRef(escolha);
  const decidir = useRef<((decisao: DecisaoDaClassificacao | null) => void) | null>(null);
  const terminarAnimacao = useRef<(() => void) | null>(null);
  const pulando = useRef(false);
  // O relógio da sessão (s): anda no ritmo da velocidade escolhida (na sala, no do servidor).
  const [velocidade, setVelocidade] = useState<(typeof VELOCIDADES)[number]>(2);
  const velocidadeAtual = useRef<number>(velocidade);
  useEffect(() => {
    velocidadeAtual.current = preparacao.sincronizada ? 1 : velocidade;
  }, [velocidade, preparacao.sincronizada]);
  const relogio = useRef(0);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const caixa = useRef<HTMLDivElement | null>(null);
  const animacao = useRef<{ inicio: number; sessao: SessaoNaPista } | null>(null);
  const prontoRef = useRef<HTMLButtonElement | null>(null);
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
      if (alvo?.closest('input, textarea, select')) return;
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

  useEffect(() => {
    escolhaAtual.current = escolha;
  }, [escolha]);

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

  // A sequência: escolher, correr a sessão, mostrar a volta rápida de todos, cortar. Três vezes.
  useEffect(() => {
    let ativo = true;
    // Espera no relógio da animação: no 2× a sessão passa na metade do tempo.
    const dormir = (ms: number) =>
      new Promise<void>((resolver) => {
        if (pulando.current || ms <= 0) {
          resolver();
          return;
        }
        const alvo = relogio.current + ms / 1000;
        const tempo = window.setInterval(() => {
          if (relogio.current >= alvo) {
            window.clearInterval(tempo);
            resolver();
          }
        }, 50);
        terminarAnimacao.current = () => {
          window.clearInterval(tempo);
          resolver();
        };
      });

    async function rodar() {
      let disputa = corrida.carros.map((_, indice) => indice);
      let poupados = 0;
      for (let sessao = preparacao.sessao; sessao < SESSOES_DA_CLASSIFICACAO.length; sessao += 1) {
        if (!ativo) return;
        setNumero(sessao);
        setResultado(null);
        setRevelados(new Set());
        setFase('esperando');
        await preparacao.esperarADecisao(sessao);
        if (!ativo) return;

        const jogando = disputa.includes(voce);
        let decisao: DecisaoDaClassificacao | null = null;
        if (!pulando.current)
          falar({
            quem: 'fia',
            volta: 0,
            texto: t.inicio[sessao]?.(cortadosNa(sessao, disputa.length)) ?? '',
          });
        if (jogando && !pulando.current) {
          falar({ quem: 'equipe', volta: 0, texto: t.escolha });
          mexeu.current = false;
          setEscolha({ ...DECISAO_PADRAO, pneu: 'novo' });
          setRestante(TEMPO_PARA_DECIDIR);
          setFase('decidindo');
          decisao = await new Promise<DecisaoDaClassificacao | null>((resolver) => {
            decidir.current = resolver;
          });
          decidir.current = null;
          if (!ativo) return;
          if (decisao?.pneu === 'poupar' && sessao < 2) poupados += 1;
          setGuardados(poupados);
        }

        setFase('correndo');
        const resposta = await preparacao.classificar(sessao, decisao);
        if (!ativo) return;
        const r = resposta.sessao;
        setResultado(r);

        const naPista = montarSessao(r.tempos, voce);
        if (pulando.current || reduzido()) {
          setRevelados(new Set(naPista.ordem));
        } else {
          focoEscolhido.current = null;
          animacao.current = { inicio: relogio.current, sessao: naPista };
          if (preparacao.sincronizada) velocidadeAtual.current = ritmoNaSala(naPista);
        }
        await dormir(naPista.duracao * 1000);
        if (preparacao.sincronizada) velocidadeAtual.current = 1;
        animacao.current = null;
        if (!ativo) return;
        setRevelados(new Set(naPista.ordem));

        // A narração do fim da sessão.
        if (!pulando.current) {
          if (r.vermelha)
            falar({ quem: 'fia', volta: 0, texto: t.vermelhaNarrada(r.sessao), urgente: true });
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
          if (meu?.anulada) falar({ quem: 'equipe', volta: 0, texto: t.suaAnulada });
          if (meu?.pegouAVermelha) falar({ quem: 'equipe', volta: 0, texto: t.suaVermelha });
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
          } else {
            const pole = r.tempos[0];
            if (pole) {
              falar({
                quem: 'fia',
                volta: 0,
                texto: t.pole(nome(pole.carro), tempoNaTela(pole.tempo)),
              });
            }
          }
          if (meu) {
            const posicao = r.tempos.indexOf(meu) + 1;
            const passam = PASSAM_DA_SESSAO[sessao] ?? r.tempos.length;
            if (sessao === 2) falar({ quem: 'equipe', volta: 0, texto: t.largaEm(posicao) });
            else if (posicao > passam) falar({ quem: 'equipe', volta: 0, texto: t.caiu(posicao) });
            else {
              const corte = r.tempos[passam]?.tempo ?? meu.tempo;
              falar({
                quem: 'equipe',
                volta: 0,
                texto: t.passou(
                  SESSOES_DA_CLASSIFICACAO[sessao + 1] ?? '',
                  posicao,
                  `${Math.abs(corte - meu.tempo).toLocaleString(locale, { maximumFractionDigits: 3 })} s`,
                ),
              });
            }
          }
        }

        disputa = r.tempos
          .slice(0, r.tempos.length - r.eliminados.length)
          .map((item) => item.carro);
        setNaDisputa(disputa);
        if (r.eliminados.length > 0) setEliminados((atual) => [r.eliminados, ...atual]);
        if (!resposta.largada) await dormir(900);
      }
      if (!ativo) return;
      await dormir(1200);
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

  // O prazo da escolha: 8 s (dá para pausar fora da sala).
  useEffect(() => {
    if (fase !== 'decidindo' || pausado) return;
    if (restante <= 0) {
      decidir.current?.(mexeu.current ? escolhaAtual.current : null);
      return;
    }
    const tempo = window.setTimeout(() => setRestante((valor) => valor - 1), 1000);
    return () => window.clearTimeout(tempo);
  }, [fase, restante, pausado]);

  useEffect(() => {
    if (fase === 'decidindo') prontoRef.current?.focus({ preventScroll: true });
  }, [fase]);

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
      ? cenarioDaPista(pista, corrida.circuito, real.comprimento ?? 5, leve)
      : undefined;
  }, [pista, corrida.circuito, leve]);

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
      relogio.current +=
        (antes ? Math.min(0.25, (agora - antes) / 1000) : 0) * velocidadeAtual.current;
      antes = agora;
      const anim = animacao.current;
      const instante = anim ? relogio.current - anim.inicio : 0;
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
        desenharCorrida(contexto, elemento.width, elemento.height, pista, carros, posicoes, false, {
          agora,
          relogio: relogio.current,
          memoria,
          parado: reduzido(),
          camera: camera.current,
          ...(cenario ? { cenario } : {}),
        });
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
      chuva: () => false,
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

  function escolher(mudanca: Partial<DecisaoDaClassificacao>) {
    mexeu.current = true;
    setEscolha((atual) => ({ ...atual, ...mudanca }));
  }

  const nomeDaSessao = SESSOES_DA_CLASSIFICACAO[numero] ?? 'Q3';
  const passam = PASSAM_DA_SESSAO[numero] ?? Number.POSITIVE_INFINITY;
  const cortados = cortadosNa(numero, naDisputa.length);
  const estouNaDisputa = naDisputa.includes(voce);
  const posicaoFinal = (() => {
    const grid = [...naDisputa, ...eliminados.flat()];
    return grid.indexOf(voce) + 1;
  })();
  const segundos = (valor: number) =>
    `${valor > 0 ? '+' : '−'}${Math.abs(valor).toLocaleString(locale, { maximumFractionDigits: 2 })} s`;

  // A torre da sessão: quem cruzou (pelo tempo), depois quem ainda está na pista.
  const tempos = resultado?.tempos ?? [];
  const cruzados = tempos.filter((item) => revelados.has(item.carro));
  const faltam = naDisputa.filter((carro) => !cruzados.some((item) => item.carro === carro));
  const melhor = cruzados[0]?.tempo ?? null;
  const linhas = [
    ...cruzados.map((item) => ({ carro: item.carro, tempo: item, fora: false })),
    ...(resultado ? faltam : naDisputa).map((carro) => ({
      carro,
      tempo: null,
      fora: false,
    })),
  ];
  const noBox = new Set(porSair.split(',').filter(Boolean).map(Number));
  const linhasDosFora = eliminados.flat().map((carro) => ({ carro, tempo: null, fora: true }));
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
              {indice < numero && <span aria-hidden="true"> ✓</span>}
            </li>
          ))}
        </ol>
        <p className={styles.detalheDaSessao}>{t.passam(numero, cortados, naDisputa.length)}</p>
        {resultado?.vermelha && revelados.size === tempos.length && (
          <span className={styles.chipVermelho}>{t.vermelha}</span>
        )}
        {!preparacao.sincronizada && (
          <div className={styles.velocidades} role="group" aria-label={t.velocidade}>
            {VELOCIDADES.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={velocidade === item}
                className={velocidade === item ? styles.velocidadeAtiva : styles.velocidade}
                onClick={() => setVelocidade(item)}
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
        {fase === 'decidindo' && numero > 0 && estouNaDisputa && (
          <aside className={styles.quemEstaPertoDoCorte} aria-label={t.pertoDoCorte}>
            <h3>{t.pertoDoCorte}</h3>
            <ol>
              {naDisputa.map((carro, posicao) => {
                const minha = naDisputa.indexOf(voce);
                if (Math.abs(posicao - minha) > 2) return null;
                return (
                  <li
                    key={carro}
                    className={carro === voce ? styles.vizinhoVoce : undefined}
                    value={posicao + 1}
                  >
                    {posicao === passam && (
                      <span className={styles.marcaDoCorte}>{t.marcaDoCorte}</span>
                    )}
                    <span className={styles.corDoVizinho} style={{ background: cores[carro] }} />
                    {nome(carro)}
                  </li>
                );
              })}
            </ol>
            {dicas[corrida.circuito] && <p>💡 {dicas[corrida.circuito]?.[0]}</p>}
          </aside>
        )}
        <p ref={cronometro} className={styles.cronometro} hidden aria-hidden="true">
          <span />
          <strong />
        </p>
        <div className={styles.controlesDaCamera} hidden={em3d}>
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
                  resultado && posicao >= passam && linha.tempo ? styles.linhaNoCorte : ''
                }`}
              >
                <span className={styles.posicaoNaTorre}>{linha.tempo ? posicao + 1 : ''}</span>
                <span
                  className={styles.corNaTorre}
                  style={{ background: cores[linha.carro] }}
                  aria-hidden="true"
                />
                <span className={styles.nomeNaTorre}>
                  {linha.carro === voce ? meuNome : nome(linha.carro)}
                </span>
                <span className={styles.tempoNaTorre}>
                  {linha.tempo
                    ? posicao === 0 || melhor === null
                      ? tempoNaTela(linha.tempo.tempo)
                      : diferenca(linha.tempo.tempo - melhor)
                    : resultado && !noBox.has(linha.carro)
                      ? t.naPista
                      : t.nosBoxes}
                  {linha.tempo?.anulada && <em className={styles.anulada}> {t.anulada}</em>}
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
                <span className={styles.posicaoNaTorre}>{naDisputa.length + indice + 1}</span>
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
        {fase === 'decidindo' ? (
          <>
            <div className={styles.prazo} role="timer" aria-live="off">
              <strong>{pausado ? '‖' : restante}</strong>
              <span>{pausado ? t.pausado : t.segundos(restante)}</span>
              <span className={styles.barraDoPrazo} aria-hidden="true">
                <span style={{ width: `${(restante / TEMPO_PARA_DECIDIR) * 100}%` }} />
              </span>
              {!preparacao.sincronizada && (
                <button
                  type="button"
                  className={styles.botaoLink}
                  onClick={() => setPausado((v) => !v)}
                >
                  {pausado ? t.continuar : t.pausar}
                </button>
              )}
            </div>
            <fieldset className={styles.grupoDaEscolha}>
              <legend>{t.saida}</legend>
              <div className={styles.segmentado}>
                {(['cedo', 'tarde'] as const).map((valor) => (
                  <button
                    key={valor}
                    type="button"
                    aria-pressed={escolha.saida === valor}
                    className={escolha.saida === valor ? styles.segmentoAtivo : styles.segmento}
                    onClick={() => escolher({ saida: valor })}
                  >
                    {t[valor]}
                  </button>
                ))}
              </div>
              <p>{t.saidaDica(segundos(EFEITOS_DA_CLASSIFICACAO.tarde).replace('−', ''))}</p>
            </fieldset>
            <fieldset className={styles.grupoDaEscolha}>
              <legend>{t.volta}</legend>
              <div className={styles.segmentado}>
                {(['segura', 'limite'] as const).map((valor) => (
                  <button
                    key={valor}
                    type="button"
                    aria-pressed={escolha.volta === valor}
                    className={escolha.volta === valor ? styles.segmentoAtivo : styles.segmento}
                    onClick={() => escolher({ volta: valor })}
                  >
                    {t[valor]}
                  </button>
                ))}
              </div>
              <p>{t.voltaDica(segundos(EFEITOS_DA_CLASSIFICACAO.limite))}</p>
            </fieldset>
            <fieldset className={styles.grupoDaEscolha}>
              <legend>{t.pneu}</legend>
              {numero < 2 ? (
                <>
                  <div className={styles.segmentado}>
                    {(['novo', 'poupar'] as const).map((valor) => (
                      <button
                        key={valor}
                        type="button"
                        aria-pressed={escolha.pneu === valor}
                        className={escolha.pneu === valor ? styles.segmentoAtivo : styles.segmento}
                        onClick={() => escolher({ pneu: valor })}
                      >
                        {t[valor]}
                      </button>
                    ))}
                  </div>
                  <p>
                    {t.pneuDica(
                      segundos(EFEITOS_DA_CLASSIFICACAO.poupar),
                      segundos(EFEITOS_DA_CLASSIFICACAO.pneuGuardado),
                    )}
                  </p>
                </>
              ) : (
                <p>
                  {t.pneuQ3(guardados, segundos(guardados * EFEITOS_DA_CLASSIFICACAO.pneuGuardado))}
                </p>
              )}
            </fieldset>
            <div className={styles.pronto}>
              <button
                ref={prontoRef}
                type="button"
                className={styles.botaoPronto}
                onClick={() => decidir.current?.(escolha)}
              >
                {t.pronto}
              </button>
              <p>{t.semEscolher}</p>
            </div>
          </>
        ) : (
          <p className={styles.estadoDaSessao} role="status">
            {!estouNaDisputa && posicaoFinal > 0
              ? t.voceFora(posicaoFinal)
              : fase === 'esperando' && preparacao.sincronizada
                ? t.esperandoOutros
                : t.inicio[numero]?.(cortados)}
          </p>
        )}
      </section>
    </div>
  );
}
