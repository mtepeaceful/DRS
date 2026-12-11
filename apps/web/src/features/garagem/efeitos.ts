import {
  type Camera,
  HalfFloatType,
  type PerspectiveCamera,
  type Scene,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { TAARenderPass } from 'three/examples/jsm/postprocessing/TAARenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export interface Efeitos {
  /** Um quadro normal (a câmera ou o carro mudou): recomeça o refinamento. */
  renderizar: () => void;
  /**
   * Com tudo parado, soma mais amostras na imagem. Devolve true enquanto
   * ainda há o que refinar (o palco pede outro quadro).
   */
  refinar: () => boolean;
  ajustar: (largura: number, altura: number) => void;
  destruir: () => void;
}

// Os alvos internos do TAA não mudam de tamanho sozinhos.
interface TaaComAlvos {
  accumulateIndex: number;
  _sampleRenderTarget: WebGLRenderTarget | null;
  _holdRenderTarget: WebGLRenderTarget | null;
}

/** Quadros de refinamento: 4 amostras por quadro, 32 no total. */
const PROTO = (window as unknown as { __proto?: boolean }).__proto;
const QUADROS_DE_REFINAMENTO = PROTO ? 16 : 8;

// Oclusão de ambiente (as frestas e encaixes escurecem como numa foto),
// brilho sutil nos reflexos mais fortes e antisserrilhado por amostragem
// múltipla. Só roda em aparelhos com folga de GPU.
//
// Parado, o palco faz como o visualizador do Sketchfab: desenha o carro de
// novo com a câmera deslocada uma fração de pixel a cada vez e soma tudo
// (TAA). Em ~8 quadros as bordas, os logos finos e os brilhos pequenos
// ficam lisos. Girando, volta a ser um quadro por vez.
export function criarEfeitos(
  renderizador: WebGLRenderer,
  cena: Scene,
  camera: Camera,
  largura: number,
  altura: number,
): Efeitos {
  const alvo = new WebGLRenderTarget(largura, altura, { type: HalfFloatType, samples: 4 });
  const compositor = new EffectComposer(renderizador, alvo);
  compositor.setPixelRatio(renderizador.getPixelRatio());
  compositor.setSize(largura, altura);

  const normal = new RenderPass(cena, camera);
  compositor.addPass(normal);

  const refinado = new TAARenderPass(cena, camera as PerspectiveCamera, 0x000000, 0);
  refinado.sampleLevel = PROTO ? 3 : 2;
  refinado.unbiased = true;
  refinado.enabled = false;
  compositor.addPass(refinado);

  const oclusao = new GTAOPass(cena, camera, largura, altura);
  oclusao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.6, thickness: 1, scale: 1 });
  oclusao.blendIntensity = 0.85;
  compositor.addPass(oclusao);

  // Só o que passa muito do branco brilha: com o estúdio de softboxes, um
  // limite baixo fazia a tampa do motor inteira soltar um véu branco.
  compositor.addPass(new UnrealBloomPass(new Vector2(largura, altura), 0.12, 0.2, 6));
  compositor.addPass(new OutputPass());

  let quadrosRefinados = 0;

  function soltarAlvosDoTaa() {
    const alvos = refinado as unknown as TaaComAlvos;
    alvos._sampleRenderTarget?.dispose();
    alvos._holdRenderTarget?.dispose();
    alvos._sampleRenderTarget = null;
    alvos._holdRenderTarget = null;
  }

  return {
    renderizar: () => {
      normal.enabled = true;
      refinado.enabled = false;
      quadrosRefinados = 0;
      compositor.render();
    },
    refinar: () => {
      if (quadrosRefinados >= QUADROS_DE_REFINAMENTO) {
        return false;
      }
      if (quadrosRefinados === 0) {
        refinado.accumulate = true;
        (refinado as unknown as TaaComAlvos).accumulateIndex = -1;
      }
      normal.enabled = false;
      refinado.enabled = true;
      compositor.render();
      quadrosRefinados += 1;
      return quadrosRefinados < QUADROS_DE_REFINAMENTO;
    },
    ajustar: (novaLargura, novaAltura) => {
      // A resolução muda com a qualidade e com a foto em alta resolução.
      compositor.setPixelRatio(renderizador.getPixelRatio());
      compositor.setSize(novaLargura, novaAltura);
      soltarAlvosDoTaa();
      quadrosRefinados = 0;
    },
    destruir: () => {
      for (const passo of compositor.passes) {
        passo.dispose();
      }

      compositor.dispose();
    },
  };
}
