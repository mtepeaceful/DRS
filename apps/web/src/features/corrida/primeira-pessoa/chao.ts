// 1ª pessoa: Chão, água, brita, escape, asfalto, linhas, grid e zebras.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { gridDaPista } from '../ao-vivo/quadro';
import { VAGAS_NO_GRID } from '../ao-vivo/relogio';
import {
  ALTURA,
  CHAO,
  ESCAPE_ASFALTO,
  LINHA_LISA,
  M,
  MEIA,
  N,
  NX,
  NOVO,
  NZ,
  PASSO,
  REAL,
  X,
  Z,
  dados,
  em,
  meia,
  pista,
} from './contexto';
import { cena, sorte } from './cena';
import { NOITE } from './ceu';
import { trocarQuandoChegar } from './ativos3d';
import { QUALIDADE } from './qualidade';
import { PERFIL_VISUAL } from './perfil-da-pista';
import { CHAO_VIVO, REFLETANCIA, acabamento, corDoAsfalto } from './materiais';
import {
  ASFALTO_BASE,
  asfaltoAspereza,
  asfaltoCor,
  asfaltoNormal,
  borracha,
  britaCor,
  britaNormal,
  gramaCor,
  gramaNormal,
  paraTextura,
  tela,
  zebraCor,
} from './texturas';
import {
  AREIA,
  BRITA,
  MARCA,
  PIT_L,
  RUA,
  ZEBRA,
  ateLado,
  ladoQueSai,
  muroEm,
  mx,
  mz,
  LANE,
  LIVRE,
  FUNDO_DA_BAIA,
  MEIA_DO_PIT_LANE,
  amostraDoPit,
  anguloDa,
  cabeGaragem,
  naFrenteDosBoxes,
  pitDist,
  pitFora,
  pitSeparado,
  ponto,
} from './tracado3d';

const S = PERFIL_VISUAL.superficie;

// ---------- chão ----------
export const camadaChao = { n: 0 };
export function faixa(
  a: (i: number) => number,
  b: (i: number) => number,
  onde: (i: number) => boolean,
  material: THREE.Material,
  y: number,
  metrosPorRepeticao: number,
  larguraUV = 1,
) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let v = 0;
  for (let i = 0; i <= N; i += 1) {
    const k = i % N;
    const pa = [em(X, k) + NX(k) * a(k), em(Z, k) + NZ(k) * a(k)];
    const pb = [em(X, k) + NX(k) * b(k), em(Z, k) + NZ(k) * b(k)];
    const h = y + em(ALTURA, k);
    pos.push(pa[0]!, h, pa[1]!, pb[0]!, h, pb[1]!);
    uv.push(0, v, larguraUV, v);
    v += PASSO / metrosPorRepeticao;
    if (i > 0 && onde(k) && onde((k - 1 + N) % N)) {
      const base = (i - 1) * 2;
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  // Todos os triângulos virados para cima (senão a face de trás fica preta com a luz de cima).
  for (let k = 0; k < idx.length; k += 3) {
    const [i0, i1, i2] = [idx[k]!, idx[k + 1]!, idx[k + 2]!];
    const ux = pos[i1 * 3]! - pos[i0 * 3]!,
      uz = pos[i1 * 3 + 2]! - pos[i0 * 3 + 2]!;
    const vx = pos[i2 * 3]! - pos[i0 * 3]!,
      vz = pos[i2 * 3 + 2]! - pos[i0 * 3 + 2]!;
    if (uz * vx - ux * vz < 0) [idx[k + 1], idx[k + 2]] = [i2, i1];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const nor = new Float32Array(pos.length);
  for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  // O relevo das texturas acompanha a pista: u atravessa, v anda no sentido da corrida.
  const tan = new Float32Array((pos.length / 3) * 4);
  for (let i = 0; i <= N; i += 1) {
    const l = b(i % N) >= a(i % N) ? 1 : -1;
    for (const j of [i * 2, i * 2 + 1]) tan.set([l * NX(i), 0, l * NZ(i), -l], j * 4);
  }
  geo.setAttribute('tangent', new THREE.BufferAttribute(tan, 4));
  material.depthWrite = false;
  // Com relevo o chão grava profundidade (morro esconde o que está atrás): a faixa fica por cima dele.
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  material.polygonOffsetUnits = -4 - camadaChao.n;
  const malha = new THREE.Mesh(geo, material);
  malha.userData.porAmostra = true;
  malha.renderOrder = -10 + camadaChao.n++ * 0.01;
  malha.receiveShadow = true;
  cena.add(malha);
  return malha;
}
export const sempre = () => true;
export const std = (o: THREE.MeshStandardMaterialParameters) =>
  new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o });

/** A malha do relevo desenhada (nula na pista plana). */
let relevo3d: {
  geo: THREE.BufferGeometry;
  x0: number;
  z0: number;
  C: number;
  colunas: number;
} | null = null;

/**
 * A grama do visual novo: a cor vem de três tons em manchas de vários tamanhos (a foto entra só
 * como grão, em duas escalas, e o olho não acha o carimbo). Longe da pista viram campos: um
 * retalho de plantações com estradinhas de terra, no lugar do verde liso.
 */
function campoVivo(m: THREE.MeshStandardMaterial) {
  const cores = [...NOVO!.grama, ...NOVO!.campos].map((c) => new THREE.Color(c));
  m.onBeforeCompile = (s) => {
    s.uniforms.molhado = CHAO_VIVO.molhado;
    s.uniforms.detalhe = CHAO_VIVO.detalhe;
    s.uniforms.tons = { value: cores };
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vMundo;\nattribute float aPerto;\nvarying float vPerto;',
      )
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvMundo = (modelMatrix * vec4(transformed,1.0)).xyz;\nvPerto = aPerto;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vMundo; varying float vPerto;
        uniform float molhado; uniform sampler2D detalhe; uniform vec3 tons[7];
        float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`,
      )
      .replace(
        '#include <map_fragment>',
        `vec2 p = vMundo.xz;
        // O grão: a foto em duas escalas (a segunda girada), pela claridade dela.
        vec3 g1 = texture2D(map, vMapUv).rgb;
        vec3 g2 = texture2D(map, vec2(vMapUv.y, -vMapUv.x) * 0.23 + 0.37).rgb;
        vec3 media = textureLod(map, vMapUv, 12.0).rgb;
        float grao = dot(mix(g1, g2, 0.45), vec3(0.33)) / max(0.001, dot(media, vec3(0.33)));
        vec4 grande = texture2D(detalhe, p / 210.0);
        vec4 medio = texture2D(detalhe, p.yx / 47.0 + 0.31);
        vec4 fino = texture2D(detalhe, p / 9.0 + 0.7);
        float seca = smoothstep(0.38, 0.68, grande.r * 0.45 + medio.r * 0.35 + fino.r * 0.2);
        float mato = smoothstep(0.5, 0.74, medio.g * 0.5 + grande.b * 0.2 + fino.g * 0.3);
        vec3 perto = mix(mix(tons[0], tons[1], seca * 0.75), tons[2], mato * 0.7);
        // Campos: talhões tortos de tamanhos diferentes, cada um com a sua cor e os seus sulcos.
        vec2 q = vec2(p.x * 0.86 + p.y * 0.5, p.y * 0.86 - p.x * 0.5) + (grande.rg - 0.5) * 12.0;
        float linha = floor(q.y / 105.0);
        vec2 c = vec2(q.x / (120.0 + 90.0 * h2(vec2(linha, 5.0))) + h2(vec2(linha, 1.0)), q.y / 105.0);
        vec2 qual = floor(c); float sorte = h2(qual + 3.0);
        vec3 campo = sorte < 0.3 ? tons[3] : sorte < 0.55 ? tons[4] : sorte < 0.85 ? tons[5] : tons[6];
        float sulco = sin((h2(qual) > 0.5 ? q.x : q.y) * 1.6);
        campo *= 1.0 + sulco * 0.07 * smoothstep(1.2, 0.3, fwidth(q.x) + fwidth(q.y));
        campo *= 0.82 + 0.36 * (medio.r * 0.6 + fino.r * 0.4);
        vec2 b = min(fract(c), 1.0 - fract(c)) * vec2(160.0, 105.0);
        campo = mix(tons[2], campo, smoothstep(1.0, 5.0, min(b.x, b.y)));
        vec3 cor = mix(campo, perto, vPerto) * mix(1.0, grao, 0.65);
        diffuseColor.rgb = cor * (0.8 + 0.4 * grande.g) * diffuse;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        diffuseColor.rgb *= 1.0 - molhado * 0.28;
        roughnessFactor = mix(roughnessFactor, 0.6, molhado);`,
      );
  };
  m.customProgramCacheKey = () => 'campo-vivo';
}

// Chão de fora: grama (parque, campo, floresta), areia (deserto, dunas) ou calçada (rua).
{
  const g = new THREE.PlaneGeometry(9000, 9000);
  g.rotateX(-Math.PI / 2);
  gramaCor.repeat.set(9000 / 3, 9000 / 3);
  gramaNormal.repeat.copy(gramaCor.repeat);
  const tom = RUA
    ? new THREE.Color('#8f8c86')
    : AREIA
      ? new THREE.Color(MARCA === 'dunas' ? '#d9c79a' : '#e3c08a')
      : new THREE.Color('#ffffff');
  // A textura de asfalto é escura: calçada e areia pedem a claridade delas.
  if (RUA) tom.copy(corDoAsfalto(0.11, false, tom));
  else if (AREIA) tom.copy(corDoAsfalto(0.3, false, tom));
  const m = std({
    map: RUA || AREIA ? asfaltoCor.clone() : gramaCor,
    normalMap: RUA || AREIA ? asfaltoNormal : gramaNormal,
    roughness: 0.95,
    depthWrite: false,
    side: THREE.FrontSide,
    color: tom,
  });
  if (RUA || AREIA) {
    m.map!.repeat.set(9000 / 6, 9000 / 6);
    m.map!.needsUpdate = true;
  }
  const grama = !RUA && !AREIA;
  // Capim, não couro: o relevo da foto só dá textura de perto.
  if (grama) m.normalScale.set(0.55, 0.55);
  if (grama && QUALIDADE.fotos) {
    // Foto de grama (detalhe em cinza): a cor vem do material, o tom muda pela mancha.
    trocarQuandoChegar(m, 'map', 'grama_cor', () => {
      if (!NOVO) m.color.setRGB(0.09, 0.26, 0.05);
    });
    trocarQuandoChegar(m, 'normalMap', 'grama_normal');
  } else if (QUALIDADE.fotos) {
    trocarQuandoChegar(m, 'normalMap', 'asfalto_normal');
  }
  if (grama && NOVO) campoVivo(m);
  else
    m.onBeforeCompile = (s) => {
      s.uniforms.molhado = CHAO_VIVO.molhado;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vMundo;')
        .replace(
          '#include <worldpos_vertex>',
          '#include <worldpos_vertex>\nvMundo = (modelMatrix * vec4(transformed,1.0)).xyz;',
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vMundo;\nuniform float molhado;\nfloat h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`,
        )
        .replace(
          '#include <map_fragment>',
          grama
            ? `#include <map_fragment>\nfloat faixaCorte = step(0.5, fract(vMundo.x/14.0));\nfloat mancha = vn(vMundo.xz/90.0)*0.6+vn(vMundo.xz/23.0)*0.4;\ndiffuseColor.rgb *= mix(0.86,1.08,faixaCorte*0.5+mancha*0.5);\ndiffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.15,1.05,0.7), smoothstep(0.55,0.85,mancha)*0.5);\n// Terceiro tom: verde-escuro (grama alta e úmida) em manchas grandes.\ndiffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.72,0.88,0.68), smoothstep(0.52,0.78,vn(vMundo.xz/38.0+17.0))*0.65);`
            : `#include <map_fragment>\nfloat mancha = vn(vMundo.xz/60.0)*0.6+vn(vMundo.xz/17.0)*0.4;\ndiffuseColor.rgb *= mix(0.85,1.1,mancha);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>\ndiffuseColor.rgb *= 1.0 - molhado * 0.28;\nroughnessFactor = mix(roughnessFactor, 0.6, molhado);`,
        );
    };
  const chao = new THREE.Mesh(g, m);
  chao.position.set(em(X, 0), CHAO.media - 0.02, em(Z, 0));
  chao.renderOrder = -20;
  chao.receiveShadow = true;
  chao.userData.porAmostra = true;
  cena.add(chao);
  if (!CHAO.plano) {
    // Relevo (onde passa por cima da pista, `baixarRelevo` corrige no fim do arquivo): malha de 6 m seguindo o campo de altura, 4 cm abaixo da pista, gravando profundidade.
    const C = 6;
    const W = Math.ceil((CHAO.x1 - CHAO.x0) / C),
      A = Math.ceil((CHAO.z1 - CHAO.z0) / C);
    const geo = new THREE.PlaneGeometry(W * C, A * C, W, A).rotateX(-Math.PI / 2);
    const P = geo.attributes.position!;
    for (let k = 0; k < P.count; k += 1) {
      const x = P.getX(k) + (CHAO.x0 + CHAO.x1) / 2,
        z = P.getZ(k) + (CHAO.z0 + CHAO.z1) / 2;
      P.setXYZ(k, x, CHAO.H(x, z) - 0.04, z);
      geo.attributes.uv!.setXY(k, x / 9000, -z / 9000);
    }
    if (NOVO) {
      // Quanto cada ponto é do circuito (1) ou dos campos em volta (0).
      const perto = new Float32Array(P.count);
      for (let k = 0; k < P.count; k += 1)
        perto[k] = 1 - THREE.MathUtils.smoothstep(LIVRE(P.getX(k), P.getZ(k)), 70, 118);
      geo.setAttribute('aPerto', new THREE.BufferAttribute(perto, 1));
    }
    relevo3d = { geo, x0: P.getX(0), z0: P.getZ(0), C, colunas: W + 1 };
    const mr = m.clone();
    mr.onBeforeCompile = m.onBeforeCompile;
    mr.customProgramCacheKey = m.customProgramCacheKey;
    mr.depthWrite = true;
    const relevo = new THREE.Mesh(geo, mr);
    relevo.renderOrder = -19;
    relevo.receiveShadow = true;
    relevo.userData.porAmostra = true;
    cena.add(relevo);
  }
}
// Dunas: faixa de grama em volta da pista; deserto: areia até a área de escape.
if (MARCA === 'dunas')
  faixa(
    (i) => -meia(i) - 30,
    (i) => meia(i) + 30,
    sempre,
    std({ map: gramaCor.clone(), normalMap: gramaNormal, roughness: 0.95 }),
    0.005,
    3,
    20,
  );

// Água (mar, lago, marina), como no 2D: no lugar e do tamanho certos.
export const aguas: { x: number; z: number; rx: number; rz: number; ang: number }[] = [];
{
  for (const lago of dados.agua ?? []) {
    const i = Math.round(lago.fracao * N) % N;
    const l = lago.lado === 'fora' ? ladoQueSai(i) : (-ladoQueSai(i) as 1 | -1);
    const p = ponto(i, l * lago.distancia * M);
    aguas.push({ x: p.x, z: p.z, rx: lago.raio * M, rz: lago.raio * 0.8 * M, ang: 0.3 });
  }
  if (dados.lagoNoMeio) {
    let r = Infinity;
    for (let i = 0; i < N; i += 4) r = Math.min(r, Math.hypot(em(X, i) - mx, em(Z, i) - mz));
    const rr = Math.max(30 * M, r * 0.6);
    aguas.push({ x: mx, z: mz, rx: rr, rz: rr * 0.8, ang: 0.3 });
  }
  const agua = std({
    color: NOITE ? '#08182a' : '#1d4766',
    roughness: 0.06,
    metalness: 0.1,
    envMapIntensity: 2.2,
    side: THREE.FrontSide,
    depthWrite: false,
  });
  for (const a of aguas) {
    const geo = new THREE.CircleGeometry(1, 96);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, agua);
    m.scale.set(a.rx, 1, a.rz);
    m.rotation.y = -a.ang;
    m.position.set(a.x, -0.01, a.z);
    m.renderOrder = -15;
    m.receiveShadow = true;
    cena.add(m);
  }
}
export const naAgua = (x: number, z: number, folga = 0) =>
  aguas.some((a) => {
    const c = Math.cos(a.ang),
      s = Math.sin(a.ang);
    const dx = x - a.x,
      dz = z - a.z;
    const u = dx * c + dz * s,
      v = -dx * s + dz * c;
    return (u / (a.rx + folga)) ** 2 + (v / (a.rz + folga)) ** 2 < 1;
  });

// Brita fora das curvas lentas (só onde o 2D tem brita), sem invadir outro trecho.
export const britaFim = (l: 1 | -1, i: number) =>
  Math.min(meia(i) + 1.6 + em(BRITA[l], i), ateLado(l, i) - 0.5, muroEm(l, i) - 0.6);
for (const l of [1, -1] as const)
  faixa(
    (i) => l * (meia(i) + 1.6),
    (i) => l * britaFim(l, i),
    (i) => em(BRITA[l], i) > 0.5 && britaFim(l, i) > meia(i) + 2.5 && !ESCAPE_ASFALTO[i],
    acabamento(fotos(std({ map: britaCor, normalMap: britaNormal, roughness: 1 }), 'brita'), {
      sujeira: 0.35,
      poeira: 0.4,
      escurece: 0.4,
      aspereza: 0.75,
    }),
    0.01,
    6,
    4,
  );
// Escape de asfalto (Silverstone, Spa, Monza…): onde seria brita, asfalto mais claro com faixas.
export const escapePintado = (() => {
  const [c, g] = tela(128);
  const [r0, g0, b0] = REAL?.asfalto ?? ASFALTO_BASE;
  g.fillStyle = `rgb(${r0 + 22},${g0 + 22},${b0 + 26})`;
  g.fillRect(0, 0, 128, 128);
  // Faixas azuis e vermelhas pintadas no chão, como nos escapes de verdade.
  g.fillStyle = S.coresDoEscape[0];
  g.fillRect(0, 0, 128, 18);
  g.fillStyle = S.coresDoEscape[1];
  g.fillRect(0, 64, 128, 10);
  for (let k = 0; k < 600; k += 1) {
    g.fillStyle = `rgba(20,20,20,${sorte() * 0.1})`;
    g.fillRect(sorte() * 128, sorte() * 128, 2, 2);
  }
  return paraTextura(c);
})();
for (const l of [1, -1] as const)
  faixa(
    (i) => l * (meia(i) + 1.6),
    (i) => l * britaFim(l, i),
    (i) => em(BRITA[l], i) > 0.5 && britaFim(l, i) > meia(i) + 2.5 && ESCAPE_ASFALTO[i] === 1,
    acabamento(
      std({
        map: escapePintado,
        normalMap: asfaltoNormal,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.85,
        color: new THREE.Color(1.5, 1.5, 1.5),
      }),
      { sujeira: 0.45, poeira: 0.8, gasto: 0.35, aspereza: 0.4 },
    ),
    0.01,
    8,
    2,
  );
/** O asfalto ao lado da linha branca: no visual novo, sem zebra nem brita a grama chega perto. */
function larguraDaBeira(l: 1 | -1, i: number) {
  if (!NOVO || em(BRITA[l], i) > 0.5) return 1.6;
  for (let d = -2; d <= 2; d += 1) if (em(ZEBRA[l], i + d)) return 1.6;
  return 0.55;
}
// Faixa de asfalto de escape colada na pista (na rua, o asfalto vai até o muro).
for (const l of [1, -1] as const)
  faixa(
    (i) => l * meia(i),
    (i) =>
      l *
      (RUA
        ? Math.max(meia(i) + 0.3, muroEm(l, i))
        : Math.min(meia(i) + larguraDaBeira(l, i), ateLado(l, i))),
    sempre,
    acabamento(
      std({
        map: asfaltoCor,
        normalMap: asfaltoNormal,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughnessMap: asfaltoAspereza,
        color: corDoAsfalto(REFLETANCIA * 0.88),
      }),
      { sujeira: 0.5, poeira: 1, aspereza: 0.48 },
    ),
    0.015,
    12,
    0.5,
  );
/**
 * Alto e Ultra: as texturas de foto (CC0) no lugar das geradas, quando chegam. O asfalto
 * mantém a cor do circuito: a foto entra pelo relevo e pela aspereza, e a cor só ganha o
 * grão da foto (misturado com o tom do circuito no material).
 */
function fotos(m: THREE.MeshStandardMaterial, tipo: 'asfalto' | 'brita') {
  if (!QUALIDADE.fotos) return m;
  if (tipo === 'brita') {
    trocarQuandoChegar(m, 'map', 'brita_cor');
    trocarQuandoChegar(m, 'normalMap', 'brita_normal');
  } else {
    trocarQuandoChegar(m, 'map', 'asfalto_cor', () => {
      m.color.copy(corDoAsfalto(REFLETANCIA, true));
    });
    trocarQuandoChegar(m, 'normalMap', 'asfalto_normal');
    trocarQuandoChegar(m, 'roughnessMap', 'asfalto_aspereza');
  }
  return m;
}
export const asfaltoPista = std({
  map: asfaltoCor,
  normalMap: asfaltoNormal,
  roughnessMap: asfaltoAspereza,
  // Asfalto de pista é liso: o grão quase não aparece de longe, só o brilho fosco.
  normalScale: new THREE.Vector2(0.2, 0.2),
  // Seco; a chuva escurece e dá brilho no shader (pista-detalhes), na hora, pelo clima.
  color: corDoAsfalto(REFLETANCIA),
  roughness: 1,
});
fotos(asfaltoPista, 'asfalto');
export const malhaDoAsfalto = faixa(
  (i) => -meia(i),
  (i) => meia(i),
  sempre,
  asfaltoPista,
  0.02,
  3,
  4.3,
);
// Pit lane e área dos boxes.
faixa(
  (i) =>
    PIT_L *
    (pitSeparado(i) ? (pitDist(i) ?? MEIA) - 6 : Math.min(meia(i), (pitDist(i) ?? MEIA) - 6)),
  (i) => PIT_L * (pitFora(i) + 0.3),
  (i) => pitDist(i) !== null,
  asfaltoPista,
  0.018,
  3,
  4.3,
);
// Borracha na linha ideal.
faixa(
  (i) => em(LINHA_LISA, i) - 2.2,
  (i) => em(LINHA_LISA, i) + 2.2,
  sempre,
  new THREE.MeshBasicMaterial({
    map: borracha,
    transparent: true,
    side: THREE.DoubleSide,
    fog: true,
  }),
  0.025,
  10,
);
export const tinta = acabamento(std({ color: '#dddcd6', roughness: 0.6 }), {
  sujeira: 0.3,
  escurece: 0.25,
  gasto: 0.7,
});
// As linhas do pit lane: onde o limitador liga e desliga, e a que separa a rampa da pista.
{
  const centro = (i: number) => PIT_L * (pitDist(i) ?? meia(i));
  for (const m of [LANE.liga, LANE.desliga]) {
    const k = amostraDoPit(m);
    faixa(
      (i) => centro(i) - MEIA_DO_PIT_LANE,
      (i) => centro(i) + MEIA_DO_PIT_LANE,
      (i) => i === k || i === (k + 1) % N,
      tinta,
      0.034,
      10,
    );
  }
  faixa(
    (i) => PIT_L * (pitFora(i) - 0.5),
    (i) => PIT_L * (pitFora(i) - 0.3),
    (i) => pitDist(i) !== null && (pitDist(i) ?? 0) > meia(i),
    tinta,
    0.031,
    10,
  );
}
faixa(
  (i) => meia(i) - 0.35,
  (i) => meia(i) - 0.12,
  sempre,
  tinta,
  0.03,
  10,
);
faixa(
  (i) => -meia(i) + 0.12,
  (i) => -meia(i) + 0.35,
  sempre,
  tinta,
  0.03,
  10,
);
// Linha de chegada quadriculada e os boxes do grid de largada.
{
  const [c, g] = tela(128);
  for (let y = 0; y < 8; y += 1)
    for (let x = 0; x < 8; x += 1) {
      g.fillStyle = (x + y) % 2 ? '#111' : '#f2f2f2';
      g.fillRect(x * 16, y * 16, 16, 16);
    }
  const t = paraTextura(c);
  t.repeat.set(1, 1);
  faixa(
    (i) => -meia(i),
    (i) => meia(i),
    (i) => i === 0 || i === 1,
    acabamento(std({ map: t, roughness: 0.6 }), { sujeira: 0.4, escurece: 0.3, gasto: 0.3 }),
    0.032,
    2.5,
    6,
  );
  // As vagas do grid: as mesmas do 2D e do relógio (gridDaPista), uma marca na frente de
  // cada carro, lado alternado (a pole do lado oposto ao do 2D: y da tela = z do mundo).
  const vaga = gridDaPista(pista).metros;
  if (NOVO) {
    // Só o contorno, como no grid de verdade: a linha da frente e as duas pontas dela.
    const partes = [
      new THREE.PlaneGeometry(0.16, 2.9),
      new THREE.PlaneGeometry(1.3, 0.12).translate(-0.6, 1.39, 0),
      new THREE.PlaneGeometry(1.3, 0.12).translate(-0.6, -1.39, 0),
    ].map((g) => g.rotateX(-Math.PI / 2));
    const marcas = new THREE.InstancedMesh(mergeGeometries(partes), tinta, VAGAS_NO_GRID);
    const giro = new THREE.Matrix4();
    for (let k = 0; k < VAGAS_NO_GRID; k += 1) {
      const i = N - 1 - Math.round(((k + 0.5) * vaga - 2.9) / PASSO);
      const p = ponto(i, (k % 2 ? 1 : -1) * 2.9);
      giro.makeRotationY(anguloDa(i)).setPosition(p.x, em(ALTURA, i) + 0.033, p.z);
      marcas.setMatrixAt(k, giro);
    }
    marcas.userData.porAmostra = true;
    marcas.renderOrder = -8.5;
    marcas.receiveShadow = true;
    marcas.computeBoundingSphere();
    cena.add(marcas);
  }
  for (let k = 0; k < (NOVO ? 0 : VAGAS_NO_GRID); k += 1) {
    const frente = (k + 0.5) * vaga - 2.9;
    const i = N - 1 - Math.round(frente / PASSO);
    const l = k % 2 ? 1 : -1;
    faixa(
      () => l * 1.2,
      () => l * 4.6,
      (j) => j === i || j === i + 1,
      tinta,
      0.032,
      10,
    );
  }
}
const LARGURA_DA_ZEBRA = NOVO ? 1.2 : 1.5;
// Zebras: as mesmas do 2D (dentro no ápice, fora na saída).
export const zebraMat = acabamento(std({ map: zebraCor, roughness: 0.55 }), {
  sujeira: 0.35,
  poeira: 0.5,
  escurece: 0.25,
  aspereza: 0.18,
});
// Faixa adicional depois da zebra: pintura verde lisa no chão (área de escape pintada),
// esticada um pouco depois do fim da zebra, como nas saídas de curva de verdade.
export const temFaixaVerde = (l: 1 | -1, i: number) => {
  if (ateLado(l, i) <= meia(i) + 2.5) return false;
  for (let d = -3; d <= 6; d += 1) if (em(ZEBRA[l], (i - d + N) % N) === 1) return true;
  return false;
};
{
  const verde = acabamento(std({ color: S.corDaFaixaDeEscape, roughness: 0.7 }), {
    sujeira: 0.6,
    poeira: 0.7,
    escurece: 0.35,
    aspereza: 0.25,
    gasto: 0.3,
  });
  for (const l of [1, -1] as const)
    faixa(
      (i) => l * (meia(i) + LARGURA_DA_ZEBRA),
      (i) => l * Math.min(meia(i) + (NOVO ? 2.3 : 4.2), ateLado(l, i) - 0.2),
      (i) => temFaixaVerde(l, i),
      verde,
      0.045,
      6,
    );
}
for (const l of [1, -1] as const)
  faixa(
    (i) => l * (meia(i) - 0.05),
    (i) => l * (meia(i) + LARGURA_DA_ZEBRA),
    (i) => em(ZEBRA[l], i) === 1,
    zebraMat,
    0.05,
    4,
  );

// ---------- relevo por baixo da pista ----------
/** A altura da malha do relevo em (x, z) e os três cantos do triângulo (com o peso de cada um). */
const cantos = [0, 0, 0];
const pesos = [0, 0, 0];
function alturaDoRelevo(r: NonNullable<typeof relevo3d>, x: number, z: number) {
  const fx = (x - r.x0) / r.C;
  const fz = (z - r.z0) / r.C;
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const u = fx - ix;
  const v = fz - iz;
  const k = iz * r.colunas + ix;
  // PlaneGeometry corta cada quadrado pela diagonal (x+1, z) – (x, z+1).
  if (u + v <= 1) {
    cantos[0] = k;
    pesos[0] = 1 - u - v;
  } else {
    cantos[0] = k + r.colunas + 1;
    pesos[0] = u + v - 1;
  }
  cantos[1] = k + 1;
  pesos[1] = u + v <= 1 ? u : 1 - v;
  cantos[2] = k + r.colunas;
  pesos[2] = u + v <= 1 ? v : 1 - u;
  const P = r.geo.attributes.position!;
  return P.getY(cantos[0]) * pesos[0] + P.getY(cantos[1]) * pesos[1] + P.getY(cantos[2]) * pesos[2];
}
/** A altura do chão desenhado: a mesma de CHAO.H, menos onde o relevo desceu sob a pista. */
export const chaoDesenhado = (x: number, z: number) =>
  relevo3d ? alturaDoRelevo(relevo3d, x, z) : CHAO.media - 0.02;

/**
 * O relevo é uma malha de 6 m: em lombada, ou onde outro trecho passa mais alto ao lado, os
 * triângulos sobem por cima da pista. Aqui cada triângulo que passa do limite desce só o que
 * falta. CHAO.H não muda: é a altura que os carros e a corrida usam.
 */
function baixarRelevo(r: NonNullable<typeof relevo3d>) {
  const FOLGA = 0.04;
  const P = r.geo.attributes.position!;
  const acima: number[] = [];
  const conferir = (i: number, t: number, lado: number, beira: boolean) => {
    const x =
      em(X, i) + NX(i) * lado + (em(X, i + 1) + NX(i + 1) * lado - em(X, i) - NX(i) * lado) * t;
    const z =
      em(Z, i) + NZ(i) * lado + (em(Z, i + 1) + NZ(i + 1) * lado - em(Z, i) - NZ(i) * lado) * t;
    const h = em(ALTURA, i) * (1 - t) + em(ALTURA, i + 1) * t;
    const sobra = alturaDoRelevo(r, x, z) - h;
    // Longe do asfalto, um barranco alto é de outro trecho da pista: fica.
    if (sobra > -FOLGA + 0.01 && !(beira && sobra > 1.2)) acima.push(x, z, h - FOLGA);
  };
  const naBorda = (i: number, l: 1 | -1) => {
    if (RUA) return Math.max(meia(i) + 0.3, muroEm(l, i));
    const verde = temFaixaVerde(l, i) ? Math.min(meia(i) + 4.2, ateLado(l, i) - 0.2) : 0;
    const brita = em(BRITA[l], i) > 0.5 ? britaFim(l, i) : 0;
    return Math.max(meia(i) + 1.6, verde, brita, MARCA === 'dunas' ? meia(i) + 30 : 0);
  };
  for (let i = 0; i < N; i += 1)
    for (const l of [1, -1] as const) {
      // O pit lane é pista: vale até a borda dele.
      // E, nos boxes apertados, até o fundo da baia onde a equipe trabalha.
      const baia = naFrenteDosBoxes(i) && !cabeGaragem(i) ? FUNDO_DA_BAIA : 0;
      const pit = l === PIT_L && pitDist(i) !== null ? pitFora(i) + 0.3 + baia : 0;
      // Na rua, o asfalto vai até o muro (e o muro precisa aparecer).
      const asfalto = Math.max(meia(i) + 1.6, pit, RUA ? muroEm(l, i) + 0.6 : 0);
      const fim = Math.max(asfalto, naBorda(i, l));
      for (let d = 0; d < fim + 1; d += 1)
        for (const t of [0, 0.33, 0.67]) conferir(i, t, l * Math.min(d, fim), d > asfalto + 1);
    }
  for (let vez = 0; vez < 60; vez += 1) {
    let pior = 0;
    for (let k = 0; k < acima.length; k += 3) {
      const falta = alturaDoRelevo(r, acima[k]!, acima[k + 1]!) - acima[k + 2]!;
      if (falta <= 0.002) continue;
      pior = Math.max(pior, falta);
      const soma = pesos[0]! ** 2 + pesos[1]! ** 2 + pesos[2]! ** 2;
      for (let j = 0; j < 3; j += 1) {
        const c = cantos[j]!;
        P.setY(c, P.getY(c) - (falta * pesos[j]!) / soma);
      }
    }
    if (pior < 0.01) break;
  }
  r.geo.computeVertexNormals();
}
if (relevo3d) baixarRelevo(relevo3d);
