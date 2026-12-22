// 1ª pessoa: Chão, água, brita, escape, asfalto, linhas, grid e zebras.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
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
import {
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
  MEIA_DO_PIT_LANE,
  amostraDoPit,
  pitDist,
  pitFora,
  pitSeparado,
  ponto,
} from './tracado3d';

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
  const tan = new Float32Array((pos.length / 3) * 4);
  for (let i = 0; i < tan.length; i += 4) tan.set([1, 0, 0, 1], i);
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
  if (grama && QUALIDADE.fotos) {
    // Foto de grama (detalhe em cinza): a cor vem do material, o tom muda pela mancha.
    trocarQuandoChegar(m, 'map', 'grama_cor', () => m.color.setRGB(0.09, 0.26, 0.05));
    trocarQuandoChegar(m, 'normalMap', 'grama_normal');
  } else if (QUALIDADE.fotos) {
    trocarQuandoChegar(m, 'normalMap', 'asfalto_normal');
  }
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvMundo = (modelMatrix * vec4(transformed,1.0)).xyz;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vMundo;\nfloat h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`,
      )
      .replace(
        '#include <map_fragment>',
        grama
          ? `#include <map_fragment>\nfloat faixaCorte = step(0.5, fract(vMundo.x/14.0));\nfloat mancha = vn(vMundo.xz/90.0)*0.6+vn(vMundo.xz/23.0)*0.4;\ndiffuseColor.rgb *= mix(0.86,1.08,faixaCorte*0.5+mancha*0.5);\ndiffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.15,1.05,0.7), smoothstep(0.55,0.85,mancha)*0.5);\n// Terceiro tom: verde-escuro (grama alta e úmida) em manchas grandes.\ndiffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.72,0.88,0.68), smoothstep(0.52,0.78,vn(vMundo.xz/38.0+17.0))*0.65);`
          : `#include <map_fragment>\nfloat mancha = vn(vMundo.xz/60.0)*0.6+vn(vMundo.xz/17.0)*0.4;\ndiffuseColor.rgb *= mix(0.85,1.1,mancha);`,
      );
  };
  const chao = new THREE.Mesh(g, m);
  chao.position.set(em(X, 0), CHAO.media - 0.02, em(Z, 0));
  chao.renderOrder = -20;
  chao.receiveShadow = true;
  chao.userData.porAmostra = true;
  cena.add(chao);
  if (!CHAO.plano) {
    // Relevo: malha de 6 m seguindo o campo de altura, 4 cm abaixo da pista, gravando profundidade.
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
    geo.computeVertexNormals();
    const mr = m.clone();
    mr.onBeforeCompile = m.onBeforeCompile;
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
    fotos(std({ map: britaCor, normalMap: britaNormal, roughness: 1 }), 'brita'),
    0.01,
    6,
    4,
  );
// Escape de asfalto (Silverstone, Spa, Monza…): onde seria brita, asfalto mais claro com faixas.
export const escapePintado = (() => {
  const [c, g] = tela(128);
  const [r0, g0, b0] = REAL?.asfalto ?? [50, 50, 53];
  g.fillStyle = `rgb(${r0 + 22},${g0 + 22},${b0 + 26})`;
  g.fillRect(0, 0, 128, 128);
  // Faixas azuis e vermelhas pintadas no chão, como nos escapes de verdade.
  g.fillStyle = '#2f5fa8';
  g.fillRect(0, 0, 128, 18);
  g.fillStyle = '#b8322c';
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
    std({ map: escapePintado, normalMap: asfaltoNormal, roughness: 0.85 }),
    0.01,
    8,
    2,
  );
// Faixa de asfalto de escape colada na pista (na rua, o asfalto vai até o muro).
for (const l of [1, -1] as const)
  faixa(
    (i) => l * meia(i),
    (i) =>
      l * (RUA ? Math.max(meia(i) + 0.3, muroEm(l, i)) : Math.min(meia(i) + 1.6, ateLado(l, i))),
    sempre,
    std({
      map: asfaltoCor,
      normalMap: asfaltoNormal,
      roughnessMap: asfaltoAspereza,
      color: '#b9b9b9',
    }),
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
      const [r, g, b] = REAL?.asfalto ?? [50, 50, 53];
      // A foto é um asfalto escuro (média 31/255): o material puxa para o tom do circuito.
      const base = new THREE.Color().setRGB(31 / 255, 31 / 255, 31 / 255, THREE.SRGBColorSpace);
      m.color
        .setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace)
        .multiply(new THREE.Color(1 / base.r, 1 / base.g, 1 / base.b))
        .multiply(m.userData.tom as THREE.Color);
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
  color: '#d2d0cc',
  roughness: 1,
  envMapIntensity: 0.12,
});
asfaltoPista.userData.tom = asfaltoPista.color.clone();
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
export const tinta = std({ color: '#ecebe6', roughness: 0.6 });
// As linhas do pit lane: onde o limitador liga e desliga, e a que separa a rampa da pista.
{
  const centro = (i: number) => PIT_L * (pitDist(i) ?? meia(i));
  for (const m of [LANE.liga, LANE.desliga]) {
    const k = amostraDoPit(m);
    faixa(
      (i) => centro(i) - MEIA_DO_PIT_LANE,
      (i) => centro(i) + MEIA_DO_PIT_LANE,
      (i) => i === k || i === (k + 1) % N,
      std({ color: '#f4f4f0', roughness: 0.6 }),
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
    std({ map: t, roughness: 0.6 }),
    0.032,
    2.5,
    6,
  );
  // As vagas do grid: as mesmas do 2D e do relógio (gridDaPista), uma marca na frente de
  // cada carro, lado alternado (a pole do lado oposto ao do 2D: y da tela = z do mundo).
  const vaga = gridDaPista(pista).metros;
  for (let k = 0; k < VAGAS_NO_GRID; k += 1) {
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
// Zebras: as mesmas do 2D (dentro no ápice, fora na saída).
export const zebraMat = std({ map: zebraCor, roughness: 0.55 });
// Faixa adicional depois da zebra: pintura verde lisa no chão (área de escape pintada),
// esticada um pouco depois do fim da zebra, como nas saídas de curva de verdade.
export const temFaixaVerde = (l: 1 | -1, i: number) => {
  if (ateLado(l, i) <= meia(i) + 2.5) return false;
  for (let d = -3; d <= 6; d += 1) if (em(ZEBRA[l], (i - d + N) % N) === 1) return true;
  return false;
};
{
  const verde = std({ color: PERFIL_VISUAL.superficie.corDaFaixaDeEscape, roughness: 0.5 });
  for (const l of [1, -1] as const)
    faixa(
      (i) => l * (meia(i) + 1.5),
      (i) => l * Math.min(meia(i) + 4.2, ateLado(l, i) - 0.2),
      (i) => temFaixaVerde(l, i),
      verde,
      0.045,
      6,
    );
}
for (const l of [1, -1] as const)
  faixa(
    (i) => l * (meia(i) - 0.05),
    (i) => l * (meia(i) + 1.5),
    (i) => em(ZEBRA[l], i) === 1,
    zebraMat,
    0.05,
    4,
  );
