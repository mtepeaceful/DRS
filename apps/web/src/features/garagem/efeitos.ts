import {
  type Camera,
  HalfFloatType,
  NoBlending,
  type PerspectiveCamera,
  type Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export interface Efeitos {
  /** Um quadro normal (a câmera ou o carro mudou): recomeça o refinamento. */
  renderizar: () => void;
  /**
   * Com tudo parado, soma mais uma amostra na imagem. Devolve true enquanto
   * ainda há o que refinar (o palco pede outro quadro).
   */
  refinar: () => boolean;
  /** Quantas amostras a imagem parada já somou (para o selo de qualidade). */
  amostras: () => number;
  ajustar: (largura: number, altura: number) => void;
  destruir: () => void;
}

/**
 * Quadros de refinamento com a câmera parada. Cada um já sai com 4 amostras
 * por pixel (MSAA), então 32 quadros somam 128 amostras.
 */
export const QUADROS_DE_REFINAMENTO = 32;

// Deslocamentos de subpixel bem espalhados (sequência de Halton 2,3): cada
// quadro olha o carro de um ponto um pouco diferente dentro do pixel.
function halton(indice: number, base: number) {
  let resultado = 0;
  let fracao = 1 / base;
  let resto = indice;
  while (resto > 0) {
    resultado += (resto % base) * fracao;
    resto = Math.floor(resto / base);
    fracao /= base;
  }
  return resultado;
}

const DESLOCAMENTOS: readonly (readonly [number, number])[] = Array.from(
  { length: QUADROS_DE_REFINAMENTO },
  (_, indice) => [halton(indice + 1, 2) - 0.5, halton(indice + 1, 3) - 0.5] as const,
);

// Média acumulada: a imagem nova entra com peso 1/(n+1).
const uniformes: {
  anterior: { value: Texture | null };
  nova: { value: Texture | null };
  peso: { value: number };
} = { anterior: { value: null }, nova: { value: null }, peso: { value: 1 } };
const media = new ShaderMaterial({
  uniforms: uniformes,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D anterior;
    uniform sampler2D nova;
    uniform float peso;
    varying vec2 vUv;
    void main() {
      gl_FragColor = mix(texture2D(anterior, vUv), texture2D(nova, vUv), peso);
    }
  `,
  blending: NoBlending,
  depthTest: false,
  depthWrite: false,
});

// Oclusão de ambiente (as frestas e encaixes escurecem como numa foto),
// brilho sutil nos reflexos mais fortes e antisserrilhado por amostragem
// múltipla. Só roda em aparelhos com folga de GPU.
//
// Parado, o palco faz como o visualizador do Sketchfab, só que com a imagem
// inteira: desenha o carro de novo com a câmera deslocada uma fração de pixel
// a cada vez, já com a oclusão e o brilho, e tira a média (acumulação). Em
// ~32 quadros as bordas, os logos finos, os brilhos pequenos e a sombra ficam
// lisos. Girando, volta a ser um quadro por vez.
export function criarEfeitos(
  renderizador: WebGLRenderer,
  cena: Scene,
  camera: Camera,
  largura: number,
  altura: number,
): Efeitos {
  const alvo = new WebGLRenderTarget(largura, altura, { type: HalfFloatType, samples: 4 });
  const compositor = new EffectComposer(renderizador, alvo);
  compositor.renderToScreen = false;
  compositor.setPixelRatio(renderizador.getPixelRatio());
  compositor.setSize(largura, altura);

  compositor.addPass(new RenderPass(cena, camera));

  const oclusao = new GTAOPass(cena, camera, largura, altura);
  oclusao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.6, thickness: 1, scale: 1 });
  oclusao.blendIntensity = 0.85;
  compositor.addPass(oclusao);

  // Só o que passa muito do branco brilha: com o estúdio de softboxes, um
  // limite baixo fazia a tampa do motor inteira soltar um véu branco.
  compositor.addPass(new UnrealBloomPass(new Vector2(largura, altura), 0.12, 0.2, 6));

  const saida = new OutputPass();
  saida.renderToScreen = true;

  const somas: [WebGLRenderTarget, WebGLRenderTarget] = [
    new WebGLRenderTarget(1, 1, { type: HalfFloatType }),
    new WebGLRenderTarget(1, 1, { type: HalfFloatType }),
  ];
  const quadroDaMedia = new FullScreenQuad(media);
  const perspectiva = camera as PerspectiveCamera;
  const tamanho = new Vector2();

  function dimensionarSomas() {
    renderizador.getDrawingBufferSize(tamanho);
    for (const soma of somas) {
      soma.setSize(tamanho.x, tamanho.y);
    }
  }
  dimensionarSomas();

  let quadrosRefinados = 0;

  function desenharCom(indice: number) {
    const [dx, dy] = DESLOCAMENTOS[indice] ?? [0, 0];
    renderizador.getDrawingBufferSize(tamanho);
    perspectiva.setViewOffset(tamanho.x, tamanho.y, dx, dy, tamanho.x, tamanho.y);
    compositor.render();
    perspectiva.clearViewOffset();
  }

  return {
    renderizar: () => {
      quadrosRefinados = 0;
      compositor.render();
      saida.render(renderizador, compositor.readBuffer, compositor.readBuffer, 0, false);
    },
    refinar: () => {
      if (quadrosRefinados >= QUADROS_DE_REFINAMENTO) {
        return false;
      }

      desenharCom(quadrosRefinados);
      const [anterior, proxima] =
        quadrosRefinados % 2 === 0 ? somas : ([somas[1], somas[0]] as const);
      uniformes.anterior.value = anterior.texture;
      uniformes.nova.value = compositor.readBuffer.texture;
      uniformes.peso.value = 1 / (quadrosRefinados + 1);
      renderizador.setRenderTarget(proxima);
      quadroDaMedia.render(renderizador);
      renderizador.setRenderTarget(null);
      saida.render(renderizador, proxima, proxima, 0, false);

      quadrosRefinados += 1;
      return quadrosRefinados < QUADROS_DE_REFINAMENTO;
    },
    amostras: () => quadrosRefinados * 4,
    ajustar: (novaLargura, novaAltura) => {
      // A resolução muda com a qualidade e com a foto em alta resolução.
      compositor.setPixelRatio(renderizador.getPixelRatio());
      compositor.setSize(novaLargura, novaAltura);
      dimensionarSomas();
      quadrosRefinados = 0;
    },
    destruir: () => {
      for (const passo of compositor.passes) {
        passo.dispose();
      }
      saida.dispose();
      quadroDaMedia.dispose();
      for (const soma of somas) {
        soma.dispose();
      }
      compositor.dispose();
    },
  };
}
