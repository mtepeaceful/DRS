// 1ª pessoa: Câmera, poses e botões das câmeras.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { criarOrbita } from './orbita';
import { DA_TELA, INGLES, q } from './contexto';
import { renderer } from './cena';
import {
  escolhaDaCorrida,
  escolherNivelDaCorrida,
  ehNivel,
  nivelAutomaticoDaCorrida,
} from './nivel-da-corrida';
import { QUALIDADE } from './qualidade';

// ---------- câmeras e acabamento de lente ----------
// Na tela da corrida começa atrás do carro, como numa transmissão (a livre 360° continua a um
// arrasto de distância para ver a pintura).
export let CAMERA = (q.get('camera') ?? (DA_TELA ? 'chase' : 'cockpit')) as
  'livre' | 'cockpit' | 'halo' | 'tcam' | 'chase' | 'cima';
/** O laço (motor.ts) liga aqui a troca do carro em foco: as setas e o [ ] usam. */
export const focoDaCamera = { focarProximo: (_passo: 1 | -1): void => undefined };
export const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 12000);
export const POSES = {
  // A livre usa só o campo de visão: a posição vem da órbita (orbita.ts).
  livre: { pos: new THREE.Vector3(-7.5, 2.1, 0), olha: new THREE.Vector3(4, 0.8, 0), fov: 58 },
  // Lentes medidas em vídeos de transmissão e de jogos de F1: mais fechadas que antes (com a
  // lente aberta o carro encolhia e a pista esticava, cara de brinquedo).
  cockpit: { pos: new THREE.Vector3(0.32, 0.86, 0), olha: new THREE.Vector3(10, 0.56, 0), fov: 60 },
  halo: { pos: new THREE.Vector3(0.3, 1.06, 0), olha: new THREE.Vector3(10, 0.76, 0), fov: 58 },
  tcam: { pos: new THREE.Vector3(-0.45, 1.42, 0), olha: new THREE.Vector3(12, 0.7, 0), fov: 50 },
  // Atrás: ~3,5 m da asa e 1,3 m de altura; o carro ocupa ~40% da largura da tela.
  chase: { pos: new THREE.Vector3(-5.6, 1.25, 0), olha: new THREE.Vector3(6, 0.55, 0), fov: 40 },
  cima: { pos: new THREE.Vector3(-40, 160, 0.01), olha: new THREE.Vector3(60, 0, 0), fov: 60 },
};
export const ORDEM_DAS_CAMERAS = ['livre', 'chase', 'tcam', 'halo', 'cockpit'] as const;
export const NOMES_DAS_CAMERAS = INGLES
  ? { livre: 'Free 360°', chase: 'Chase', tcam: 'T-Cam', halo: 'Halo', cockpit: 'Driver' }
  : { livre: 'Livre 360°', chase: 'Atrás', tcam: 'T-Cam', halo: 'Halo', cockpit: 'Piloto' };
// A câmera livre: arrastar gira em volta do carro, roda/pinça aproxima (orbita.ts).
export const orbita = criarOrbita(renderer.domElement, () => {
  if (CAMERA !== 'livre') trocarCamera('livre');
  document.body.dataset.mexeu = 'sim';
});
setTimeout(() => (document.body.dataset.mexeu = 'sim'), 12_000);
export function trocarCamera(nova: (typeof ORDEM_DAS_CAMERAS)[number]) {
  CAMERA = nova;
  for (const botao of document.querySelectorAll<HTMLButtonElement>('#cams [data-cam]'))
    botao.setAttribute('aria-pressed', String(botao.dataset.cam === nova));
}
{
  // Os botões das câmeras (também dentro da tela da corrida, onde o C não chega).
  const barra = document.getElementById('cams');
  if (barra) {
    for (const nome of ORDEM_DAS_CAMERAS) {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.dataset.cam = nome;
      botao.textContent = NOMES_DAS_CAMERAS[nome];
      botao.addEventListener('click', () => trocarCamera(nome));
      barra.insertBefore(botao, document.getElementById('foco-antes'));
    }
    const antes = document.getElementById('foco-antes');
    const depois = document.getElementById('foco-depois');
    antes?.addEventListener('click', () => focoDaCamera.focarProximo(-1));
    depois?.addEventListener('click', () => focoDaCamera.focarProximo(1));
    if (INGLES) {
      barra.setAttribute('aria-label', 'Camera');
      antes?.setAttribute('aria-label', 'Previous car');
      depois?.setAttribute('aria-label', 'Next car');
      const dica = document.getElementById('dica-livre');
      if (dica)
        dica.textContent = 'Drag to orbit · wheel or pinch: zoom · double-click: behind the car';
    }
    // Gráficos: Automático, Leve, Médio, Alto, Ultra. Troca e recarrega o 3D (a corrida
    // continua de onde estava: o relógio vem da tela da corrida).
    const graficos = document.createElement('select');
    graficos.id = 'graficos';
    graficos.setAttribute('aria-label', INGLES ? 'Graphics' : 'Gráficos');
    const nomes = INGLES
      ? { automatica: 'Auto', leve: 'Low', medio: 'Medium', alto: 'High', ultra: 'Ultra' }
      : { automatica: 'Automático', leve: 'Leve', medio: 'Médio', alto: 'Alto', ultra: 'Ultra' };
    for (const [valor, nome] of Object.entries(nomes)) {
      const op = document.createElement('option');
      op.value = valor;
      op.textContent =
        valor === 'automatica'
          ? `${nome} (${nomes[QUALIDADE.nivel]})`
          : `${INGLES ? 'Graphics' : 'Gráficos'}: ${nome}`;
      graficos.append(op);
    }
    graficos.value = DA_TELA ? escolhaDaCorrida() : QUALIDADE.nivel;
    graficos.addEventListener('change', () => {
      const escolha = graficos.value;
      escolherNivelDaCorrida(ehNivel(escolha) ? escolha : 'automatica');
      const url = new URL(location.href);
      url.searchParams.set('nivel', ehNivel(escolha) ? escolha : nivelAutomaticoDaCorrida());
      location.replace(url);
    });
    barra.append(graficos);
    trocarCamera(CAMERA === 'cima' ? 'livre' : CAMERA);
    if (q.get('camera') === 'cima') CAMERA = 'cima';
  }
}
// Ocultar a barra: fica só um botão para trazer de volta. A escolha vale para as próximas corridas.
const BARRA_OCULTA = 'drs:barra-do-3d-oculta';
function lerBarraOculta() {
  try {
    return localStorage.getItem(BARRA_OCULTA) === '1';
  } catch {
    return false;
  }
}
const botaoDaBarra = document.createElement('button');
botaoDaBarra.type = 'button';
botaoDaBarra.id = 'ocultar-cams';
const barraDasCameras = document.getElementById('cams');
function ocultarBarra(oculta: boolean) {
  if (!barraDasCameras) return;
  barraDasCameras.dataset.oculta = oculta ? 'sim' : 'nao';
  botaoDaBarra.setAttribute('aria-expanded', String(!oculta));
  botaoDaBarra.textContent = oculta
    ? INGLES
      ? 'Cameras'
      : 'Câmeras'
    : INGLES
      ? 'Hide'
      : 'Ocultar';
  botaoDaBarra.title = INGLES
    ? 'Show or hide the camera bar (H)'
    : 'Mostrar ou ocultar a barra de câmeras (H)';
}
function alternarBarra() {
  const oculta = barraDasCameras?.dataset.oculta !== 'sim';
  ocultarBarra(oculta);
  try {
    localStorage.setItem(BARRA_OCULTA, oculta ? '1' : '0');
  } catch {
    // Sem armazenamento: vale só para esta corrida.
  }
}
botaoDaBarra.addEventListener('click', alternarBarra);
barraDasCameras?.append(botaoDaBarra);
ocultarBarra(lerBarraOculta());

addEventListener('keydown', (e) => {
  if (e.key === 'h' || e.key === 'H') alternarBarra();
  if (e.key === 'c' || e.key === 'C') {
    const ordem = ORDEM_DAS_CAMERAS;
    trocarCamera(ordem[(ordem.indexOf(CAMERA as (typeof ordem)[number]) + 1) % ordem.length]!);
  }
  if (e.key === 'v' || e.key === 'V') orbita.voltarParaTras();
  if (e.key === '+' || e.key === '=') orbita.aproximar(1 / 1.25);
  if (e.key === '-' || e.key === '_') orbita.aproximar(1.25);
  if (e.key === '[' || e.key === ']') focoDaCamera.focarProximo(e.key === ']' ? 1 : -1);
});
