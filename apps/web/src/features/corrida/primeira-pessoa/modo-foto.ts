// 1ª pessoa: modo foto. Para a corrida na hora (na tela da corrida, a imagem congela e a
// corrida segue por trás), põe a câmera livre em volta do carro em foco e abre um painel
// com ângulos prontos, acerto de cor, borrão de movimento (carro nítido, fundo arrastado,
// como foto de panning), exposição e "Salvar 4K".
import * as THREE from 'three';
import { INGLES, PASSO, TX, TZ, alturaEm, em, noTracado, q } from './contexto';
import { ACERTOS, type Acerto, compositor, usarAcerto } from './efeitos';
import { renderer } from './cena';
import { orbita, trocarCamera, CAMERA } from './cameras';

export const MODO_FOTO = {
  ativo: false,
  /** Borrão de movimento (0 a 1) no lugar do que vem da velocidade. */
  borrao: 0.35,
  /** Multiplica a exposição da cena. */
  exposicao: 1,
  /** Pedido de salvar no próximo quadro (o motor desenha e chama `salvarSePedido`). */
  salvar: false,
};

const T = INGLES
  ? {
      abrir: 'Photo mode',
      fechar: 'Back to race',
      angulos: 'Angle',
      cor: 'Color',
      borrao: 'Motion blur',
      exposicao: 'Exposure',
      salvar: 'Save 4K',
      salvando: 'Saving…',
      nomes: ['Behind', 'Side', 'Front', 'Low', 'High'],
    }
  : {
      abrir: 'Modo foto',
      fechar: 'Voltar à corrida',
      angulos: 'Ângulo',
      cor: 'Cor',
      borrao: 'Borrão de movimento',
      exposicao: 'Exposição',
      salvar: 'Salvar 4K',
      salvando: 'Salvando…',
      nomes: ['Atrás', 'Lado', 'Frente', 'Rente ao chão', 'Do alto'],
    };
const ANGULOS = [
  { azimute: 0, elevacao: 0.18, distancia: 7.5 },
  { azimute: Math.PI / 2, elevacao: 0.08, distancia: 6.5 },
  { azimute: Math.PI * 0.85, elevacao: 0.12, distancia: 7 },
  { azimute: 0.55, elevacao: 0.03, distancia: 4.2 },
  { azimute: -0.4, elevacao: 0.85, distancia: 14 },
];
const NOMES_DAS_CORES: Record<Acerto, string> = INGLES
  ? {
      neutro: 'Neutral',
      transmissao: 'Broadcast',
      nublado: 'Overcast',
      dourado: 'Golden',
      tempestade: 'Storm',
      noite: 'Night',
      cinema: 'Cinema',
      'preto-e-branco': 'Black & white',
    }
  : {
      neutro: 'Neutro',
      transmissao: 'Transmissão',
      nublado: 'Nublado',
      dourado: 'Dourado',
      tempestade: 'Tempestade',
      noite: 'Noite',
      cinema: 'Cinema',
      'preto-e-branco': 'Preto e branco',
    };

let cameraAntes: typeof CAMERA = CAMERA;
let painel: HTMLDivElement | null = null;
let botaoSalvar: HTMLButtonElement | null = null;

function estilo(e: HTMLElement, css: Partial<CSSStyleDeclaration>) {
  Object.assign(e.style, css);
}
function botao(texto: string, aoClicar: () => void) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = texto;
  estilo(b, {
    background: 'rgba(255,255,255,0.08)',
    color: '#fff',
    border: '1px solid rgba(255,255,255,0.18)',
    borderRadius: '6px',
    padding: '6px 10px',
    font: '600 13px system-ui, sans-serif',
    cursor: 'pointer',
  });
  b.addEventListener('click', aoClicar);
  return b;
}
function rotulo(texto: string) {
  const r = document.createElement('div');
  r.textContent = texto;
  estilo(r, {
    font: '700 11px system-ui, sans-serif',
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    opacity: '0.7',
    margin: '10px 0 6px',
  });
  return r;
}
function deslizar(min: number, max: number, valor: number, aoMudar: (v: number) => void) {
  const s = document.createElement('input');
  s.type = 'range';
  s.min = String(min);
  s.max = String(max);
  s.step = '0.01';
  s.value = String(valor);
  s.style.width = '100%';
  s.addEventListener('input', () => aoMudar(Number(s.value)));
  return s;
}

function montarPainel() {
  const p = document.createElement('div');
  estilo(p, {
    position: 'fixed',
    right: '16px',
    top: '64px',
    width: '240px',
    padding: '12px 14px 14px',
    background: 'rgba(10,12,16,0.88)',
    color: '#fff',
    borderRadius: '10px',
    font: '500 13px system-ui, sans-serif',
    zIndex: '20',
    display: 'none',
  });
  // Teclas e arraste não passam para o jogo quando mexem no painel.
  p.addEventListener('pointerdown', (e) => e.stopPropagation());
  p.append(rotulo(T.angulos));
  const angulos = document.createElement('div');
  estilo(angulos, { display: 'flex', flexWrap: 'wrap', gap: '6px' });
  ANGULOS.forEach((a, k) => angulos.append(botao(T.nomes[k] ?? '', () => orbita.definir(a))));
  p.append(angulos);
  p.append(rotulo(T.cor));
  const cores = document.createElement('select');
  for (const nome of Object.keys(ACERTOS) as Acerto[]) {
    const op = document.createElement('option');
    op.value = nome;
    op.textContent = NOMES_DAS_CORES[nome];
    cores.append(op);
  }
  cores.value = q.get('lut') ?? 'transmissao';
  cores.style.width = '100%';
  cores.addEventListener('change', () => usarAcerto(cores.value as Acerto));
  p.append(cores);
  p.append(rotulo(T.borrao));
  p.append(deslizar(0, 1.2, MODO_FOTO.borrao, (v) => (MODO_FOTO.borrao = v)));
  p.append(rotulo(T.exposicao));
  p.append(deslizar(0.4, 2.2, MODO_FOTO.exposicao, (v) => (MODO_FOTO.exposicao = v)));
  const fim = document.createElement('div');
  estilo(fim, { display: 'flex', gap: '8px', marginTop: '14px' });
  botaoSalvar = botao(T.salvar, () => {
    MODO_FOTO.salvar = true;
    if (botaoSalvar) botaoSalvar.textContent = T.salvando;
  });
  botaoSalvar.style.background = '#e10600';
  fim.append(
    botaoSalvar,
    botao(T.fechar, () => alternarModoFoto(false)),
  );
  p.append(fim);
  document.body.append(p);
  return p;
}

/** Abre ou fecha o modo foto. */
export function alternarModoFoto(ligar = !MODO_FOTO.ativo) {
  if (ligar === MODO_FOTO.ativo) return;
  MODO_FOTO.ativo = ligar;
  painel ??= montarPainel();
  painel.style.display = ligar ? 'block' : 'none';
  document.body.dataset.modoFoto = ligar ? '1' : '0';
  if (ligar) {
    cameraAntes = CAMERA;
    trocarCamera('livre');
  } else {
    trocarCamera(cameraAntes === 'cima' ? 'livre' : cameraAntes);
    MODO_FOTO.exposicao = 1;
  }
}

/** Depois de desenhar o quadro: se pediram, desenha de novo em 4K e baixa a imagem. */
export function salvarSePedido(desenhar: () => void) {
  if (!MODO_FOTO.salvar) return;
  MODO_FOTO.salvar = false;
  const escala = renderer.getPixelRatio();
  const alvo = Math.min(4, 2160 / Math.max(1, innerHeight));
  renderer.setPixelRatio(alvo);
  compositor.setPixelRatio(alvo);
  compositor.setSize(innerWidth, innerHeight);
  desenhar();
  // Lido logo depois de desenhar (mesma tarefa), antes do navegador limpar a tela.
  const imagem = renderer.domElement.toDataURL('image/jpeg', 0.94);
  renderer.setPixelRatio(escala);
  compositor.setPixelRatio(escala);
  compositor.setSize(innerWidth, innerHeight);
  const a = document.createElement('a');
  a.href = imagem;
  a.download = `drs-foto-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jpg`;
  a.click();
  if (botaoSalvar) botaoSalvar.textContent = T.salvar;
}

// Botão na barra das câmeras e a tecla F.
{
  const barra = document.getElementById('cams');
  if (barra) {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'modo-foto';
    b.textContent = T.abrir;
    b.addEventListener('click', () => alternarModoFoto());
    barra.append(b);
  }
  addEventListener('keydown', (e) => {
    if (e.key !== 'f' && e.key !== 'F') return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    alternarModoFoto();
  });
  if (q.get('modoFoto') === '1') {
    alternarModoFoto(true);
    // ?angulo=0..4: começa num dos ângulos prontos.
    const angulo = ANGULOS[Number(q.get('angulo') ?? '0')];
    if (angulo) orbita.definir(angulo);
  }
}

/**
 * Câmera parada num ponto da pista, para comparar com fotos de verdade (scripts/
 * comparar-com-fotos.mjs): ?fotoDe=s,lado,altura,rumo,fov. s em metros desde a largada,
 * lado em metros (+ à esquerda), altura em metros do asfalto, rumo em graus (0 = olhando
 * no sentido da corrida) e fov vertical em graus.
 */
const FOTO_DE = q.get('fotoDe')?.split(',').map(Number) ?? null;
export function cameraDeComparacao(camera: THREE.PerspectiveCamera) {
  if (!FOTO_DE || FOTO_DE.some((v) => !Number.isFinite(v))) return;
  const [s = 0, lado = 0, altura = 1.5, rumo = 0, fov = 40] = FOTO_DE;
  const onde = noTracado(s, lado);
  const i = Math.round(s / PASSO);
  const frente = new THREE.Vector3(em(TX, i), 0, em(TZ, i)).normalize();
  frente.applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(rumo));
  camera.position.set(onde.x, alturaEm(s) + altura, onde.z);
  camera.lookAt(camera.position.clone().add(frente));
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}
