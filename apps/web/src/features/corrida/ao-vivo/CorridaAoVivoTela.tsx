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
  type EventoAoVivo,
  type FimDaCorridaDTO,
  type MudancaDaVoltaDTO,
  JANELA_DO_BOOST,
  semEletrico,
  sobraDeCombustivel,
  circuitoDaProva,
  MODOS_DO_MOTOR,
  multiplicadorDeRisco,
  OVERTAKE_MODE,
  velocidadeMedia,
  nivelDeRisco,
  VOLTA_DO_DRS,
  type VoltaDaCorrida,
  tempoDoConserto,
} from '@drs/contracts';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useLocale, useTextos } from '../../../shared/i18n/idioma';
import type { IdDaBandeira } from '../../../shared/lib/bandeirasDaPista';
import { BandeiraDaPista } from '../../../shared/ui/BandeiraDaPista';
import { useMensagemDaConta } from '../../conta/mensagens';
import { termosNoIdioma } from '../../glossario/noIdioma';
import { equipePorId } from '../../montagem/catalogo';
import { KMH_DA_ASA_ABERTA, pecasVisiveis } from './pecasVisiveis';
import { coresDosCarros } from '../cores';
import { escolhaDeQualidade } from '../../garagem/nivel-do-3d';
import { mundoDa, pistaDoCircuito, pistaEmEscalaReal, velocidadeDeVerdade } from '../pista';
import { boxDaEquipe, consertoDaParada, equipesNaOrdem } from './box';
import { cenarioDaPista, horaDaPista } from './cenario';
import {
  corridaNoPit,
  dentroDoPit,
  noPlano,
  paradasDaCorrida,
  type ParadaNoPit,
  pontoNoPit,
} from './pit-lane';
import { JanelaDeSair, type PedidoDeSaida } from './JanelaDeSair';
import botao from '../../../shared/ui/botao.module.css';
import {
  ANTES_DO_PIT_POP,
  CenaDoPitPop,
  COR_DO_COMPOSTO,
  DEPOIS_DO_PIT_POP,
  FIM_DO_TEMPO_REAL,
} from './pitPop';
import {
  type EscolhaDaParada,
  escolhaDaParada,
  escolherParada,
  fotoDoCarro,
  fotosDoSolDoCarro,
  TEXTOS_DO_PIT_POP,
} from './pitPopNaTela';
import { aproximacaoDaProva, veiculoDaCorrida } from './veiculo2d';
import { desenharMiniMapa } from './miniMapa';
import { COR_DO_PNEU, objetivoNoTexto, TEXTOS_DA_CORRIDA, tempoDaVolta } from '../textos';
import styles from '../Corrida.module.css';
import {
  type CameraDaCorrida,
  type CarroNoDesenho,
  type CarroNoPit,
  desenharCorrida,
  ondeOCarroAparece,
  vistaDaCamera,
} from './desenhar';
import { atacanteNa, drsLiberadoNa, janelaDoDrs, temDueloDeDrs } from './duelo';
import { EfeitosDaCorrida } from './efeitos';
import { type Estouro, estouroDaVolta, tocarPlim } from './estouros';
import { NOMES_DAS_CONQUISTAS } from '../textosDasRecompensas';
import type { FonteDaCorrida } from './fonte';
import { type ParadaPlanejada, paradaDoPlano, pneuDoPlano, proximaDoPlano } from './plano';
import { type QuadroDaCorrida, quadroDaCorrida } from './quadro';
import { Radio } from './Radio';
import { useTextosDoRadio } from './textosDoRadio';
import { mensagensDoRadio } from './radio';
import { type Trecho, trechoDoAcontecimento } from '../primeira-pessoa/diretor';
import { type Acontecimento, acontecimentosAte, bandeiraEm } from './acontecimentos';
import { fimDeProva } from './causa';
import { ControlesDoReplay } from './ControlesDoReplay';
import { LeitorDoReplay, type OrigemDoReplay } from './leitorDoReplay';
import { desenharMarca, type MarcaDeAcidente, marcasAte } from './marcas';
import { momentosAte } from './momentos';
import { MomentosDaCorrida } from './MomentosDaCorrida';
import sm from './Momentos.module.css';
import { TEXTOS_DOS_MOMENTOS } from './textosDosMomentos';
import { useFimDeProva } from './useFimDeProva';
import { type CarroParaSeguir, VoceBateu } from './VoceBateu';
import { ChegadaNaPista } from './chegada';
import { saldoDePosicoes } from './melhoresMomentos';
import { PodioDaCorrida } from './PodioDaCorrida';
import { PreCorrida } from './PreCorrida';
import st from './TelaDaCorrida.module.css';
import { PainelDoCarro } from './PainelDoCarro';
import { useDeslizarLinhas } from '../../../shared/lib/useDeslizarLinhas';
import { movimentoReduzido } from '../../../shared/lib/movimento';
import {
  bandeiraSemOvertake,
  distanciaNaLinha,
  overtakeNoRelogio,
  segundosNaVolta,
  temOvertakeNaHora,
  usouNaVolta,
} from './overtake';
import {
  ARRANQUE,
  diferencaParaOLider,
  distanciaAteAFrente,
  fimDoRelogio,
  limiteDoRelogio,
  ordemNaTela,
  type PosicaoNaTela,
  posicaoNoRelogio,
  pneuNaTela,
  ritmoDaTela,
} from './relogio';
import { useApelido } from '../../conta/api';
import { abrirPonte, ehTeclaDo3D } from '../primeira-pessoa/ponte';
import { CamerasDaTela } from './CamerasDaTela';
import { abrirSimulacao, posicaoSimulada } from '../simulacao/cliente/na-tela';
import type { SimulacaoDaTela } from '../simulacao/cliente/simulacao-da-tela';
import { nivelDo3d } from '../../garagem/nivel-do-3d';
import { nivelDaCorrida } from '../primeira-pessoa/nivel-da-corrida';
import {
  centroQueSegue,
  escalaDoZoom,
  novaCameraQueSegue,
  passoDoZoom,
  zoomPelaVelocidade,
} from './cameraCalma';
import {
  PASSO_DO_ZOOM,
  aplicarZoom,
  novaCameraLivre,
  useCameraLivre,
  zoomPreso,
} from './cameraLivre';
import { pontoNaLinhaIdeal } from './linhaIdeal';

/** Na velocidade 1× a volta dura o tempo dela na pista (o tempo real); 2×, 4× e 8× aceleram. */
const VELOCIDADES = [1, 2, 4, 8] as const;
const CHAVE_DOS_ATALHOS = 'drs:atalhos-vistos';
/** Comprimento de uma pista média (km): nela a câmera fica no zoom padrão. */
const COMPRIMENTO_MEDIO = 5.3;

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

type LadoDoDuelo = 'dentro' | 'fora';

/** Quanto a faixa de um momento fica na tela, e quanto o cartão "Você bateu" espera (s de tela). */
const TEMPO_DA_FAIXA = 5;
const ATE_O_CARTAO = 2.5;

/** Os momentos que ganham a faixa grande no meio da tela, do mais forte ao mais fraco. */
const FAIXAS: readonly EventoAoVivo['tipo'][] = [
  'bandeira-vermelha',
  'safety-car',
  'vsc',
  'batida',
  'furo',
  'quebra',
  'toque',
  'safety-car-sai',
  'vsc-fim',
  'relargada',
  'pista-seca',
  'chuva-para',
  'chuva-vem',
  'drs-habilitado',
  'drs-desabilitado',
];

/** A cor da faixa de cada momento. */
const COR_DA_FAIXA: Partial<Record<EventoAoVivo['tipo'], string>> = {
  'bandeira-vermelha': '#e10600',
  'safety-car': '#f5c400',
  vsc: '#f5c400',
  'safety-car-sai': '#f5c400',
  'vsc-fim': '#f5c400',
  relargada: '#00a650',
  'pista-seca': '#ffd60a',
  'chuva-para': '#5ab8ff',
  'chuva-vem': '#5ab8ff',
  'drs-habilitado': '#00d278',
  'drs-desabilitado': '#8a8a93',
};

const COR_DO_RISCO = { baixo: 'var(--cor-sucesso)', medio: '#f5c400', alto: 'var(--cor-corrida)' };

const TEXTOS = {
  pt: {
    sair: 'Sair',
    mapaRotulo: 'Mapa',
    cameras: 'Câmeras',
    carroAnterior: 'Carro anterior',
    proximoCarro: 'Próximo carro',
    toqueNoPiloto: 'Toque num piloto para acompanhar',
    voltar: 'Voltar às configurações',
    voltaCurta: 'VOLTA',
    naVolta: (volta: number) => `V${volta}`,
    descricaoDoMapa: (posicao: number, total: number) =>
      posicao > 0
        ? `Você está em ${posicao}º de ${total}. As posições estão na lista ao lado.`
        : 'As posições estão na lista ao lado.',
    pausado: 'Pausado',
    bandeirada: 'Bandeirada',
    chegouEm: (posicao: number, total: number) => `P${posicao} de ${total}`,
    atalhos:
      'Atalhos: Espaço abre o DRS quando ele acende · P box · 1 2 3 motor · Z câmera · T linha ideal · G grid · Esc pausa.',
    drs: 'DRS',
    espaco: 'Espaço',
    drsAntesDaVolta: (volta: number) => `O DRS libera na volta ${volta}.`,
    drsDesabilitado: 'DRS desabilitado agora (bandeira, chuva ou relargada).',
    drsLonge: 'Fique a menos de 1 s do carro da frente na detecção para liberar.',
    drsPronto: 'DRS aceso! Aperte o botão (ou Espaço) na reta: no começo da zona verde é perfeito.',
    drsAgora: 'AGORA!',
    drsResultado: (qualidade: number) =>
      qualidade >= 0.95
        ? `Perfeito! Asa aberta com ${Math.round(qualidade * 100)}%.`
        : qualidade >= 0.6
          ? `Boa! Asa aberta com ${Math.round(qualidade * 100)}%.`
          : `Tarde: só ${Math.round(qualidade * 100)}% do DRS.`,
    defenda: (quem: string) => `${quem} vem com DRS atrás de você. A equipe defende.`,
    velocidadeKmh: 'km/h',
    voltaAtual: 'Volta atual',
    ultimaVoltaTempo: 'Última',
    paradas: (n: number) => `${n} ${n === 1 ? 'parada' : 'paradas'}`,
    clipping: 'Sem bateria: o motor elétrico corta nas retas (−0,8 s).',
    plano: (volta: number, composto: string) =>
      `Plano da equipe: box no fim da volta ${volta} (${composto}).`,
    cancelarPlano: 'Cancelar esta parada',
    gp: (gp: number, total: number) => `GP ${gp}/${total}`,
    objetivo: 'Objetivo',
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
    seuCarro: 'Seu carro',
    posicao: (posicao: number, total: number) => `${posicao}º de ${total}`,
    pneu: 'Pneu',
    desgaste: (valor: number) => `${valor}% gasto`,
    bateria: 'Bateria',
    combustivel: 'Combustível',
    daAteOFim: 'Dá até o fim',
    faltaNoTanque: (voltas: number) =>
      voltas === 1 ? 'Falta para 1 volta: poupe' : `Falta para ${voltas} voltas: poupe`,
    boost: 'Boost de ultrapassagem',
    usarBoost: 'Usar boost',
    boostAgora: 'Boost ligado nesta volta',
    boostNaoPegou:
      'O boost não pegou: ele só vale a até 1 s do carro da frente, com carga e bateria.',
    boostLonge: `Chegue a ${JANELA_DO_BOOST} s do carro da frente para usar.`,
    boostAcabou: 'As cargas acabaram.',
    boostPronto: 'Pronto',
    overtake: 'Overtake Mode',
    usarOvertake: 'Ligar Overtake',
    ultrapassar: 'Ultrapassar',
    ultrapassarLonge: 'Chegue perto',
    ultrapassarUsado: 'Volta que vem',
    ultrapassarPronto: 'Pronto!',
    ultrapassarLigado: 'Ligado!',
    primeiraCorrida: 'Você manda no carro',
    primeiraDica: {
      motor: 'Para andar mais rápido, ponha o motor em Ataque.',
      overtake: 'Chegou perto de alguém? Ligue o Overtake para passar.',
      box: 'Pneu gasto deixa o carro lento: troque no Box.',
      pressa: 'Com pressa? Acelere em 8× ou toque em Pular para o fim.',
    },
    proximaDica: 'Próxima',
    pularDicas: 'Pular dicas',
    reverDicas: 'Rever as dicas',
    usarAtaque: 'Usar Ataque',
    recadoSemOrdens: (voltas: number) =>
      `Seu piloto ficou ${voltas} voltas sem ordens. Na próxima, use o Ataque.`,
    recadoMelhorar: 'Para andar mais, melhore as peças do carro na garagem.',
    semOrdens: 'Seu piloto espera ordens e perde ritmo. Mude o motor ou ultrapasse!',
    semOrdensKart: 'Seu piloto está sem ordens e perde ritmo. Ponha o motor em Ataque!',
    overtakeAgora: 'Overtake ligado nesta volta',
    overtakeLonge: `Chegue a ${OVERTAKE_MODE.janela} s do carro da frente, com bateria, para ligar.`,
    overtakeNaoPegou:
      'O Overtake não ligou: ele só vale a até 1 s do carro da frente, com bateria, fora das bandeiras.',
    overtakeDica:
      'Mais potência elétrica por 1 volta: ganha na reta e ajuda a passar, mas gasta bateria.',
    overtake11Dica:
      'O motor elétrico anda a 50%. O Overtake sobe para 100% na hora, por 11 s: acelera e ajuda a passar, mas gasta bateria.',
    overtakeLigado: 'Overtake ligado ·',
    overtakeUsado: 'Um Overtake por volta: ele volta na próxima.',
    overtakeLonge11: 'Cole no carro da frente para ligar.',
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
    consertar: (segundos: number) =>
      `Consertar as peças (+${segundos.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s parado)`,
    cancelarBox: 'Cancelar o box',
    semBox: 'Última volta: não dá mais para parar no box.',
    seguir: 'Seguir meu carro',
    pistaInteira: 'Ver a pista inteira',
    aproximar: 'Aproximar',
    afastar: 'Afastar',
    dicaDaCamera: 'Arraste para mover · roda ou pinça para zoom · 2 cliques aproxima',
    grid: 'Grid',
    motor: 'Motor',
    lider: 'Líder',
    box2: 'BOX',
    fora: 'Fora',
    pausar: 'Pausar',
    continuar: 'Continuar',
    terminarNoAutomatico: 'Terminar no automático',
    menuDaPausa: (volta: number, total: number, posicao: number) =>
      `Volta ${volta}/${total}${posicao > 0 ? ` · você em ${posicao}º` : ''}`,
    pular: 'Pular para o fim',
    pulando: 'Terminando…',
    deNovo: 'Assistir de novo',
    esperando: 'Esperando a próxima volta…',
    esperandoSala: 'Esperando os outros jogadores…',
    sairDaSala: 'Sair da corrida',
    primeiraPessoa: 'Visão 3D',
    telaCheia: 'Tela cheia',
    sairDaTelaCheia: 'Sair da tela cheia',
    primeiraPessoaDica:
      'Mostra esta corrida em 3D, no mesmo tempo: câmera livre 360° em volta do carro ou de dentro dele (beta).',
    voltarAo2d: 'Visão 2D',
    carregando3d: 'Carregando 3D…',
    primeiraPessoaRotulo: 'A corrida em 3D',
    juntos: 'Ao vivo: todo mundo da sala vê a mesma volta ao mesmo tempo.',
    tentar: 'Tentar de novo',
    chuva: 'Chuva',
    chuvaForte: 'Chuva forte',
    secando: 'Pista secando',
    velocidade: 'Velocidade',
    pilotoAutomatico: 'Sair da corrida (ela fica pausada e você volta depois)',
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
    mapaRotulo: 'Map',
    cameras: 'Cameras',
    carroAnterior: 'Previous car',
    proximoCarro: 'Next car',
    toqueNoPiloto: 'Tap a driver to follow them',
    voltar: 'Back to the settings',
    voltaCurta: 'LAP',
    naVolta: (volta: number) => `L${volta}`,
    descricaoDoMapa: (posicao: number, total: number) =>
      posicao > 0
        ? `You are P${posicao} of ${total}. The positions are in the list beside.`
        : 'The positions are in the list beside.',
    pausado: 'Paused',
    bandeirada: 'Chequered flag',
    chegouEm: (posicao: number, total: number) => `P${posicao} of ${total}`,
    atalhos:
      'Shortcuts: Space opens the DRS when it lights up · P pit · 1 2 3 engine · Z camera · T racing line · G grid · Esc pause.',
    drs: 'DRS',
    espaco: 'Space',
    drsAntesDaVolta: (volta: number) => `DRS is enabled from lap ${volta}.`,
    drsDesabilitado: 'DRS disabled now (flag, rain or restart).',
    drsLonge: 'Be within 1 s of the car ahead at detection to enable it.',
    drsPronto:
      'DRS on! Press the button (or Space) on the straight: right at the start of the green zone is perfect.',
    drsAgora: 'NOW!',
    drsResultado: (qualidade: number) =>
      qualidade >= 0.95
        ? `Perfect! Wing open at ${Math.round(qualidade * 100)}%.`
        : qualidade >= 0.6
          ? `Good! Wing open at ${Math.round(qualidade * 100)}%.`
          : `Late: only ${Math.round(qualidade * 100)}% of the DRS.`,
    defenda: (quem: string) => `${quem} is behind you with DRS. The team defends.`,
    velocidadeKmh: 'km/h',
    voltaAtual: 'Current lap',
    ultimaVoltaTempo: 'Last',
    paradas: (n: number) => `${n} ${n === 1 ? 'stop' : 'stops'}`,
    clipping: 'Battery empty: the electric motor cuts on the straights (−0.8 s).',
    plano: (volta: number, composto: string) =>
      `Team plan: pit at the end of lap ${volta} (${composto}).`,
    cancelarPlano: 'Cancel this stop',
    gp: (gp: number, total: number) => `GP ${gp}/${total}`,
    objetivo: 'Objective',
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
    seuCarro: 'Your car',
    posicao: (posicao: number, total: number) => `P${posicao} of ${total}`,
    pneu: 'Tyre',
    desgaste: (valor: number) => `${valor}% worn`,
    bateria: 'Battery',
    combustivel: 'Fuel',
    daAteOFim: 'Enough to finish',
    faltaNoTanque: (voltas: number) =>
      voltas === 1 ? '1 lap short: save fuel' : `${voltas} laps short: save fuel`,
    boost: 'Overtaking boost',
    usarBoost: 'Use boost',
    boostAgora: 'Boost on for this lap',
    boostNaoPegou:
      'The boost did not kick in: it only works within 1 s of the car ahead, with a charge and battery.',
    boostLonge: `Get within ${JANELA_DO_BOOST} s of the car ahead to use it.`,
    boostAcabou: 'No charges left.',
    boostPronto: 'Ready',
    overtake: 'Overtake Mode',
    usarOvertake: 'Turn on Overtake',
    ultrapassar: 'Overtake',
    ultrapassarLonge: 'Get closer',
    ultrapassarUsado: 'Next lap',
    ultrapassarPronto: 'Ready!',
    ultrapassarLigado: 'On!',
    primeiraCorrida: 'You run the car',
    primeiraDica: {
      motor: 'To go faster, set the engine to Attack.',
      overtake: 'Close to someone? Turn on Overtake to pass.',
      box: 'Worn tyres are slow: change them in the pits.',
      pressa: 'In a hurry? Speed up to 8× or tap Skip to the end.',
    },
    proximaDica: 'Next',
    pularDicas: 'Skip tips',
    reverDicas: 'Show tips again',
    usarAtaque: 'Use Attack',
    recadoSemOrdens: (voltas: number) =>
      `Your driver went ${voltas} laps without orders. Next time, use Attack.`,
    recadoMelhorar: 'To go faster, upgrade your car parts in the garage.',
    semOrdens: 'Your driver is waiting for orders and losing pace. Change the engine or overtake!',
    semOrdensKart: 'Your driver has no orders and is losing pace. Set the engine to Attack!',
    overtakeAgora: 'Overtake on for this lap',
    overtakeLonge: `Get within ${OVERTAKE_MODE.janela} s of the car ahead, with battery, to use it.`,
    overtakeNaoPegou:
      'Overtake did not kick in: it only works within 1 s of the car ahead, with battery, under green flag.',
    overtakeDica:
      'More electric power for 1 lap: faster on the straight and easier to pass, but it drains the battery.',
    overtake11Dica:
      'The electric motor runs at 50%. Overtake takes it to 100% right away, for 11 s: faster and easier to pass, but it drains the battery.',
    overtakeLigado: 'Overtake on ·',
    overtakeUsado: 'One Overtake per lap: it is back next lap.',
    overtakeLonge11: 'Get right behind the car ahead to use it.',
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
    consertar: (segundos: number) =>
      `Repair the parts (+${segundos.toLocaleString('en', { maximumFractionDigits: 1 })} s stopped)`,
    cancelarBox: 'Cancel the pit stop',
    semBox: 'Last lap: no more pit stops.',
    seguir: 'Follow my car',
    pistaInteira: 'See the whole track',
    aproximar: 'Zoom in',
    afastar: 'Zoom out',
    dicaDaCamera: 'Drag to move · wheel or pinch to zoom · double-click zooms in',
    grid: 'Grid',
    motor: 'Engine',
    lider: 'Leader',
    box2: 'PIT',
    fora: 'Out',
    pausar: 'Pause',
    continuar: 'Resume',
    terminarNoAutomatico: 'Finish on autopilot',
    menuDaPausa: (volta: number, total: number, posicao: number) =>
      `Lap ${volta}/${total}${posicao > 0 ? ` · you are P${posicao}` : ''}`,
    pular: 'Skip to the end',
    pulando: 'Finishing…',
    deNovo: 'Watch again',
    esperando: 'Waiting for the next lap…',
    esperandoSala: 'Waiting for the other players…',
    sairDaSala: 'Leave the race',
    primeiraPessoa: '3D view',
    telaCheia: 'Full screen',
    sairDaTelaCheia: 'Exit full screen',
    primeiraPessoaDica:
      'Shows this race in 3D, at the same time: free 360° camera around the car or from inside it (beta).',
    voltarAo2d: '2D view',
    carregando3d: 'Loading 3D…',
    primeiraPessoaRotulo: 'The race in 3D',
    juntos: 'Live: everyone in the room sees the same lap at the same time.',
    tentar: 'Try again',
    chuva: 'Rain',
    chuvaForte: 'Heavy rain',
    secando: 'Track drying',
    velocidade: 'Speed',
    pilotoAutomatico: 'Leave the race (it stays paused and you can come back)',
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

/** A decisão sem o Duelo de DRS (ele vale só na volta em que foi usado). */
function semDuelo(decisao: DecisaoDaVolta): DecisaoDaVolta {
  return {
    box: decisao.box,
    motor: decisao.motor,
    boost: decisao.boost,
    ...(decisao.conserto === undefined ? {} : { conserto: decisao.conserto }),
  };
}

/** O estado de um carro na volta em que ele está na tela (sem adiantar o que vem). */
function estadoNaTela(
  conhecidas: readonly VoltaDaCorrida[],
  indice: number,
  progresso: number | undefined,
) {
  const volta = Math.min(conhecidas.length - 1, Math.max(0, Math.floor(progresso ?? 0)));
  return conhecidas[volta]?.carros[indice];
}

interface Quadro {
  posicoes: PosicaoNaTela[];
  ordem: number[];
  voltaDoLider: number;
  esperando: boolean;
  /** O relógio da corrida (s) quando a lista foi atualizada. */
  relogio: number;
  /** A sua velocidade no pit lane (limitador), quando está nele. */
  kmhNoPit?: number | null;
  /** A sua velocidade na pista: a do quadro (quadro.ts), a mesma que o 3D mostra. */
  kmh?: number | null;
  /** Motor em tempo real: quem está a menos de 1 s atrás de você. */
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
  /** O plano de paradas da tela de preparação: a equipe para se você não mexer. */
  plano?: readonly ParadaPlanejada[] | undefined;
  /** O Voltar do navegador (ou um link) quer sair: pergunta antes. */
  pedidoDeSaida?: PedidoDeSaida | null | undefined;
  /** Abre já terminando no automático (o "Terminar" da corrida pausada). */
  terminarAoAbrir?: boolean | undefined;
  /**
   * As luzes da largada por cima da pista: os carros esperam no grid até
   * `arrancou`, e a 1ª volta só é pedida depois da sua reação (`reagiu`).
   */
  largada?: LargadaNaTela | undefined;
}

/** Depois que o painel das luzes sai, o Espaço não pausa por este tempo (ms). */
const ESPACO_DEPOIS_DAS_LUZES = 3000;

export interface LargadaNaTela {
  painel: ReactNode;
  arrancou: boolean;
  reagiu: boolean;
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
  plano = [],
  pedidoDeSaida = null,
  terminarAoAbrir = false,
  largada,
}: Props) {
  const t = useTextos(TEXTOS);
  const tc = useTextos(TEXTOS_DA_CORRIDA);
  const tm = useTextos(TEXTOS_DOS_MOMENTOS);
  // O seu carro aparece com o seu apelido (sem conta, "Você").
  const apelido = useApelido();
  const nomesDasConquistas = useTextos(NOMES_DAS_CONQUISTAS);
  const meuNome = apelido ? `@${apelido}` : tc.voce;
  const locale = useLocale();
  const mensagem = useMensagemDaConta();
  // O traçado cru (quadro de 1000) só no mini-mapa; a tela desenha na escala real.
  const pistaBase = pistaDoCircuito(corrida.circuito);
  const pista = pistaBase ? pistaEmEscalaReal(pistaBase) : null;
  const mundo = pista ? mundoDa(pista) : 1000;
  const circuitoReal = circuitoDaProva(corrida);
  // A câmera chega mais perto nas pistas longas: Spa parece maior que Mônaco.
  const zoomDaPista = Math.min(
    1.15,
    Math.max(0.88, Math.sqrt((circuitoReal?.comprimento ?? COMPRIMENTO_MEDIO) / COMPRIMENTO_MEDIO)),
  );
  // O que cada carro mostra: a ficha, as cores e a foto de cima (começa a baixar agora).
  const fotosDosCarros = useMemo(
    () =>
      corrida.carros.map((carro) => ({
        ...veiculoDaCorrida(carro),
        // A sua pintura (e a dos outros jogadores) entra na foto; sem ela, as fotos do sol da equipe.
        foto: fotoDoCarro(carro),
        sol:
          carro.pintura || carro.adesivos
            ? null
            : fotosDoSolDoCarro(carro, horaDaPista(corrida.circuito)),
        // As asas e o sidepod aparecem no desenho (proposta 4).
        pecas: carro.aparencia
          ? pecasVisiveis(carro.aparencia, {
              asa: carro.aparencia.asa ?? 3,
              altura: 3,
              suspensao: 3,
            })
          : null,
      })),
    [corrida],
  );
  const aproximacao = aproximacaoDaProva(fotosDosCarros);
  const { voce } = corrida;
  const carreira = fonte?.carreira;
  // O destaque de adversário: o rival (o da carreira também), ou todos os outros jogadores da sala.
  const rivais = useMemo(
    () =>
      new Set(
        [
          ...(corrida.jogadores ?? (corrida.rival === null ? [] : [corrida.rival])),
          ...(carreira ? [carreira.rival] : []),
        ].filter((indice) => indice !== voce),
      ),
    [corrida, voce, carreira],
  );
  const mapa = pista?.distanciaNoTempo;
  const ehRival = useCallback((indice: number) => rivais.has(indice), [rivais]);
  const total = corrida.voltas;

  const voltas = useRef<VoltaDaCorrida[]>([...corrida.voltasDaCorrida]);
  // Quem volta no meio da corrida (sala ou F5) começa no fim da penúltima volta que já andou.
  // Do começo, os carros esperam parados nas vagas do grid (relógio antes do zero).
  const relogio = useRef(
    (sincronizada || fonte?.retomada) && corrida.voltasDaCorrida.length > 2
      ? Math.min(
          ...(corrida.voltasDaCorrida
            .at(-2)
            ?.carros.map((carro) => carro.tempo)
            .filter((tempo): tempo is number => tempo !== null) ?? [0]),
        )
      : fonte?.retomada
        ? 0
        : -ARRANQUE,
  );
  // Com as luzes na tela: o relógio só anda quando elas apagam, e a 1ª volta espera a reação.
  const esperandoAsLuzes = Boolean(largada && !largada.arrancou);
  const esperandoAReacao = Boolean(largada && !largada.reagiu);
  const noGrid = useRef({ parado: esperandoAsLuzes, semReacao: esperandoAReacao });
  useEffect(() => {
    noGrid.current = { parado: esperandoAsLuzes, semReacao: esperandoAReacao };
  }, [esperandoAsLuzes, esperandoAReacao]);
  // Logo depois das luzes, o Espaço ainda é de quem apertou tarde para largar (o Esc pausa).
  const nasLuzes = Boolean(largada);
  const espacoPausaDesde = useRef(0);
  useEffect(() => {
    if (!nasLuzes) return;
    return () => {
      espacoPausaDesde.current = performance.now() + ESPACO_DEPOIS_DAS_LUZES;
    };
  }, [nasLuzes]);
  const pedindo = useRef(false);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const caixa = useRef<HTMLDivElement | null>(null);
  const [conhecidas, setConhecidas] = useState<VoltaDaCorrida[]>(corrida.voltasDaCorrida);
  const [velocidade, setVelocidade] = useState<(typeof VELOCIDADES)[number]>(1);
  const [pausado, setPausado] = useState(false);
  const [saindoDaTela, setSaindoDaTela] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [fim, setFim] = useState<FimDaCorridaDTO | null>(null);
  const [terminou, setTerminou] = useState(false);
  // A bandeirada: uma faixa de ~1 s antes do resultado (mais curta quando pulou para o fim).
  const [bandeirada, setBandeirada] = useState(false);
  const [bandeiradaRapida, setBandeiradaRapida] = useState(false);
  const [terminouVisto, setTerminouVisto] = useState(terminou);
  if (terminou !== terminouVisto) {
    setTerminouVisto(terminou);
    setBandeirada(terminou && !movimentoReduzido());
  }
  useEffect(() => {
    if (!bandeirada) return;
    const tempo = window.setTimeout(() => setBandeirada(false), bandeiradaRapida ? 700 : 1300);
    return () => window.clearTimeout(tempo);
  }, [bandeirada, bandeiradaRapida]);
  // O replay: o relógio dele é um só para o 2D e o 3D (leitorDoReplay.ts). Sozinho, a corrida
  // espera; na sala, ela segue por trás.
  const [leitor] = useState(() => new LeitorDoReplay());
  useSyncExternalStore(leitor.ouvir, leitor.versao);
  const trechoNaTela = leitor.trecho;
  const vendoMomentos = trechoNaTela !== null && leitor.origem === 'resultado';
  useEffect(() => () => leitor.sair(), [leitor]);
  const marcas = useRef<readonly MarcaDeAcidente[]>([]);
  /** No 2D, a câmera do replay: perto do carro ou a pista inteira. */
  const replayDeLonge = useRef(false);
  const cameraDoReplay = useRef({ corte: -1, segue: novaCameraQueSegue() });
  const [verMomentos, setVerMomentos] = useState(false);
  const [cartaoFechado, setCartaoFechado] = useState(false);
  const mostrandoResultado = terminou && !bandeirada && Boolean(resultado || !fonte);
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
  // Integridade das peças: consertar na parada (padrão: sim) e o carro do painel.
  const [consertar, setConsertar] = useState(true);
  const [carroDoPainel, setCarroDoPainel] = useState<number | null>(null);
  const [painelAberto, setPainelAberto] = useState(false);
  /** No celular, a barra de baixo abre um cartão por vez. */
  const [abaDoCelular, setAbaDoCelular] = useState<'motor' | 'box' | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  // O Duelo de DRS: a qualidade de cada volta em que você abriu a asa.
  const [drsUsado, setDrsUsado] = useState<Record<number, number>>({});
  const barraDoDrs = useRef<HTMLSpanElement | null>(null);
  // Overtake de 11 s: a barra que esvazia e os segundos, a cada quadro.
  const barraDoOvertake = useRef<HTMLSpanElement | null>(null);
  const segundosDoOvertake = useRef<HTMLSpanElement | null>(null);
  // Apertou e o servidor ainda não respondeu: o botão já mostra ligado.
  const [apertando, setApertando] = useState(false);
  // O plano da equipe: as paradas canceladas e a última parada que você marcou.
  const [canceladas, setCanceladas] = useState<ReadonlySet<number>>(() => new Set());
  const ultimaParada = useRef<number | null>(null);
  const [fechado, setFechado] = useState(false);
  // O zoom acompanha o seu carro (dá para ver a pista inteira).
  const [seguindo, setSeguindo] = useState(voce !== null);
  // A linha ideal tracejada (tecla T).
  const [linhaIdeal, setLinhaIdeal] = useState(false);
  // O grid com as notas (tecla G), para rever durante a corrida.
  const [verGrid, setVerGrid] = useState(false);
  const camera = useRef<CameraDaCorrida | null>(null);
  const cameraQueSegue = useRef(novaCameraQueSegue());
  // A câmera livre (arrastar, roda, pinça): solta = fica onde você deixou.
  const cameraLivre = useRef(novaCameraLivre());
  const zoomQueSegue = useRef<number | null>(null);
  const [livreNaTela, setLivreNaTela] = useState(false);
  const [dicaDaCamera, setDicaDaCamera] = useState(true);
  // O carro em foco = o do painel (a torre); null = o seu.
  const focoAgora = useRef<number | null>(null);
  useEffect(() => {
    focoAgora.current = carroDoPainel;
  }, [carroDoPainel]);
  // Focar um carro: a câmera vai atrás dele (2D e 3D) e o painel mostra os dados dele.
  const focar = useCallback(
    (indice: number | null) => {
      const novo = indice === voce ? null : indice;
      focoAgora.current = novo;
      setCarroDoPainel(novo);
      // A câmera volta a seguir, no zoom padrão (o seu zoom anterior era para outro lugar).
      cameraLivre.current = novaCameraLivre();
      setLivreNaTela(false);
      // Sem carro seu (só assistindo), "nenhum foco" = pista inteira.
      setSeguindo(novo !== null || voce !== null);
    },
    [voce],
  );
  // Onde cada carro estava no último quadro (para tocar num carro e focar nele).
  const ultimasPosicoes = useRef<readonly PosicaoNaTela[]>([]);
  const carroNoPonto = (px: number, py: number): number | null => {
    const elemento = canvas.current;
    const cam = camera.current;
    if (!elemento || !cam || !pista) return null;
    const vista = vistaDaCamera(elemento.width, elemento.height, cam);
    const mundoX = vista.centroX + (px - elemento.width / 2) / vista.escala;
    const mundoY = vista.centroY + (py - elemento.height / 2) / vista.escala;
    // Raio de toque: ~28 px da tela (dedo), em unidades do mundo.
    const densidade = elemento.width / Math.max(1, elemento.clientWidth);
    let melhor: { indice: number; d: number } | null = null;
    ultimasPosicoes.current.forEach((posicao, indice) => {
      if (!posicao?.ativo) return;
      const [x, y] = ondeOCarroAparece(pista, indice, posicao.progresso);
      const d = Math.hypot(x - mundoX, y - mundoY);
      if (d <= (28 * densidade) / vista.escala && (!melhor || d < melhor.d)) melhor = { indice, d };
    });
    return (melhor as { indice: number } | null)?.indice ?? null;
  };
  const verAcontecimento = useRef<(id: string) => void>(() => undefined);
  const marcaNoPonto = (px: number, py: number) => {
    const elemento = canvas.current;
    const cam = camera.current;
    if (!elemento || !cam || !pista) return undefined;
    const vista = vistaDaCamera(elemento.width, elemento.height, cam);
    const densidade = elemento.width / Math.max(1, elemento.clientWidth);
    return marcas.current.find(({ progresso }) => {
      const [x, y] = pontoNaLinhaIdeal(pista, progresso);
      return (
        Math.hypot(
          (x - vista.centroX) * vista.escala + elemento.width / 2 - px,
          (y - vista.centroY) * vista.escala + elemento.height / 2 - py,
        ) <=
        24 * densidade
      );
    });
  };
  const seguindoAgora = useRef(seguindo);
  useEffect(() => {
    seguindoAgora.current = seguindo;
  }, [seguindo]);
  const soltarCamera = useCallback(() => {
    setLivreNaTela(true);
    setDicaDaCamera(false);
  }, []);
  useCameraLivre({
    canvas,
    estado: cameraLivre,
    atual: camera,
    seguindo: () => seguindoAgora.current && (focoAgora.current ?? voce) !== null,
    aoSoltar: soltarCamera,
    aoMexer: () => setDicaDaCamera(false),
    aoTocar: (px, py) => {
      // Tocou num carro (sem arrastar): a câmera passa a segui-lo.
      const indice = carroNoPonto(px, py);
      if (indice !== null) {
        focar(indice);
        return;
      }
      // Tocou num X: mostra o que aconteceu ali.
      const marca = marcaNoPonto(px, py);
      if (marca) verAcontecimento.current(marca.id);
    },
  });
  // Z e o botão: seguindo → pista inteira → seguindo; solta → volta a seguir.
  const trocarVista = () => {
    const estavaSolta = cameraLivre.current.livre !== null;
    const outroCarro = focoAgora.current !== null;
    cameraLivre.current = novaCameraLivre();
    setLivreNaTela(false);
    if (outroCarro) {
      // Seguindo outro carro: o botão volta para o seu.
      focar(null);
      return;
    }
    if (voce === null) {
      setSeguindo(false);
      return;
    }
    setSeguindo((valor) => (estavaSolta ? true : !valor));
  };
  // Os botões + e − (e as teclas): em volta do centro da tela.
  const darZoom = (fator: number) => {
    const elemento = canvas.current;
    if (!elemento) return;
    aplicarZoom(
      {
        estado: cameraLivre,
        atual: camera,
        seguindo: () => seguindoAgora.current && (focoAgora.current ?? voce) !== null,
        aoSoltar: soltarCamera,
      },
      fator,
      elemento.width,
      elemento.height,
    );
    setDicaDaCamera(false);
  };
  // O mini-mapa e o replay da ultrapassagem: dois canvas pequenos em cima da pista.
  const miniMapa = useRef<HTMLCanvasElement | null>(null);
  const telaDoReplay = useRef<HTMLCanvasElement | null>(null);
  const gravacao = useRef<{ agora: number; relogio: number; posicoes: PosicaoNaTela[] }[]>([]);
  const replay = useRef<{
    inicio: number;
    quadros: { agora: number; relogio: number; posicoes: PosicaoNaTela[] }[];
  } | null>(null);
  const minhaPosicaoAntes = useRef<number | null>(null);
  const [replayNaTela, setReplayNaTela] = useState(false);
  // Pit Pop: a sua parada vista de perto, com o minigame das porcas.
  const tp = useTextos(TEXTOS_DO_PIT_POP);
  const telaDoPitPop = useRef<HTMLCanvasElement | null>(null);
  // A 1ª pessoa (3D) aparece no lugar da pista, no mesmo relógio do 2D.
  const [primeiraPessoa, setPrimeiraPessoa] = useState(false);
  /** O 3D ocupando a tela inteira. */
  const [ampliado, setAmpliado] = useState(false);
  const emPrimeiraPessoa = useRef(false);
  // O 3D fica montado (escondido) depois de carregar uma vez: a troca não recarrega tudo.
  const [montar3d, setMontar3d] = useState(false);
  // O circuito que o 3D já mostra: trocou de pista, espera o novo ficar pronto.
  const [pistaNo3d, setPistaNo3d] = useState<string | null>(null);
  const pronto3d = pistaNo3d === corrida.circuito;
  const pitPopVisivel = useRef(false);
  const quadroDoPit = useRef<number | null>(null);
  const kmhNaTela = useRef<number | null>(null);
  const pitPop = useRef<{
    volta: number;
    trabalho: number;
    cena: CenaDoPitPop;
    enviada: boolean;
  } | null>(null);
  const [pitPopNaTela, setPitPopNaTela] = useState(false);
  const pitPopNaTelaAgora = useRef(false);
  /** A volta da parada cuja cena já terminou (não abre de novo). */
  const pitPopFeito = useRef<number | null>(null);
  const [escolhaDoBox, setEscolhaDoBox] = useState<EscolhaDaParada>(escolhaDaParada);
  const escolhaDoBoxAtual = useRef(escolhaDoBox);
  useEffect(() => {
    escolhaDoBoxAtual.current = escolhaDoBox;
  }, [escolhaDoBox]);
  // O relógio e o ritmo do último quadro: o aperto mede o tempo entre um quadro e outro.
  const ultimoQuadro = useRef({ agora: 0, ritmo: 0 });
  const equipes = useMemo(() => equipesNaOrdem(corrida.carros), [corrida]);
  // A física de todos os carros, fora desta thread (simulacao/): abre no primeiro quadro desenhado.
  const simulacao = useRef<SimulacaoDaTela | null>(null);
  useEffect(
    () => () => {
      simulacao.current?.fechar();
      simulacao.current = null;
    },
    [corrida],
  );
  const fotoDoMeu = useMemo(
    () => (voce !== null && corrida.carros[voce] ? fotoDoCarro(corrida.carros[voce]) : null),
    [corrida, voce],
  );
  // PC fraco (a qualidade "leve" escolhida, ou poucos núcleos): pista sem cenário pesado.
  const leve = useMemo(
    () =>
      escolhaDeQualidade() === 'leve' ||
      (typeof navigator !== 'undefined' && (navigator.hardwareConcurrency ?? 4) <= 2),
    [],
  );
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
    relogio: 0,
  }));
  const decisaoAtual = useRef(decisao);
  useEffect(() => {
    decisaoAtual.current = decisao;
  }, [decisao]);
  const planoAtual = useRef(plano);
  const canceladasAtual = useRef(canceladas);
  useEffect(() => {
    planoAtual.current = plano;
    canceladasAtual.current = canceladas;
  }, [plano, canceladas]);
  const avisado = useRef(false);
  const efeitos = useRef(new EfeitosDaCorrida());
  const comemorou = useRef(false);
  const textosDoRadio = useTextosDoRadio();
  const quadro3d = useRef<HTMLIFrameElement | null>(null);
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
  const [passoDaDica, setPassoDaDica] = useState(0);
  /** A dica está na tela e segura o relógio (numa sala a corrida não para). */
  const dicaSegura = useRef(false);
  const fecharDica = useCallback(() => {
    setDica(false);
    try {
      window.localStorage.setItem(CHAVE_DOS_ATALHOS, '1');
    } catch {
      // Sem armazenamento: some só agora.
    }
  }, []);

  useEffect(() => {
    const ouvir = (evento: KeyboardEvent) => {
      atalhos.current(evento);
      // No 3D, as teclas de câmera valem mesmo com o foco fora dele.
      const alvo = evento.target as HTMLElement | null;
      if (!emPrimeiraPessoa.current || !ehTeclaDo3D(evento) || evento.ctrlKey || evento.metaKey)
        return;
      if (alvo?.closest?.('dialog, input, textarea, select')) return;
      quadro3d.current?.contentWindow?.dispatchEvent(
        new KeyboardEvent('keydown', { key: evento.key }),
      );
    };
    window.addEventListener('keydown', ouvir);
    return () => window.removeEventListener('keydown', ouvir);
  }, []);

  // Pit Pop: o aperto da porca (Espaço, clique ou toque), medido entre um quadro e outro.
  const apertarPorca = useCallback(() => {
    const cena = pitPop.current;
    if (!cena) return false;
    const { agora, ritmo } = ultimoQuadro.current;
    const u = relogio.current + ((performance.now() - agora) / 1000) * ritmo - cena.trabalho;
    if (!cena.cena.esperandoAperto(u)) return false;
    cena.cena.apertar(u);
    return true;
  }, []);
  useEffect(() => {
    const ouvir = (evento: KeyboardEvent) => {
      if (evento.key !== ' ' || evento.repeat || !pitPopVisivel.current) return;
      // Com a pergunta de sair aberta, o Espaço é dos botões dela.
      if ((evento.target as HTMLElement | null)?.closest?.('dialog')) return;
      // Na sua parada, o Espaço é da porca (não pausa nem abre o DRS).
      evento.preventDefault();
      evento.stopImmediatePropagation();
      apertarPorca();
    };
    window.addEventListener('keydown', ouvir, { capture: true });
    return () => window.removeEventListener('keydown', ouvir, { capture: true });
  }, [apertarPorca]);

  useEffect(() => {
    if (confirmandoBox) pararNoBox.current?.focus();
  }, [confirmandoBox]);

  const cores = useMemo(() => coresDosCarros(corrida.carros), [corrida]);
  const nome = useCallback(
    (indice?: number) => {
      const carro = corrida.carros[indice ?? -1];
      if (!carro) return '';
      if (indice === voce && fonte) return meuNome;
      if (carro.dono) return `@${carro.dono}`;
      // Os pilotos de verdade pelo sobrenome; as corridas antigas, pela equipe.
      if (carro.piloto) return carro.piloto.nome.split(' ').at(-1) ?? carro.piloto.sigla;
      return carro.id.startsWith('oficial:')
        ? (carro.nomeDaEquipe ?? equipePorId(carro.equipe)?.nome ?? carro.equipe)
        : carro.nome;
    },
    [corrida, voce, fonte, meuNome],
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
    const proxima = voltas.current.length;
    // Sem box marcado por você, a equipe segue o plano.
    const doPlano = decisaoAtual.current.box
      ? null
      : paradaDoPlano(planoAtual.current, proxima, canceladasAtual.current, ultimaParada.current);
    const enviada: DecisaoDaVolta = {
      ...(doPlano
        ? {
            ...decisaoAtual.current,
            box: pneuDoPlano(doPlano.composto, voltas.current.at(-1)?.clima),
            doPlano: true,
          }
        : decisaoAtual.current),
    };
    // A defesa no Duelo de DRS é da equipe: um lado a cada volta.
    if (temDueloDeDrs(voltas.current) && !enviada.defesa) {
      enviada.defesa = Math.random() < 0.5 ? 'dentro' : 'fora';
    }
    if (enviada.box) {
      setBoxAgendado({ volta: proxima - 1, composto: enviada.box });
      ultimaParada.current = proxima - 1;
    }
    setDecisao((atual) => semDuelo({ ...atual, box: null, boost: false }));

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
      setDecisao((atual) => ({ ...enviada, motor: atual.motor }));
      setErro(falha);
    } finally {
      pedindo.current = false;
    }
  }, [fonte, total, emFila]);

  // O laço da tela: anda o relógio, pede voltas, desenha e, de vez em quando, atualiza as listas.
  useEffect(() => {
    // As paradas planejadas até aqui (refeitas só quando chega volta nova).
    let noBox: {
      de: readonly VoltaDaCorrida[];
      voltas: number;
      corrida: ReturnType<typeof corridaNoPit>;
      paradas: ParadaNoPit[][];
    } | null = null;
    const paradasAgora = () => {
      if (!pista || !circuitoReal) return null;
      const lista = voltas.current;
      if (noBox?.de !== lista || noBox.voltas !== lista.length) {
        const doPit = corridaNoPit(pista, circuitoReal, lista);
        const vagas = corrida.carros.map((carro) => boxDaEquipe(equipes, carro.equipe));
        noBox = {
          de: lista,
          voltas: lista.length,
          corrida: doPit,
          paradas: paradasDaCorrida(doPit, vagas, noBox?.paradas),
        };
      }
      return noBox;
    };
    const paradaDe = (indice: number, t = relogio.current) =>
      paradasAgora()?.paradas[indice]?.find((parada) => t >= parada.entrada && t <= parada.saida) ??
      null;
    let quadroAnimado = 0;
    let anterior = performance.now();
    let ultimaLista = 0;
    let mostrouOFim = false;
    const ritmo = ritmoDaTela();

    const passo = (agora: number) => {
      // O quadro pode ter começado antes de o laço recomeçar (pausa, velocidade): o relógio não volta.
      const segundos = Math.min(0.25, Math.max(0, (agora - anterior) / 1000));
      anterior = Math.max(anterior, agora);
      const todas = voltas.current.length - 1 >= total;
      const limite = todas ? fimDoRelogio(voltas.current) : limiteDoRelogio(voltas.current);

      // A sua parada: a tela vai para o tempo real (a corrida pode estar acelerada).
      const reduzido =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const minhaParada = voce !== null && !reduzido ? paradaDe(voce) : null;
      const naCena = pitPop.current;
      const daParada = naCena && naCena.volta === minhaParada?.volta ? naCena : null;
      // Só o minigame pede o tempo real, e só enquanto há porca para apertar: na entrada, na parada
      // da equipe e na saída a corrida segue na velocidade que você escolheu.
      const joga = daParada
        ? daParada.cena.dados.jogavel
        : Boolean(fonte?.pitPop) &&
          escolhaDoBoxAtual.current === 'jogar' &&
          pitPopFeito.current !== minhaParada?.volta;
      const comecoDaCena = minhaParada && joga ? minhaParada.trabalho - ANTES_DO_PIT_POP : null;
      const fimDaCena = daParada
        ? daParada.trabalho + (daParada.cena.liberado ?? Infinity) + FIM_DO_TEMPO_REAL
        : null;
      const tempoReal =
        comecoDaCena !== null &&
        relogio.current >= comecoDaCena - 0.01 &&
        (fimDaCena === null || relogio.current < fimDaCena);
      const ritmoAgora = tempoReal ? ritmo : ritmo * velocidade;
      // A sua parada vai começar: o replay sai da frente do box.
      if (leitor.ativo && tempoReal) leitor.sair();
      if (leitor.ativo) leitor.andar(segundos);
      const parada =
        pausado ||
        dicaSegura.current ||
        Boolean(erro) ||
        noGrid.current.parado ||
        (leitor.ativo && !sincronizada);
      if (!parada) {
        let proximo = relogio.current + segundos * ritmoAgora;
        // Acelerada, a corrida não pula a chegada no box: para no começo da cena.
        if (comecoDaCena !== null && relogio.current < comecoDaCena && proximo > comecoDaCena) {
          proximo = comecoDaCena;
        }
        relogio.current = Math.min(limite, proximo);
      }
      ultimoQuadro.current = {
        agora,
        ritmo: parada ? 0 : ritmoAgora,
      };

      if (
        !todas &&
        !erro &&
        !noGrid.current.semReacao &&
        limite - relogio.current < corrida.tempoDaVolta * 0.6
      ) {
        void pedirVolta();
      }

      // O quadro da corrida: o mesmo que a futura cena 3D vai ler (quadro.ts).
      const quadroAgora = pista
        ? quadroDaCorrida(corrida, voltas.current, relogio.current, pista, mapa, { voce, rivais })
        : null;
      const posicoes =
        quadroAgora?.posicoes ??
        corrida.carros.map((_, indice) =>
          posicaoNoRelogio(voltas.current, indice, relogio.current, corrida.tempoDaVolta, mapa),
        );
      // A barra do DRS anda a cada quadro (a janela perfeita é curta demais para a lista).
      const barra = barraDoDrs.current;
      if (barra && pista && voce !== null) {
        const janela = janelaDoDrs(pista.zonaDoDrs, posicoes[voce]?.progresso ?? 0);
        barra.style.left = `${janela.barra * 100}%`;
        barra.dataset.fase = janela.fase;
      }
      const barraOt = barraDoOvertake.current;
      if (barraOt && voce !== null) {
        const volta = Math.max(1, Math.floor(posicoes[voce]?.progresso ?? 0) + 1);
        const ligado = overtakeNoRelogio(voltas.current, voce, volta, relogio.current);
        barraOt.style.width = `${(ligado?.fracao ?? 0) * 100}%`;
        const texto = segundosDoOvertake.current;
        if (texto) texto.textContent = ligado ? `${Math.ceil(ligado.falta)} s` : '';
      }

      const parado = reduzido;
      const ordemAgora = quadroAgora?.ordem ?? ordemNaTela(posicoes);
      const destaques = new Set(voce === null ? rivais : [voce, ...rivais]);
      efeitos.current.atualizar(ordemAgora, posicoes, agora, destaques);
      const chegou = todas && relogio.current >= limite;
      if (chegou && !comemorou.current && !parado) {
        comemorou.current = true;
        efeitos.current.confete(voltas.current.at(-1)?.ordem[0] ?? ordemAgora[0] ?? 0, agora);
      }

      const elemento = canvas.current;
      const contexto = elemento?.getContext?.('2d', { alpha: false }) ?? null;
      if (elemento && contexto && pista && quadroAgora) {
        // O lugar, a velocidade e o lado de cada carro vêm da física; o 3D lê a mesma.
        const fisica = (simulacao.current ??= abrirSimulacao({
          circuito: corrida.circuito,
          tempoDaVolta: corrida.tempoDaVolta,
          pitCompleto: corrida.pitCompleto,
          equipes,
          carros: corrida.carros.map(({ equipe, modificadores }, indice) => ({
            equipe,
            veiculo: fotosDosCarros[indice]?.veiculo,
            modificadores,
          })),
        }));
        const { ritmo: andando } = ultimoQuadro.current;
        fisica?.receberVoltas(voltas.current);
        fisica?.sincronizar(
          {
            t: relogio.current,
            limite,
            velocidade: ritmoAgora,
            pausado: andando === 0,
          },
          focoAgora.current ?? voce ?? ordemAgora[0] ?? 0,
          agora,
        );
        const volta3d = pista.tracado ? pista.tracado.N * pista.tracado.PASSO : 0;
        // Os carros no relógio `t`: o da corrida ou, no replay, o do lance.
        const cenaEm = (t: number, quadroEm: QuadroDaCorrida) => {
          const { posicoes } = quadroEm;
          const simulados = corrida.carros.map((_, indice) =>
            volta3d ? (fisica?.carroEm(indice, t) ?? null) : null,
          );
          const kmhDe = (indice: number) =>
            simulados[indice]?.speed ?? quadroEm.carros[indice]?.kmh ?? 0;
          const carrosNoDesenho: CarroNoDesenho[] = corrida.carros.map((carro, indice) => ({
            ...fotosDosCarros[indice],
            cor: cores[indice] ?? '#fff',
            rotulo:
              indice === voce
                ? fonte
                  ? meuNome.toUpperCase()
                  : nome(indice)
                : ehRival(indice)
                  ? nome(indice)
                  : null,
            destaque: quadroEm.carros[indice]?.destaque ?? null,
            boost: Boolean(quadroEm.carros[indice]?.boost),
            // A asa aberta aparece só na reta do DRS, não na volta inteira.
            drs: quadroEm.carros[indice]?.drs === 'aberto',
            kmh: kmhDe(indice),
            lider: quadroEm.ordem[0] === indice && Boolean(posicoes[indice]?.ativo),
            curto: carro.piloto?.sigla ?? nome(indice).replace('@', '').slice(0, 3).toUpperCase(),
            // Asa ativa (2026): abre sozinha na reta, rápido e sem frear.
            asaAberta:
              voltas.current[0]?.asaAtiva === true &&
              kmhDe(indice) >= KMH_DA_ASA_ABERTA &&
              !posicoes[indice]?.noBox,
            corDoPneu: (() => {
              const composto = quadroEm.carros[indice]?.composto;
              return composto ? COR_DO_COMPOSTO[composto] : null;
            })(),
          }));
          // Quem está no pit lane: entra, para no box da equipe e volta (só o desenho).
          const noPit = new Map<number, CarroNoPit>();
          let kmhNoPit: number | null = null;
          const doPit = paradasAgora()?.corrida;
          const posicoesNaTela = posicoes.map((posicao, indice) => {
            const parada = posicao.ativo && doPit ? paradaDe(indice, t) : null;
            const simulado = simulados[indice];
            const naPista =
              simulado && (parada || !posicao.noBox)
                ? posicaoSimulada(posicao, simulado, volta3d)
                : posicao;
            if (!parada || !doPit) return naPista;
            const { lane, comprimento } = doPit;
            const onde = noPlano(lane, parada.plano, t);
            const desenho = carrosNoDesenho[indice];
            const naFaixa = dentroDoPit(lane, onde.x) > 0;
            if (desenho && (naFaixa || !simulado)) desenho.kmh = onde.v * 3.6;
            if (naFaixa) {
              noPit.set(indice, {
                ...pontoNoPit(
                  pista,
                  lane,
                  comprimento,
                  onde.x,
                  parada.plano.box,
                  parada.plano.fila,
                ),
                trabalho: onde.trabalho,
                parado: onde.parado,
                limitador: onde.limitador,
                pneuNovo: COR_DO_PNEU[parada.novo],
                lenta: parada.lenta,
              });
              if (indice === voce) kmhNoPit = Math.round(onde.v * 3.6);
            } else if (simulado) {
              return naPista;
            }
            return {
              ...posicao,
              noBox: false,
              progresso: parada.plano.volta - 1 + onde.x / comprimento,
            };
          });
          return { simulados, kmhDe, carrosNoDesenho, noPit, kmhNoPit, posicoesNaTela };
        };
        const { simulados, kmhDe, carrosNoDesenho, noPit, kmhNoPit, posicoesNaTela } = cenaEm(
          relogio.current,
          quadroAgora,
        );
        quadroDoPit.current = kmhNoPit;
        kmhNaTela.current = voce !== null && simulados[voce] ? Math.round(kmhDe(voce)) : null;
        // A câmera vai atrás do seu carro, suave; sem seguir, mostra a pista inteira.
        ultimasPosicoes.current = posicoesNaTela;
        // O carro em foco: o seu, ou outro que você escolheu na torre ou tocando nele.
        const alvo = focoAgora.current ?? voce;
        const meuNaPista = alvo !== null ? posicoesNaTela[alvo] : undefined;
        const meuNoPit = alvo !== null ? noPit.get(alvo) : undefined;
        const kmhAgora = carrosNoDesenho[alvo ?? -1]?.kmh ?? 0;
        // Câmera calma: presa no SEU carro (onde ele aparece na tela), sem girar nem tremer,
        // olhando um pouco à frente (mais na reta) e com zoom em faixa estreita.
        const livre = cameraLivre.current.livre;
        const naTela = meuNaPista?.ativo || meuNaPista?.parado;
        const seguir = !livre && seguindo && naTela && alvo !== null && meuNaPista;
        const [centroX, centroY] = centroQueSegue(
          cameraQueSegue.current,
          seguir
            ? {
                carro: meuNoPit
                  ? [meuNoPit.x, meuNoPit.y]
                  : ondeOCarroAparece(pista, alvo, meuNaPista.progresso),
                frente: meuNoPit
                  ? [
                      meuNoPit.x + Math.cos(meuNoPit.direcao),
                      meuNoPit.y + Math.sin(meuNoPit.direcao),
                    ]
                  : pontoNaLinhaIdeal(pista, meuNaPista.progresso + 0.01),
                kmh: kmhAgora,
              }
            : null,
          [mundo / 2, mundo / 2],
          parado ? 0 : segundos,
          zoomQueSegue.current ?? undefined,
        );
        const fatorDoZoom = escalaDoZoom(mundo);
        const zoomAlvo = seguir
          ? zoomPelaVelocidade(kmhAgora, zoomDaPista * aproximacao) * fatorDoZoom
          : 1;
        // O zoom da câmera calma anda sozinho; o seu (roda, pinça, botões) multiplica por cima.
        const zoomAntes = zoomQueSegue.current ?? camera.current?.zoom ?? zoomAlvo;
        zoomQueSegue.current = passoDoZoom(zoomAntes, zoomAlvo, segundos, fatorDoZoom);
        if (livre) {
          // Solta: fica onde você deixou; a câmera calma guarda o lugar para voltar sem pulo.
          camera.current = livre;
          cameraQueSegue.current.centro = [livre.x, livre.y];
          zoomQueSegue.current = livre.zoom;
        } else {
          camera.current = {
            x: centroX,
            y: centroY,
            zoom: zoomPreso(
              zoomQueSegue.current * (seguir ? cameraLivre.current.zoomExtra : 1),
              mundo,
            ),
            mundo,
          };
        }
        const cenario = circuitoReal
          ? cenarioDaPista(
              pista,
              corrida.circuito,
              circuitoReal.comprimento ?? 5,
              leve,
              corrida.pitCompleto,
            )
          : undefined;
        const quadroDoReplay = leitor.ativo
          ? quadroDaCorrida(corrida, voltas.current, leitor.relogio, pista, mapa, { voce, rivais })
          : null;
        const marcar = (posicoesDoQuadro: readonly PosicaoNaTela[], cam: CameraDaCorrida) => {
          const { escala } = vistaDaCamera(elemento.width, elemento.height, cam);
          const densidade = elemento.width / Math.max(1, elemento.clientWidth);
          for (const { carro, progresso } of marcas.current) {
            // Enquanto o carro está lá parado, ele mesmo marca o lugar; no replay, ainda não bateu.
            if (posicoesDoQuadro[carro]?.ativo) continue;
            const [x, y] = pontoNaLinhaIdeal(pista, progresso);
            desenharMarca(contexto, x, y, (7 * densidade) / escala);
          }
        };
        // Com a 1ª pessoa na tela, o 2D só conta o tempo (não desenha: alivia o PC lento).
        if (quadroDoReplay && !emPrimeiraPessoa.current) {
          const cena = cenaEm(leitor.relogio, quadroDoReplay);
          const seu = cena.posicoesNaTela[leitor.carro];
          const segue = cameraDoReplay.current;
          if (segue.corte !== leitor.corte) {
            segue.corte = leitor.corte;
            segue.segue = novaCameraQueSegue();
          }
          const deLonge = replayDeLonge.current;
          const [x, y] = centroQueSegue(
            segue.segue,
            seu && !deLonge
              ? {
                  carro: cena.noPit.has(leitor.carro)
                    ? [cena.noPit.get(leitor.carro)?.x ?? 0, cena.noPit.get(leitor.carro)?.y ?? 0]
                    : pontoNaLinhaIdeal(pista, seu.progresso),
                  frente: pontoNaLinhaIdeal(pista, seu.progresso + 0.004),
                  kmh: 0,
                }
              : null,
            [mundo / 2, mundo / 2],
            parado ? 0 : segundos,
          );
          const cam = {
            x,
            y,
            zoom: deLonge ? 1 : zoomPreso(5.5 * escalaDoZoom(mundo), mundo),
            mundo,
          };
          desenharCorrida(
            contexto,
            elemento.width,
            elemento.height,
            pista,
            cena.carrosNoDesenho,
            cena.posicoesNaTela,
            quadroDoReplay.chuva,
            {
              bandeira: quadroDoReplay.bandeira,
              trecho: quadroDoReplay.trecho,
              lider: quadroDoReplay.lider,
              safetyCar: quadroDoReplay.safetyCar?.fase,
              pistaMolhada: (quadroDoReplay.molhada ?? 0) > 0.5,
              agora: leitor.relogio * 1000,
              relogio: leitor.relogio,
              memoria: leitor,
              parado,
              camera: cam,
              cenario,
              pit: cena.noPit,
            },
          );
          marcar(cena.posicoesNaTela, cam);
        } else if (!emPrimeiraPessoa.current) {
          desenharCorrida(
            contexto,
            elemento.width,
            elemento.height,
            pista,
            carrosNoDesenho,
            posicoesNaTela,
            quadroAgora.chuva,
            {
              bandeira: quadroAgora.bandeira,
              trecho: quadroAgora.trecho,
              lider: quadroAgora.lider,
              safetyCar: quadroAgora.safetyCar?.fase,
              pistaMolhada: (quadroAgora.molhada ?? 0) > 0.5,
              agora,
              relogio: relogio.current,
              efeitos: efeitos.current,
              parado,
              camera: camera.current,
              cenario,
              linhaIdeal,
              pit: noPit,
              // Liberado nesta volta para alguém (pelo fim da anterior).
              drs:
                quadroAgora.drsAtivo === undefined
                  ? undefined
                  : { ...pista.zonaDoDrs, ativa: quadroAgora.drsAtivo },
            },
          );
          marcar(posicoesNaTela, camera.current);
        }

        // Pit Pop: a sua parada de perto, em cima da pista.
        if (
          minhaParada &&
          fotoDoMeu &&
          voce !== null &&
          relogio.current >= minhaParada.trabalho - ANTES_DO_PIT_POP
        ) {
          // A cena de uma parada que já acabou não volta: antes ela era recriada do zero
          // a cada quadro enquanto a parada ainda contava, e a saída do box piscava.
          if (
            pitPopFeito.current !== minhaParada.volta &&
            (!pitPop.current || pitPop.current.volta !== minhaParada.volta)
          ) {
            const mecanicos = corrida.carros[voce]?.mecanicos ?? 50;
            pitPop.current = {
              volta: minhaParada.volta,
              trabalho: minhaParada.trabalho,
              enviada: false,
              cena: new CenaDoPitPop({
                foto: fotoDoMeu,
                cor: cores[voce] ?? '#ff8000',
                cor2: '#17171b',
                base: 2 + ((100 - Math.min(100, Math.max(0, mecanicos))) / 100) * 1.2,
                parado: minhaParada.parado,
                conserto: consertoDaParada(voltas.current, voce, minhaParada.volta),
                lenta: minhaParada.lenta,
                antigo: minhaParada.antigo,
                novo: minhaParada.novo,
                jogavel: Boolean(fonte?.pitPop) && escolhaDoBoxAtual.current === 'jogar',
                hora: cenario?.hora ?? 'dia',
                leve,
                textos: tp,
              }),
            };
          }
        }
        const cena = pitPop.current;
        const telaP = telaDoPitPop.current;
        if (cena && telaP) {
          const u = relogio.current - cena.trabalho;
          const acabou =
            cena.cena.liberado !== undefined && u > cena.cena.liberado + DEPOIS_DO_PIT_POP;
          const visivel = u >= -ANTES_DO_PIT_POP && !acabou;
          // No 3D a parada acontece dentro da cena (a equipe em volta do carro): o 2D não
          // cobre a tela, só segue o minigame (o Espaço continua valendo aqui).
          const no3d = emPrimeiraPessoa.current;
          if (visivel !== pitPopVisivel.current) {
            pitPopVisivel.current = visivel;
            // O Espaço não aperta um botão que estava com o foco.
            if (visivel && document.activeElement instanceof HTMLElement)
              document.activeElement.blur();
          }
          if (pitPopNaTelaAgora.current !== (visivel && !no3d)) {
            pitPopNaTelaAgora.current = visivel && !no3d;
            setPitPopNaTela(visivel && !no3d);
          }
          const contextoP = telaP.getContext?.('2d') ?? null;
          if (visivel && no3d) {
            cena.cena.atualizar(u);
          } else if (visivel && contextoP) {
            const densidade = Math.min(2, window.devicePixelRatio || 1);
            const largura = Math.round(telaP.clientWidth * densidade);
            const altura = Math.round(telaP.clientHeight * densidade);
            if (largura > 0 && (telaP.width !== largura || telaP.height !== altura)) {
              telaP.width = largura;
              telaP.height = altura;
            }
            cena.cena.desenhar(contextoP, telaP.width, telaP.height, u, densidade);
          } else if (visivel) {
            cena.cena.atualizar(u);
          }
          // A jogada vai para o servidor, que confere e refaz a volta com o tempo novo.
          const jogada = cena.cena.jogada();
          if (jogada && !cena.enviada && fonte) {
            cena.enviada = true;
            const volta = cena.volta;
            void emFila(() => fonte.mudar(volta, { parada: jogada }))
              .then((refeitas) => {
                if (refeitas) aplicarRefeitas(refeitas);
              })
              .catch(() => undefined);
          }
          if (acabou) {
            pitPopFeito.current = cena.volta;
            pitPop.current = null;
          }
        }

        // O mini-mapa: a pista inteira, os setores e os carros.
        const mini = miniMapa.current;
        const contextoDoMini = mini?.getContext?.('2d') ?? null;
        if (mini && contextoDoMini && (seguindo || livre || leitor.ativo)) {
          desenharMiniMapa(
            contextoDoMini,
            mini.width,
            mini.height,
            pistaBase ?? pista,
            cores,
            quadroDoReplay?.posicoes ?? posicoes,
            voce,
            cenario?.setores,
            marcas.current,
          );
        }

        // Replay da sua ultrapassagem: guarda os últimos 3 s e, quando você ganha posição, repassa.
        if (leitor.ativo) {
          gravacao.current = [];
          replay.current = null;
        } else if (!leve && !parado && voce !== null) {
          const lista = gravacao.current;
          lista.push({
            agora,
            relogio: relogio.current,
            posicoes: posicoes.map((posicao, indice) => {
              const naTela = posicoesNaTela[indice];
              return { ...(naTela?.naSimulacao ? naTela : posicao) };
            }),
          });
          while (lista.length > 0 && agora - (lista[0]?.agora ?? agora) > 3000) lista.shift();
          const minha = ordemAgora.indexOf(voce);
          const antes = minhaPosicaoAntes.current;
          minhaPosicaoAntes.current = minha;
          const passado = ordemAgora[minha + 1];
          if (
            antes !== null &&
            minha >= 0 &&
            minha < antes &&
            !replay.current &&
            velocidade <= 2 &&
            meuNaPista?.ativo &&
            !meuNaPista.noBox &&
            passado !== undefined &&
            !posicoes[passado]?.noBox &&
            lista.length > 30
          ) {
            replay.current = { inicio: agora, quadros: lista.slice() };
            setReplayNaTela(true);
          }
        }
        const emReplay = replay.current;
        const telaR = telaDoReplay.current;
        const contextoR = telaR?.getContext?.('2d') ?? null;
        if (emReplay && telaR && contextoR) {
          const primeiro = emReplay.quadros[0]?.agora ?? emReplay.inicio;
          const duracao = emReplay.inicio - primeiro;
          // Em câmera um pouco lenta (0,7×), e some meio segundo depois do fim.
          const decorrido = (agora - emReplay.inicio) * 0.7;
          if (decorrido > duracao + 350) {
            replay.current = null;
            setReplayNaTela(false);
          } else {
            const momento = primeiro + Math.min(duracao, decorrido);
            const quadroGravado =
              emReplay.quadros.find((item) => item.agora >= momento) ?? emReplay.quadros.at(-1);
            const meu = quadroGravado?.posicoes[voce ?? -1];
            if (quadroGravado && meu) {
              const [rx, ry] = pista.pontoEm(meu.progresso);
              desenharCorrida(
                contextoR,
                telaR.width,
                telaR.height,
                pista,
                carrosNoDesenho.map((carro) => ({ ...carro, rotulo: null })),
                quadroGravado.posicoes,
                quadroAgora.chuva,
                {
                  agora: momento,
                  relogio: quadroGravado.relogio,
                  memoria: emReplay,
                  parado,
                  cenario,
                  camera: { x: rx, y: ry, zoom: 5 * escalaDoZoom(mundo), mundo },
                },
              );
            }
          }
        }
      }

      const acabou = todas && relogio.current >= limite;
      // Depois da bandeirada, uma vez só: redesenhar a cada quadro seguraria a troca de página.
      if (acabou ? !mostrouOFim : agora - ultimaLista > 300) {
        ultimaLista = agora;
        mostrouOFim = acabou;
        marcas.current = marcasAte(
          { voltas: voltas.current, tempoDaVolta: corrida.tempoDaVolta, mapa },
          relogio.current,
        );
        const ordem = acabou ? (voltas.current.at(-1)?.ordem ?? []) : ordemNaTela(posicoes);
        setQuadro({
          posicoes,
          ordem,
          voltaDoLider: Math.min(
            total,
            Math.max(0, Math.floor(posicoes[ordem[0] ?? 0]?.progresso ?? 0) + 1),
          ),
          esperando: !todas && limite - relogio.current < 0.01 && !pausado,
          relogio: relogio.current,
          kmhNoPit: quadroDoPit.current,
          kmh:
            kmhNaTela.current ?? (voce !== null ? (quadroAgora?.carros[voce]?.kmh ?? null) : null),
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
    pistaBase,
    mundo,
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
    meuNome,
    seguindo,
    linhaIdeal,
    mapa,
    zoomDaPista,
    aproximacao,
    fotosDosCarros,
    circuitoReal,
    leve,
    equipes,
    fotoDoMeu,
    tp,
    emFila,
    aplicarRefeitas,
    leitor,
    sincronizada,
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
    setBandeiradaRapida(true);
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
    relogio.current = -ARRANQUE;
    efeitos.current.limpar();
    comemorou.current = false;
    pitPopFeito.current = null;
    setTerminou(false);
    setCartaoFechado(false);
    setPausado(false);
  }

  const ultima = conhecidas.at(-1);
  const lider = quadro.ordem[0] ?? 0;
  // Quem ultrapassa desliza na torre (com um traço verde/vermelho), em vez de trocar de linha seco.
  const listaDaTorre = useRef<HTMLOListElement | null>(null);
  useDeslizarLinhas(listaDaTorre, quadro.ordem.join(','), { marcarQuemMudou: true });
  // O motor já entregou a volta em que você bate, mas a tela só conta quando o carro chega lá.
  const tempos = useMemo(
    () => ({ voltas: conhecidas, tempoDaVolta: corrida.tempoDaVolta, mapa }),
    [conhecidas, corrida, mapa],
  );
  const fimDoMeu = useMemo(
    () => (voce !== null && fonte ? fimDeProva(tempos, voce) : null),
    [tempos, voce, fonte],
  );
  const foraNaTela = fimDoMeu !== null && (terminou || quadro.relogio >= fimDoMeu.em);
  const meuFim = useFimDeProva(foraNaTela ? fimDoMeu : null, nome);
  const saldoFinal = terminou ? saldoDePosicoes(conhecidas, voce) : null;
  /** Na metade de trás, o resultado diz o que fazer na próxima. */
  function recadoDaCorrida() {
    if (voce === null || !fonte || !terminou || meuFim) return null;
    const chegada = conhecidas.at(-1)?.ordem.indexOf(voce) ?? -1;
    if (chegada < corrida.carros.length / 2) return null;
    const paradas = conhecidas.filter((volta) => volta.carros[voce]?.semOrdens).length;
    return paradas >= total / 4 ? t.recadoSemOrdens(paradas) : t.recadoMelhorar;
  }
  const minhaChegada = saldoFinal && {
    ganhou: Math.max(0, saldoFinal.saldo),
    bateu: nome(conhecidas.at(-1)?.ordem[saldoFinal.chegada]) || null,
    fim: meuFim,
    recado: recadoDaCorrida(),
  };
  const meu =
    voce === null
      ? undefined
      : (foraNaTela ? ultima : conhecidas.findLast((volta) => volta.carros[voce]?.tempo !== null))
          ?.carros[voce];
  // Kart nas corridas com combustível: sem bateria e sem Overtake.
  const kart =
    meu?.combustivel !== undefined && voce !== null && semEletrico(corrida.carros[voce]?.veiculo);
  const pneu = voce !== null ? pneuNaTela(conhecidas, voce, quadro.posicoes[voce]) : null;
  const indiceDoPainel = carroDoPainel ?? voce ?? lider;
  const estadoDoPainel = estadoNaTela(
    conhecidas,
    indiceDoPainel,
    quadro.posicoes[indiceDoPainel]?.progresso,
  );
  const pecasNaParada = meu?.pecas ? tempoDoConserto(meu.pecas) : 0;
  const minhaPosicao = voce !== null ? quadro.ordem.indexOf(voce) + 1 : 0;
  const distancia = voce !== null ? distanciaAteAFrente(conhecidas, voce) : null;
  const cargas = meu?.boosts ?? CARGAS_DE_BOOST;
  const ativoNaPista = Boolean(meu) && !foraNaTela;
  // A volta em que o seu carro está na tela: o boost vale nela, na hora.
  const andadas = conhecidas.length - 1;
  const voltaDoMeu =
    voce !== null
      ? Math.min(total, Math.max(1, Math.floor(quadro.posicoes[voce]?.progresso ?? 0) + 1))
      : 1;
  const sobraNoTanque =
    meu?.combustivel === undefined
      ? 0
      : sobraDeCombustivel(
          { combustivel: meu.combustivel, motor: decisao.motor },
          // `meu` é como o carro está depois da última volta calculada, que pode estar à
          // frente da que aparece na tela.
          {
            voltas: total,
            faltam: total - conhecidas.findLastIndex((volta) => volta.carros[voce ?? -1] === meu),
            kart,
          },
        );
  const boostNaVolta = Boolean(conhecidas[voltaDoMeu]?.carros[voce ?? -1]?.boost);
  const boostPendente = voltaDoMeu > andadas && decisao.boost;
  const overtake11 = temOvertakeNaHora(conhecidas);
  const semOrdens = Boolean(
    voce !== null &&
    (conhecidas[voltaDoMeu] ?? conhecidas[voltaDoMeu - 1])?.carros[voce]?.semOrdens,
  );
  // Overtake de 11 s: ligado só enquanto dura, não na volta inteira.
  const boostLigado = overtake11
    ? apertando ||
      (voce !== null && overtakeNoRelogio(conhecidas, voce, voltaDoMeu, quadro.relogio) !== null) ||
      boostPendente
    : boostNaVolta || boostPendente;
  const antes = voce !== null ? conhecidas[voltaDoMeu - 1]?.carros[voce] : undefined;
  const distanciaNaVolta =
    voce !== null ? distanciaAteAFrente(conhecidas.slice(0, voltaDoMeu), voce) : null;
  const podeBoost = Boolean(
    !kart &&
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

  // Os estouros: cada acerto do seu carro (ultrapassagem, DRS na hora, box rápido,
  // largada boa) aparece na hora em que a volta acaba na tela, com combo e um plim.
  const [estouro, setEstouro] = useState<Estouro | null>(null);
  const contadas = useRef<number | null>(null);
  const acabadas = Math.min(andadas, voltaDoMeu - 1);
  useEffect(() => {
    if (voce === null || !fonte) return;
    // Quem volta no meio da corrida não ganha estouros das voltas que já passaram.
    if (contadas.current === null || acabadas < contadas.current) {
      contadas.current = acabadas;
      return;
    }
    let novo: Estouro | null = null;
    for (let volta = contadas.current + 1; volta <= acabadas; volta += 1) {
      novo = estouroDaVolta(voltas.current, voce, volta) ?? novo;
    }
    contadas.current = acabadas;
    if (!novo) return;
    setEstouro(novo);
    tocarPlim(novo.combo);
    const sumir = setTimeout(() => setEstouro(null), 2400);
    return () => clearTimeout(sumir);
  }, [acabadas, voce, fonte]);
  const ultimaVolta = voltaDoMeu >= total;
  const boxMarcadoNaTela = boxAgendado && boxAgendado.volta >= voltaDoMeu ? boxAgendado : null;
  const planoNaTela = boxMarcadoNaTela
    ? null
    : proximaDoPlano(plano, Math.max(voltaDoMeu, andadas), canceladas);

  // O Duelo de DRS na volta em que o seu carro passa pela zona.
  const temporada = temDueloDeDrs(conhecidas);
  // Asa ativa de 2026 (versão 14 em diante): sem DRS, a largada já avisa.
  const asaAtiva = conhecidas[0]?.asaAtiva === true;
  // Motor realista (versão 12 em diante): a volta traz a velocidade média e o Overtake Mode vale.
  const realista =
    asaAtiva || Boolean(conhecidas[1]?.carros.some((carro) => carro.kmh !== undefined));
  // Overtake de 11 s: a distância que vale é a da passagem pela linha, a mesma que o
  // servidor confere (qualquer carro à frente na pista, retardatário incluído).
  const distanciaDoOvertake =
    overtake11 && voce !== null
      ? distanciaNaLinha(conhecidas, voce, voltaDoMeu, corrida.tempoDaVolta)
      : distanciaNaVolta;
  // Overtake de 11 s: um por volta (o motor só guarda uma hora de aperto por volta).
  // O que sobrou do da volta passada não conta: quando ele acaba, dá para ligar outro.
  const usadoNaVoltaDoOvertake =
    overtake11 && voce !== null && usouNaVolta(conhecidas, voce, voltaDoMeu);
  // Na volta em que o carro entra no box, o Overtake não liga.
  const noBoxNaVolta = (conhecidas[voltaDoMeu]?.carros[voce ?? -1]?.box ?? null) !== null;
  const bandeiraBloqueia = overtake11
    ? bandeiraSemOvertake(conhecidas, voltaDoMeu)
    : (conhecidas[voltaDoMeu - 1]?.bandeira ?? 'verde') !== 'verde';
  const podeOvertake = Boolean(
    !kart &&
    !usadoNaVoltaDoOvertake &&
    !(overtake11 && noBoxNaVolta) &&
    realista &&
    fonte &&
    antes &&
    antes.tempo !== null &&
    antes.bateria >= OVERTAKE_MODE.gasto &&
    distanciaDoOvertake !== null &&
    distanciaDoOvertake <= OVERTAKE_MODE.janela &&
    voltaDoMeu >= 2 &&
    !bandeiraBloqueia &&
    voltaDoMeu >= Math.max(1, andadas - 1),
  );
  const janela =
    temporada && pista && voce !== null
      ? janelaDoDrs(pista.zonaDoDrs, quadro.posicoes[voce]?.progresso ?? 0)
      : null;
  const drsLiberado = Boolean(
    janela && voce !== null && drsLiberadoNa(conhecidas, voce, janela.volta),
  );
  const usadoNaVolta = janela ? drsUsado[janela.volta] : undefined;
  const asaNaVolta = janela ? conhecidas[janela.volta]?.carros[voce ?? -1]?.asaAberta : undefined;
  const voltaAnterior = janela ? conhecidas[janela.volta - 1] : undefined;
  const drsNaPista = Boolean(
    janela &&
    janela.volta >= VOLTA_DO_DRS &&
    !voltaAnterior?.chuva &&
    (voltaAnterior?.bandeira ?? 'verde') === 'verde' &&
    voltaAnterior?.carros.some((carro) => carro.drs),
  );
  const atacante = janela && voce !== null ? atacanteNa(conhecidas, voce, janela.volta) : null;
  const drsAceso = Boolean(
    janela && drsLiberado && usadoNaVolta === undefined && janela.fase !== 'longe',
  );
  const textoDoDrs =
    usadoNaVolta !== undefined
      ? t.drsResultado(asaNaVolta ?? usadoNaVolta)
      : drsLiberado
        ? t.drsPronto
        : janela && janela.volta < VOLTA_DO_DRS
          ? t.drsAntesDaVolta(VOLTA_DO_DRS)
          : drsNaPista
            ? t.drsLonge
            : t.drsDesabilitado;

  // Velocidade e tempos do seu carro.
  const meuNaTela = voce !== null ? quadro.posicoes[voce] : undefined;
  const tempoAntes = voce !== null ? conhecidas[voltaDoMeu - 1]?.carros[voce]?.tempo : null;
  const tempoDepois = voce !== null ? conhecidas[voltaDoMeu]?.carros[voce]?.tempo : null;
  const duracaoDaVolta =
    typeof tempoAntes === 'number' && typeof tempoDepois === 'number'
      ? tempoDepois - tempoAntes
      : corrida.tempoDaVolta;
  const kmhNaPista =
    pista && meuNaTela?.ativo
      ? typeof quadro.kmhNoPit === 'number'
        ? quadro.kmhNoPit
        : meuNaTela.noBox
          ? 80
          : typeof quadro.kmh === 'number'
            ? Math.round(quadro.kmh)
            : circuitoReal?.comprimento
              ? // A velocidade de verdade: o comprimento real da pista e o tempo desta volta.
                velocidadeDeVerdade(
                  pista,
                  circuitoReal,
                  meuNaTela.progresso,
                  conhecidas[voltaDoMeu]?.carros[voce ?? -1]?.kmh ??
                    velocidadeMedia(circuitoReal, duracaoDaVolta),
                )
              : Math.round(
                  pista.velocidadeEm(meuNaTela.progresso) *
                    Math.min(1.05, corrida.tempoDaVolta / Math.max(1, duracaoDaVolta)),
                )
      : 0;
  const voltaCorrendo =
    typeof tempoAntes === 'number' ? Math.max(0, quadro.relogio - tempoAntes) : null;
  // Na largada o carro sai parado: o velocímetro sobe ~45 km/h por segundo, sem pular para a reta.
  // Conta da arrancada na vaga do grid (o relógio começa em −ARRANQUE), não da linha.
  const kmh =
    voltaDoMeu === 1 && voltaCorrendo !== null
      ? Math.min(kmhNaPista, Math.round(Math.max(0, quadro.relogio + ARRANQUE) * 45))
      : kmhNaPista;
  const fechouAntes = voce !== null ? conhecidas[voltaDoMeu - 1]?.carros[voce]?.tempo : null;
  const fechouAntesDela = voce !== null ? conhecidas[voltaDoMeu - 2]?.carros[voce]?.tempo : null;
  const ultimaFechada =
    voltaDoMeu > 1 && typeof fechouAntes === 'number' && typeof fechouAntesDela === 'number'
      ? fechouAntes - fechouAntesDela
      : null;
  const textoDoObjetivo =
    carreira && voce !== null
      ? objetivoNoTexto(
          carreira.objetivo,
          nome(carreira.rival),
          locale.startsWith('en') ? 'en' : 'pt',
        )
      : undefined;

  /**
   * Abre o DRS: vale do aviso (antes da zona) até o fim da reta. Antes da zona
   * abre na hora em que ela começa (bom); logo no começo dela é perfeito; tarde
   * rende menos. O lado do ataque e a defesa ficam com a equipe.
   */
  async function abrirDrs() {
    if (voce === null || !pista) return;
    const agora = posicaoNoRelogio(
      voltas.current,
      voce,
      relogio.current,
      corrida.tempoDaVolta,
      mapa,
    );
    const naHora = janelaDoDrs(pista.zonaDoDrs, agora.progresso);
    const volta = naHora.volta;
    if (naHora.fase === 'longe' || drsUsado[volta] !== undefined) return;
    if (!drsLiberadoNa(voltas.current, voce, volta)) return;
    const qualidade = naHora.fase === 'antes' ? 0.85 : Math.max(0.5, naHora.qualidade);
    const ataque: LadoDoDuelo = Math.random() < 0.5 ? 'dentro' : 'fora';
    setDrsUsado((atual) => ({ ...atual, [volta]: qualidade }));
    if (volta > voltas.current.length - 1) {
      setDecisao((atual) => ({ ...atual, drs: qualidade, ataque }));
      return;
    }
    await mudarVolta(volta, { drs: qualidade, ataque });
  }

  function cancelarPlano(volta: number) {
    setCanceladas((atual) => new Set([...atual, volta]));
  }

  async function usarBoost() {
    setAviso(null);
    const volta = voltaDoMeu;
    if (voce !== null && volta <= voltas.current.length - 1)
      simulacao.current?.comandar({ tipo: 'TOGGLE_OVERTAKE', carro: voce, ligado: true });
    if (volta > voltas.current.length - 1) {
      setDecisao((atual) => ({ ...atual, boost: true, ...(overtake11 ? { overtakeEm: 0 } : {}) }));
      return;
    }
    // Overtake de 11 s: vai a hora do aperto, e liga dali (não na volta inteira).
    const overtakeEm =
      overtake11 && voce !== null
        ? segundosNaVolta(voltas.current, voce, volta, relogio.current)
        : undefined;
    if (overtake11) setApertando(true);
    const refeitas = await mudarVolta(volta, {
      boost: true,
      ...(overtakeEm === undefined ? {} : { overtakeEm }),
    });
    setApertando(false);
    const pegou = overtake11
      ? voce !== null && usouNaVolta(voltas.current, voce, volta)
      : refeitas?.[0]?.carros[voce ?? -1]?.boost;
    if (refeitas && voce !== null && !pegou) {
      setAviso(realista ? t.overtakeNaoPegou : t.boostNaoPegou);
    }
  }

  async function confirmarBox(composto: Composto) {
    setConfirmandoBox(null);
    const volta = voltaDoMeu;
    const alvo = volta + 1;
    setBoxAgendado({ volta, composto });
    ultimaParada.current = volta;
    if (voce !== null)
      simulacao.current?.comandar({ tipo: 'REQUEST_PIT', carro: voce, volta: alvo });
    const conserto = meu?.pecas ? { conserto: consertar } : {};
    if (alvo <= voltas.current.length - 1) await mudarVolta(alvo, { box: composto, ...conserto });
    else setDecisao((atual) => ({ ...atual, box: composto, ...conserto }));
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
    if (voce !== null) simulacao.current?.comandar({ tipo: 'SET_ENGINE_MODE', carro: voce, modo });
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
  const secando = voltaNaTela?.molhada !== undefined;
  // O tempo no 3D: o da volta na tela ou, no replay, o da volta do lance.
  const voltaDoTempo = trechoNaTela ? conhecidas[trechoNaTela.volta] : voltaNaTela;
  const tempoAgora = useRef(voltaDoTempo);
  useEffect(() => {
    tempoAgora.current = voltaDoTempo;
  }, [voltaDoTempo]);
  // A 1ª pessoa lê o relógio e as voltas daqui, a cada quadro (sincronia com o 2D).
  useEffect(() => {
    emPrimeiraPessoa.current = primeiraPessoa;
  }, [primeiraPessoa]);

  // Quem sai da tela cheia pelo aparelho (Esc, gesto de voltar) também sai do modo ampliado.
  useEffect(() => {
    const aoMudar = () => {
      if (!document.fullscreenElement) setAmpliado(false);
    };
    document.addEventListener('fullscreenchange', aoMudar);
    return () => document.removeEventListener('fullscreenchange', aoMudar);
  }, []);

  function ampliar(ligado: boolean) {
    setAmpliado(ligado);
    // No iPhone não há tela cheia de elemento: o CSS cobre a janela do mesmo jeito.
    if (ligado) void caixa.current?.requestFullscreen?.().catch(() => undefined);
    else if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }
  // Fora do PC leve, o 3D já começa a carregar escondido logo depois que a corrida abre.
  useEffect(() => {
    if (voce === null || !pista || nivelDo3d() === 'leve') return;
    const espera = window.setTimeout(() => setMontar3d(true), 2500);
    return () => window.clearTimeout(espera);
  }, [voce, pista]);
  useEffect(() => {
    if (!montar3d || voce === null) return;
    return abrirPonte({
      corrida: {
        circuito: corrida.circuito,
        carros: corrida.carros,
        voltas: corrida.voltas,
        tempoDaVolta: corrida.tempoDaVolta,
      },
      voce,
      voltas: () => voltas.current,
      relogio: () => relogio.current,
      chuva: () => Boolean(tempoAgora.current?.chuva),
      molhada: () => tempoAgora.current?.molhada ?? null,
      simulacao: () => simulacao.current,
      visivel: () => emPrimeiraPessoa.current,
      pitPop: () => {
        const atual = pitPop.current;
        return atual ? { cena: atual.cena, trabalho: atual.trabalho, volta: atual.volta } : null;
      },
      apertarPorca: () => apertarPorca(),
      tecla: (evento) => atalhos.current(evento),
      aoFicarPronto: () => setPistaNo3d(corrida.circuito),
      // O foco da câmera é um só para o 2D e o 3D.
      foco: () => focoAgora.current,
      focar: (indice) => focar(indice),
      leitor,
    });
  }, [montar3d, corrida, voce, focar, apertarPorca, leitor]);

  // Onde o replay passa: no 3D, se ele está pronto e o computador aguenta; senão, na pista de cima.
  const vistaDoReplay = useRef({ antes: false, no3d: false });
  function assistir(trechos: readonly Trecho[], origem: OrigemDoReplay = 'ao-vivo') {
    if (!leitor.ativo)
      vistaDoReplay.current = {
        antes: primeiraPessoa,
        no3d: pronto3d && nivelDaCorrida() !== 'leve',
      };
    replayDeLonge.current = false;
    setVerMomentos(false);
    leitor.abrir(trechos, origem);
  }
  const assistirAo = (momento: Acontecimento | undefined) => {
    const trecho = momento && trechoDoAcontecimento(tempos, momento);
    if (trecho) assistir([trecho]);
  };
  useEffect(() => {
    verAcontecimento.current = (id) =>
      assistirAo(acontecimentosAte(tempos, relogio.current).find((item) => item.id === id));
  });
  const viaReplay = useRef(false);
  useEffect(() => {
    const vista = vistaDoReplay.current;
    if (trechoNaTela) {
      // O replay pedido dentro do 3D (tecla R) fica no 3D.
      if (!viaReplay.current && emPrimeiraPessoa.current && !vista.no3d && pronto3d)
        vistaDoReplay.current = { antes: true, no3d: nivelDaCorrida() !== 'leve' };
      viaReplay.current = true;
      setPrimeiraPessoa(vistaDoReplay.current.no3d && leitor.naCena(trechoNaTela.carro));
    } else if (viaReplay.current) {
      viaReplay.current = false;
      setPrimeiraPessoa(vista.antes);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando o trecho muda
  }, [trechoNaTela]);
  const trocarCameraDoReplay = () => {
    if (primeiraPessoa) {
      // O C do 3D passa para a câmera seguinte.
      quadro3d.current?.contentWindow?.dispatchEvent(new KeyboardEvent('keydown', { key: 'c' }));
    } else {
      replayDeLonge.current = !replayDeLonge.current;
    }
  };
  const climaNaTela = voltaNaTela?.clima === 'forte' ? t.chuvaForte : t.chuva;

  // A bandeira da volta do líder: some na verde, menos na relargada; quadriculada no fim.
  const relargou = Boolean(voltaNaTela?.eventos.some((evento) => evento.tipo === 'relargada'));
  const naPista = bandeiraEm(tempos, quadro.voltaDoLider, quadro.relogio).bandeira;
  const bandeiraNaTela: BandeiraNaTela | null = terminou
    ? 'quadriculada'
    : naPista && naPista !== 'verde'
      ? naPista
      : relargou
        ? 'verde'
        : null;
  const termoDaBandeira = bandeiraNaTela
    ? termosNoIdioma().find((termo) => termo.id === BANDEIRA_NA_TELA[bandeiraNaTela].termo)
    : undefined;

  const momentosNaTela = useMemo(
    () => momentosAte(tempos, quadro.relogio, { voce, rivais }),
    [tempos, quadro.relogio, voce, rivais],
  );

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
  // Os avisos contam só o que a tela já mostrou: a volta seguinte vem pronta do motor antes disso.
  const jaFoi = (tipo: EventoAoVivo['tipo'], carro?: number) =>
    momentosNaTela.some(
      ({ evento, volta }) =>
        evento.tipo === tipo && volta >= andadas && (carro === undefined || evento.carro === carro),
    );
  const neutraNaTela =
    proximaNeutra &&
    (naPista === proximaNeutra || jaFoi(proximaNeutra === 'sc' ? 'safety-car' : 'vsc'));
  const avisos: { bandeira: IdDaBandeira; texto: string }[] = [];
  // Passou no box nesta volta: a asa já é nova, e só uma batida depois disso conta.
  const asaRuim = (antes?.dano && !meu?.box) || (voce !== null && jaFoi('dano', voce));
  if (asaRuim && meu?.dano) avisos.push({ bandeira: 'preta-laranja', texto: t.dano });
  if (voce !== null && jaFoi('bandeira-azul', voce)) {
    avisos.push({ bandeira: 'azul', texto: t.azul });
  }
  if (naPista === 'vermelha') avisos.push({ bandeira: 'vermelha', texto: t.vermelha });
  else if (neutraNaTela && proximaNeutra) {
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
    {
      objetivo: textoDoObjetivo,
      rival: carreira?.rival,
      progresso: fonte && voce !== null ? quadro.posicoes[voce]?.progresso : undefined,
      narracao: true,
      tanque: meu?.combustivel !== undefined ? { voltas: total, kart } : undefined,
      relogio: { t: quadro.relogio, tempoDaVolta: corrida.tempoDaVolta, mapa },
    },
  );
  // Nas luzes não dá para pausar nem pular: a largada é na hora.
  const podePausar = !sincronizada && !terminou && !largada;

  // Sair pergunta antes: a corrida pausa enquanto a pergunta está aberta.
  const [saida, setSaida] = useState<{
    sair: () => void;
    cancelar?: () => void;
    pausadoAntes: boolean;
  } | null>(null);
  function pedirSair(sair: () => void, cancelar?: () => void) {
    if (!fonte || terminou) {
      sair();
      return;
    }
    if (podePausar) setPausado(true);
    setSaida({ sair, pausadoAntes: pausado, ...(cancelar ? { cancelar } : {}) });
  }
  const sairDaTela = sincronizada ? sincronizada.aoSair : aoSair;

  // O Voltar do navegador abre a mesma pergunta (ajustado no render, sem efeito).
  const [pedidoVisto, setPedidoVisto] = useState(pedidoDeSaida);
  if (pedidoDeSaida !== pedidoVisto) {
    setPedidoVisto(pedidoDeSaida);
    if (pedidoDeSaida) pedirSair(pedidoDeSaida.aoConfirmar, pedidoDeSaida.aoCancelar);
  }

  // "Terminar no automático" da corrida pausada: abre já pulando para o fim.
  const terminouAoAbrir = useRef(false);
  useEffect(() => {
    if (!terminarAoAbrir || !fonte || terminouAoAbrir.current) return;
    terminouAoAbrir.current = true;
    void pularParaOFim();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terminarAoAbrir, fonte]);

  // Trocou de aba, minimizou ou bloqueou o celular: a corrida pausa sozinha.
  useEffect(() => {
    if (!podePausar || !fonte) return;
    const aoEsconder = () => {
      if (document.visibilityState === 'hidden') setPausado(true);
    };
    document.addEventListener('visibilitychange', aoEsconder);
    return () => document.removeEventListener('visibilitychange', aoEsconder);
  }, [podePausar, fonte]);

  // Quantas vezes cada carro já parou no box (até a volta do líder na tela).
  const paradasPorCarro = new Map<number, number>();
  for (const volta of conhecidas.slice(0, quadro.voltaDoLider + 1)) {
    for (const evento of volta.eventos) {
      if (evento.tipo === 'parada' && evento.carro !== undefined) {
        paradasPorCarro.set(evento.carro, (paradasPorCarro.get(evento.carro) ?? 0) + 1);
      }
    }
  }

  // A faixa grande: na hora em que acontece. A sua batida vem antes de qualquer outra; depois, a
  // mais forte.
  const seuFim = (evento: EventoAoVivo) =>
    evento.carro === voce && ['batida', 'quebra', 'furo'].includes(evento.tipo);
  const faixa = terminou
    ? undefined
    : momentosNaTela
        .filter(
          ({ evento, em }) =>
            FAIXAS.includes(evento.tipo) && quadro.relogio < em + TEMPO_DA_FAIXA * velocidade,
        )
        .sort(
          (a, b) =>
            Number(seuFim(b.evento)) - Number(seuFim(a.evento)) ||
            FAIXAS.indexOf(a.evento.tipo) - FAIXAS.indexOf(b.evento.tipo) ||
            b.em - a.em,
        )[0];
  const trechoDaFaixa = faixa && trechoDoAcontecimento(tempos, faixa);

  // O cartão de quando a sua corrida acaba antes, e quem dá para seguir dali em diante.
  const comCartao =
    foraNaTela &&
    fimDoMeu !== null &&
    !terminou &&
    !cartaoFechado &&
    !trechoNaTela &&
    !verMomentos &&
    !verGrid &&
    quadro.relogio >= fimDoMeu.em + ATE_O_CARTAO * velocidade;
  const paraSeguir: CarroParaSeguir[] = [];
  if (foraNaTela && fimDoMeu && voce !== null) {
    const ordemAntes = conhecidas[fimDoMeu.volta - 1]?.ordem ?? [];
    const naFrente = ordemAntes
      .slice(0, Math.max(0, ordemAntes.indexOf(voce)))
      .findLast((indice) => quadro.posicoes[indice]?.ativo);
    const juntar = (indice: number | undefined, por: CarroParaSeguir['por']) => {
      if (indice === undefined || indice === voce || !quadro.posicoes[indice]?.ativo) return;
      if (!paraSeguir.some((item) => item.indice === indice)) paraSeguir.push({ indice, por });
    };
    for (const rival of rivais) juntar(rival, 'rival');
    juntar(lider, 'lider');
    juntar(naFrente, 'aFrente');
  }
  const verASuaBatida = () => {
    setCartaoFechado(false);
    assistirAo(momentosNaTela.findLast(({ evento, em }) => seuFim(evento) && em === fimDoMeu?.em));
  };
  const irParaOResultado = () => {
    setCartaoFechado(true);
    void pularParaOFim();
  };
  const textoDoTrecho = (() => {
    if (!trechoNaTela) return null;
    const { tipo, carro, volta } = trechoNaTela;
    const evento = conhecidas[volta]?.eventos.find(
      (item) =>
        item.tipo === tipo &&
        (item.carro === carro || item.carro === undefined) &&
        (tipo !== 'ultrapassagem' || item.alvo === trechoNaTela.alvo),
    );
    return evento ? tc.evento(evento, nome) : null;
  })();

  // Os atalhos do teclado: Espaço (ou ↑ → ← D) abre o DRS aceso, B boost nas antigas, P box, 1 2 3 motor, Z câmera, Espaço e Esc pausam.
  // Junto com o desenho: a tecla já vale quando o botão acende.
  useLayoutEffect(() => {
    atalhos.current = (evento: KeyboardEvent) => {
      const alvo = evento.target as HTMLElement | null;
      if (
        evento.ctrlKey ||
        evento.metaKey ||
        evento.altKey ||
        (alvo && ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName)) ||
        // A pergunta de sair aberta: as teclas são dela (Esc continua a corrida).
        alvo?.closest?.('dialog')
      ) {
        return;
      }
      const tecla = evento.key.toLowerCase();
      if (tecla === 'escape' && confirmandoBox) {
        setConfirmandoBox(null);
        return;
      }
      // No replay, Esc sai e Espaço pausa o replay (a corrida não é mexida).
      if (leitor.ativo && (tecla === 'escape' || tecla === ' ')) {
        if (tecla === ' ' && alvo?.tagName === 'BUTTON') return;
        evento.preventDefault();
        if (tecla === ' ') leitor.pausar();
        else leitor.sair();
        return;
      }
      if (tecla === 'escape' && verMomentos) {
        setVerMomentos(false);
        return;
      }
      // Espaço abre o DRS quando ele está aceso; fora disso, pausa.
      if (tecla === ' ' && jogando && drsAceso && alvo?.tagName !== 'BUTTON') {
        evento.preventDefault();
        void abrirDrs();
        return;
      }
      if ((tecla === ' ' || tecla === 'escape') && podePausar) {
        // Espaço num botão aperta o botão; fora dele, pausa.
        if (tecla === ' ' && alvo?.tagName === 'BUTTON') return;
        evento.preventDefault();
        // Tecla segurada não pausa e despausa sem parar, e o Espaço de quem largou tarde não pausa.
        if (evento.repeat) return;
        if (tecla === ' ' && performance.now() < espacoPausaDesde.current) return;
        setPausado((valor) => !valor);
        return;
      }
      if (tecla === 'z' && voce !== null) {
        trocarVista();
        return;
      }
      if (tecla === '+' || tecla === '=' || tecla === '-' || tecla === '_') {
        darZoom(tecla === '-' || tecla === '_' ? 1 / PASSO_DO_ZOOM : PASSO_DO_ZOOM);
        return;
      }
      if (tecla === 't') {
        setLinhaIdeal((valor) => !valor);
        return;
      }
      if (tecla === 'g') {
        setVerGrid((valor) => !valor);
        return;
      }
      if (!jogando) return;
      if (temporada && ['arrowleft', 'arrowright', 'arrowup', 'd'].includes(tecla)) {
        evento.preventDefault();
        void abrirDrs();
      } else if (!temporada && !realista && tecla === 'b' && podeBoost && !boostLigado) {
        void usarBoost();
      } else if (realista && tecla === 'o' && podeOvertake && !boostLigado) {
        void usarBoost();
      } else if (tecla === 'p' && !ultimaVolta && !confirmandoBox) {
        primeiroPneu.current?.focus();
      } else if (['1', '2', '3'].includes(tecla)) {
        const modo = MODOS_DO_MOTOR[Number(tecla) - 1];
        if (modo) void mudarMotor(modo);
      }
    };
  });

  // A dica da primeira corrida sai sozinha: quem não toca em "Entendi" não fica com ela na tela.
  const dicaNaTela = dica && !faixa && Boolean(fonte) && !terminou && !largada;
  useEffect(() => {
    dicaSegura.current = dicaNaTela && !sincronizada;
    return () => {
      dicaSegura.current = false;
    };
  }, [dicaNaTela, sincronizada]);

  const dicas: { tecla: string | null; texto: string }[] = asaAtiva
    ? [
        { tecla: '3', texto: t.primeiraDica.motor },
        ...(kart ? [] : [{ tecla: 'O', texto: t.primeiraDica.overtake }]),
        { tecla: 'P', texto: t.primeiraDica.box },
        { tecla: null, texto: t.primeiraDica.pressa },
      ]
    : [{ tecla: null, texto: t.atalhos }];
  const dicaAtual = dicas[Math.min(passoDaDica, dicas.length - 1)];
  function avancarDica() {
    if (passoDaDica >= dicas.length - 1) fecharDica();
    else setPassoDaDica(passoDaDica + 1);
  }

  // As setas do mapa: o carro logo à frente ou atrás do que a câmera acompanha.
  const acompanharVizinho = (passo: number) => {
    const ordem = quadro.ordem;
    const aqui = ordem.indexOf(indiceDoPainel);
    const proximo = ordem[(aqui + passo + ordem.length) % ordem.length];
    if (proximo !== undefined) focar(proximo);
  };

  const posicoes = (
    <ol ref={listaDaTorre} className={st.linhasDaTorre} aria-label={t.posicoes}>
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
          <li key={indice} data-linha={indice} className={st.itemDaTorre}>
            <div
              className={`${st.linhaDaTorre} ${
                indice === voce ? st.linhaSua : ehRival(indice) ? st.linhaRival : ''
              } ${naTela && !naTela.ativo ? st.linhaFora : ''} ${
                indice === indiceDoPainel ? st.linhaNoPainel : ''
              }`}
              role="button"
              tabIndex={0}
              aria-pressed={indice === indiceDoPainel}
              onClick={() => {
                focar(indice);
                setPainelAberto(true);
              }}
              onKeyDown={(evento) => {
                if (evento.key !== 'Enter' && evento.key !== ' ') return;
                evento.preventDefault();
                focar(indice);
                setPainelAberto(true);
              }}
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
                    ? `${corrida.carros[indice]?.piloto?.nome} · ${corrida.carros[indice]?.nomeDaEquipe ?? equipePorId(corrida.carros[indice]?.equipe ?? null)?.nome ?? ''}`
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
                  className={st.pneuNaTorre}
                  title={`${tc.pneus[estado.composto].nome} · ${t.paradas(paradasPorCarro.get(indice) ?? 0)}`}
                >
                  <span
                    className={styles.bolinhaDoPneu}
                    style={{ borderColor: COR_DO_PNEU[estado.composto] }}
                  />
                  {(paradasPorCarro.get(indice) ?? 0) > 0 && (
                    <small>{paradasPorCarro.get(indice)}</small>
                  )}
                </span>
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
            onClick={() => sairDaTela && pedirSair(sairDaTela)}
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
        {(chovendo || secando) && (
          <span className={st.chipDaChuva}>{chovendo ? climaNaTela : t.secando}</span>
        )}
        {carreira && (
          <span className={st.chipDaCarreira} title={textoDoObjetivo}>
            {t.gp(carreira.gp + 1, carreira.total)} · {t.objetivo}: {textoDoObjetivo}
          </span>
        )}
        <p className="apenas-leitor" aria-live="polite">
          {bandeiraNaTela ? t.bandeiraAtual(t.bandeiras[bandeiraNaTela]) : ''}
        </p>
        {fonte && voce !== null && meu && (
          <p className={st.posicaoNaBarra}>
            {foraNaTela ? (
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
          {fonte && !terminou && !largada && !dicaNaTela && (
            <button
              type="button"
              className={st.botaoDaBarra}
              aria-label={t.reverDicas}
              title={t.reverDicas}
              onClick={() => {
                setPassoDaDica(0);
                setDica(true);
              }}
            >
              ?
            </button>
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
          {voce !== null && pista && (
            <button
              type="button"
              className={st.botaoDaBarra}
              title={t.primeiraPessoaDica}
              aria-pressed={primeiraPessoa}
              onClick={() => {
                setMontar3d(true);
                ampliar(false);
                setPrimeiraPessoa((valor) => !valor);
              }}
            >
              {primeiraPessoa ? t.voltarAo2d : t.primeiraPessoa}
            </button>
          )}
          {!largada && !mostrandoResultado && (
            <button type="button" className={st.botaoDaBarra} onClick={() => ampliar(true)}>
              ⛶ {t.telaCheia}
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

      <div
        ref={caixa}
        className={st.mapa}
        data-replay={trechoNaTela ? 'sim' : 'nao'}
        data-ampliado={ampliado || undefined}
      >
        <canvas ref={canvas} className={st.canvas} role="img" aria-label={t.mapa(nomeDaPista)} />
        <div className={st.vinheta} aria-hidden="true" />
        {/* Nas luzes e no resultado, o painel do carro sai da frente (nada embaixo de nada). */}
        {corrida.carros[indiceDoPainel] && !largada && !terminou && (
          <PainelDoCarro
            carro={corrida.carros[indiceDoPainel]}
            estado={estadoDoPainel}
            nome={nome(indiceDoPainel)}
            cor={cores[indiceDoPainel] ?? 'var(--cor-corrida)'}
            ehVoce={indiceDoPainel === voce}
            aberto={painelAberto}
            idioma={locale.startsWith('en') ? 'en' : 'pt'}
            aoAlternar={() => setPainelAberto((valor) => !valor)}
            aoVoltarAoSeu={voce !== null && indiceDoPainel !== voce ? () => focar(null) : undefined}
          />
        )}
        {montar3d && voce !== null && (
          <iframe
            ref={quadro3d}
            // Uma página = uma pista: outro circuito desmonta o 3D (e solta a placa de vídeo).
            key={corrida.circuito}
            className={st.primeiraPessoa}
            data-visivel={primeiraPessoa ? 'sim' : 'nao'}
            // Até o 1º quadro do 3D, o 2D continua na tela (escurecido); aí entra em fade.
            data-pronto={pronto3d ? 'sim' : 'nao'}
            aria-hidden={!primeiraPessoa}
            tabIndex={primeiraPessoa ? 0 : -1}
            src={`/primeira-pessoa.html?de=tela&nivel=${nivelDaCorrida()}${locale.startsWith('en') ? '&lang=en' : ''}`}
            title={t.primeiraPessoaRotulo}
          />
        )}
        {ampliado && (
          <button type="button" className={st.telaCheia} onClick={() => ampliar(false)}>
            {t.sairDaTelaCheia}
          </button>
        )}
        {primeiraPessoa && !pronto3d && (
          <p className={st.carregando3d} role="status">
            {t.carregando3d}
          </p>
        )}
        {!leve && (
          <div className={st.replay} data-visivel={replayNaTela ? 'sim' : 'nao'} aria-hidden="true">
            <canvas ref={telaDoReplay} width={640} height={400} />
            <span>REPLAY</span>
          </div>
        )}
        <div className={st.pitPop} data-visivel={pitPopNaTela ? 'sim' : 'nao'}>
          <canvas
            ref={telaDoPitPop}
            role="img"
            aria-label={tp.rotulo}
            onPointerDown={(evento) => {
              if (apertarPorca()) evento.preventDefault();
            }}
          />
          {fonte?.pitPop && (
            <button
              type="button"
              className={st.escolhaDoBox}
              aria-pressed={escolhaDoBox === 'jogar'}
              onPointerDown={(evento) => evento.stopPropagation()}
              onClick={() => {
                const nova = escolhaDoBox === 'jogar' ? 'automatica' : 'jogar';
                escolherParada(nova);
                setEscolhaDoBox(nova);
              }}
            >
              {tp.escolha[escolhaDoBox]}
            </button>
          )}
        </div>
        <p className="apenas-leitor">{t.descricaoDoMapa(minhaPosicao, corrida.carros.length)}</p>
        {largada?.painel}
        {!largada && !mostrandoResultado && (
          <div className={st.controlesDaCamera}>
            {dicaDaCamera && !primeiraPessoa && (
              <span className={st.dicaDaCamera} aria-hidden="true">
                {t.dicaDaCamera}
              </span>
            )}
          </div>
        )}
        {verMomentos && !mostrandoResultado && (
          <div className={sm.painel} role="dialog" aria-label={tm.momentosDaCorrida}>
            <header>
              <h2>{tm.momentosDaCorrida}</h2>
              <button
                type="button"
                className={st.botaoDaBarra}
                onClick={() => setVerMomentos(false)}
              >
                {tm.fechar}
              </button>
            </header>
            <MomentosDaCorrida
              corrida={tempos}
              momentos={momentosNaTela}
              duracao={corrida.tempoDaVolta * total}
              agora={quadro.relogio}
              voce={fonte ? voce : null}
              nome={nome}
              aoVer={assistir}
            />
          </div>
        )}
        {trechoNaTela && (
          <ControlesDoReplay
            leitor={leitor}
            trecho={trechoNaTela}
            nome={nome}
            texto={textoDoTrecho}
            segue={Boolean(sincronizada) && !terminou}
            aoTrocarDeCamera={trocarCameraDoReplay}
          />
        )}
        {comCartao && fimDoMeu && (
          <VoceBateu
            fim={fimDoMeu}
            nome={nome}
            cores={cores}
            paraSeguir={paraSeguir}
            pulando={pulando}
            sala={sincronizada}
            aoVer={verASuaBatida}
            aoSeguir={(indice) => {
              setCartaoFechado(true);
              focar(indice);
            }}
            aoIrParaOResultado={irParaOResultado}
          />
        )}
        {verGrid && (
          <div className={st.gridNaCorrida} role="dialog" aria-label={t.grid}>
            <PreCorrida
              circuito={corrida.circuito}
              carros={corrida.carros}
              ordem={corrida.voltasDaCorrida[0]?.ordem ?? []}
              voce={voce ?? -1}
              rival={corrida.rival ?? null}
              cores={cores}
              nome={nome}
              gridInteiro
              soTabela
            />
          </div>
        )}
        {estouro && (
          <div key={estouro.chave} className={st.estouro} role="status">
            {estouro.combo > 1 && <span className={st.comboDoEstouro}>COMBO ×{estouro.combo}</span>}
            <strong>{estouro.tipos.map((tipo) => nomesDasConquistas[tipo]).join(' + ')}</strong>
            {apelido && !sincronizada && <span className={st.xpDoEstouro}>+{estouro.xp} XP</span>}
          </div>
        )}
        {faixa && !comCartao && (
          <div
            key={faixa.id}
            className={st.faixa}
            style={{ borderColor: COR_DA_FAIXA[faixa.evento.tipo] ?? 'var(--cor-corrida)' }}
            role="status"
          >
            <strong style={{ color: COR_DA_FAIXA[faixa.evento.tipo] ?? 'var(--cor-corrida)' }}>
              {tc.tituloDoMomento[faixa.evento.tipo] ?? faixa.evento.tipo}
            </strong>
            <span>{tc.evento(faixa.evento, nome)}</span>
            {trechoDaFaixa && (
              <button
                type="button"
                className={sm.ver}
                aria-label={tm.verMomento(tc.evento(faixa.evento, nome))}
                onClick={() => assistir([trechoDaFaixa])}
              >
                ▶ {tm.ver}
              </button>
            )}
          </div>
        )}
        {jogando && meuNaTela?.ativo && (
          <div className={st.velocimetro} aria-hidden="true">
            <span className={st.kmh}>
              {kmh}
              <small>{t.velocidadeKmh}</small>
            </span>
            {voltaCorrendo !== null && (
              <span>
                {t.voltaAtual} {tempoDaVolta(voltaCorrendo, locale.startsWith('en') ? 'en' : 'pt')}
              </span>
            )}
            {ultimaFechada !== null && (
              <span>
                {t.ultimaVoltaTempo}{' '}
                {tempoDaVolta(ultimaFechada, locale.startsWith('en') ? 'en' : 'pt')}
              </span>
            )}
          </div>
        )}
        {pausado && !terminou && !saida && !saindoDaTela && (
          <div className={st.menuDaPausa} role="group" aria-label={t.pausado}>
            <p className={st.tituloDaPausa} role="status">
              {t.pausado}
            </p>
            <p className={st.voltaDaPausa}>{t.menuDaPausa(voltaDoMeu, total, minhaPosicao)}</p>
            <button type="button" className={botao.primario} onClick={() => setPausado(false)}>
              {t.continuar} <kbd>Esc</kbd>
            </button>
            {fonte && (
              <button
                type="button"
                className={botao.secundario}
                disabled={pulando}
                onClick={() => void pularParaOFim().then(() => setPausado(false))}
              >
                {pulando ? t.pulando : t.terminarNoAutomatico}
              </button>
            )}
            {sairDaTela && (
              <button
                type="button"
                className={botao.secundario}
                onClick={() => pedirSair(sairDaTela)}
              >
                ← {t.sair}
              </button>
            )}
          </div>
        )}
        {saida && (
          <JanelaDeSair
            volta={Math.min(voltaDoMeu, total)}
            total={total}
            guardada={Boolean(fonte?.guardada)}
            sala={Boolean(sincronizada)}
            preparacao={false}
            aoContinuar={() => {
              setSaida(null);
              setPausado(saida.pausadoAntes);
              saida.cancelar?.();
            }}
            aoSair={() => {
              // A tela some em fade: o menu da pausa não volta a aparecer no meio dele.
              setSaindoDaTela(true);
              setSaida(null);
              saida.sair();
            }}
            aoTerminar={
              podePausar
                ? () => {
                    setSaida(null);
                    saida.cancelar?.();
                    void pularParaOFim().then(() => setPausado(false));
                  }
                : undefined
            }
          />
        )}
        {quadro.esperando && !erro && (
          <p className={st.esperando} role="status">
            {sincronizada ? t.esperandoSala : t.esperando}
          </p>
        )}
        {sincronizada && !terminou && <p className={st.juntos}>{t.juntos}</p>}
        {/* Os avisos do seu carro ficam por cima da pista, iguais no PC e no celular. */}
        {jogando && avisos.length > 0 && !largada && (
          <ul
            className={st.avisosNaPista}
            data-visao={primeiraPessoa && pronto3d ? '3d' : '2d'}
            role="status"
          >
            {avisos.map((item) => (
              <li key={item.bandeira}>
                <BandeiraDaPista id={item.bandeira} largura={20} />
                {item.texto}
              </li>
            ))}
          </ul>
        )}
        {dicaNaTela && dicaAtual && (
          <div
            className={st.dicaDosAtalhos}
            data-visao={primeiraPessoa && pronto3d ? '3d' : '2d'}
            role="note"
          >
            <strong>{t.primeiraCorrida}</strong>
            <p>
              {dicaAtual.tecla && <kbd>{dicaAtual.tecla}</kbd>} {dicaAtual.texto}
            </p>
            <div className={st.botoesDaDica}>
              {passoDaDica < dicas.length - 1 && (
                <button type="button" className={botao.primario} onClick={avancarDica}>
                  {t.proximaDica} ({passoDaDica + 1}/{dicas.length})
                </button>
              )}
              <button type="button" className={styles.botaoLink} onClick={fecharDica}>
                {passoDaDica < dicas.length - 1 ? t.pularDicas : t.entendi}
              </button>
            </div>
          </div>
        )}
        {jogando && semOrdens && decisao.motor !== 'ataque' && !pausado && !dicaNaTela && (
          <div
            className={st.semOrdens}
            data-visao={primeiraPessoa && pronto3d ? '3d' : '2d'}
            role="status"
          >
            {kart ? t.semOrdensKart : t.semOrdens}
            <button type="button" onClick={() => void mudarMotor('ataque')}>
              {t.usarAtaque}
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
        {terminou && bandeirada && (
          <button
            type="button"
            className={st.bandeirada}
            data-rapida={bandeiradaRapida ? 'sim' : 'nao'}
            onClick={() => setBandeirada(false)}
          >
            <strong>{t.bandeirada}</strong>
            {fonte && voce !== null && minhaPosicao > 0 && (
              <span>{t.chegouEm(minhaPosicao, corrida.carros.length)}</span>
            )}
          </button>
        )}
        {mostrandoResultado && (
          <div className={st.resultadoNaTela} data-vendo-momentos={vendoMomentos ? 'sim' : 'nao'}>
            <div className={st.fimDaCorrida}>
              <ChegadaNaPista value={minhaChegada}>{resultado}</ChegadaNaPista>
              <PodioDaCorrida
                voltas={conhecidas}
                carros={corrida.carros}
                cores={cores}
                voce={fonte ? voce : null}
                nome={nome}
                saiuNa={foraNaTela ? (fimDoMeu?.volta ?? null) : null}
              />
              {pista && (
                <section aria-label={tm.momentosDaCorrida}>
                  <MomentosDaCorrida
                    corrida={tempos}
                    momentos={momentosNaTela}
                    duracao={fimDoRelogio(conhecidas)}
                    agora={null}
                    voce={fonte ? voce : null}
                    nome={nome}
                    aoVer={(trechos) => assistir(trechos, 'resultado')}
                  />
                </section>
              )}
            </div>
          </div>
        )}
      </div>

      {!largada && !mostrandoResultado && (
        <div
          className={st.ferramentas}
          role="group"
          aria-label={primeiraPessoa ? t.cameras : t.mapaRotulo}
        >
          {primeiraPessoa ? (
            <CamerasDaTela
              quadro={quadro3d}
              pronto={pronto3d}
              fora={!ampliado}
              carro={nome(indiceDoPainel)}
            />
          ) : (
            <>
              <span className={st.rotulo}>{t.mapaRotulo}</span>
              <button
                type="button"
                className={st.botaoDaFerramenta}
                aria-label={t.aproximar}
                title={`${t.aproximar} (+)`}
                onClick={() => darZoom(PASSO_DO_ZOOM)}
              >
                +
              </button>
              <button
                type="button"
                className={st.botaoDaFerramenta}
                aria-label={t.afastar}
                title={`${t.afastar} (−)`}
                onClick={() => darZoom(1 / PASSO_DO_ZOOM)}
              >
                −
              </button>
              {(voce !== null || livreNaTela || seguindo) && (
                <button
                  type="button"
                  className={st.botaoDaFerramenta}
                  aria-pressed={!seguindo || livreNaTela}
                  onClick={trocarVista}
                >
                  {seguindo && !livreNaTela && carroDoPainel === null
                    ? t.pistaInteira
                    : voce !== null
                      ? t.seguir
                      : t.pistaInteira}{' '}
                  {voce !== null && <kbd>Z</kbd>}
                </button>
              )}
              <span className={st.seletorDeCarro}>
                <button
                  type="button"
                  className={st.botaoDaFerramenta}
                  aria-label={t.carroAnterior}
                  onClick={() => acompanharVizinho(-1)}
                >
                  ◀
                </button>
                <strong>{nome(indiceDoPainel)}</strong>
                <button
                  type="button"
                  className={st.botaoDaFerramenta}
                  aria-label={t.proximoCarro}
                  onClick={() => acompanharVizinho(1)}
                >
                  ▶
                </button>
              </span>
            </>
          )}
          <span className={st.fimDasFerramentas}>
            <button
              type="button"
              className={st.botaoDaFerramenta}
              aria-pressed={verGrid}
              onClick={() => setVerGrid((valor) => !valor)}
            >
              {t.grid} <kbd>G</kbd>
            </button>
            <button
              type="button"
              className={st.botaoDaFerramenta}
              aria-pressed={verMomentos}
              onClick={() => setVerMomentos((valor) => !valor)}
            >
              {tm.momentos}
            </button>
          </span>
        </div>
      )}

      <aside className={st.torre} aria-label={t.posicoes}>
        <div className={st.cabecaDaTorre}>
          {fonte && voce !== null && minhaPosicao > 0 && !foraNaTela && (
            <p className={st.posicaoGrande} aria-hidden="true">
              <strong>{minhaPosicao}</strong>
              <span>
                º<small>/{corrida.carros.length}</small>
              </span>
            </p>
          )}
          {(seguindo || livreNaTela) && (
            <canvas
              ref={miniMapa}
              className={st.miniMapa}
              width={300}
              height={300}
              aria-hidden="true"
            />
          )}
        </div>
        <h2 className={st.tituloDaTorre}>{t.posicoes}</h2>
        {posicoes}
        <p className={st.dicaDaTorre}>{t.toqueNoPiloto}</p>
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
        <section className={st.dock} aria-label={t.seuCarro} data-aba={abaDoCelular ?? undefined}>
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
            {!kart && (
              <>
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
                {meu.clipping && <p className={st.detalheDoDock}>{t.clipping}</p>}
              </>
            )}
            {meu.combustivel !== undefined && (
              <>
                <span className={st.rotulo}>{t.combustivel}</span>
                <span className={st.valorDoDock}>{meu.combustivel}%</span>
                <span className={st.barraDoDock}>
                  <span
                    style={{
                      width: `${meu.combustivel}%`,
                      background: sobraNoTanque < 0 ? 'var(--cor-corrida)' : 'var(--cor-sucesso)',
                    }}
                  />
                </span>
                <p className={st.detalheDoDock}>
                  {sobraNoTanque >= 0 ? t.daAteOFim : t.faltaNoTanque(Math.ceil(-sobraNoTanque))}
                </p>
              </>
            )}
          </div>

          <fieldset className={`${st.cartaoDoDock} ${st.cartaoDoMotor}`}>
            <legend className={st.rotulo}>
              {t.motor} <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>
            </legend>
            <div className={st.segmentado}>
              {MODOS_DO_MOTOR.map((modo) => (
                <button
                  key={modo}
                  type="button"
                  aria-pressed={decisao.motor === modo}
                  data-modo={modo}
                  className={decisao.motor === modo ? st.segmentoAtivo : st.segmento}
                  onClick={() => {
                    setAbaDoCelular(null);
                    void mudarMotor(modo);
                  }}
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

          <fieldset className={`${st.cartaoDoDock} ${st.cartaoDoBox}`}>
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
                {meu?.pecas && pecasNaParada > 0.05 && (
                  <label className={st.consertoDoBox}>
                    <input
                      type="checkbox"
                      checked={consertar}
                      onChange={(evento) => setConsertar(evento.target.checked)}
                    />
                    {t.consertar(pecasNaParada)}
                  </label>
                )}
                <div className={st.botoesDaConfirmacao}>
                  <button
                    ref={pararNoBox}
                    type="button"
                    className={st.segmentoAtivo}
                    onClick={() => {
                      setAbaDoCelular(null);
                      void confirmarBox(confirmandoBox);
                    }}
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
                ) : planoNaTela ? (
                  <p className={st.detalheDoDock}>
                    {t.plano(
                      planoNaTela.volta,
                      tc.composto[pneuDoPlano(planoNaTela.composto, ultima?.clima)],
                    )}{' '}
                    <button
                      type="button"
                      className={styles.botaoLink}
                      onClick={() => cancelarPlano(planoNaTela.volta)}
                    >
                      {t.cancelarPlano}
                    </button>
                  </p>
                ) : (
                  <p className={st.detalheDoDock}>{t.boxDica}</p>
                )}
              </>
            )}
          </fieldset>

          {temporada && janela ? (
            <div className={st.cartaoDoBoost}>
              <span className={st.rotulo}>{t.drs}</span>
              <span
                className={st.trilhoDoDrs}
                data-liberado={drsLiberado && usadoNaVolta === undefined ? 'sim' : 'nao'}
              >
                <span
                  className={st.zonaNoTrilho}
                  style={{ left: `${janela.comecoDaZona * 100}%` }}
                />
                <span
                  className={st.perfeitoNoTrilho}
                  style={{
                    left: `${janela.comecoDaZona * 100}%`,
                    width: `${(janela.fimDoPerfeito - janela.comecoDaZona) * 100}%`,
                  }}
                />
                <span ref={barraDoDrs} className={st.carroNoTrilho} />
              </span>
              <button
                type="button"
                className={drsAceso ? st.botaoDoDrsAceso : st.botaoDoDrs}
                disabled={!drsAceso}
                onClick={() => void abrirDrs()}
              >
                {t.drs} <kbd>{t.espaco}</kbd>
              </button>
              <p className={st.detalheDoDock} role="status">
                {atacante !== null && !drsLiberado && usadoNaVolta === undefined
                  ? t.defenda(nome(atacante))
                  : textoDoDrs}
              </p>
              {realista && !kart && (
                <>
                  <span className={st.rotulo} title={t.overtakeDica}>
                    {t.overtake}
                  </span>
                  <button
                    type="button"
                    aria-pressed={boostLigado}
                    className={boostLigado ? st.botaoDoBoostLigado : st.botaoDoBoost}
                    disabled={boostLigado || !podeOvertake}
                    onClick={() => void usarBoost()}
                  >
                    {boostLigado ? t.overtakeAgora : t.usarOvertake} <kbd>O</kbd>
                  </button>
                  {!podeOvertake && !boostLigado && (
                    <p className={st.detalheDoDock}>{t.overtakeLonge}</p>
                  )}
                </>
              )}
            </div>
          ) : kart ? null : asaAtiva ? (
            <div className={`${st.cartaoDoBoost} ${st.cartaoDoOvertake}`}>
              <span className={st.rotulo} title={overtake11 ? t.overtake11Dica : t.overtakeDica}>
                {t.overtake}
              </span>
              <button
                type="button"
                aria-pressed={boostLigado}
                className={boostLigado ? st.botaoDoBoostLigado : st.botaoDoBoost}
                disabled={boostLigado || !podeOvertake}
                onClick={() => void usarBoost()}
              >
                {boostLigado ? (overtake11 ? t.overtakeLigado : t.overtakeAgora) : t.usarOvertake}{' '}
                {overtake11 && boostLigado ? <span ref={segundosDoOvertake} /> : <kbd>O</kbd>}
              </button>
              {overtake11 && (
                <span className={st.barraDoOvertake} aria-hidden="true">
                  <span ref={barraDoOvertake} />
                </span>
              )}
              <p className={st.detalheDoDock} role="status">
                {aviso ??
                  (!podeOvertake && !boostLigado
                    ? usadoNaVoltaDoOvertake
                      ? t.overtakeUsado
                      : overtake11
                        ? t.overtakeLonge11
                        : t.overtakeLonge
                    : '')}
              </p>
            </div>
          ) : (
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
          )}

          <div className={st.barraDoCelular}>
            <button
              type="button"
              aria-expanded={abaDoCelular === 'motor'}
              onClick={() => setAbaDoCelular((aba) => (aba === 'motor' ? null : 'motor'))}
            >
              <strong>{t.motor}</strong>
              <small>
                {tc.motor[decisao.motor].nome} ·{' '}
                <span className="apenas-leitor">{kart ? t.combustivel : t.bateria} </span>
                {kart ? meu.combustivel : meu.bateria}%
              </small>
            </button>
            <button
              type="button"
              aria-expanded={abaDoCelular === 'box'}
              onClick={() => setAbaDoCelular((aba) => (aba === 'box' ? null : 'box'))}
            >
              <strong>{t.box}</strong>
              <small>
                {boxMarcadoNaTela
                  ? `${t.naVolta(boxMarcadoNaTela.volta)} · ${tc.pneus[boxMarcadoNaTela.composto].nome}`
                  : `${tc.pneus[pneu.composto].nome} · ${t.desgaste(Math.min(100, pneu.desgaste))}`}
              </small>
            </button>
            {asaAtiva && !kart && (
              <button
                type="button"
                className={st.ultrapassar}
                data-ligado={boostLigado ? 'sim' : 'nao'}
                aria-pressed={boostLigado}
                disabled={boostLigado || !podeOvertake}
                onClick={() => {
                  setAbaDoCelular(null);
                  void usarBoost();
                }}
              >
                <strong>{t.ultrapassar}</strong>
                <small>
                  {boostLigado
                    ? t.ultrapassarLigado
                    : podeOvertake
                      ? t.ultrapassarPronto
                      : usadoNaVoltaDoOvertake
                        ? t.ultrapassarUsado
                        : t.ultrapassarLonge}
                </small>
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className={st.dockDosMomentos} aria-label={tm.momentosDaCorrida}>
          {meuFim && fimDoMeu && !terminou && (
            <div className={sm.fora}>
              <p role="status">
                <strong>{meuFim.titulo}</strong>
                <span>{meuFim.causa}</span>
              </p>
              <button type="button" className={st.botaoDaBarra} onClick={verASuaBatida}>
                ▶ {fimDoMeu.bateu ? tm.verABatida : tm.verOQueHouve}
              </button>
              <button
                type="button"
                className={st.botaoDaBarra}
                disabled={pulando}
                onClick={sincronizada ? () => setCartaoFechado(false) : irParaOResultado}
              >
                {tm.resultado}
              </button>
            </div>
          )}
          <button type="button" className={st.botaoDaBarra} onClick={() => setVerMomentos(true)}>
            {tm.momentosDaCorrida} ({momentosNaTela.length})
          </button>
        </section>
      )}
    </div>
  );
}
