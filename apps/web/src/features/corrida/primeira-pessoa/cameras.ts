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
// Na tela da corrida começa na câmera livre (3ª pessoa, 360°): dá para ver a sua pintura.
export let CAMERA = (q.get('camera') ?? (DA_TELA ? 'livre' : 'cockpit')) as
  'livre' | 'cockpit' | 'halo' | 'tcam' | 'chase' | 'cima';
/** O laço (motor.ts) liga aqui a troca do carro em foco: as setas e o [ ] usam. */
export const focoDaCamera = { focarProximo: (_passo: 1 | -1): void => undefined };
export const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 12000);
export const POSES = {
  // A livre usa só o campo de visão: a posição vem da órbita (orbita.ts).
  livre: { pos: new THREE.Vector3(-7.5, 2.1, 0), olha: new THREE.Vector3(4, 0.8, 0), fov: 58 },
  cockpit: { pos: new THREE.Vector3(0.32, 0.82, 0), olha: new THREE.Vector3(10, 0.52, 0), fov: 76 },
  halo: { pos: new THREE.Vector3(0.3, 1.04, 0), olha: new THREE.Vector3(10, 0.74, 0), fov: 74 },
  tcam: { pos: new THREE.Vector3(-0.12, 1.36, 0), olha: new THREE.Vector3(10, 0.5, 0), fov: 66 },
  chase: { pos: new THREE.Vector3(-7.5, 2.1, 0), olha: new THREE.Vector3(4, 0.8, 0), fov: 56 },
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
addEventListener('keydown', (e) => {
  if (e.key === 'c' || e.key === 'C') {
    const ordem = ORDEM_DAS_CAMERAS;
    trocarCamera(ordem[(ordem.indexOf(CAMERA as (typeof ordem)[number]) + 1) % ordem.length]!);
  }
  if (e.key === 'v' || e.key === 'V') orbita.voltarParaTras();
  if (e.key === '+' || e.key === '=') orbita.aproximar(1 / 1.25);
  if (e.key === '-' || e.key === '_') orbita.aproximar(1.25);
  if (e.key === '[' || e.key === ']') focoDaCamera.focarProximo(e.key === ']' ? 1 : -1);
});
