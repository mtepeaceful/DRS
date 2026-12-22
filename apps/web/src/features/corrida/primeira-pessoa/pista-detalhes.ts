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
  CHUVA,
  ESCAPE_ASFALTO,
  LINHA_LISA,
  N,
  NX,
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
import {
  AREIA,
  BRITA,
  PIT_L,
  RUA,
  TEM_MURO,
  anguloDa,
  ateLado,
  muroEm,
  pitDist,
} from './tracado3d';
import {
  asfaltoPista,
  britaFim,
  temFaixaVerde,
  faixa,
  malhaDoAsfalto,
  naAgua,
  std,
  tinta,
  zebraMat,
} from './chao';
import { CLIMA } from './clima';
import { fita } from './muros';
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
const tempo = { value: 0 };
export function animarPista(decorrido: number) {
  tempo.value = decorrido;
  // Pista molhada reflete o céu; seca, quase nada.
  asfaltoPista.envMapIntensity = S.reflexoSeco + CLIMA.molhado.value * S.reflexoMolhado;
}

const RUIDO = `
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;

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
  s.uniforms.molhado = CLIMA.molhado;
  s.uniforms.linhaSeca = CLIMA.linhaSeca;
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
      uniform float molhado; uniform float linhaSeca;${RUIDO}`,
    )
    .replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
      // Duas amostras do mesmo grão em escalas diferentes, misturadas por manchas grandes:
      // o olho não acha mais o "carimbo" repetido.
      vec4 graoA = texture2D(map, vMapUv);
      vec4 graoB = texture2D(map, vMapUv * 0.37 + vec2(0.31, 0.17));
      diffuseColor *= mix(graoA, graoB, smoothstep(0.3, 0.7, vn(vAsfalto.xz / 9.0)));
      #endif
      float mancha = vn(vAsfalto.xz / 45.0) * 0.6 + vn(vAsfalto.xz / 11.0) * 0.4;
      // Remendos retangulares (recapeamento) e trincas finas, só em alguns trechos.
      vec2 bloco = floor(vAsfalto.xz / vec2(7.0, 4.0));
      float remendo = step(0.86, h2(bloco + 13.0)) * step(0.5, vn(vAsfalto.xz / 70.0));
      remendo = max(remendo, smoothstep(0.7, 0.72, vn(vAsfalto.xz / 16.0 + 31.0)) * step(0.5, vn(vAsfalto.xz / 70.0)));
      float trinca = smoothstep(0.018, 0.0, abs(vn(vAsfalto.xz / 2.3 + 7.0) - 0.5)) * smoothstep(0.62, 0.8, vn(vAsfalto.xz / 37.0));
      // Borracha: os dois rastros de pneu da linha do carro (bitola ~1,6 m), mais escuros.
      float dLinha = abs(vLado - vLinha);
      float rastro = smoothstep(1.5, 0.5, dLinha) * vNaPista;
      // Freadas: riscos de pneu na frente das curvas, mais fortes perto do ponto de virar.
      float risco = smoothstep(0.6, 0.85, vn(vec2(vLado * 9.0, vAsfalto.x * 0.05 + vAsfalto.z * 0.05)));
      float freada = vFreada * vNaPista * smoothstep(1.3, 0.3, abs(dLinha - 0.8)) * (0.35 + 0.65 * risco);
      diffuseColor.rgb *= mix(0.9, 1.07, mancha) * (1.0 - remendo * ${n(S.remendos)}) * (1.0 - trinca * ${n(S.trincas)});
      diffuseColor.rgb *= (1.0 - rastro * ${n(S.borracha)}) * (1.0 - freada * ${n(S.freadas)});
      // Chuva: a pista escurece; a linha do carro seca primeiro quando a chuva para.
      float molhadoAqui = molhado * (1.0 - linhaSeca * smoothstep(1.8, 0.6, dLinha) * vNaPista);
      float poca = molhadoAqui * smoothstep(${n(S.pocas.comeca)}, ${n(S.pocas.cheia)}, vn(vAsfalto.xz / 5.0) * 0.7 + vn(vAsfalto.xz / 1.3) * 0.3 + remendo * 0.15 + (1.0 - rastro) * 0.05);
      diffuseColor.rgb *= 1.0 - molhadoAqui * ${n(S.escurecerMolhado)} - poca * ${n(S.pocas.escurecer)};`,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
      roughnessFactor *= 1.0 - rastro * 0.12;
      roughnessFactor = mix(roughnessFactor, ${n(S.asperezaMolhada)}, molhadoAqui);
      roughnessFactor = mix(roughnessFactor, ${n(S.pocas.aspereza)}, poca);`,
    )
    .replace(
      '#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, poca));',
    );
};
asfaltoPista.customProgramCacheKey = () => 'asfalto-v3';

// Pintura gasta: as linhas brancas com falhas e sujeira de pneu, sem repetir.
tinta.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vTinta;')
    .replace(
      '#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nvTinta = (modelMatrix * vec4(transformed,1.0)).xyz;',
    );
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vTinta;${RUIDO}`)
    .replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      float gasto = smoothstep(0.55, 0.8, vn(vTinta.xz * 1.7) * 0.6 + vn(vTinta.xz * 9.0) * 0.4);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.09, 0.095), gasto * 0.7);
      diffuseColor.rgb *= 0.88 + 0.12 * vn(vTinta.xz * 3.0);`,
    );
};
tinta.customProgramCacheKey = () => 'tinta-gasta';
tinta.needsUpdate = true;
asfaltoPista.needsUpdate = true;

// ---------- zebra: cor viva e relevo ----------
{
  const [c, g] = tela(256);
  g.fillStyle = REAL?.zebra[0] ?? '#d8221b';
  g.fillRect(0, 0, 128, 256);
  g.fillStyle = REAL?.zebra[1] ?? '#f6f5f0';
  g.fillRect(128, 0, 128, 256);
  // Borracha só um pouco (a zebra fica limpa e viva).
  for (let k = 0; k < 500; k += 1) {
    g.fillStyle = `rgba(30,30,30,${acaso() * 0.07})`;
    g.fillRect(acaso() * 256, acaso() * 256, 4, 2);
  }
  const cor = paraTextura(c);
  cor.repeat.copy(zebraMat.map!.repeat);
  // Relevo: cada faixa é uma lombada baixa (sobe no meio, desce na borda).
  const alt = new Float32Array(128 * 128);
  for (let y = 0; y < 128; y += 1)
    for (let x = 0; x < 128; x += 1) {
      const t = (x % 64) / 64;
      alt[y * 128 + x] = Math.sin(t * Math.PI) ** 0.6;
    }
  const relevo = paraTextura(normalDe(alt, 128, 6), false);
  relevo.repeat.copy(cor.repeat);
  zebraMat.map = cor;
  zebraMat.normalMap = relevo;
  zebraMat.normalScale.set(1.2, 1.2);
  zebraMat.roughness = 0.45;
  zebraMat.needsUpdate = true;
}

// ---------- marcas de freada antes das curvas fortes ----------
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
  const riscos = paraTextura(c);
  const mat = new THREE.MeshBasicMaterial({
    map: riscos,
    transparent: true,
    depthWrite: false,
    opacity: CHUVA ? 0.45 : 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -6,
  });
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
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = -9;
    m.material.side = THREE.DoubleSide;
    m.userData.porAmostra = true;
    cena.add(m);
  }
}

// ---------- setores: faixa fina colorida por dentro da linha branca e no alto do muro ----------
CORES_DOS_SETORES.forEach((cor, setor) => {
  const tinta = std({ color: cor, roughness: 0.55 });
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
      (i) => em(TEM_MURO[l], i) === 1 && setorDe(i) === setor,
    );
  }
});

// ---------- números pintados no grid ----------
{
  const vaga = gridDaPista(pista).metros;
  const geo = new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2);
  for (let k = 0; k < VAGAS_NO_GRID; k += 1) {
    const [c, g] = tela(128);
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = '#ecebe6';
    g.font = 'bold 96px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(String(k + 1), 64, 100);
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        map: paraTextura(c),
        transparent: true,
        depthWrite: false,
        roughness: 0.6,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -8,
      }),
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
  CHAO.plano ? em(ALTURA, i) - 0.01 : Math.min(em(ALTURA, i), CHAO.H(x, z) - 0.04);
const temEscape = (l: 1 | -1, i: number) => em(BRITA[l], i) > 0.5 && britaFim(l, i) > meia(i) + 2.5;
const temBrita = (l: 1 | -1, i: number) => temEscape(l, i) && !ESCAPE_ASFALTO[i];
/** Onde acaba o que é pintado ao lado da pista (zebra e faixa verde), a partir do meio dela. */
const depoisDaPintura = (l: 1 | -1, i: number) => meia(i) + (temFaixaVerde(l, i) ? 4.3 : 1.7);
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
  const material = std({ color: '#79a852', roughness: 0.9, vertexColors: true });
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
