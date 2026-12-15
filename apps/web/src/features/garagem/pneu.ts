import { CanvasTexture, Color, type Material, MeshStandardMaterial, SRGBColorSpace } from 'three';

/**
 * O desenho do pneu de cada composto, como na F1: borracha preta fosca, uma
 * faixa contínua da cor do composto perto da borda (no duro, quadriculada) e
 * P ZERO e PIRELLI grandes e nítidos na mesma cor. Na chuva e no
 * intermediário, CINTURATO no lugar do P ZERO. O desenho é feito uma vez por
 * composto num canvas e vai no flanco pela posição (a malha dos pneus vem
 * normalizada: centro no cubo, eixo z, raio 1 na banda de rodagem).
 */
export type CompostoDoPneu = 'macio' | 'medio' | 'duro' | 'intermediario' | 'chuva';

export const COR_DO_PNEU: Record<CompostoDoPneu, string> = {
  macio: '#e8261b',
  medio: '#ffcc00',
  duro: '#f2f2f2',
  intermediario: '#3fae2a',
  chuva: '#1a6fd6',
};

/** Onde fica cada coisa no flanco, pelo raio (1 = banda de rodagem). */
export const DESENHO_DO_PNEU = {
  /** A faixa contínua perto da borda. */
  faixa: [0.858, 0.9] as const,
  /** O meio das letras e a altura delas. */
  letras: 0.772,
  alturaDasLetras: 0.105,
};

const TAMANHO = 1024;

/** Escreve o texto em arco, centrado no ângulo `meio` (radianos; 0 = topo). */
function textoEmArco(
  contexto: CanvasRenderingContext2D,
  texto: string,
  raio: number,
  meio: number,
  altura: number,
) {
  contexto.font = `900 ${altura}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
  const espaco = altura * 0.08;
  const larguras = [...texto].map((letra) => contexto.measureText(letra).width + espaco);
  const total = larguras.reduce((soma, largura) => soma + largura, 0) - espaco;
  let angulo = meio - total / raio / 2;
  for (const [indice, letra] of [...texto].entries()) {
    const largura = larguras[indice] ?? 0;
    const centro = angulo + (largura - espaco) / raio / 2;
    contexto.save();
    contexto.rotate(centro);
    contexto.translate(0, -raio);
    contexto.fillText(letra, 0, 0);
    contexto.restore();
    angulo += largura / raio;
  }
}

/** O canvas do flanco de um composto (transparente onde é só borracha). */
export function desenharFlanco(contexto: CanvasRenderingContext2D, composto: CompostoDoPneu) {
  const meio = TAMANHO / 2;
  const cor = COR_DO_PNEU[composto];
  const { faixa, letras, alturaDasLetras } = DESENHO_DO_PNEU;
  contexto.clearRect(0, 0, TAMANHO, TAMANHO);
  contexto.save();
  contexto.translate(meio, meio);
  contexto.fillStyle = cor;
  contexto.strokeStyle = cor;

  const [dentro, fora] = faixa;
  if (composto === 'duro') {
    // Faixa quadriculada: duas fileiras de blocos alternados.
    const blocos = 96;
    const metade = (dentro + fora) / 2;
    for (let i = 0; i < blocos; i += 1) {
      const de = (i / blocos) * Math.PI * 2;
      const ate = ((i + 1) / blocos) * Math.PI * 2;
      const [a, b] = i % 2 === 0 ? [dentro, metade] : [metade, fora];
      contexto.beginPath();
      contexto.arc(0, 0, b * meio, de, ate);
      contexto.arc(0, 0, a * meio, ate, de, true);
      contexto.closePath();
      contexto.fill();
    }
  } else {
    contexto.beginPath();
    contexto.arc(0, 0, fora * meio, 0, Math.PI * 2);
    contexto.arc(0, 0, dentro * meio, 0, Math.PI * 2, true);
    contexto.fill('evenodd');
  }

  contexto.textAlign = 'center';
  contexto.textBaseline = 'middle';
  const raio = letras * meio;
  const altura = alturaDasLetras * meio;
  const modelo = composto === 'intermediario' || composto === 'chuva' ? 'CINTURATO' : 'P ZERO';
  // Dois de cada, alternados: P ZERO em cima e embaixo, PIRELLI dos lados.
  textoEmArco(contexto, modelo, raio, 0, altura);
  textoEmArco(contexto, modelo, raio, Math.PI, altura);
  textoEmArco(contexto, 'PIRELLI', raio, Math.PI / 2, altura * 0.8);
  textoEmArco(contexto, 'PIRELLI', raio, -Math.PI / 2, altura * 0.8);
  contexto.restore();
}

const texturas = new Map<CompostoDoPneu, CanvasTexture>();

function texturaDoFlanco(composto: CompostoDoPneu) {
  let textura = texturas.get(composto);
  if (!textura) {
    const canvas = document.createElement('canvas');
    canvas.width = TAMANHO;
    canvas.height = TAMANHO;
    const contexto = canvas.getContext('2d');
    if (contexto) desenharFlanco(contexto, composto);
    textura = new CanvasTexture(canvas);
    textura.colorSpace = SRGBColorSpace;
    textura.anisotropy = 8;
    texturas.set(composto, textura);
  }
  return textura;
}

const PNEU = /sidewall|tread|tyre|tire/i;
const materiais = new Map<string, Material>();

/** A borracha: preta, fosca e um pouco gasta (granulado fino). */
const BORRACHA = new Color('#121213');

/**
 * O material do pneu com o desenho do composto. Só troca os materiais de
 * pneu (as rodas e a tampa ficam com a cor da equipe). Um material por
 * composto e material original, reaproveitado entre os carros.
 */
export function materialDoPneu(original: Material, composto: CompostoDoPneu): Material {
  if (!PNEU.test(original.name) || typeof document === 'undefined') {
    return original;
  }

  const chave = `${original.uuid}:${composto}`;
  const pronto = materiais.get(chave);
  if (pronto) return pronto;

  const novo = new MeshStandardMaterial({
    name: `${original.name}:${composto}`,
    color: BORRACHA,
    roughness: 0.93,
    metalness: 0,
  });
  const flanco = { value: texturaDoFlanco(composto) };
  novo.onBeforeCompile = (shader) => {
    shader.uniforms.flancoDoPneu = flanco;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vNoPneu;\nvarying vec3 vNormalNoPneu;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvNoPneu = position;\nvNormalNoPneu = normal;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vNoPneu;\nvarying vec3 vNormalNoPneu;\nuniform sampler2D flancoDoPneu;',
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          // Granulado da borracha gasta: claro e escuro bem de leve.
          float grao = fract(sin(dot(floor(vNoPneu * 240.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          diffuseColor.rgb *= 0.86 + 0.28 * grao;
          // Só no flanco (a normal aponta para o lado): o desenho do composto.
          float lado = smoothstep(0.45, 0.75, abs(normalize(vNormalNoPneu).z));
          vec2 uv = vNoPneu.xy * 0.5 + 0.5;
          // Do outro lado do carro o flanco é visto espelhado: o texto não sai ao contrário.
          if (vNormalNoPneu.z < 0.0) uv.x = 1.0 - uv.x;
          vec4 desenho = texture2D(flancoDoPneu, uv);
          diffuseColor.rgb = mix(diffuseColor.rgb, desenho.rgb, desenho.a * lado);
        }`,
      );
  };
  novo.customProgramCacheKey = () => 'pneu-do-composto';
  materiais.set(chave, novo);
  return novo;
}
