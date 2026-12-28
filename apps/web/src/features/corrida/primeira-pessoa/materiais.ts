// 1ª pessoa: o que todo material do chão tem em comum. Um mapa de detalhe só (manchas, grão,
// riscos e trincas) alimenta o asfalto, a zebra, a pintura, a brita e os escapes, e todos
// molham e secam juntos com o clima. Quem quer um material de chão novo passa por `acabamento`.
import * as THREE from 'three';
import { CLIMA } from './clima';
import { REAL } from './contexto';
import { PERFIL_VISUAL } from './perfil-da-pista';
import { QUALIDADE } from './qualidade';
import { ASFALTO_BASE, GRAO_MEDIO, mapaDeDetalhe } from './texturas';

const S = PERFIL_VISUAL.superficie;
/** A do perfil; nos níveis leves a curva de imagem (AgX) já clareia os tons escuros. */
export const REFLETANCIA = S.refletancia * (QUALIDADE.fotos ? 1 : 0.65);

// ---------- valores que mudam na corrida (os materiais leem os mesmos objetos) ----------
export const CHAO_VIVO = {
  detalhe: { value: mapaDeDetalhe() },
  molhado: CLIMA.molhado,
  linhaSeca: CLIMA.linhaSeca,
  tempo: { value: 0 },
  /** Os pingos caindo nas poças (0 a 1). */
  pingando: { value: 0 },
  /** Quanto o asfalto espelha o céu agora. */
  reflexo: { value: S.reflexoSeco },
  poeira: { value: new THREE.Color(S.corDaPoeira) },
  /** A cor média do asfalto da pista: o grão da textura varia em volta dela. */
  corMedia: { value: new THREE.Color() },
};

/** Uma vez por quadro, com o tempo de corrida (s). */
export function animarMateriais(decorrido: number) {
  CHAO_VIVO.tempo.value = decorrido;
  CHAO_VIVO.pingando.value = CLIMA.chuva;
  CHAO_VIVO.reflexo.value = S.reflexoSeco + CLIMA.molhado.value * S.reflexoMolhado;
}

// ---------- refletância: a cor do material pela luz que ele devolve de verdade ----------
/** Média da foto de asfalto (linear, medida no arquivo): escura e avermelhada, serve só de grão. */
const MEDIA_DA_FOTO = new THREE.Color(0.0202, 0.0136, 0.0136);
const linear = ([r, g, b]: readonly [number, number, number]) =>
  new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
const claridade = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/**
 * O asfalto do circuito com a claridade pedida. O tom vem de circuitos3d.ts; a claridade, do
 * perfil: aquele RGB descreve uma foto, e usado direto deixaria a pista quase preta.
 */
export function tomDoAsfalto(refletancia: number, matiz = linear(REAL?.asfalto ?? ASFALTO_BASE)) {
  return matiz.clone().multiplyScalar(refletancia / claridade(matiz));
}
/** A cor do material que, com a textura (a gerada ou a foto), dá esse tom. */
export function corDoAsfalto(refletancia: number, foto = false, matiz?: THREE.Color) {
  const [r, g, b] = REAL?.asfalto ?? ASFALTO_BASE;
  const media = foto ? MEDIA_DA_FOTO : linear([r + GRAO_MEDIO, g + GRAO_MEDIO, b + GRAO_MEDIO]);
  const cor = tomDoAsfalto(refletancia, matiz);
  return cor.setRGB(cor.r / media.r, cor.g / media.g, cor.b / media.b);
}
CHAO_VIVO.corMedia.value.copy(tomDoAsfalto(REFLETANCIA));

// ---------- o acabamento de tudo o que não é a pista ----------
export interface Acabamento {
  /** Manchas de sujeira e desbotado (0 a 1). */
  sujeira?: number;
  /** Poeira do lugar por cima, na cor do perfil (0 a 1). */
  poeira?: number;
  /** Quanto escurece molhado (0 a 1). */
  escurece?: number;
  /** A aspereza quando molhado. */
  aspereza?: number;
  /** Tinta descascada, com o asfalto aparecendo (0 a 1). */
  gasto?: number;
}

/** Liga um material do chão ao mapa de detalhe e ao clima. Todos usam o mesmo programa. */
export function acabamento<T extends THREE.MeshStandardMaterial>(material: T, a: Acabamento): T {
  const jeito = {
    value: new THREE.Vector4(
      a.sujeira ?? 0.2,
      (a.poeira ?? 0) * S.poeira,
      a.escurece ?? S.escurecerMolhado,
      a.aspereza ?? S.asperezaMolhada,
    ),
  };
  const gasto = { value: a.gasto ?? 0 };
  material.onBeforeCompile = (s) => {
    const { detalhe, molhado, poeira } = CHAO_VIVO;
    Object.assign(s.uniforms, { detalhe, molhado, poeira, jeito, gasto });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vChao;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvChao = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vChao;
        uniform sampler2D detalhe; uniform float molhado; uniform float gasto;
        uniform vec3 poeira; uniform vec4 jeito;`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec4 longe = texture2D(detalhe, vChao.xz / 47.0);
        vec4 perto = texture2D(detalhe, vChao.zx / 5.3 + 0.21);
        float mancha = longe.r * 0.45 + perto.r * 0.35 + perto.g * 0.2;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.074, 0.073),
          gasto * smoothstep(0.52, 0.72, perto.r * 0.5 + perto.g * 0.5));
        diffuseColor.rgb *= 1.0 + (mancha - 0.62) * 1.6 * jeito.x;
        diffuseColor.rgb = mix(diffuseColor.rgb, poeira,
          jeito.y * smoothstep(0.4, 0.75, longe.r * 0.6 + perto.r * 0.4) * (1.0 - molhado));
        diffuseColor.rgb *= 1.0 - molhado * jeito.z;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, jeito.w, molhado * (0.6 + 0.4 * smoothstep(0.4, 0.6, mancha)));`,
      );
  };
  material.customProgramCacheKey = () => 'acabamento-do-chao';
  return material;
}
