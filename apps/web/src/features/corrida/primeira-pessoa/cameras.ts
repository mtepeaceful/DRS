// 1ª pessoa: Câmera, poses e botões das câmeras.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import type { PoseDeCamera } from '@drs/contracts';
import { veiculoDoModelo } from '../../garagem/veiculos-do-site';
import { criarOrbita } from './orbita';
import { DA_TELA, INGLES, q } from './contexto';
import { MEU_MODELO } from './corrida3d';
import { renderer } from './cena';
import { coresVivasLigadas, usarCoresVivas } from './cores-vivas';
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
  'livre' | 'cockpit' | 'halo' | 'tcam' | 'chase' | 'drone' | 'capacete' | 'cima';
/** O laço (motor.ts) liga aqui a troca do carro em foco: as setas e o [ ] usam. */
export const focoDaCamera = { focarProximo: (_passo: 1 | -1): void => undefined };
/** O replay (replay.ts) liga aqui: a pessoa escolheu uma câmera (botão, tecla ou arraste). */
export const escolhaDeCamera = { avisar: (): void => undefined };
export const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 12000);
/** As câmeras vêm da ficha do veículo da corrida (todos os carros são da mesma categoria). */
const { corrida: DA_FICHA } = veiculoDoModelo(MEU_MODELO).camera;
interface Pose {
  pos: THREE.Vector3;
  olha: THREE.Vector3;
  fov: number;
}
const pose = ({ pos, olha, fov }: PoseDeCamera): Pose => ({
  pos: new THREE.Vector3(...pos),
  olha: new THREE.Vector3(...olha),
  fov,
});
/** Os olhos do piloto, com a lente bem aberta. Mais atrás disso, alguns modelos têm um capacete no caminho. */
const DOS_OLHOS: PoseDeCamera = {
  pos: [DA_FICHA.cockpit.pos[0], DA_FICHA.cockpit.pos[1] + 0.03, 0],
  olha: DA_FICHA.cockpit.olha,
  fov: 74,
};
export const POSES: Record<typeof CAMERA, Pose> = {
  // A livre usa só o campo de visão: a posição vem da órbita (orbita.ts).
  livre: { ...pose(DA_FICHA.chase), fov: DA_FICHA.livre.fov },
  cockpit: pose(DA_FICHA.cockpit),
  halo: pose(DA_FICHA.halo ?? DA_FICHA.cockpit),
  tcam: pose(DA_FICHA.tcam ?? DA_FICHA.chase),
  chase: pose(DA_FICHA.chase),
  capacete: pose(DOS_OLHOS),
  // O drone voa sozinho (drone.ts): daqui sai só a lente de partida.
  drone: { ...pose(DA_FICHA.chase), fov: 60 },
  cima: { pos: new THREE.Vector3(-40, 160, 0.01), olha: new THREE.Vector3(60, 0, 0), fov: 60 },
};
const TODAS_AS_CAMERAS = [
  'livre',
  'chase',
  'drone',
  'capacete',
  'tcam',
  'halo',
  'cockpit',
] as const;
/** Só as que o veículo tem: kart não tem halo nem santantônio. */
export const ORDEM_DAS_CAMERAS = TODAS_AS_CAMERAS.filter(
  (nome) => nome === 'drone' || nome === 'capacete' || DA_FICHA[nome],
);
export const NOMES_DAS_CAMERAS = INGLES
  ? {
      livre: 'Free 360°',
      chase: 'Chase',
      drone: 'Drone',
      capacete: 'Helmet',
      tcam: 'T-Cam',
      halo: 'Halo',
      cockpit: 'Driver',
    }
  : {
      livre: 'Livre 360°',
      chase: 'Atrás',
      drone: 'Drone',
      capacete: 'Capacete',
      tcam: 'T-Cam',
      halo: 'Halo',
      cockpit: 'Piloto',
    };
// A câmera livre: arrastar gira em volta do carro, roda/pinça aproxima (orbita.ts).
export const orbita = criarOrbita(
  renderer.domElement,
  () => {
    escolhaDeCamera.avisar();
    if (CAMERA !== 'livre') trocarCamera('livre');
    document.body.dataset.mexeu = 'sim';
  },
  DA_FICHA.livre,
);
setTimeout(() => (document.body.dataset.mexeu = 'sim'), 12_000);
/** Quantas vezes o drone foi pedido: cada pedido decola de um ponto diferente da volta. */
export const pedidosDoDrone = { vez: -1 };
export function trocarCamera(nova: (typeof ORDEM_DAS_CAMERAS)[number]) {
  CAMERA = nova;
  if (nova === 'drone') pedidosDoDrone.vez += 1;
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
      botao.addEventListener('click', () => {
        escolhaDeCamera.avisar();
        trocarCamera(nome);
      });
      barra.insertBefore(botao, document.getElementById('foco-antes'));
    }
    // Aproximar e afastar sem roda nem pinça: vale para a câmera livre.
    for (const [sinal, fator, rotulo] of [
      ['+', 0.8, INGLES ? 'Zoom in' : 'Aproximar'],
      ['−', 1.25, INGLES ? 'Zoom out' : 'Afastar'],
    ] as const) {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.textContent = sinal;
      botao.setAttribute('aria-label', rotulo);
      botao.addEventListener('click', () => {
        escolhaDeCamera.avisar();
        if (CAMERA !== 'livre') trocarCamera('livre');
        orbita.aproximar(fator);
      });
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
    const vivas = document.createElement('button');
    vivas.type = 'button';
    vivas.id = 'cores-vivas';
    vivas.textContent = INGLES ? 'Vivid colors' : 'Cores vivas';
    vivas.setAttribute('aria-pressed', String(coresVivasLigadas()));
    vivas.addEventListener('click', () => {
      usarCoresVivas(!coresVivasLigadas());
      vivas.setAttribute('aria-pressed', String(coresVivasLigadas()));
    });
    barra.append(vivas);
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
    escolhaDeCamera.avisar();
    trocarCamera(ordem[(ordem.indexOf(CAMERA as (typeof ordem)[number]) + 1) % ordem.length]!);
  }
  if (e.key === 'v' || e.key === 'V') orbita.voltarParaTras();
  if (e.key === '+' || e.key === '=') orbita.aproximar(1 / 1.25);
  if (e.key === '-' || e.key === '_') orbita.aproximar(1.25);
  if (e.key === '[' || e.key === ']') focoDaCamera.focarProximo(e.key === ']' ? 1 : -1);
});
