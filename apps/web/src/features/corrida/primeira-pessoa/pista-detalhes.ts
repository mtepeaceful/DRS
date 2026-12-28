// 1ª pessoa: o acabamento da pista. Asfalto que não se repete (remendos, manchas e, na
// chuva, poças que refletem), marcas de freada antes das curvas, zebra com relevo e cor
// viva, faixas coloridas dos setores (no chão e no muro), números do grid, pedrinhas da
// brita e tufos de capim que balançam perto da pista.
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
  N,
  NX,
  NOVO,
  NZ,
  PASSO,
  REAL,
  X,
  Z,
  em,
  meia,
  pista,
} from './contexto';
import { cena } from './cena';
import { QUALIDADE } from './qualidade';
import { normalDe, paraTextura, tela } from './texturas';
import { CHAO_VIVO, acabamento, animarMateriais } from './materiais';
import { AREIA, BRITA, PIT_L, RUA, anguloDa, ateLado, muroEm, pitDist } from './tracado3d';
import {
  asfaltoPista,
  britaFim,
  chaoDesenhado,
  temFaixaVerde,
  faixa,
  malhaDoAsfalto,
  naAgua,
  std,
  zebraMat,
} from './chao';
import { CLIMA } from './clima';
import { comMuro, fita } from './muros';
import { FREADAS } from './sinalizacao';
import { PERFIL_VISUAL } from './perfil-da-pista';

const S = PERFIL_VISUAL.superficie;

// Sorteio próprio: não mexe na ordem do sorteio da cena (árvores, prédios e público
// continuam no mesmo lugar de antes).
let semente = 20261218;
const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647;

/** As cores dos setores do DRS (vermelho, azul, amarelo): a pista dividida em três. */
export const CORES_DOS_SETORES = ['#e10600', '#1e6bd6', '#f5c400'] as const;
export const setorDe = (i: number) => Math.min(2, Math.floor((((i % N) + N) % N) / (N / 3)));

// O relógio dos tufos (balanço) e das poças.
const { tempo } = CHAO_VIVO;
export function animarPista(decorrido: number) {
  animarMateriais(decorrido);
  // Na pista molhada a marca de pneu quase some.
  riscosDeFreada.opacity = 0.9 - 0.45 * CLIMA.molhado.value;
}

// ---------- asfalto vivo: remendos, trincas, borracha, freadas, poças e linha seca ----------
// Cada vértice da pista sabe onde está (metros do meio), onde passa a linha do carro e
// quanto se freia ali; a pit lane (sem esses dados) fica só com remendos e manchas.
{
  const n = (N + 1) * 2;
  const lado = new Float32Array(n);
  const linha = new Float32Array(n);
  const freada = new Float32Array(n);
  const naPista = new Float32Array(n).fill(1);
  const forca = new Float32Array(N);
  for (const f of FREADAS) {
    const total = (((f.ate - f.de) % N) + N) % N;
    for (let k = 0; k <= total; k += 1) {
      const i = (f.de + k) % N;
      forca[i] = Math.max(forca[i]!, (k / Math.max(1, total)) ** 1.5);
    }
  }
  for (let i = 0; i <= N; i += 1) {
    const k = i % N;
    for (const [j, d] of [
      [0, -meia(k)],
      [1, meia(k)],
    ] as const) {
      lado[i * 2 + j] = d;
      linha[i * 2 + j] = em(LINHA_LISA, k);
      freada[i * 2 + j] = forca[k]!;
    }
  }
  const g = malhaDoAsfalto.geometry;
  g.setAttribute('aLado', new THREE.BufferAttribute(lado, 1));
  g.setAttribute('aLinha', new THREE.BufferAttribute(linha, 1));
  g.setAttribute('aFreada', new THREE.BufferAttribute(freada, 1));
  g.setAttribute('aNaPista', new THREE.BufferAttribute(naPista, 1));
}
/** Um número do perfil dentro do shader. */
const n = (v: number) => v.toFixed(4);
asfaltoPista.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, CHAO_VIVO);
  s.vertexShader = s.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 vAsfalto;
      attribute float aLado; attribute float aLinha; attribute float aFreada; attribute float aNaPista;
      varying float vLado; varying float vLinha; varying float vFreada; varying float vNaPista;`,
    )
    .replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      vAsfalto = (modelMatrix * vec4(transformed,1.0)).xyz;
      vLado = aLado; vLinha = aLinha; vFreada = aFreada; vNaPista = aNaPista;`,
    );
  s.fragmentShader = s.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 vAsfalto;
      varying float vLado; varying float vLinha; varying float vFreada; varying float vNaPista;
      uniform sampler2D detalhe; uniform vec3 poeira; uniform vec3 corMedia;
      uniform float molhado; uniform float linhaSeca; uniform float reflexo;
      uniform float tempo; uniform float pingando;
      float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      // Um pingo por quadradinho, abrindo um anel na água: devolve a inclinação da onda.
      vec2 ondas(vec2 p){
        vec2 c = floor(p); float h = h2(c);
        vec2 d = fract(p) - 0.5 - (vec2(h, h2(c + 7.0)) - 0.5) * 0.5;
        float r = length(d) + 1e-4; float t = fract(tempo * (0.9 + 0.5 * h) + h * 9.0);
        float x = r - t * 0.45;
        return d / r * sin(x * 60.0) * smoothstep(0.07, 0.0, abs(x)) * (1.0 - t);
      }`,
    )
    .replace(
      '#include <map_fragment>',
      `// Metros atravessando a pista e no sentido da corrida (a pit lane também tem).
      vec2 naFaixa = vMapUv * vec2(3.2, 3.0);
      vec4 longe = texture2D(detalhe, vAsfalto.xz / 61.0);
      vec4 medio = texture2D(detalhe, vAsfalto.zx / 40.0 + 0.37);
      vec4 perto = texture2D(detalhe, vAsfalto.xz / 2.1);
      vec4 riscado = texture2D(detalhe, vec2(vLado / 7.0, naFaixa.y / 110.0));
      // Duas amostras do mesmo grão em escalas diferentes, misturadas por manchas grandes:
      // o olho não acha mais o "carimbo" repetido.
      vec4 graoA = texture2D(map, vMapUv);
      vec4 graoB = texture2D(map, vMapUv * 0.37 + vec2(0.31, 0.17));
      diffuseColor *= mix(graoA, graoB, smoothstep(0.35, 0.65, medio.r));
      diffuseColor.rgb = mix(corMedia, diffuseColor.rgb, ${n(S.grao)});
      float mancha = longe.r * 0.6 + medio.r * 0.4;
      // Remendos: panos de recapeamento na largura da máquina, com a beira selada.
      vec2 pano = vec2(naFaixa.x / 4.6, naFaixa.y / 31.0);
      pano.y += h2(vec2(floor(pano.x), 3.0));
      float qual = h2(floor(pano) + 13.0);
      float remendo = step(1.0 - ${n(S.areaDeRemendos)}, qual);
      vec2 ateBeira = min(fract(pano), 1.0 - fract(pano)) * vec2(4.6, 31.0);
      vec2 larguraDoPonto = fwidth(naFaixa) + 1e-4;
      vec2 selo = (1.0 - smoothstep(vec2(0.03), vec2(0.03) + larguraDoPonto, ateBeira)) * min(vec2(1.0), 0.06 / larguraDoPonto);
      float beira = max(selo.x, selo.y) * remendo;
      float tomDoRemendo = remendo * (fract(qual * 91.7) > 0.35 ? 1.0 : -0.6);
      float trinca = max(beira, texture2D(detalhe, naFaixa / 24.0).a * smoothstep(0.42, 0.6, longe.r) * (1.0 - remendo));
      // Borracha: a faixa por onde todos passam e, nela, os dois rastros de pneu.
      float dLinha = abs(vLado - vLinha);
      float rastro = (smoothstep(2.6, 0.4, dLinha) * 0.55 + smoothstep(0.45, 0.1, abs(dLinha - 0.8)) * 0.45) * (0.65 + 0.7 * riscado.b) * vNaPista;
      // Freadas: riscos de pneu na frente das curvas, mais fortes perto do ponto de virar.
      float freada = vFreada * vNaPista * smoothstep(1.3, 0.3, abs(dLinha - 0.8)) * (0.25 + smoothstep(0.42, 0.7, riscado.b));
      // Fora da linha: bolinhas de borracha e, na beirada, a poeira do lugar.
      float fora = smoothstep(2.3, 3.4, dLinha) * smoothstep(7.0, 4.6, dLinha) * vNaPista;
      float bolinha = smoothstep(0.7, 0.8, perto.g) * fora * smoothstep(0.35, 0.6, medio.r);
      float beirada = min(vMapUv.x, 4.3 - vMapUv.x) * 3.2;
      float po = ${n(S.poeira)} * smoothstep(3.6, 0.0, beirada + (medio.r - 0.5) * 6.0) * smoothstep(1.4, 3.2, dLinha) * vNaPista * (1.0 - molhado);
      diffuseColor.rgb *= (1.0 + (mancha - 0.5) * 0.5) * (1.0 - tomDoRemendo * ${n(S.remendos)}) * (1.0 - trinca * ${n(S.trincas)});
      diffuseColor.rgb = mix(diffuseColor.rgb, poeira, po * 0.45);
      diffuseColor.rgb *= (1.0 - rastro * ${n(S.borracha)}) * (1.0 - min(1.0, freada) * ${n(S.freadas)}) * (1.0 - bolinha * ${n(S.pedacosDeBorracha)});
      // Chuva: a pista escurece; a linha do carro seca primeiro quando a chuva para.
      float molhadoAqui = molhado * (1.0 - linhaSeca * smoothstep(1.8, 0.6, dLinha) * vNaPista);
      float fundo = medio.r * 0.75 + perto.r * 0.1 + longe.g * 0.15 + remendo * 0.03 + (1.0 - min(1.0, rastro)) * 0.04;
      float poca = molhadoAqui * smoothstep(${n(S.pocas.comeca)}, ${n(S.pocas.cheia)}, fundo);
      diffuseColor.rgb *= (1.0 - molhadoAqui * ${n(S.escurecerMolhado)}) * (1.0 - poca * ${n(S.pocas.escurecer)});`,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
      roughnessFactor *= 1.0 - min(1.0, rastro) * 0.12;
      roughnessFactor = mix(roughnessFactor, ${n(S.asperezaMolhada)} + (0.5 - mancha) * 0.2, molhadoAqui);
      roughnessFactor = mix(roughnessFactor, ${n(S.pocas.aspereza)}, poca);`,
    )
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      normal = normalize(mix(normal, nonPerturbedNormal, poca));
      float pertoDaCamera = smoothstep(0.05, 0.01, length(fwidth(vAsfalto.xz)));
      if (pingando * poca * pertoDaCamera > 0.01) {
        vec2 onda = ondas(vAsfalto.xz * 3.1) + ondas(vAsfalto.zx * 4.3 + 5.0).yx;
        normal = normalize(normal + mat3(viewMatrix) * vec3(onda.x, 0.0, onda.y) * 0.18 * pingando * poca * pertoDaCamera);
      }`,
    )
    // O three ignora o envMapIntensity do material quando o reflexo vem da cena: vai aqui.
    .replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      reflectedLight.indirectSpecular *= reflexo;
      reflectedLight.directSpecular *= mix(${n(S.brilhoDoSol)}, ${n(S.brilhoMolhado)}, molhadoAqui);`,
    );
};
asfaltoPista.customProgramCacheKey = () => 'asfalto-v4';
asfaltoPista.needsUpdate = true;

// ---------- zebra: cor viva e relevo ----------
// Um pedaço de 4 m: 2 m de cada cor, no sentido da corrida, como o pneu passa por cima.
{
  const L = 256;
  const [c, g] = tela(L);
  g.fillStyle = REAL?.zebra[0] ?? '#d8221b';
  g.fillRect(0, 0, L, L / 2);
  g.fillStyle = REAL?.zebra[1] ?? '#f6f5f0';
  g.fillRect(0, L / 2, L, L / 2);
  // Riscos de pneu no sentido da corrida, mais juntos do lado da pista (à esquerda).
  for (let k = 0; k < 90; k += 1) {
    g.fillStyle = `rgba(22,22,24,${0.04 + acaso() * 0.12})`;
    g.fillRect(acaso() ** 1.7 * L, acaso() * L, 1.5 + acaso() * 5, L * (0.1 + acaso() * 0.4));
  }
  // Tinta lascada nas quinas das lombadas.
  if (NOVO)
    // Anos de sol e borracha: a tinta desbota em manchas.
    for (let k = 0; k < 260; k += 1) {
      g.fillStyle = `rgba(${acaso() < 0.5 ? '60,58,56' : '150,146,138'},${0.05 + acaso() * 0.12})`;
      g.fillRect(acaso() * L, acaso() * L, 6 + acaso() * 34, 3 + acaso() * 12);
    }
  for (let k = 0; k < 160; k += 1) {
    g.fillStyle = `rgba(96,94,90,${0.2 + acaso() * 0.4})`;
    const lombada = Math.floor(acaso() * 8) * (L / 8);
    g.fillRect(acaso() * L, lombada + acaso() * 5, 2 + acaso() * 9, 1 + acaso() * 2);
  }
  const cor = paraTextura(c);
  cor.repeat.copy(zebraMat.map!.repeat);
  // Relevo: uma lombada a cada meio metro, atravessada na zebra (sobe devagar, cai de vez).
  const alt = new Float32Array(128 * 128);
  for (let y = 0; y < 128; y += 1)
    for (let x = 0; x < 128; x += 1) {
      const t = (y % 16) / 16;
      alt[y * 128 + x] = t < 0.75 ? t / 0.75 : (1 - t) / 0.25;
    }
  const relevo = paraTextura(normalDe(alt, 128, 1.6), false);
  relevo.repeat.copy(cor.repeat);
  zebraMat.map = cor;
  zebraMat.normalMap = relevo;
  zebraMat.roughness = 0.5;
  zebraMat.needsUpdate = true;
}

// ---------- marcas de freada antes das curvas fortes ----------
const riscosDeFreada = new THREE.MeshBasicMaterial({
  transparent: true,
  depthWrite: false,
  opacity: 0.9,
  side: THREE.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -6,
});
{
  const [c, g] = tela(128);
  g.clearRect(0, 0, 128, 128);
  // Riscos de pneu: dois rastros (esquerda e direita do carro), de comprimentos diferentes.
  for (const meio of [30, 98])
    for (let k = 0; k < 18; k += 1) {
      const x = meio + (acaso() - 0.5) * 26;
      const y0 = acaso() * 60;
      g.fillStyle = `rgba(12,12,12,${0.08 + acaso() * 0.14})`;
      g.fillRect(x, y0, 1.5 + acaso() * 2, 128 - y0);
    }
  riscosDeFreada.map = paraTextura(c);
  for (const f of FREADAS) {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const total = (((f.ate - f.de) % N) + N) % N;
    if (total < 3) continue;
    for (let k = 0; k <= total; k += 1) {
      const i = (f.de + k) % N;
      const lado = em(LINHA_LISA, i);
      const h = em(ALTURA, i) + 0.027;
      for (const d of [lado - 1.0, lado + 1.0])
        pos.push(em(X, i) + NX(i) * d, h, em(Z, i) + NZ(i) * d);
      // Some no começo (pé no freio) e fica forte perto do ponto de virar.
      const v = k / total;
      uv.push(0, v, 1, v);
      if (k > 0) {
        const b = (k - 1) * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, riscosDeFreada);
    m.renderOrder = -9;
    m.userData.porAmostra = true;
    cena.add(m);
  }
}

// ---------- setores: faixa fina colorida por dentro da linha branca e no alto do muro ----------
CORES_DOS_SETORES.forEach((cor, setor) => {
  const tinta = acabamento(std({ color: cor, roughness: 0.55 }), {
    sujeira: 0.3,
    escurece: 0.25,
    gasto: 0.5,
  });
  for (const l of [1, -1] as const) {
    faixa(
      (i) => l * (meia(i) - 0.55),
      (i) => l * (meia(i) - 0.43),
      (i) => setorDe(i) === setor,
      tinta,
      0.031,
      10,
    );
    fita(
      l,
      0.84,
      0.98,
      std({ color: cor, roughness: 0.5, emissive: cor, emissiveIntensity: 0.15 }),
      0.24,
      0.25,
      undefined,
      (i) => comMuro(l, i) && setorDe(i) === setor,
    );
  }
});

// ---------- números pintados no grid ----------
{
  const vaga = gridDaPista(pista).metros;
  const lado = NOVO ? 0.9 : 1.5;
  const geo = new THREE.PlaneGeometry(lado, lado).rotateX(-Math.PI / 2);
  for (let k = 0; k < VAGAS_NO_GRID; k += 1) {
    const [c, g] = tela(128);
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = '#ecebe6';
    g.font = 'bold 96px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(String(k + 1), 64, 100);
    const m = new THREE.Mesh(
      geo,
      acabamento(
        new THREE.MeshStandardMaterial({
          map: paraTextura(c),
          transparent: true,
          depthWrite: false,
          roughness: 0.6,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -8,
        }),
        { sujeira: 0.3, escurece: 0.25 },
      ),
    );
    const frente = (k + 0.5) * vaga - 2.9;
    const i = (((N - 1 - Math.round((frente + 1.6) / PASSO)) % N) + N) % N;
    const l = k % 2 ? 1 : -1;
    const d = l * 2.9;
    m.position.set(em(X, i) + NX(i) * d, em(ALTURA, i) + 0.034, em(Z, i) + NZ(i) * d);
    m.rotation.y = anguloDa(i) - Math.PI / 2;
    m.renderOrder = -8;
    m.userData.porAmostra = true;
    cena.add(m);
  }
}

// ---------- blocos de instâncias (só o bloco que está na tela é desenhado) ----------
function emBlocos(
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  matrizes: THREE.Matrix4[][],
  sombra: boolean,
) {
  for (const bloco of matrizes) {
    if (!bloco.length) continue;
    const malha = new THREE.InstancedMesh(geo, material, bloco.length);
    bloco.forEach((m, k) => malha.setMatrixAt(k, m));
    malha.computeBoundingSphere();
    malha.receiveShadow = true;
    malha.castShadow = sombra;
    malha.userData.porAmostra = true;
    cena.add(malha);
  }
}
const BLOCO = Math.max(8, Math.round(120 / PASSO)); // ~120 m de pista por bloco
const blocos = () => Array.from({ length: Math.ceil(N / BLOCO) }, () => [] as THREE.Matrix4[]);
const chaoEm = (x: number, z: number, i: number) =>
  CHAO.plano ? em(ALTURA, i) - 0.01 : Math.min(em(ALTURA, i), chaoDesenhado(x, z));
const temEscape = (l: 1 | -1, i: number) => em(BRITA[l], i) > 0.5 && britaFim(l, i) > meia(i) + 2.5;
const temBrita = (l: 1 | -1, i: number) => temEscape(l, i) && !ESCAPE_ASFALTO[i];
/** Onde acaba o que é pintado ao lado da pista (zebra e faixa verde), a partir do meio dela. */
const depoisDaPintura = (l: 1 | -1, i: number) =>
  meia(i) + (temFaixaVerde(l, i) ? (NOVO ? 2.4 : 4.3) : 1.7);
const q = new THREE.Quaternion();
const eixoY = new THREE.Vector3(0, 1, 0);
const escala = new THREE.Vector3();
const lugar = new THREE.Vector3();

// ---------- pedrinhas da brita (3D, perto da pista) ----------
if (QUALIDADE.pedrinhas > 0 && !RUA) {
  const lista = blocos();
  const trechos: [number, 1 | -1][] = [];
  for (let i = 0; i < N; i += 1)
    for (const l of [1, -1] as const) if (temBrita(l, i)) trechos.push([i, l]);
  const porTrecho = trechos.length ? QUALIDADE.pedrinhas / trechos.length : 0;
  for (const [i, l] of trechos) {
    const n = Math.floor(porTrecho) + (acaso() < porTrecho % 1 ? 1 : 0);
    for (let k = 0; k < n; k += 1) {
      // Mais pedrinhas na borda de perto (onde a câmera passa rente).
      const de = depoisDaPintura(l, i);
      const d = de + Math.max(0, Math.min(britaFim(l, i) - de - 0.1, 6)) * acaso() ** 1.8;
      if (d > britaFim(l, i)) continue;
      const ao = (acaso() - 0.5) * PASSO;
      const x = em(X, i) + NX(i) * l * d + (em(X, i + 1) - em(X, i)) * (ao / PASSO);
      const z = em(Z, i) + NZ(i) * l * d + (em(Z, i + 1) - em(Z, i)) * (ao / PASSO);
      const s = 0.03 + acaso() * 0.05;
      q.setFromAxisAngle(eixoY, acaso() * 6.28);
      lista[Math.floor(i / BLOCO)]!.push(
        new THREE.Matrix4().compose(
          lugar.set(x, em(ALTURA, i) + 0.012 + s * 0.3, z),
          q,
          escala.set(s, s * (0.5 + acaso() * 0.4), s * (0.7 + acaso() * 0.6)),
        ),
      );
    }
  }
  emBlocos(
    new THREE.IcosahedronGeometry(1, 0),
    std({ color: '#b9a98a', roughness: 0.9, side: THREE.FrontSide }),
    lista,
    false,
  );
}

// ---------- tufos de capim que balançam ----------
if (QUALIDADE.tufos > 0 && !RUA && !AREIA) {
  const lista = blocos();
  const lugares: [number, 1 | -1, number, number][] = [];
  for (let i = 0; i < N; i += 1)
    for (const l of [1, -1] as const) {
      if (l === PIT_L && pitDist(i) !== null) continue;
      const de = temEscape(l, i) ? britaFim(l, i) + 0.4 : depoisDaPintura(l, i) + 0.2;
      const ate = Math.min(de + 7, ateLado(l, i) - 0.6, muroEm(l, i) - 0.8);
      if (ate > de + 0.5) lugares.push([i, l, de, ate]);
    }
  const porLugar = lugares.length ? QUALIDADE.tufos / lugares.length : 0;
  for (const [i, l, de, ate] of lugares) {
    const n = Math.floor(porLugar) + (acaso() < porLugar % 1 ? 1 : 0);
    for (let k = 0; k < n; k += 1) {
      const d = de + (ate - de) * acaso() ** 1.5;
      const ao = (acaso() - 0.5) * PASSO;
      const x = em(X, i) + NX(i) * l * d + (em(X, i + 1) - em(X, i)) * (ao / PASSO);
      const z = em(Z, i) + NZ(i) * l * d + (em(Z, i + 1) - em(Z, i)) * (ao / PASSO);
      if (naAgua(x, z, 1)) continue;
      const s = 0.45 + acaso() * 0.45;
      q.setFromAxisAngle(eixoY, acaso() * 6.28);
      lista[Math.floor(i / BLOCO)]!.push(
        new THREE.Matrix4().compose(lugar.set(x, chaoEm(x, z, i), z), q, escala.set(s, s, s)),
      );
    }
  }
  // O tufo: 5 folhas finas em leque, mais escuras embaixo.
  const folhas: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k += 1) {
    const f = new THREE.BufferGeometry();
    const alto = 0.22 + (k % 3) * 0.07;
    f.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-0.025, 0, 0, 0.025, 0, 0, 0.004, alto, 0.05], 3),
    );
    f.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute([0, 0.4, 1, 0, 0.4, 1, 0, 1, 0.3], 3),
    );
    f.setAttribute(
      'color',
      new THREE.Float32BufferAttribute([0.62, 0.7, 0.55, 0.62, 0.7, 0.55, 1.05, 1.08, 0.95], 3),
    );
    f.rotateY((k / 5) * Math.PI * 2 + 0.3);
    f.translate(Math.cos(k * 2.4) * 0.05, 0, Math.sin(k * 2.4) * 0.05);
    folhas.push(f);
  }
  const material = std({
    color: NOVO ? NOVO.grama[1] : '#79a852',
    roughness: 0.9,
    vertexColors: true,
  });
  material.onBeforeCompile = (s) => {
    s.uniforms.tempo = tempo;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float tempo;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec2 raiz = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
        float vento = sin(tempo * 1.7 + raiz.x * 0.21 + raiz.y * 0.13) * 0.6 + sin(tempo * 3.1 + raiz.x * 0.7) * 0.25;
        transformed.x += vento * 0.06 * position.y * 4.0;
        transformed.z += vento * 0.03 * position.y * 4.0;`,
      );
  };
  material.customProgramCacheKey = () => 'tufo';
  emBlocos(mergeGeometries(folhas), material, lista, false);
}
