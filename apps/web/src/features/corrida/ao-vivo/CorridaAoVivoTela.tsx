import {
  type BandeiraDaCorrida,
  CARGAS_DE_BOOST,
  VOLTAS_PARA_RECARREGAR_O_BOOST,
  construtoresDaCorrida,
  COMPOSTOS_DA_CORRIDA,
  type Composto,
  type CorridaAoVivoDTO,
  type DecisaoDaVolta,
  FATOR_DO_BOX_NEUTRALIZADO,
  GASTO_DO_BOOST,
  type FatoresDeRisco,
  type FimDaCorridaDTO,
  type MudancaDaVoltaDTO,
  JANELA_DO_BOOST,
  MODOS_DO_MOTOR,
  multiplicadorDeRisco,
  nivelDeRisco,
  type VoltaDaCorrida,
} from '@drs/contracts';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTextos } from '../../../shared/i18n/idioma';
import type { IdDaBandeira } from '../../../shared/lib/bandeirasDaPista';
import { BandeiraDaPista } from '../../../shared/ui/BandeiraDaPista';
import { useMensagemDaConta } from '../../conta/mensagens';
import { termosNoIdioma } from '../../glossario/noIdioma';
import { equipePorId } from '../../montagem/catalogo';
import { coresDosCarros } from '../cores';
import { pistaDoCircuito } from '../pista';
import { COR_DO_PNEU, TEXTOS_DA_CORRIDA } from '../textos';
import styles from '../Corrida.module.css';
import { type CarroNoDesenho, desenharCorrida, faseDoSafetyCar } from './desenhar';
import { EfeitosDaCorrida } from './efeitos';
import type { FonteDaCorrida } from './fonte';
import { Radio } from './Radio';
import { useTextosDoRadio } from './textosDoRadio';
import { mensagensDoRadio } from './radio';
import st from './TelaDaCorrida.module.css';
import {
  diferencaParaOLider,
  distanciaAteAFrente,
  fimDoRelogio,
  limiteDoRelogio,
  ordemNaTela,
  type PosicaoNaTela,
  posicaoNoRelogio,
  pneuNaTela,
} from './relogio';

/** Segundos de tela por volta na velocidade 1×. */
const SEGUNDOS_POR_VOLTA = 10;
const VELOCIDADES = [1, 2, 4] as const;
const CHAVE_DOS_ATALHOS = 'drs:atalhos-vistos';
/** O zoom pequeno da câmera que segue o seu carro. */
const ZOOM_DA_CAMERA = 1.7;

type BandeiraNaTela = Exclude<BandeiraDaCorrida, 'verde'> | 'verde' | 'quadriculada';

/** O desenho e o termo do glossário de cada bandeira da tela. */
const BANDEIRA_NA_TELA: Record<BandeiraNaTela, { desenho: IdDaBandeira; termo: string }> = {
  verde: { desenho: 'verde', termo: 'bandeira-verde' },
  amarela: { desenho: 'amarela', termo: 'bandeira-amarela' },
  vsc: { desenho: 'vsc', termo: 'safety-car-virtual' },
  sc: { desenho: 'sc', termo: 'safety-car' },
  vermelha: { desenho: 'vermelha', termo: 'bandeira-vermelha' },
  quadriculada: { desenho: 'quadriculada', termo: 'bandeira-quadriculada' },
};

const COR_DO_RISCO = { baixo: 'var(--cor-sucesso)', medio: '#f5c400', alto: 'var(--cor-corrida)' };

const TEXTOS = {
  pt: {
    sair: 'Sair',
    voltar: 'Voltar às configurações',
    voltaCurta: 'VOLTA',
    descricaoDoMapa: (posicao: number, total: number) =>
      posicao > 0
        ? `Você está em ${posicao}º de ${total}. As posições estão na lista ao lado.`
        : 'As posições estão na lista ao lado.',
    pausado: 'Pausado',
    atalhos: 'Atalhos: B boost · P box · 1 2 3 motor · Z câmera · Espaço ou Esc pausa.',
    entendi: 'Entendi',
    boxDica: 'Escolha o pneu e confirme.',
    letraDoPneu: {
      macio: 'M',
      medio: 'MD',
      duro: 'D',
      intermediario: 'I',
      chuva: 'C',
    } satisfies Record<Composto, string>,
    mapa: (pista: string) => `Mapa de ${pista} com os carros na pista`,
    posicoes: 'Posições',
    construtores: 'Construtores nesta corrida',
    pontos: (pontos: number) => `${pontos} pts`,
    momentos: 'Momentos da corrida',
    seuCarro: 'Seu carro',
    posicao: (posicao: number, total: number) => `${posicao}º de ${total}`,
    pneu: 'Pneu',
    desgaste: (valor: number) => `${valor}% gasto`,
    bateria: 'Bateria',
    boost: 'Boost de ultrapassagem',
    usarBoost: 'Usar boost',
    boostAgora: 'Boost ligado nesta volta',
    boostNaoPegou:
      'O boost não pegou: ele só vale a até 1 s do carro da frente, com carga e bateria.',
    boostLonge: `Chegue a ${JANELA_DO_BOOST} s do carro da frente para usar.`,
    boostAcabou: 'As cargas acabaram.',
    boostPronto: 'Pronto',
    recarregando: (voltas: number) =>
      `Recarregando: pronto em ${voltas} ${voltas === 1 ? 'volta' : 'voltas'}.`,
    box: 'Box',
    boxMarcado: (volta: number, composto: string) =>
      `Para no fim da volta ${volta} e põe ${composto}.`,
    boxPara: (composto: string) => `Box: ${composto}`,
    cancelar: 'Cancelar',
    confirmarBox: (volta: number, composto: string) =>
      `Parar no box no fim da volta ${volta} e pôr ${composto}?`,
    pararNoBox: 'Parar no box',
    naoParar: 'Não parar',
    cancelarBox: 'Cancelar o box',
    semBox: 'Última volta: não dá mais para parar no box.',
    seguir: 'Seguir meu carro',
    pistaInteira: 'Ver a pista inteira',
    motor: 'Motor',
    lider: 'Líder',
    box2: 'BOX',
    fora: 'Fora',
    pausar: 'Pausar',
    continuar: 'Continuar',
    pular: 'Pular para o fim',
    pulando: 'Terminando…',
    deNovo: 'Assistir de novo',
    esperando: 'Esperando a próxima volta…',
    esperandoSala: 'Esperando os outros jogadores…',
    sairDaSala: 'Sair da corrida',
    juntos: 'Ao vivo: todo mundo da sala vê a mesma volta ao mesmo tempo.',
    tentar: 'Tentar de novo',
    chuva: 'Chuva',
    chuvaForte: 'Chuva forte',
    velocidade: 'Velocidade',
    pilotoAutomatico: 'Se você sair, a corrida termina no piloto automático.',
    bandeiras: {
      verde: 'Verde',
      amarela: 'Amarela',
      vsc: 'VSC',
      sc: 'Safety car',
      vermelha: 'Vermelha',
      quadriculada: 'Fim',
    } satisfies Record<BandeiraNaTela, string>,
    bandeiraAtual: (nome: string) => `Bandeira: ${nome}`,
    oQueE: 'O que é?',
    noGlossario: 'Ver no glossário',
    risco: 'Risco de erro',
    riscos: { baixo: 'baixo', medio: 'médio', alto: 'alto' },
    riscoDica: 'Sobe com ataque, boost, pneu gasto, chuva e briga colada.',
    dano: 'Asa danificada: pare no box. Perde 0,6 s por volta até trocar.',
    azul: 'Bandeira azul: deixe o líder passar.',
    boxBarato: (parte: number) => `Box barato agora: o pit lane custa ${parte}% do normal.`,
    vermelha: 'Bandeira vermelha: escolha o pneu, a troca é grátis na relargada.',
  },
  en: {
    sair: 'Leave',
    voltar: 'Back to the settings',
    voltaCurta: 'LAP',
    descricaoDoMapa: (posicao: number, total: number) =>
      posicao > 0
        ? `You are P${posicao} of ${total}. The positions are in the list beside.`
        : 'The positions are in the list beside.',
    pausado: 'Paused',
    atalhos: 'Shortcuts: B boost · P pit · 1 2 3 engine · Z camera · Space or Esc pause.',
    entendi: 'Got it',
    boxDica: 'Pick the tyre and confirm.',
    letraDoPneu: {
      macio: 'S',
      medio: 'M',
      duro: 'H',
      intermediario: 'I',
      chuva: 'W',
    } satisfies Record<Composto, string>,
    mapa: (pista: string) => `Map of ${pista} with the cars on track`,
    posicoes: 'Positions',
    construtores: 'Constructors in this race',
    pontos: (pontos: number) => `${pontos} pts`,
    momentos: 'Race moments',
    seuCarro: 'Your car',
    posicao: (posicao: number, total: number) => `P${posicao} of ${total}`,
    pneu: 'Tyre',
    desgaste: (valor: number) => `${valor}% worn`,
    bateria: 'Battery',
    boost: 'Overtaking boost',
    usarBoost: 'Use boost',
    boostAgora: 'Boost on for this lap',
    boostNaoPegou:
      'The boost did not kick in: it only works within 1 s of the car ahead, with a charge and battery.',
    boostLonge: `Get within ${JANELA_DO_BOOST} s of the car ahead to use it.`,
    boostAcabou: 'No charges left.',
    boostPronto: 'Ready',
    recarregando: (voltas: number) =>
      `Recharging: ready in ${voltas} ${voltas === 1 ? 'lap' : 'laps'}.`,
    box: 'Pit',
    boxMarcado: (volta: number, composto: string) =>
      `Pits at the end of lap ${volta} for ${composto}.`,
    boxPara: (composto: string) => `Pit: ${composto}`,
    cancelar: 'Cancel',
    confirmarBox: (volta: number, composto: string) =>
      `Pit at the end of lap ${volta} for ${composto}?`,
    pararNoBox: 'Pit now',
    naoParar: 'Stay out',
    cancelarBox: 'Cancel the pit stop',
    semBox: 'Last lap: no more pit stops.',
    seguir: 'Follow my car',
    pistaInteira: 'See the whole track',
    motor: 'Engine',
    lider: 'Leader',
    box2: 'PIT',
    fora: 'Out',
    pausar: 'Pause',
    continuar: 'Resume',
    pular: 'Skip to the end',
    pulando: 'Finishing…',
    deNovo: 'Watch again',
    esperando: 'Waiting for the next lap…',
    esperandoSala: 'Waiting for the other players…',
    sairDaSala: 'Leave the race',
    juntos: 'Live: everyone in the room sees the same lap at the same time.',
    tentar: 'Try again',
    chuva: 'Rain',
    chuvaForte: 'Heavy rain',
    velocidade: 'Speed',
    pilotoAutomatico: 'If you leave, the race finishes on autopilot.',
    bandeiras: {
      verde: 'Green',
      amarela: 'Yellow',
      vsc: 'VSC',
      sc: 'Safety car',
      vermelha: 'Red',
      quadriculada: 'Finish',
    } satisfies Record<BandeiraNaTela, string>,
    bandeiraAtual: (nome: string) => `Flag: ${nome}`,
    oQueE: 'What is it?',
    noGlossario: 'See it in the glossary',
    risco: 'Risk of a mistake',
    riscos: { baixo: 'low', medio: 'medium', alto: 'high' },
    riscoDica: 'Goes up with attack mode, boost, worn tyres, rain and close fights.',
    dano: 'Damaged wing: pit now. Loses 0.6 s a lap until it is changed.',
    azul: 'Blue flag: let the leader through.',
    boxBarato: (parte: number) => `Cheap pit stop now: the pit lane costs ${parte}% of normal.`,
    vermelha: 'Red flag: pick your tyre, the change is free at the restart.',
  },
};

interface Quadro {
  posicoes: PosicaoNaTela[];
  ordem: number[];
  voltaDoLider: number;
  esperando: boolean;
}

interface Props {
  corrida: CorridaAoVivoDTO;
  /** Sem fonte, é replay: todas as voltas já vieram. */
  fonte?: FonteDaCorrida | null;
  nomeDaPista: string;
  /** Chamado uma vez, quando a corrida acaba na tela (com o resultado, se houver). */
  aoTerminar?: (fim: FimDaCorridaDTO | null, abandonou: boolean) => void;
  /**
   * Na sala ao vivo: todos veem a mesma corrida ao mesmo tempo, então não há
   * pausa, velocidade nem pular para o fim (só sair, e o carro segue no automático).
   */
  sincronizada?: { aoSair: () => void } | undefined;
  /** O modo e a pista, na barra de cima. */
  titulo?: string;
  /** Sair da tela da corrida (sem: o replay, que fica na página). */
  aoSair?: (() => void) | undefined;
  /** O resultado, por cima da pista quando a corrida acaba. */
  resultado?: ReactNode;
}

/** A corrida na tela: pista com os carros andando, posições, momentos e as suas decisões. */
export function CorridaAoVivoTela({
  corrida,
  fonte = null,
  nomeDaPista,
  aoTerminar,
  sincronizada,
  titulo,
  aoSair,
  resultado,
}: Props) {
  const t = useTextos(TEXTOS);
  const tc = useTextos(TEXTOS_DA_CORRIDA);
  const locale = useLocale();
  const mensagem = useMensagemDaConta();
  const pista = pistaDoCircuito(corrida.circuito);
  const { voce } = corrida;
  // O destaque de adversário: o rival, ou todos os outros jogadores da sala.
  const rivais = useMemo(
    () =>
      new Set(
        (corrida.jogadores ?? (corrida.rival === null ? [] : [corrida.rival])).filter(
          (indice) => indice !== voce,
        ),
      ),
    [corrida, voce],
  );
  const ehRival = useCallback((indice: number) => rivais.has(indice), [rivais]);
  const total = corrida.voltas;

  const voltas = useRef<VoltaDaCorrida[]>([...corrida.voltasDaCorrida]);
  // Quem volta para a sala no meio da corrida começa no fim da penúltima volta que já andou.
  const relogio = useRef(
    sincronizada && corrida.voltasDaCorrida.length > 2
      ? Math.min(
          ...(corrida.voltasDaCorrida
            .at(-2)
            ?.carros.map((carro) => carro.tempo)
            .filter((tempo): tempo is number => tempo !== null) ?? [0]),
        )
      : 0,
  );
  const pedindo = useRef(false);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const caixa = useRef<HTMLDivElement | null>(null);
  const [conhecidas, setConhecidas] = useState<VoltaDaCorrida[]>(corrida.voltasDaCorrida);
  const [velocidade, setVelocidade] = useState<(typeof VELOCIDADES)[number]>(1);
  const [pausado, setPausado] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [fim, setFim] = useState<FimDaCorridaDTO | null>(null);
  const [terminou, setTerminou] = useState(false);
  const [pulando, setPulando] = useState(false);
  const [explicando, setExplicando] = useState(false);
  const [decisao, setDecisao] = useState<DecisaoDaVolta>(() => ({
    box: null,
    motor: corrida.voltasDaCorrida[0]?.carros[voce ?? 0]?.motor ?? 'normal',
    boost: false,
  }));
  const [boxAgendado, setBoxAgendado] = useState<{ volta: number; composto: Composto } | null>(
    null,
  );
  // O box pede confirmação: o pneu escolhido espera o "Parar no box".
  const [confirmandoBox, setConfirmandoBox] = useState<Composto | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [fechado, setFechado] = useState(false);
  // O zoom acompanha o seu carro (dá para ver a pista inteira).
  const [seguindo, setSeguindo] = useState(voce !== null);
  const camera = useRef<{ x: number; y: number; zoom: number } | null>(null);
  // As conversas com a fonte vão uma de cada vez, na ordem (volta nova e mudanças).
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const [quadro, setQuadro] = useState<Quadro>(() => ({
    posicoes:
      corrida.voltasDaCorrida[0]?.carros.map(() => ({
        progresso: 0,
        noBox: false,
        ativo: true,
      })) ?? [],
    ordem: corrida.voltasDaCorrida[0]?.ordem ?? [],
    voltaDoLider: 0,
    esperando: false,
  }));
  const decisaoAtual = useRef(decisao);
  useEffect(() => {
    decisaoAtual.current = decisao;
  }, [decisao]);
  const avisado = useRef(false);
  const efeitos = useRef(new EfeitosDaCorrida());
  const comemorou = useRef(false);
  const textosDoRadio = useTextosDoRadio();
  const atalhos = useRef<(evento: KeyboardEvent) => void>(() => undefined);
  const primeiroPneu = useRef<HTMLButtonElement | null>(null);
  const pararNoBox = useRef<HTMLButtonElement | null>(null);
  // A dica dos atalhos aparece na primeira corrida.
  const [dica, setDica] = useState(() => {
    try {
      return window.localStorage.getItem(CHAVE_DOS_ATALHOS) !== '1';
    } catch {
      return false;
    }
  });
  const fecharDica = useCallback(() => {
    setDica(false);
    try {
      window.localStorage.setItem(CHAVE_DOS_ATALHOS, '1');
    } catch {
      // Sem armazenamento: some só agora.
    }
  }, []);

  useEffect(() => {
    const ouvir = (evento: KeyboardEvent) => atalhos.current(evento);
    window.addEventListener('keydown', ouvir);
    return () => window.removeEventListener('keydown', ouvir);
  }, []);

  useEffect(() => {
    if (confirmandoBox) pararNoBox.current?.focus();
  }, [confirmandoBox]);

  const cores = useMemo(
    () => coresDosCarros(corrida.carros.map((carro) => carro.equipe)),
    [corrida],
  );
  const nome = useCallback(
    (indice?: number) => {
      const carro = corrida.carros[indice ?? -1];
      if (!carro) return '';
      if (indice === voce && fonte) return tc.voce;
      if (carro.dono) return `@${carro.dono}`;
      // Os pilotos de verdade pelo sobrenome; as corridas antigas, pela equipe.
      if (carro.piloto) return carro.piloto.nome.split(' ').at(-1) ?? carro.piloto.sigla;
      return carro.id.startsWith('oficial:')
        ? (equipePorId(carro.equipe)?.nome ?? carro.equipe)
        : carro.nome;
    },
    [corrida, voce, fonte, tc.voce],
  );

  const emFila = useCallback(<T,>(tarefa: () => Promise<T>) => {
    const vez = fila.current.then(tarefa, tarefa);
    fila.current = vez.catch(() => undefined);
    return vez;
  }, []);

  // Voltas refeitas (o boost na hora, o box confirmado): valem a partir da primeira.
  const aplicarRefeitas = useCallback((refeitas: readonly VoltaDaCorrida[]) => {
    const primeira = refeitas[0];
    if (!primeira) return;
    const novas = voltas.current.slice(0, primeira.volta);
    for (const volta of refeitas) novas[volta.volta] = volta;
    voltas.current = novas;
    setConhecidas(novas);
  }, []);

  useEffect(() => fonte?.ouvirRefeitas?.(aplicarRefeitas), [fonte, aplicarRefeitas]);

  const mudarVolta = useCallback(
    async (volta: number, mudanca: MudancaDaVoltaDTO['decisao']) => {
      if (!fonte) return null;
      try {
        const refeitas = await emFila(() => fonte.mudar(volta, mudanca));
        if (refeitas) aplicarRefeitas(refeitas);
        return refeitas;
      } catch (falha) {
        setErro(falha);
        return null;
      }
    },
    [fonte, emFila, aplicarRefeitas],
  );

  const pedirVolta = useCallback(async () => {
    if (!fonte || pedindo.current || voltas.current.length - 1 >= total) return;
    pedindo.current = true;
    const enviada = decisaoAtual.current;
    const proxima = voltas.current.length;
    if (enviada.box) setBoxAgendado({ volta: proxima - 1, composto: enviada.box });
    setDecisao((atual) => ({ ...atual, box: null, boost: false }));

    try {
      const resposta = await emFila(() => fonte.proximaVolta(enviada));
      const novas = voltas.current.slice(0, resposta.volta.volta);
      novas[resposta.volta.volta] = resposta.volta;
      voltas.current = novas;
      if (resposta.fim) setFim(resposta.fim);
      setErro(null);
      setConhecidas(voltas.current);
    } catch (falha) {
      // Volta a decisão que não foi, para tentar de novo.
      setDecisao((atual) => ({ ...atual, box: enviada.box, boost: enviada.boost }));
      setErro(falha);
    } finally {
      pedindo.current = false;
    }
  }, [fonte, total, emFila]);

  // O laço da tela: anda o relógio, pede voltas, desenha e, de vez em quando, atualiza as listas.
  useEffect(() => {
    let quadroAnimado = 0;
    let anterior = performance.now();
    let ultimaLista = 0;
    const ritmo = corrida.tempoDaVolta / SEGUNDOS_POR_VOLTA;

    const passo = (agora: number) => {
      const segundos = Math.min(0.25, (agora - anterior) / 1000);
      anterior = agora;
      const todas = voltas.current.length - 1 >= total;
      const limite = todas ? fimDoRelogio(voltas.current) : limiteDoRelogio(voltas.current);

      if (!pausado && !erro) {
        relogio.current = Math.min(limite, relogio.current + segundos * ritmo * velocidade);
      }

      if (!todas && !erro && limite - relogio.current < corrida.tempoDaVolta * 0.6) {
        void pedirVolta();
      }

      const posicoes = corrida.carros.map((_, indice) =>
        posicaoNoRelogio(voltas.current, indice, relogio.current, corrida.tempoDaVolta),
      );

      const parado =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const ordemAgora = ordemNaTela(posicoes);
      const destaques = new Set(voce === null ? rivais : [voce, ...rivais]);
      efeitos.current.atualizar(ordemAgora, posicoes, agora, destaques);
      const chegou = todas && relogio.current >= limite;
      if (chegou && !comemorou.current && !parado) {
        comemorou.current = true;
        efeitos.current.confete(voltas.current.at(-1)?.ordem[0] ?? ordemAgora[0] ?? 0, agora);
      }

      const elemento = canvas.current;
      const contexto = elemento?.getContext?.('2d') ?? null;
      if (elemento && contexto && pista) {
        const voltaDoCarro = (indice: number) =>
          voltas.current[Math.max(1, Math.floor(posicoes[indice]?.progresso ?? 0) + 1)];
        const carrosNoDesenho: CarroNoDesenho[] = corrida.carros.map((carro, indice) => ({
          cor: cores[indice] ?? '#fff',
          rotulo:
            indice === voce
              ? fonte
                ? tc.voce.toUpperCase()
                : nome(indice)
              : ehRival(indice)
                ? nome(indice)
                : null,
          destaque: indice === voce ? 'voce' : ehRival(indice) ? 'rival' : null,
          boost: Boolean(voltaDoCarro(indice)?.carros[indice]?.boost),
          lider: ordemAgora[0] === indice && Boolean(posicoes[indice]?.ativo),
          curto: carro.piloto?.sigla ?? nome(indice).replace('@', '').slice(0, 3).toUpperCase(),
        }));
        // A câmera vai atrás do seu carro, suave; sem seguir, mostra a pista inteira.
        const meuNaPista = voce !== null ? posicoes[voce] : undefined;
        const [alvoX, alvoY] =
          seguindo && meuNaPista?.ativo ? pista.pontoEm(meuNaPista.progresso) : [500, 500];
        const alvo = {
          x: alvoX,
          y: alvoY,
          zoom: seguindo && meuNaPista?.ativo ? ZOOM_DA_CAMERA : 1,
        };
        const atual = camera.current ?? alvo;
        const suave = parado ? 1 : 1 - Math.exp(-segundos * 3);
        camera.current = {
          x: atual.x + (alvo.x - atual.x) * suave,
          y: atual.y + (alvo.y - atual.y) * suave,
          zoom: atual.zoom + (alvo.zoom - atual.zoom) * suave,
        };
        const progressoDoLider = Math.max(...posicoes.map((posicao) => posicao.progresso));
        const lider = Math.floor(progressoDoLider) + 1;
        const voltaDoLider = voltas.current[Math.min(lider, voltas.current.length - 1)];
        desenharCorrida(
          contexto,
          elemento.width,
          elemento.height,
          pista,
          carrosNoDesenho,
          posicoes,
          Boolean(voltaDoLider?.chuva),
          {
            bandeira: lider > total ? undefined : voltaDoLider?.bandeira,
            trecho: voltaDoLider?.trecho,
            lider: progressoDoLider,
            safetyCar: faseDoSafetyCar(voltas.current, lider),
            agora,
            efeitos: efeitos.current,
            parado,
            camera: camera.current,
          },
        );
      }

      const acabou = todas && relogio.current >= limite;
      if (agora - ultimaLista > 200 || acabou) {
        ultimaLista = agora;
        const ordem = acabou ? (voltas.current.at(-1)?.ordem ?? []) : ordemNaTela(posicoes);
        setQuadro({
          posicoes,
          ordem,
          voltaDoLider: Math.min(
            total,
            Math.max(0, Math.floor(posicoes[ordem[0] ?? 0]?.progresso ?? 0) + 1),
          ),
          esperando: !todas && limite - relogio.current < 0.01 && !pausado,
        });
      }
      if (acabou) setTerminou(true);

      quadroAnimado = requestAnimationFrame(passo);
    };

    quadroAnimado = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadroAnimado);
  }, [
    corrida,
    cores,
    pista,
    total,
    pausado,
    erro,
    velocidade,
    pedirVolta,
    voce,
    ehRival,
    rivais,
    nome,
    fonte,
    tc.voce,
    seguindo,
  ]);

  // O canvas acompanha o tamanho da caixa (e a densidade da tela).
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

  // O aviso do boost some sozinho.
  useEffect(() => {
    if (!aviso) return;
    const tempo = window.setTimeout(() => setAviso(null), 6000);
    return () => window.clearTimeout(tempo);
  }, [aviso]);

  // Na chegada, o resultado: a última volta só fecha quando acaba na tela.
  useEffect(() => {
    if (!terminou || !fonte || fim || fechado) return;
    let ativo = true;
    void emFila(() => fonte.fechar())
      .then((resultado) => {
        if (!ativo) return;
        if (resultado) setFim(resultado);
        setFechado(true);
      })
      .catch((falha: unknown) => {
        if (ativo) setErro(falha);
      });
    return () => {
      ativo = false;
    };
  }, [terminou, fonte, fim, fechado, emFila]);

  useEffect(() => {
    if (terminou && !avisado.current && (fim || !fonte || fechado)) {
      avisado.current = true;
      const chegada = voltas.current.at(-1)?.carros[voce ?? -1];
      aoTerminar?.(fim, chegada?.tempo === null);
    }
  }, [terminou, fim, fonte, fechado, aoTerminar, voce]);

  async function pularParaOFim() {
    if (!fonte) {
      relogio.current = fimDoRelogio(voltas.current);
      efeitos.current.limpar();
      return;
    }
    setPulando(true);
    try {
      const resposta = await fonte.terminar();
      voltas.current = [...voltas.current, ...resposta.voltas];
      relogio.current = fimDoRelogio(voltas.current);
      efeitos.current.limpar();
      if (resposta.fim) setFim(resposta.fim);
      setErro(null);
      setConhecidas(voltas.current);
    } catch (falha) {
      setErro(falha);
    } finally {
      setPulando(false);
    }
  }

  function assistirDeNovo() {
    relogio.current = 0;
    efeitos.current.limpar();
    comemorou.current = false;
    setTerminou(false);
    setPausado(false);
  }

  const ultima = conhecidas.at(-1);
  const lider = quadro.ordem[0] ?? 0;
  const meu = voce !== null ? ultima?.carros[voce] : undefined;
  const pneu = voce !== null ? pneuNaTela(conhecidas, voce, quadro.posicoes[voce]) : null;
  const minhaPosicao = voce !== null ? quadro.ordem.indexOf(voce) + 1 : 0;
  const distancia = voce !== null ? distanciaAteAFrente(conhecidas, voce) : null;
  const cargas = meu?.boosts ?? CARGAS_DE_BOOST;
  const ativoNaPista = Boolean(meu && meu.tempo !== null);
  // A volta em que o seu carro está na tela: o boost vale nela, na hora.
  const andadas = conhecidas.length - 1;
  const voltaDoMeu =
    voce !== null
      ? Math.min(total, Math.max(1, Math.floor(quadro.posicoes[voce]?.progresso ?? 0) + 1))
      : 1;
  const boostNaVolta = Boolean(conhecidas[voltaDoMeu]?.carros[voce ?? -1]?.boost);
  const boostPendente = voltaDoMeu > andadas && decisao.boost;
  const boostLigado = boostNaVolta || boostPendente;
  const antes = voce !== null ? conhecidas[voltaDoMeu - 1]?.carros[voce] : undefined;
  const distanciaNaVolta =
    voce !== null ? distanciaAteAFrente(conhecidas.slice(0, voltaDoMeu), voce) : null;
  const podeBoost = Boolean(
    fonte &&
    antes &&
    antes.tempo !== null &&
    antes.boosts > 0 &&
    antes.bateria >= GASTO_DO_BOOST &&
    distanciaNaVolta !== null &&
    distanciaNaVolta <= JANELA_DO_BOOST &&
    voltaDoMeu >= Math.max(1, andadas - 1),
  );
  // A carga do boost na tela: enche aos poucos, junto com a volta do seu carro.
  const recargaAntes = antes?.recargaDoBoost;
  const recargaDepois = conhecidas[voltaDoMeu]?.carros[voce ?? -1]?.recargaDoBoost;
  const fracao = voce !== null ? (quadro.posicoes[voce]?.progresso ?? 0) % 1 : 0;
  const cargaNaTela =
    recargaAntes === undefined
      ? null
      : boostNaVolta
        ? (recargaDepois ?? 0)
        : recargaAntes + ((recargaDepois ?? recargaAntes) - recargaAntes) * fracao;
  const voltasParaRecarregar =
    recargaAntes === undefined || recargaAntes >= 100
      ? 0
      : Math.max(1, Math.round(((100 - recargaAntes) / 100) * VOLTAS_PARA_RECARREGAR_O_BOOST));
  const jogando = Boolean(fonte) && !terminou && ativoNaPista && voltaDoMeu <= total;
  const ultimaVolta = voltaDoMeu >= total;
  const boxMarcadoNaTela = boxAgendado && boxAgendado.volta >= voltaDoMeu ? boxAgendado : null;

  async function usarBoost() {
    setAviso(null);
    const volta = voltaDoMeu;
    if (volta > voltas.current.length - 1) {
      setDecisao((atual) => ({ ...atual, boost: true }));
      return;
    }
    const refeitas = await mudarVolta(volta, { boost: true });
    if (refeitas && voce !== null && !refeitas[0]?.carros[voce]?.boost) setAviso(t.boostNaoPegou);
  }

  async function confirmarBox(composto: Composto) {
    setConfirmandoBox(null);
    const volta = voltaDoMeu;
    const alvo = volta + 1;
    setBoxAgendado({ volta, composto });
    if (alvo <= voltas.current.length - 1) await mudarVolta(alvo, { box: composto });
    else setDecisao((atual) => ({ ...atual, box: composto }));
  }

  async function cancelarBox() {
    const marcado = boxAgendado;
    setBoxAgendado(null);
    setDecisao((atual) => ({ ...atual, box: null }));
    if (!marcado) return;
    const alvo = marcado.volta + 1;
    if (alvo <= voltas.current.length - 1) await mudarVolta(alvo, { box: null });
  }

  async function mudarMotor(modo: DecisaoDaVolta['motor']) {
    setDecisao((atual) => ({ ...atual, motor: modo }));
    const entregues = voltas.current.length - 1;
    for (let volta = Math.max(voltaDoMeu + 1, entregues - 1); volta <= entregues; volta += 1) {
      await mudarVolta(volta, { motor: modo });
    }
  }

  const final = conhecidas.at(-1);
  const construtores =
    terminou && final
      ? construtoresDaCorrida(
          corrida.carros,
          final.ordem,
          new Set(final.carros.flatMap((carro, indice) => (carro.tempo === null ? [indice] : []))),
        )
      : [];
  const voltaNaTela = conhecidas[Math.min(quadro.voltaDoLider, conhecidas.length - 1)];
  const chovendo = Boolean(voltaNaTela?.chuva);
  const climaNaTela = voltaNaTela?.clima === 'forte' ? t.chuvaForte : t.chuva;

  // A bandeira da volta do líder: some na verde, menos na relargada; quadriculada no fim.
  const relargou = Boolean(voltaNaTela?.eventos.some((evento) => evento.tipo === 'relargada'));
  const bandeiraNaTela: BandeiraNaTela | null = terminou
    ? 'quadriculada'
    : voltaNaTela?.bandeira && voltaNaTela.bandeira !== 'verde'
      ? voltaNaTela.bandeira
      : relargou
        ? 'verde'
        : null;
  const termoDaBandeira = bandeiraNaTela
    ? termosNoIdioma().find((termo) => termo.id === BANDEIRA_NA_TELA[bandeiraNaTela].termo)
    : undefined;

  // O que vale na próxima volta (a da sua decisão).
  const eventosDaUltima = ultima?.eventos ?? [];
  const tem = (tipo: string) => eventosDaUltima.some((evento) => evento.tipo === tipo);
  const proximaNeutra: 'sc' | 'vsc' | null = tem('safety-car')
    ? 'sc'
    : tem('vsc')
      ? 'vsc'
      : (ultima?.bandeira === 'sc' || ultima?.bandeira === 'vsc') &&
          !tem('safety-car-sai') &&
          !tem('vsc-fim')
        ? ultima.bandeira
        : null;
  const momento: FatoresDeRisco['momento'] =
    conhecidas.length === 1 || ultima?.bandeira === 'vermelha'
      ? 'largada'
      : proximaNeutra
        ? 'neutralizada'
        : tem('safety-car-sai') || tem('vsc-fim')
          ? 'relargada'
          : 'normal';
  const nivel =
    meu && meu.tempo !== null
      ? nivelDeRisco(
          multiplicadorDeRisco({
            consistencia: 50,
            clima: ultima?.clima ?? 'seco',
            composto: meu.composto,
            desgaste: meu.desgaste,
            distancia,
            perto: (ultima?.carros ?? []).filter(
              (carro, indice) =>
                indice !== voce &&
                carro.tempo !== null &&
                Math.abs(carro.tempo - (meu.tempo ?? 0)) < 1,
            ).length,
            motor: decisao.motor,
            boost: boostLigado,
            momento,
            tracao: 50,
            dano: Boolean(meu.dano),
          }),
        )
      : null;
  const avisos: { bandeira: IdDaBandeira; texto: string }[] = [];
  if (meu?.dano) avisos.push({ bandeira: 'preta-laranja', texto: t.dano });
  if (eventosDaUltima.some((evento) => evento.tipo === 'bandeira-azul' && evento.carro === voce)) {
    avisos.push({ bandeira: 'azul', texto: t.azul });
  }
  if (ultima?.bandeira === 'vermelha') avisos.push({ bandeira: 'vermelha', texto: t.vermelha });
  else if (proximaNeutra) {
    avisos.push({
      bandeira: proximaNeutra,
      texto: t.boxBarato(Math.round(FATOR_DO_BOX_NEUTRALIZADO[proximaNeutra] * 100)),
    });
  }

  const mensagensNoRadio = mensagensDoRadio(
    conhecidas,
    quadro.voltaDoLider,
    fonte ? voce : null,
    nome,
    textosDoRadio,
    terminou,
  );
  const todosOsMomentos = conhecidas
    .slice(0, quadro.voltaDoLider + 1)
    .flatMap((volta) => volta.eventos)
    .filter((evento) => terminou || evento.tipo !== 'volta-mais-rapida')
    .reverse();
  const podePausar = !sincronizada && !terminou;

  // Os atalhos do teclado: B boost, P box, 1 2 3 motor, Z câmera, Espaço e Esc pausam.
  useEffect(() => {
    atalhos.current = (evento: KeyboardEvent) => {
      const alvo = evento.target as HTMLElement | null;
      if (
        evento.ctrlKey ||
        evento.metaKey ||
        evento.altKey ||
        (alvo && ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName))
      ) {
        return;
      }
      const tecla = evento.key.toLowerCase();
      if (tecla === 'escape' && confirmandoBox) {
        setConfirmandoBox(null);
        return;
      }
      if ((tecla === ' ' || tecla === 'escape') && podePausar) {
        // Espaço num botão aperta o botão; fora dele, pausa.
        if (tecla === ' ' && alvo?.tagName === 'BUTTON') return;
        evento.preventDefault();
        setPausado((valor) => !valor);
        return;
      }
      if (tecla === 'z' && voce !== null) {
        setSeguindo((valor) => !valor);
        return;
      }
      if (!jogando) return;
      if (tecla === 'b' && podeBoost && !boostLigado) {
        void usarBoost();
      } else if (tecla === 'p' && !ultimaVolta && !confirmandoBox) {
        primeiroPneu.current?.focus();
      } else if (['1', '2', '3'].includes(tecla)) {
        const modo = MODOS_DO_MOTOR[Number(tecla) - 1];
        if (modo) void mudarMotor(modo);
      }
    };
  });

  const posicoes = (
    <ol className={st.linhasDaTorre} aria-label={t.posicoes}>
      {quadro.ordem.map((indice, posicao) => {
        const estado = pneuNaTela(conhecidas, indice, quadro.posicoes[indice]);
        const diferenca =
          posicao === 0
            ? null
            : diferencaParaOLider(
                conhecidas,
                quadro.posicoes,
                indice,
                lider,
                corrida.tempoDaVolta,
                total,
              );
        const naTela = quadro.posicoes[indice];
        return (
          <li key={indice} className={st.itemDaTorre}>
            <div
              className={`${st.linhaDaTorre} ${
                indice === voce ? st.linhaSua : ehRival(indice) ? st.linhaRival : ''
              } ${naTela && !naTela.ativo ? st.linhaFora : ''}`}
            >
              <span className={st.posicaoNaTorre}>{posicao + 1}</span>
              <span
                className={st.corNaTorre}
                style={{ background: cores[indice] }}
                aria-hidden="true"
              />
              <span
                className={st.nomeNaTorre}
                title={
                  corrida.carros[indice]?.piloto
                    ? `${corrida.carros[indice]?.piloto?.nome} · ${equipePorId(corrida.carros[indice]?.equipe ?? null)?.nome ?? ''}`
                    : undefined
                }
              >
                {corrida.carros[indice]?.piloto && (
                  <span className={styles.numeroDoPiloto}>
                    {corrida.carros[indice]?.piloto?.numero}
                  </span>
                )}
                {nome(indice)}
              </span>
              {estado && (
                <span
                  className={styles.bolinhaDoPneu}
                  style={{ borderColor: COR_DO_PNEU[estado.composto] }}
                  title={tc.pneus[estado.composto].nome}
                />
              )}
              <span className={st.tempoNaTorre}>
                {naTela && !naTela.ativo
                  ? t.fora
                  : naTela?.noBox
                    ? t.box2
                    : posicao === 0
                      ? t.lider
                      : diferenca === null
                        ? ''
                        : `+${diferenca.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );

  return (
    <div className={`${st.corrida} ${fonte ? '' : st.corridaDoReplay}`}>
      <header className={st.barra}>
        {(aoSair || sincronizada) && !terminou && (
          <button
            type="button"
            className={st.botaoDaBarra}
            title={t.pilotoAutomatico}
            onClick={sincronizada ? sincronizada.aoSair : aoSair}
          >
            ← {sincronizada ? t.sairDaSala : t.sair}
          </button>
        )}
        {aoSair && terminou && !sincronizada && (
          <button type="button" className={st.botaoDaBarra} onClick={aoSair}>
            ← {t.voltar}
          </button>
        )}
        {titulo && <p className={st.tituloDaBarra}>{titulo}</p>}
        <p className={st.voltaNaBarra} aria-live="off">
          {quadro.voltaDoLider === 0 ? (
            tc.largada.toUpperCase()
          ) : (
            <>
              {t.voltaCurta} <strong>{Math.min(quadro.voltaDoLider, total)}</strong>/{total}
            </>
          )}
        </p>
        {bandeiraNaTela && (
          <div className={`${styles.bandeiraDaProva} ${st.bandeiraNaBarra}`}>
            <button
              type="button"
              className={styles.chipDaBandeira}
              aria-expanded={explicando}
              title={t.oQueE}
              onClick={() => setExplicando((valor) => !valor)}
            >
              <BandeiraDaPista id={BANDEIRA_NA_TELA[bandeiraNaTela].desenho} largura={24} />
              {t.bandeiras[bandeiraNaTela]}
            </button>
            {explicando && termoDaBandeira && (
              <div className={styles.balaoDaBandeira}>
                <strong>{termoDaBandeira.nome}</strong>
                <p>{termoDaBandeira.definicao}</p>
                <a href={`/glossario#${termoDaBandeira.id}`} target="_blank" rel="noopener">
                  {t.noGlossario} →
                </a>
              </div>
            )}
          </div>
        )}
        {chovendo && <span className={st.chipDaChuva}>{climaNaTela}</span>}
        <p className="apenas-leitor" aria-live="polite">
          {bandeiraNaTela ? t.bandeiraAtual(t.bandeiras[bandeiraNaTela]) : ''}
        </p>
        {fonte && voce !== null && meu && (
          <p className={st.posicaoNaBarra}>
            {meu.tempo === null ? (
              t.fora
            ) : (
              <>
                P<strong>{minhaPosicao}</strong>/{corrida.carros.length}
              </>
            )}
          </p>
        )}
        <div className={st.controlesDaBarra}>
          {!sincronizada && (
            <div className={st.velocidades} role="group" aria-label={t.velocidade}>
              {VELOCIDADES.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={velocidade === item}
                  className={velocidade === item ? st.velocidadeAtiva : st.velocidade}
                  onClick={() => setVelocidade(item)}
                >
                  {item}×
                </button>
              ))}
            </div>
          )}
          {podePausar && (
            <button
              type="button"
              className={st.botaoDaBarra}
              aria-pressed={pausado}
              onClick={() => setPausado((valor) => !valor)}
            >
              {pausado ? t.continuar : t.pausar} <kbd>Esc</kbd>
            </button>
          )}
          {podePausar && (
            <button
              type="button"
              className={st.botaoDaBarra}
              disabled={pulando}
              onClick={() => void pularParaOFim()}
            >
              {pulando ? t.pulando : t.pular}
            </button>
          )}
          {terminou && !fonte && (
            <button type="button" className={st.botaoDaBarra} onClick={assistirDeNovo}>
              {t.deNovo}
            </button>
          )}
        </div>
      </header>

      <Radio mensagens={mensagensNoRadio} />

      <div ref={caixa} className={st.mapa}>
        <canvas ref={canvas} className={st.canvas} role="img" aria-label={t.mapa(nomeDaPista)} />
        <p className="apenas-leitor">{t.descricaoDoMapa(minhaPosicao, corrida.carros.length)}</p>
        {voce !== null && (
          <button
            type="button"
            className={st.botaoDaCamera}
            aria-pressed={!seguindo}
            onClick={() => setSeguindo((valor) => !valor)}
          >
            {seguindo ? t.pistaInteira : t.seguir} <kbd>Z</kbd>
          </button>
        )}
        {pausado && !terminou && (
          <p className={st.pausado} role="status">
            {t.pausado}
          </p>
        )}
        {quadro.esperando && !erro && (
          <p className={st.esperando} role="status">
            {sincronizada ? t.esperandoSala : t.esperando}
          </p>
        )}
        {sincronizada && !terminou && <p className={st.juntos}>{t.juntos}</p>}
        {dica && fonte && !terminou && (
          <div className={st.dicaDosAtalhos} role="note">
            <p>{t.atalhos}</p>
            <button type="button" className={styles.botaoLink} onClick={fecharDica}>
              {t.entendi}
            </button>
          </div>
        )}
        {erro !== null && (
          <p className={st.erro} role="alert">
            {mensagem(erro)}{' '}
            <button type="button" className={st.botaoDaBarra} onClick={() => setErro(null)}>
              {t.tentar}
            </button>
          </p>
        )}
        {resultado && terminou && <div className={st.resultadoNaTela}>{resultado}</div>}
      </div>

      <aside className={st.torre} aria-label={t.posicoes}>
        <h2 className={st.tituloDaTorre}>{t.posicoes}</h2>
        {posicoes}
        {terminou && construtores.length > 0 && (
          <>
            <h2 className={st.tituloDaTorre}>{t.construtores}</h2>
            <ol className={st.linhasDaTorre} aria-label={t.construtores}>
              {construtores.map((linha, posicao) => (
                <li key={linha.chave} className={st.itemDaTorre}>
                  <div
                    className={`${st.linhaDaTorre} ${
                      linha.carros.includes(voce ?? -1)
                        ? st.linhaSua
                        : linha.carros.some(ehRival)
                          ? st.linhaRival
                          : ''
                    }`}
                  >
                    <span className={st.posicaoNaTorre}>{posicao + 1}</span>
                    <span
                      className={st.corNaTorre}
                      style={{ background: cores[linha.carros[0] ?? 0] }}
                      aria-hidden="true"
                    />
                    <span className={st.nomeNaTorre}>
                      {linha.chave.startsWith('equipe:')
                        ? (equipePorId(linha.equipe)?.nome ?? linha.equipe)
                        : nome(linha.carros[0])}
                    </span>
                    <span className={st.tempoNaTorre}>{t.pontos(linha.pontos)}</span>
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}
      </aside>

      {jogando && meu && pneu ? (
        <section className={st.dock} aria-label={t.seuCarro}>
          <div className={st.cartaoDoDock}>
            <span className={st.rotulo}>{t.pneu}</span>
            <span className={st.valorDoDock}>
              <span
                className={styles.bolinhaDoPneu}
                style={{ borderColor: COR_DO_PNEU[pneu.composto] }}
                aria-hidden="true"
              />
              {tc.pneus[pneu.composto].nome}
            </span>
            <span className={st.barraDoDock}>
              <span
                style={{
                  width: `${Math.min(100, pneu.desgaste)}%`,
                  background:
                    pneu.desgaste > 75 ? 'var(--cor-corrida)' : COR_DO_PNEU[pneu.composto],
                }}
              />
            </span>
            <span className={st.detalheDoDock}>{t.desgaste(Math.min(100, pneu.desgaste))}</span>
          </div>

          <div className={st.cartaoDoDock}>
            <span className={st.rotulo}>{t.bateria}</span>
            <span className={st.valorDoDock}>{meu.bateria}%</span>
            <span className={st.barraDoDock}>
              <span
                style={{
                  width: `${meu.bateria}%`,
                  background: meu.bateria < 20 ? 'var(--cor-corrida)' : 'var(--cor-sucesso)',
                }}
              />
            </span>
            {avisos.length > 0 && (
              <ul className={st.avisosDoDock}>
                {avisos.map((item) => (
                  <li key={item.bandeira}>
                    <BandeiraDaPista id={item.bandeira} largura={20} />
                    {item.texto}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <fieldset className={st.cartaoDoDock}>
            <legend className={st.rotulo}>
              {t.motor} <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>
            </legend>
            <div className={st.segmentado}>
              {MODOS_DO_MOTOR.map((modo) => (
                <button
                  key={modo}
                  type="button"
                  aria-pressed={decisao.motor === modo}
                  className={decisao.motor === modo ? st.segmentoAtivo : st.segmento}
                  onClick={() => void mudarMotor(modo)}
                >
                  {tc.motor[modo].nome}
                </button>
              ))}
            </div>
            {nivel && (
              <p className={st.detalheDoDock} title={t.riscoDica}>
                <span
                  className={styles.bolinhaDoRisco}
                  style={{ background: COR_DO_RISCO[nivel] }}
                  aria-hidden="true"
                />
                {t.risco}: <strong>{t.riscos[nivel]}</strong>
              </p>
            )}
          </fieldset>

          <fieldset className={st.cartaoDoDock}>
            <legend className={st.rotulo}>
              {t.box} <kbd>P</kbd>
            </legend>
            {ultimaVolta ? (
              <p className={st.detalheDoDock}>{t.semBox}</p>
            ) : confirmandoBox ? (
              <div className={st.confirmacao} role="alertdialog" aria-label={t.box}>
                <p>
                  <span
                    className={styles.bolinhaDoPneu}
                    style={{ borderColor: COR_DO_PNEU[confirmandoBox] }}
                    aria-hidden="true"
                  />
                  {t.confirmarBox(voltaDoMeu, tc.composto[confirmandoBox])}
                </p>
                <div className={st.botoesDaConfirmacao}>
                  <button
                    ref={pararNoBox}
                    type="button"
                    className={st.segmentoAtivo}
                    onClick={() => void confirmarBox(confirmandoBox)}
                  >
                    {t.pararNoBox}
                  </button>
                  <button
                    type="button"
                    className={st.segmento}
                    onClick={() => setConfirmandoBox(null)}
                  >
                    {t.naoParar}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className={st.pneusDoBox}>
                  {COMPOSTOS_DA_CORRIDA.map((composto, indice) => (
                    <button
                      key={composto}
                      ref={indice === 0 ? primeiroPneu : undefined}
                      type="button"
                      aria-pressed={boxMarcadoNaTela?.composto === composto}
                      aria-label={t.boxPara(tc.composto[composto])}
                      title={t.boxPara(tc.composto[composto])}
                      className={
                        boxMarcadoNaTela?.composto === composto ? st.pneuDoBoxAtivo : st.pneuDoBox
                      }
                      style={{ borderColor: COR_DO_PNEU[composto] }}
                      onClick={() => setConfirmandoBox(composto)}
                    >
                      {t.letraDoPneu[composto]}
                    </button>
                  ))}
                </div>
                {boxMarcadoNaTela ? (
                  <p className={st.detalheDoDock}>
                    {t.boxMarcado(boxMarcadoNaTela.volta, tc.composto[boxMarcadoNaTela.composto])}{' '}
                    <button
                      type="button"
                      className={styles.botaoLink}
                      onClick={() => void cancelarBox()}
                    >
                      {t.cancelarBox}
                    </button>
                  </p>
                ) : (
                  <p className={st.detalheDoDock}>{t.boxDica}</p>
                )}
              </>
            )}
          </fieldset>

          <div className={st.cartaoDoBoost}>
            <span className={st.rotulo}>
              {t.boost} ·{' '}
              {cargaNaTela === null
                ? `${cargas}/${CARGAS_DE_BOOST}`
                : cargaNaTela >= 100
                  ? t.boostPronto
                  : `${Math.round(cargaNaTela)}%`}
            </span>
            {cargaNaTela !== null && (
              <span className={st.barraDoDock}>
                <span
                  className={st.cargaDoBoost}
                  style={{ width: `${Math.min(100, cargaNaTela)}%` }}
                />
              </span>
            )}
            <button
              type="button"
              aria-pressed={boostLigado}
              className={boostLigado ? st.botaoDoBoostLigado : st.botaoDoBoost}
              disabled={boostLigado || !podeBoost}
              onClick={() => void usarBoost()}
            >
              {boostLigado ? t.boostAgora : t.usarBoost} <kbd>B</kbd>
            </button>
            <p className={st.detalheDoDock} role="status">
              {aviso ??
                (!podeBoost && !boostLigado
                  ? voltasParaRecarregar > 0
                    ? t.recarregando(voltasParaRecarregar)
                    : cargas === 0
                      ? t.boostAcabou
                      : t.boostLonge
                  : '')}
            </p>
          </div>
        </section>
      ) : (
        <section className={st.dockDosMomentos} aria-label={t.momentos}>
          <h2 className={st.tituloDaTorre}>{t.momentos}</h2>
          <ol className={st.momentos}>
            {todosOsMomentos.map((evento, indice) => (
              <li key={`${evento.volta}-${evento.tipo}-${indice}`}>
                <span className={st.voltaDoMomento}>
                  {evento.volta === 0 ? tc.largada : `V${evento.volta}`}
                </span>
                {tc.evento(evento, nome)}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
