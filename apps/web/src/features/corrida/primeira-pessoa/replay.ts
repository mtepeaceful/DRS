// 1ª pessoa: o replay. A cena sai inteira do relógio da corrida; aqui o relógio volta no tempo,
// anda em câmera lenta no lance e o diretor (diretor.ts) corta de uma câmera para a outra. Na
// tela da corrida, o relógio e os controles do replay são os dela (o mesmo leitor do 2D); aqui
// fica só a câmera. Na página própria, o selo daqui faz as vezes dos controles.
import { LeitorDoReplay } from '../ao-vivo/leitorDoReplay';
import { DA_TELA, INGLES, VOCE } from './contexto';
import { CAMERA, ORDEM_DAS_CAMERAS, escolhaDeCamera, trocarCamera } from './cameras';
import { DTO, MODO, calmo } from './corrida3d';
import { MODO_FOTO } from './modo-foto';
import type { Trecho } from './diretor';

export const REPLAY = DA_TELA?.leitor ?? new LeitorDoReplay();

/** O motor liga aqui: os trechos de cada pedido. */
export const fonteDoReplay = {
  aoVivo: (): Trecho[] => [],
  melhores: (): Trecho[] => [],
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
const botaoProximo = criarBotao(T.proximo, () => REPLAY.proximo());
const botaoSair = criarBotao(T.sair.aoVivo, () => sairDoReplay());
selo.append(marca, legenda, botaoProximo, botaoSair);
if (!DA_TELA) document.getElementById('hud')?.append(selo);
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

// ---------- começar, cortar e sair ----------
let trechoVisto: Trecho | null = null;
/** O leitor mudou (trecho novo, saída): a página acompanha. */
function acompanhar() {
  const { trecho } = REPLAY;
  if (trecho === trechoVisto) return;
  if (!trechoVisto) {
    cameraAntes = CAMERA;
    naMao = false;
  }
  trechoVisto = trecho;
  passarFaixa();
  selo.hidden = !trecho;
  if (trecho) {
    document.body.dataset.replay = 'sim';
    legenda.textContent = titulo(trecho);
    botaoProximo.hidden = !REPLAY.temProximo;
    return;
  }
  delete document.body.dataset.replay;
  if (naMao) trocarCamera(cameraAntes === 'cima' ? 'livre' : cameraAntes);
  naMao = false;
}
const parar = REPLAY.ouvir(acompanhar);
addEventListener('pagehide', parar);
REPLAY.temTcam = ORDEM_DAS_CAMERAS.includes('tcam');
/** O último lance (ou os últimos segundos) do carro em foco. */
export const verDeNovo = () => {
  if (!MODO_FOTO.ativo) REPLAY.abrir(fonteDoReplay.aoVivo());
};
/** Os melhores momentos (só na página própria: na tela, quem abre é ela). */
export function verMelhores() {
  botaoSair.textContent = T.sair.melhores;
  REPLAY.abrir(fonteDoReplay.melhores(), 'resultado');
}
export const sairDoReplay = () => REPLAY.sair();
/** A câmera deste quadro: a do diretor, ou a que a pessoa escolheu. */
export const cameraDoQuadro = () =>
  REPLAY.plano && !naMao && !MODO_FOTO.ativo ? REPLAY.plano.camera : CAMERA;

escolhaDeCamera.avisar = () => {
  if (REPLAY.ativo && !MODO_FOTO.ativo) naMao = true;
};

if (MODO === 'corrida') {
  acompanhar();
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
