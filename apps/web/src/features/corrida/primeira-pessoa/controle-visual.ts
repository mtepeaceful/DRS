// 1ª pessoa: o controle do visual da pista. O motor da corrida só fala com este arquivo: conta
// onde está o carro em foco e pede cada etapa do quadro. Quem quer pôr uma peça nova no visual
// registra no AMBIENTE (ambiente.ts), sem mexer no motor.
//
// Uma página = uma pista: a tela da corrida abre o 3D num iframe e troca o iframe quando a
// pista muda. Na troca, `limpar` solta a placa de vídeo na hora, sem esperar o navegador.
import * as THREE from 'three';
import { AMBIENTE, type QuadroVisual } from './ambiente';
import { POS, cena, renderer, leve } from './cena';
import { camera } from './cameras';
import { animarCeu, ceu } from './ceu';
import { SOL, acenderRefletores, animarLuz, refazerReflexo } from './luz';
import { animarClima } from './clima';
import { animarPista } from './pista-detalhes';
import { animarFloresta } from './floresta';
import { animarAmbiente } from './ambientacao';
import { animarChuva, spray } from './chuva';
import { animarRastros } from './rastros';
import { animarFaiscas } from './faiscas-do-assoalho';
import {
  acertoPeloClima,
  carroNitido,
  compositor,
  lente,
  posLigado,
  prepararLente,
} from './efeitos';
import { MODO_FOTO, cameraDeComparacao } from './modo-foto';
import { desenharComGpu } from './gpu-teste';
import { descartar } from './limpeza';

export interface TrackVisualController {
  /** O motor preenche a cada quadro (é sempre o mesmo objeto: nada é criado no laço). */
  readonly quadro: QuadroVisual;
  /** Spray, fumaça e poeira andam (logo depois de os carros andarem). */
  particulas: (dt: number) => void;
  /** Clima, luz, materiais e cenário (antes de a câmera ir para o lugar). */
  animar: () => void;
  /** A câmera já está no lugar: céu em volta dela e a lente. */
  seguirCamera: () => void;
  /** Logo antes de desenhar: sombra, refletores, reflexo e faíscas. */
  preparar: () => void;
  /** Desenha a cena. `testarGpu` deixa o teste do WebGPU (?gpu=webgpu) tomar o quadro. */
  desenhar: (dt: number, testarGpu?: boolean) => void;
  /** Solta tudo o que é desta pista. Depois disto a página não desenha mais. */
  limpar: () => void;
  readonly limpo: boolean;
}

const quadro: QuadroVisual = {
  dt: 0,
  decorrido: 0,
  camera,
  foco: new THREE.Object3D(),
  kmhDoFoco: 0,
  noTunel: false,
  exposicao: 1,
  borrao: 0,
  arrasto: new THREE.Vector2(),
};

// ---------- as partes de hoje, na ordem do quadro ----------
AMBIENTE.registrar({ nome: 'luz', animar: (v) => animarLuz(v.dt, v.noTunel, v.exposicao) });
AMBIENTE.registrar({ nome: 'clima', animar: (v) => animarClima(v.dt, v.decorrido) });
AMBIENTE.registrar({ nome: 'acerto-de-cor', animar: acertoPeloClima });
AMBIENTE.registrar({ nome: 'ceu', animar: (v) => animarCeu(v.decorrido, v.dt) });
AMBIENTE.registrar({ nome: 'pista', animar: (v) => animarPista(v.decorrido) });
AMBIENTE.registrar({ nome: 'floresta', animar: (v) => animarFloresta(v.decorrido) });
AMBIENTE.registrar({
  nome: 'chuva',
  animar(v) {
    const rumo = v.foco.rotation.y;
    const veloz = v.kmhDoFoco / 3.6;
    animarChuva(v.dt, v.camera, Math.cos(rumo) * veloz, -Math.sin(rumo) * veloz);
  },
});
AMBIENTE.registrar({ nome: 'cenario', animar: (v) => animarAmbiente(v.decorrido, v.dt) });
// A esfera de Las Vegas muda de cor. Procurada uma vez só: a cena tem centenas de objetos.
const daEsfera: THREE.MeshStandardMaterial[] = [];
cena.traverse((o) => {
  if (o.userData.esfera) daEsfera.push((o as THREE.Mesh).material as THREE.MeshStandardMaterial);
});
if (daEsfera.length)
  AMBIENTE.registrar({
    nome: 'esfera',
    animar(v) {
      for (const m of daEsfera) m.emissive.setHSL((v.decorrido * 0.05) % 1, 0.9, 0.5);
    },
  });
AMBIENTE.registrar({
  nome: 'ceu-em-volta',
  fase: 'camera',
  animar: (v) => void ceu.position.copy(v.camera.position),
});
AMBIENTE.registrar({
  nome: 'lente',
  fase: 'camera',
  animar(v) {
    const u = lente.uniforms as Record<'velocidade' | 'tempo', THREE.IUniform<number>>;
    u.velocidade.value = v.borrao;
    (lente.uniforms.arrasto as THREE.IUniform<THREE.Vector2>).value.copy(v.arrasto);
    carroNitido(v.foco);
    u.tempo.value = v.decorrido;
  },
});
AMBIENTE.registrar({ nome: 'sombra', fase: 'desenho', animar: (v) => SOL.seguir(v.foco.position) });
AMBIENTE.registrar({
  nome: 'refletores',
  fase: 'desenho',
  animar: (v) => acenderRefletores(v.camera.position),
});
AMBIENTE.registrar({ nome: 'reflexo', fase: 'desenho', animar: (v) => refazerReflexo(v.foco) });
AMBIENTE.registrar({ nome: 'faiscas', fase: 'desenho', animar: (v) => animarFaiscas(v.dt) });
AMBIENTE.registrar({
  nome: 'camera-de-comparacao',
  fase: 'desenho',
  animar: (v) => cameraDeComparacao(v.camera),
});
AMBIENTE.registrar({ nome: 'lente-pronta', fase: 'desenho', animar: prepararLente });

export const VISUAL: TrackVisualController = {
  quadro,
  particulas(dt) {
    spray?.passo(dt);
    animarRastros(dt);
  },
  animar: () => AMBIENTE.animar('mundo', quadro),
  seguirCamera: () => AMBIENTE.animar('camera', quadro),
  preparar: () => AMBIENTE.animar('desenho', quadro),
  desenhar(dt, testarGpu = true) {
    // ?gpu=webgpu: o teste desenha no canvas dele.
    if (testarGpu && desenharComGpu(camera)) return;
    // No leve a cena vai direto para a tela: os passes de lente custavam mais da metade dos
    // quadros em PC sem placa de vídeo, e quase não apareciam.
    if (POS && posLigado && (!leve || MODO_FOTO.ativo)) compositor.render(dt);
    else renderer.render(cena, camera);
  },
  limpar() {
    if (AMBIENTE.limpo) return;
    AMBIENTE.limpar();
    descartar(cena);
    cena.background = null;
    cena.environment = null;
    renderer.renderLists.dispose();
    renderer.dispose();
    // Devolve o contexto da placa já: o navegador só guarda uns 16 ao mesmo tempo.
    renderer.forceContextLoss();
    renderer.domElement.remove();
  },
  get limpo() {
    return AMBIENTE.limpo;
  },
};

// O iframe saiu (outra pista, fim da corrida, outra página). Guardada no "voltar" do navegador
// (persisted), a página ainda pode reaparecer: aí nada é solto.
addEventListener('pagehide', (e) => {
  if (!e.persisted) VISUAL.limpar();
});
