import type { MeshStandardMaterial } from 'three';
import { CanvasTexture, Color, type Material, RepeatWrapping, SRGBColorSpace } from 'three';
import { tecidoDoMacacao } from './tecido';

/**
 * O desenho da manga e da luva: faixas, vivos e pespontos nas cores da equipe,
 * por cima do tecido. Vai na segunda UV das peças: na horizontal, a volta do
 * braço; na vertical, do começo (embaixo) ao fim da peça.
 */
type Pincel = CanvasRenderingContext2D;

const LADO = 512;

function tela(desenhar: (g: Pincel) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = LADO;
  canvas.height = LADO;
  const g = canvas.getContext('2d');
  if (!g) return null;
  // De 0 a 1, com a altura para cima, como na UV.
  g.setTransform(LADO, 0, 0, -LADO, 0, LADO);
  desenhar(g);
  const textura = new CanvasTexture(canvas);
  textura.colorSpace = SRGBColorSpace;
  textura.wrapS = RepeatWrapping;
  textura.channel = 1;
  textura.anisotropy = 4;
  return textura;
}

type Ponto = readonly [u: number, v: number];

/** Uma forma que pode passar da borda da folha: a volta do braço continua do outro lado. */
function naVolta(g: Pincel, pontos: readonly Ponto[], pintar: () => void) {
  for (const volta of [-1, 0, 1]) {
    g.beginPath();
    pontos.forEach(([u, v], i) => {
      if (i) g.lineTo(u + volta, v);
      else g.moveTo(u + volta, v);
    });
    pintar();
  }
}
function forma(g: Pincel, cor: string, pontos: readonly Ponto[]) {
  g.fillStyle = cor;
  naVolta(g, pontos, () => {
    g.closePath();
    g.fill();
  });
}
/** Uma costura: o vinco escuro e, ao lado, o pesponto claro. */
function costura(g: Pincel, linha: string, pontos: readonly Ponto[]) {
  g.lineJoin = 'round';
  naVolta(g, pontos, () => {
    g.setLineDash([]);
    g.strokeStyle = 'rgba(0,0,0,0.42)';
    g.lineWidth = 0.0055;
    g.stroke();
  });
  g.strokeStyle = linha;
  g.lineWidth = 0.0035;
  g.setLineDash([0.0085, 0.0055]);
  for (const lado of [-0.0085, 0.0085]) {
    naVolta(
      g,
      pontos.map(([u, v], i) => {
        const [a, b] = [pontos[Math.max(0, i - 1)], pontos[Math.min(pontos.length - 1, i + 1)]];
        const [du, dv] = [(b?.[0] ?? u) - (a?.[0] ?? u), (b?.[1] ?? v) - (a?.[1] ?? v)];
        const n = Math.hypot(du, dv) || 1;
        return [u + (dv / n) * lado, v - (du / n) * lado] as const;
      }),
      () => g.stroke(),
    );
  }
  g.setLineDash([]);
}

const LINHA = 'rgba(255,255,255,0.22)';

/** A manga: em u, 0,5 é o alto do braço e 0,75 o lado de fora. */
const desenhoDaManga = (cor: string, detalhe: string) => (g: Pincel) => {
  g.fillStyle = cor;
  g.fillRect(0, 0, 1, 1);
  // A faixa que desce do ombro e afina até a luva.
  forma(g, detalhe, [
    [0.6, 0],
    [0.86, 0],
    [0.79, 0.45],
    [0.75, 1],
    [0.7, 1],
    [0.69, 0.45],
  ]);
  costura(g, LINHA, [
    [0.595, 0],
    [0.68, 0.45],
    [0.692, 1],
  ]);
  costura(g, LINHA, [
    [0.865, 0],
    [0.8, 0.45],
    [0.758, 1],
  ]);
  // O recorte do cotovelo e a costura de baixo do braço.
  costura(g, LINHA, [
    [0.68, 0.54],
    [0.5, 0.505],
    [0.2, 0.53],
    [0.05, 0.58],
  ]);
  costura(g, LINHA, [
    [0.05, 0],
    [0.05, 1],
  ]);
};

/** A luva: em u, 0 é o lado de fora e 0,25 o alto; em v, 0,47 é o pulso e 0,85 os nós. */
const desenhoDaLuva = (luva: string, cor: string, detalhe: string) => (g: Pincel) => {
  g.fillStyle = luva;
  g.fillRect(0, 0, 1, 1);
  // O cano na cor da equipe, com a bainha e o vivo na segunda cor.
  forma(g, cor, [
    [-0.23, 0.05],
    [0.27, 0.05],
    [0.2, 0.32],
    [0.02, 0.45],
    [-0.16, 0.32],
  ]);
  forma(g, detalhe, [
    [0, 0],
    [1, 0],
    [1, 0.038],
    [0, 0.038],
  ]);
  // O vivo em V do cano às costas da mão.
  for (const lado of [1, -1]) {
    const meio = 0.02;
    forma(g, detalhe, [
      [meio + 0.215 * lado, 0.34],
      [meio + 0.235 * lado, 0.36],
      [meio, 0.5],
      [meio, 0.47],
    ]);
  }
  // A almofada dos nós.
  forma(g, cor, [
    [-0.13, 0.655],
    [0.16, 0.655],
    [0.15, 0.795],
    [-0.13, 0.795],
  ]);
  costura(g, LINHA, [
    [0, 0.056],
    [1, 0.056],
  ]);
  costura(g, LINHA, [
    [0.36, 0.05],
    [0.34, 0.45],
    [0.3, 0.62],
  ]);
  costura(g, LINHA, [
    [-0.3, 0.05],
    [-0.27, 0.45],
    [-0.2, 0.66],
  ]);
};

const prontos = new Map<string, readonly [Material, Material]>();
/** A luva é quase preta: um tom acima, para as dobras aparecerem na sombra do cockpit. */
const BRANCO = new Color('#ffffff');
const comoTexto = (cor: Color) => `#${cor.getHexString()}`;

/**
 * Os materiais da manga e da luva, a partir dos do corpo: o mesmo tecido, mais
 * o desenho e a sombra das dobras. Um par por roupa, para todos que a vestem.
 */
export function vestirBracos(
  macacao: MeshStandardMaterial,
  luva: MeshStandardMaterial,
  detalhe: string,
): readonly [Material, Material] {
  const [cor, daLuva] = [macacao.color, luva.color.clone().lerp(BRANCO, 0.012)].map(comoTexto) as [
    string,
    string,
  ];
  const chave = [cor, daLuva, detalhe].join();
  let par = prontos.get(chave);
  if (!par) {
    const tecido = tecidoDoMacacao();
    const vestir = (
      base: MeshStandardMaterial,
      nome: string,
      trama: number,
      desenho: (g: Pincel) => void,
    ) => {
      const material = base.clone();
      material.name = nome;
      material.setValues({ ...tecido, vertexColors: true });
      material.map = tela(desenho);
      material.normalScale = tecido.normalScale.clone().multiplyScalar(trama);
      if (material.map) material.color.set('#ffffff');
      return material;
    };
    par = [
      vestir(macacao, 'piloto_manga', 0.8, desenhoDaManga(cor, detalhe)),
      vestir(luva, 'piloto_luva', 0.4, desenhoDaLuva(daLuva, cor, detalhe)),
    ];
    prontos.set(chave, par);
  }
  return par;
}
