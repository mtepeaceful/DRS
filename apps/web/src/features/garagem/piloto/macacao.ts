import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  RGBAFormat,
  SRGBColorSpace,
} from 'three';
import { suave } from './escultura';
import { tecidoDoMacacao } from './tecido';

/**
 * O desenho do macacão, pintado ponto a ponto no lugar do corpo em que ele cai:
 * a pala dos ombros na segunda cor, o ziper, as costuras e os lados mais
 * escuros. Sem marcas: só as cores da equipe.
 */
export interface Roupa {
  macacao: string;
  detalhe: string;
}

/** Onde cada ponto da textura fica no corpo (metros, a partir da cabeça). */
export type LugarNoCorpo = (u: number, v: number) => readonly [number, number, number];

const liso = new Map<string, MeshStandardMaterial>();
/** O pano de uma cor só: mangas e pernas. */
export function tecido(cor: string) {
  let material = liso.get(cor);
  if (!material) {
    material = new MeshStandardMaterial({
      name: 'piloto_macacao',
      color: cor,
      ...tecidoDoMacacao(),
    });
    liso.set(cor, material);
  }
  return material;
}

/** Um risco de `largura` em volta de zero, com a borda macia. De 0 a 1. */
const risco = (distancia: number, largura: number) =>
  1 - suave(largura * 0.5, largura * 0.5 + 0.0015, Math.abs(distancia));

/** De cada ponto do desenho: pano dos lados, pala, vivo, dente do zíper, zíper e luz (0 a 255). */
const CAMADAS = 6;
const moldes = new Map<string, Uint8ClampedArray>();

/** O desenho sem as cores. É ele que custa: fica pronto para a próxima pintura. */
function moldeDo(chave: string, lugar: LugarNoCorpo, lado: number) {
  const feito = moldes.get(chave);
  if (feito) return feito;
  const molde = new Uint8ClampedArray(lado * lado * CAMADAS);
  let n = 0;
  for (let j = 0; j < lado; j += 1)
    for (let i = 0; i < lado; i += 1) {
      const [x, y, z] = lugar((i + 0.5) / lado, (j + 0.5) / lado);
      const fora = Math.abs(z);
      const naFrente = suave(-0.05, -0.01, x);
      // A pala desce em V no peito e cobre os ombros.
      const borda = y - (-0.295 + fora * 0.34) + (1 - naFrente) * 0.03;
      // Costuras: um sulco escuro e os pontos ao lado.
      const pontos = Math.sin((x + y + z) * 1500) > -0.2 ? 1 : 0;
      const sulco = Math.max(risco(fora - 0.016, 0.0022) * naFrente, risco(borda - 0.006, 0.0016));
      const linha = risco(fora - 0.02, 0.0016) * naFrente * pontos;
      // Os lados mais escuros, de debaixo do braço ao quadril.
      molde[n] = 255 * suave(0.128, 0.1295, fora) * (1 - suave(-0.327, -0.325, y));
      molde[n + 1] = 255 * suave(0, 0.0015, borda);
      molde[n + 2] = 255 * risco(borda + 0.004, 0.005);
      molde[n + 3] = 255 * (0.2 + 0.2 * Math.abs(Math.sin(y * 1400)));
      molde[n + 4] = 255 * risco(z, 0.007) * naFrente;
      molde[n + 5] = 255 * (1 - 0.45 * sulco - 0.3 * linha);
      n += CAMADAS;
    }
  moldes.set(chave, molde);
  return molde;
}

function pintar({ macacao, detalhe }: Roupa, molde: Uint8ClampedArray, lado: number) {
  const canais = (cor: string) => {
    const { r, g, b } = new Color(cor).convertLinearToSRGB();
    return [r * 255, g * 255, b * 255];
  };
  const base = canais(macacao);
  const pala = canais(detalhe);
  const claro = new Color(detalhe).getHSL({ h: 0, s: 0, l: 0 }).l > 0.5;
  const vivo = canais(claro ? '#15161a' : '#f1f2f4');
  const dados = new Uint8Array(lado * lado * 4).fill(255);
  const em = (n: number) => (molde[n] ?? 0) / 255;
  for (let p = 0, n = 0; p < dados.length; p += 4, n += CAMADAS)
    for (let c = 0; c < 3; c += 1) {
      let cor = base[c] ?? 0;
      cor *= 1 - 0.38 * em(n);
      cor += ((pala[c] ?? 0) - cor) * em(n + 1);
      cor += ((vivo[c] ?? 0) - cor) * em(n + 2);
      cor *= em(n + 5);
      cor += (255 * em(n + 3) - cor) * em(n + 4);
      dados[p + c] = Math.min(255, cor);
    }
  const mapa = new DataTexture(dados, lado, lado, RGBAFormat);
  mapa.colorSpace = SRGBColorSpace;
  mapa.magFilter = LinearFilter;
  mapa.minFilter = LinearMipmapLinearFilter;
  mapa.generateMipmaps = true;
  mapa.anisotropy = 4;
  mapa.channel = 1;
  mapa.needsUpdate = true;
  return mapa;
}

const doTronco = new Map<string, MeshStandardMaterial>();
/** O pano do tronco, com o desenho. A sombra das dobras vem na cor da malha. */
export function tecidoDoTronco(roupa: Roupa, forma: string, lugar: LugarNoCorpo, simples: boolean) {
  const chave = [roupa.macacao, roupa.detalhe, forma, simples].join();
  let material = doTronco.get(chave);
  if (!material) {
    material = tecido(roupa.macacao).clone();
    material.color.set('#ffffff');
    material.vertexColors = true;
    const lado = simples ? 160 : 640;
    material.map = pintar(roupa, moldeDo(`${forma}:${lado}`, lugar, lado), lado);
    doTronco.set(chave, material);
  }
  return material;
}
