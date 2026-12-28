// HUD de transmissão da corrida 3D: torre de posições no alto à esquerda, relógio da volta
// com setores no alto à direita e etiquetas com a sigla em cima dos rivais por perto.
// Tudo em DOM leve: a torre e o relógio mudam a cada 0,25 s, as etiquetas a cada quadro.
import * as THREE from 'three';
import type { QuadroDaCorrida } from '../ao-vivo/quadro';

const el = (id: string) => document.getElementById(id) as HTMLElement;

export interface InfoDoCarro {
  sigla: (k: number) => string;
  cor: (k: number) => string;
}

let ultimaTorre = -1;

function tempo(s: number): string {
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r.toFixed(3).padStart(6, '0')}`;
}

/** Torre (5 linhas em volta do carro em foco) e relógio da volta dele. */
export function atualizarTorre(
  Q: QuadroDaCorrida,
  foco: number,
  total: number,
  tempoDaVolta: number,
  info: InfoDoCarro,
  agora: number,
) {
  if (agora - ultimaTorre < 0.25) return;
  ultimaTorre = agora;
  const torre = el('torre');
  const relogio = el('relogio-da-volta');
  torre.hidden = false;
  relogio.hidden = false;
  const ordem = [...Q.carros].sort((a, b) => a.posicao - b.posicao);
  const minha = Math.max(
    0,
    ordem.findIndex((c) => c.indice === foco),
  );
  const ini = Math.max(0, Math.min(ordem.length - 5, minha - 2));
  const linhas = ordem.slice(ini, ini + 5);
  const html = [
    `<div class="t-topo"><b>V${Math.min(total, Math.max(1, Q.volta))}</b><span>| ${total}</span></div>`,
  ];
  for (const c of linhas) {
    const frente = ordem[c.posicao - 2];
    const dif =
      c.posicao === 1
        ? 'Intervalo'
        : c.diferenca !== null && frente?.diferenca !== null && frente
          ? `+${Math.max(0, c.diferenca - (frente.diferenca ?? 0)).toFixed(3)}`
          : '';
    html.push(
      `<div class="t-linha${c.indice === foco ? ' eu' : ''}${c.noBox ? ' box' : ''}">` +
        `<span class="t-pos">${c.posicao}</span>` +
        `<i style="background:${info.cor(c.indice)}"></i>` +
        `<span class="t-nome">${info.sigla(c.indice)}</span>` +
        `<span class="t-dif">${c.noBox ? 'BOX' : dif}</span></div>`,
    );
  }
  torre.innerHTML = html.join('');

  const meu = Q.carros[foco];
  if (!meu) return;
  const f = Math.max(0, Math.min(0.9999, meu.fracao));
  el('rv-titulo').textContent = `V${Math.min(total, Math.max(1, Q.volta))} | ${total}`;
  el('rv-atual').textContent = tempo(f * tempoDaVolta);
  const setor = Math.floor(f * 3);
  const barras = el('rv-setores').children;
  for (let i = 0; i < barras.length; i += 1)
    (barras[i] as HTMLElement).className = i < setor ? 'feito' : i === setor ? 'agora' : '';
}

// Etiquetas: um pool fixo de 6, reaproveitado (nada de criar DOM a cada quadro).
const POOL: HTMLElement[] = [];
const v = new THREE.Vector3();
interface Perto {
  c: { k: number; raiz: THREE.Object3D } | null;
  d: number;
}
const PERTO: Perto[] = Array.from({ length: 6 }, () => ({ c: null, d: 0 }));

/** Sigla flutuando em cima de cada rival a menos de 70 m, que some com a distância. */
export function atualizarEtiquetas(
  camera: THREE.PerspectiveCamera,
  carros: { k: number; raiz: THREE.Object3D }[],
  foco: number,
  info: InfoDoCarro,
) {
  while (POOL.length < 6) {
    const e = document.createElement('span');
    e.className = 'etiqueta';
    el('etiquetas').appendChild(e);
    POOL.push(e);
  }
  // Os 6 mais perto, em ordem, sem criar lista a cada quadro.
  let quantos = 0;
  for (const c of carros) {
    if (c.k === foco || !c.raiz.visible) continue;
    const d = c.raiz.position.distanceTo(camera.position);
    if (d <= 4 || d >= 70) continue;
    let i = Math.min(quantos, 6);
    while (i > 0 && d < (PERTO[i - 1] as Perto).d) i -= 1;
    if (i >= 6) continue;
    // A vaga do último é reaproveitada para quem entra.
    const vaga = PERTO.splice(5, 1)[0] as Perto;
    vaga.c = c;
    vaga.d = d;
    PERTO.splice(i, 0, vaga);
    quantos = Math.min(6, quantos + 1);
  }
  const W = window.innerWidth;
  const H = window.innerHeight;
  POOL.forEach((e, i) => {
    const x = PERTO[i];
    if (!x?.c || i >= quantos) {
      if (e.style.display !== 'none') e.style.display = 'none';
      return;
    }
    v.copy(x.c.raiz.position);
    v.y += 1.45;
    v.project(camera);
    if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) {
      e.style.display = 'none';
      return;
    }
    const sigla = info.sigla(x.c.k);
    if (e.dataset.k !== String(x.c.k)) {
      e.dataset.k = String(x.c.k);
      e.textContent = sigla;
      e.style.setProperty('--cor', info.cor(x.c.k));
    }
    e.style.display = '';
    e.style.opacity = String(Math.min(1, (70 - x.d) / 25));
    e.style.transform = `translate(${((v.x + 1) / 2) * W}px, ${((1 - v.y) / 2) * H}px) translate(-50%, -100%)`;
  });
}

/** Faixa no alto, no meio: "TEMPESTADE CHEGANDO" (some sozinha em alguns segundos). */
let faixaDoClima: HTMLDivElement | null = null;
export function avisoDoClima(segundos: number, ingles: boolean) {
  if (!faixaDoClima) {
    if (segundos <= 0) return;
    faixaDoClima = document.createElement('div');
    faixaDoClima.textContent = ingles ? 'STORM INCOMING' : 'TEMPESTADE CHEGANDO';
    Object.assign(faixaDoClima.style, {
      position: 'fixed',
      top: '64px',
      left: '50%',
      transform: 'translateX(-50%)',
      padding: '8px 22px 8px 18px',
      background: 'rgba(12,14,20,0.86)',
      borderLeft: '4px solid #1a6fd6',
      color: '#fff',
      font: '800 15px/1.1 system-ui, sans-serif',
      letterSpacing: '0.14em',
      pointerEvents: 'none',
      transition: 'opacity 0.4s',
      zIndex: '5',
    });
    document.body.appendChild(faixaDoClima);
  }
  faixaDoClima.style.opacity = segundos > 0.4 ? '1' : '0';
}
