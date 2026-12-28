import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  RGBAFormat,
  SRGBColorSpace,
} from 'three';
import { ruido, suave } from './escultura';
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

function pintar({ macacao, detalhe }: Roupa, lugar: LugarNoCorpo, lado: number) {
  const base = new Color(macacao).convertLinearToSRGB();
  const pala = new Color(detalhe).convertLinearToSRGB();
  const flanco = base.clone().multiplyScalar(0.62);
  const vivo = new Color(pala.getHSL({ h: 0, s: 0, l: 0 }).l > 0.5 ? '#15161a' : '#f1f2f4');
  vivo.convertLinearToSRGB();
  const cor = new Color();
  const dados = new Uint8Array(lado * lado * 4);
  for (let j = 0; j < lado; j += 1)
    for (let i = 0; i < lado; i += 1) {
      const [x, y, z] = lugar((i + 0.5) / lado, (j + 0.5) / lado);
      const fora = Math.abs(z);
      const naFrente = suave(-0.02, 0.02, x + 0.03);
      cor.copy(base);
      // Os lados, debaixo do braço até o quadril.
      const doLado = fora - 0.128 + 0.12 * suave(-0.3, -0.36, y) * 0.1;
      cor.lerp(flanco, suave(0, 0.0015, doLado) * suave(-0.325, -0.327, y));
      // A pala: desce em V no peito e cobre os ombros.
      const borda = y - (-0.295 + fora * 0.34) + (1 - naFrente) * 0.03;
      cor.lerp(pala, suave(0, 0.0015, borda));
      cor.lerp(vivo, risco(borda + 0.004, 0.005));
      // Costuras: um sulco escuro e os pontos ao lado.
      const ziper = risco(z, 0.007) * naFrente;
      const dentes = 0.35 + 0.3 * Math.abs(Math.sin(y * 1400));
      const pontos = Math.sin((x + y + z) * 1500) > -0.2 ? 1 : 0;
      const sulco = Math.max(risco(fora - 0.016, 0.0022) * naFrente, risco(borda - 0.006, 0.0016));
      const linha = risco(fora - 0.02, 0.0016) * naFrente * pontos;
      let luz = 1 - 0.45 * sulco - 0.3 * linha;
      luz *= 0.95 + 0.07 * ruido(x * 60, y * 60, z * 60);
      cor.multiplyScalar(luz);
      if (ziper > 0) cor.lerp(vivo.clone().setScalar(dentes * 0.6), ziper);
      const p = (j * lado + i) * 4;
      dados[p] = Math.min(255, cor.r * 255);
      dados[p + 1] = Math.min(255, cor.g * 255);
      dados[p + 2] = Math.min(255, cor.b * 255);
      dados[p + 3] = 255;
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
    material.map = pintar(roupa, lugar, simples ? 192 : 768);
    doTronco.set(chave, material);
  }
  return material;
}
