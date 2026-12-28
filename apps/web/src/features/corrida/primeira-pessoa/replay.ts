// 1ª pessoa: o replay. A cena sai inteira do relógio da corrida; aqui o relógio volta no tempo,
// anda em câmera lenta no lance e o diretor (diretor.ts) corta de uma câmera para a outra. A
// corrida de verdade segue por trás, na tela que abriu o 3D.
import { INGLES, VOCE } from './contexto';
import { CAMERA, ORDEM_DAS_CAMERAS, escolhaDeCamera, trocarCamera } from './cameras';
import { DTO, MODO, calmo } from './corrida3d';
import { MODO_FOTO } from './modo-foto';
import { type Plano, type Trecho, ritmoDoReplay, roteiro } from './diretor';

export const REPLAY = {
  ativo: false,
  relogio: 0,
  trecho: null as Trecho | null,
  plano: null as Plano | null,
  /** Muda a cada corte: a câmera do plano novo começa do zero. */
  corte: 0,
};

/** O motor liga aqui: os trechos de cada pedido e o aviso para a tela da corrida. */
export const fonteDoReplay = {
  aoVivo: (): Trecho[] => [],
  melhores: (): Trecho[] => [],
  aoMudar: (_ativo: boolean): void => undefined,
};

/** `seu`: o carro do lance é o seu; `b`: quem foi ultrapassado. */
type Titulos = Record<string, (a: string, seu: boolean, b: string) => string> & {
  outro: (a: string, seu: boolean, b: string) => string;
};
const T = INGLES
  ? {
      abrir: 'Replay',
      dica: 'Replay your last move with TV cameras (R)',
      sair: { aoVivo: 'Back to live', melhores: 'Back to result' },
      proximo: 'Next',
      volta: (n: number) => `Lap ${n}`,
      titulos: {
        largada: () => 'Start',
        chegada: (a, seu) => (seu ? 'Your finish' : `${a} at the flag`),
        ultrapassagem: (a, seu, b) => (seu ? `You pass ${b}` : `${a} passes ${b}`),
        batida: (a, seu) => (seu ? 'You crash' : `${a} crashes`),
        quebra: (a, seu) => (seu ? 'You retire' : `${a} retires`),
        toque: (a, seu) => (seu ? 'You make contact' : `${a} makes contact`),
        outro: (a, seu) => (seu ? 'Your car' : a),
      } as Titulos,
    }
  : {
      abrir: 'Replay',
      dica: 'Ver de novo o seu último lance, com câmeras de TV (R)',
      sair: { aoVivo: 'Voltar ao vivo', melhores: 'Voltar ao resultado' },
      proximo: 'Próximo',
      volta: (n: number) => `Volta ${n}`,
      titulos: {
        largada: () => 'Largada',
        chegada: (a, seu) => (seu ? 'A sua chegada' : `${a} na bandeirada`),
        ultrapassagem: (a, seu, b) => (seu ? `Você passa ${b}` : `${a} passa ${b}`),
        batida: (a, seu) => (seu ? 'Você bate' : `${a} bate`),
        quebra: (a, seu) => (seu ? 'Você quebra' : `${a} quebra`),
        toque: (a, seu) => (seu ? 'O seu toque' : `Toque de ${a}`),
        outro: (a, seu) => (seu ? 'O seu carro' : a),
      } as Titulos,
    };

let fila: Trecho[] = [];
let vez = 0;
let planos: Plano[] = [];
/** A pessoa pegou a câmera (arrastou ou escolheu outra): o diretor para de cortar. */
let naMao = false;
let cameraAntes: typeof CAMERA = CAMERA;

const nome = (k: number | undefined) => {
  if (k === undefined) return '';
  if (k === VOCE) return INGLES ? 'you' : 'você';
  return DTO.carros[k]?.piloto?.sigla ?? DTO.carros[k]?.nome ?? '';
};
function titulo({ tipo, carro, alvo, volta }: Trecho) {
  const texto = T.titulos[tipo] ?? T.titulos.outro;
  return `${texto(nome(carro), carro === VOCE, nome(alvo))} · ${T.volta(volta)}`;
}

// ---------- o selo na tela ----------
function criarBotao(texto: string, aoClicar: () => void) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = texto;
  b.addEventListener('click', aoClicar);
  return b;
}
const selo = document.createElement('div');
selo.id = 'selo-replay';
selo.hidden = true;
const marca = document.createElement('b');
marca.textContent = 'REPLAY';
const legenda = document.createElement('span');
legenda.setAttribute('role', 'status');
const botaoProximo = criarBotao(T.proximo, () => abrirTrecho(vez + 1));
const botaoSair = criarBotao(T.sair.aoVivo, () => sairDoReplay());
selo.append(marca, legenda, botaoProximo, botaoSair);
document.getElementById('hud')?.append(selo);
/** A passagem de um trecho para o outro: uma faixa que cruza a tela. */
const faixa = document.createElement('div');
faixa.id = 'faixa-do-replay';
document.body.append(faixa);
function passarFaixa() {
  if (calmo) return;
  faixa.animate([{ transform: 'translateX(-130%)' }, { transform: 'translateX(130%)' }], {
    duration: 520,
    easing: 'ease-in-out',
  });
}

// ---------- começar, andar e sair ----------
function abrirTrecho(qual: number) {
  const trecho = fila[qual];
  if (!trecho) {
    sairDoReplay();
    return;
  }
  vez = qual;
  REPLAY.trecho = trecho;
  REPLAY.relogio = trecho.de;
  planos = roteiro(trecho, qual, ORDEM_DAS_CAMERAS.includes('tcam'));
  REPLAY.plano = planos[0] ?? null;
  REPLAY.corte += 1;
  legenda.textContent = titulo(trecho);
  botaoProximo.hidden = qual >= fila.length - 1;
  passarFaixa();
}
function comecar(trechos: Trecho[], saida: string) {
  if (MODO_FOTO.ativo || trechos.length === 0) return false;
  if (!REPLAY.ativo) cameraAntes = CAMERA;
  fila = trechos;
  naMao = false;
  REPLAY.ativo = true;
  botaoSair.textContent = saida;
  selo.hidden = false;
  document.body.dataset.replay = 'sim';
  abrirTrecho(0);
  fonteDoReplay.aoMudar(true);
  return true;
}
/** O último lance (ou os últimos segundos) do carro em foco. */
export const verDeNovo = () => comecar(fonteDoReplay.aoVivo(), T.sair.aoVivo);
/** Os melhores momentos, no fim da corrida. */
export function verMelhores() {
  // Sem nada para mostrar, a tela da corrida volta para o resultado.
  if (!comecar(fonteDoReplay.melhores(), T.sair.melhores)) fonteDoReplay.aoMudar(false);
}
export function sairDoReplay() {
  if (!REPLAY.ativo) return;
  REPLAY.ativo = false;
  REPLAY.trecho = REPLAY.plano = null;
  REPLAY.corte += 1;
  fila = [];
  selo.hidden = true;
  delete document.body.dataset.replay;
  if (naMao) trocarCamera(cameraAntes === 'cima' ? 'livre' : cameraAntes);
  naMao = false;
  passarFaixa();
  fonteDoReplay.aoMudar(false);
}
/** O relógio do replay anda `dt` segundos de tela. */
export function andarNoReplay(dt: number) {
  const { trecho } = REPLAY;
  if (!trecho) return;
  REPLAY.relogio += dt * ritmoDoReplay(trecho, REPLAY.relogio);
  if (REPLAY.relogio >= trecho.ate) {
    abrirTrecho(vez + 1);
    return;
  }
  const plano = planos.findLast((p) => REPLAY.relogio >= p.de) ?? null;
  if (plano === REPLAY.plano) return;
  REPLAY.plano = plano;
  REPLAY.corte += 1;
}
/** A câmera deste quadro: a do diretor, ou a que a pessoa escolheu. */
export const cameraDoQuadro = () =>
  REPLAY.plano && !naMao && !MODO_FOTO.ativo ? REPLAY.plano.camera : CAMERA;

escolhaDeCamera.avisar = () => {
  if (REPLAY.ativo && !MODO_FOTO.ativo) naMao = true;
};

if (MODO === 'corrida') {
  const abrir = criarBotao(T.abrir, () => void verDeNovo());
  abrir.id = 'abrir-replay';
  abrir.title = T.dica;
  document.getElementById('cams')?.insertBefore(abrir, document.getElementById('modo-foto'));
  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (e.key === 'Escape') sairDoReplay();
    if (e.key !== 'r' && e.key !== 'R') return;
    if (e.ctrlKey || e.metaKey) return;
    if (REPLAY.ativo) sairDoReplay();
    else verDeNovo();
  });
}
