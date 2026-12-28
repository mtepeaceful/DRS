// 1ª pessoa: paredões de floresta atrás do muro, como nas pistas de verdade (Spa,
// Interlagos, Suzuka): fileiras de árvores em placas cruzadas, com a foto de árvores de
// verdade (Alto e Ultra) e balançando com o vento. Na floresta é um paredão contínuo;
// nas outras pistas, bosques com clareiras.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista: os índices são sempre válidos */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { manchas, semVerso } from './folhagem';
import { CHAO, MEIA, N, NOVO, PASSO, hora, meia } from './contexto';
import { cena } from './cena';
import { NOITE } from './ceu';
import { texturaDeFoto } from './ativos3d';
import { QUALIDADE } from './qualidade';
import { tela, paraTextura } from './texturas';
import { AREIA, FLORESTA, LIVRE, RUA, livreDeObra, muroEm, ponto } from './tracado3d';
import { naAgua } from './chao';
import { MSAA } from './muros';

const vento = { value: 0 };
/** O relógio do vento (o motor chama a cada quadro). */
export function animarFloresta(decorrido: number) {
  vento.value = decorrido;
}

let semente = 20261222;
const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
/** Sem foto (Médio): três pinheiros desenhados no navegador, no mesmo formato do atlas. */
function pinheirosDesenhados() {
  const [c, g] = tela(512);
  g.clearRect(0, 0, 512, 512);
  for (let k = 0; k < 3; k += 1) {
    const meio = k * 170 + 85;
    g.fillStyle = '#3a2a1c';
    g.fillRect(meio - 4, 430, 8, 82);
    for (let camada = 0; camada < 14; camada += 1) {
      const t = camada / 13;
      const y = 470 - t * 450;
      const largura = (1 - t) * 70 + 6;
      const luz = 0.55 + t * 0.35 + (acaso() - 0.5) * 0.2;
      g.fillStyle = `rgb(${24 * luz},${52 * luz},${30 * luz})`;
      g.beginPath();
      g.moveTo(meio - largura, y + 40);
      g.lineTo(meio, y - 20);
      g.lineTo(meio + largura, y + 40);
      g.fill();
    }
  }
  const t = paraTextura(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function materialDaArvore(mapa: THREE.Texture | null, celulas: number, inverter: boolean) {
  // No visual novo, sem reflexo do céu: ele cobria as folhas de cinza.
  const mat = new (NOVO ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial)({
    map: mapa,
    alphaTest: 0.45,
    alphaToCoverage: MSAA,
    side: THREE.DoubleSide,
    ...(NOVO ? {} : { roughness: 0.95 }),
    // As placas não têm sombra própria: um pouco de luz própria tira o "recorte preto".
    emissive: new THREE.Color(NOITE ? '#000000' : NOVO ? '#0d1409' : '#0b1208'),
  });
  mat.onBeforeCompile = (s) => {
    s.uniforms.vento = vento;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float vento;\nattribute float aCelula;\nattribute float aFase;',
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv.x = (vMapUv.x + aCelula) / ${celulas.toFixed(1)};\n${inverter ? 'vMapUv.y = 1.0 - vMapUv.y;' : ''}\n#endif`,
      )
      .replace(
        '#include <begin_vertex>',
        // Vento: a copa balança, o pé fica parado (cresce com a altura ao quadrado).
        `#include <begin_vertex>
        float balanco = sin(vento * 1.3 + aFase) * 0.6 + sin(vento * 2.9 + aFase * 1.7) * 0.25;
        transformed.x += balanco * 0.035 * position.y * position.y;
        transformed.z += balanco * 0.02 * position.y * position.y;`,
      );
  };
  // KTX2 vem com a origem no alto (a foto ficaria de cabeça para baixo na placa).
  if (NOVO) {
    const base = mat.onBeforeCompile;
    mat.onBeforeCompile = (s, r) => {
      base.call(mat, s, r);
      // De longe a foto reduzida perde folha e a copa vira farrapo preto: a borda é refeita
      // na medida do ponto da tela, com um corte mais baixo quanto mais longe.
      s.fragmentShader = semVerso(s.fragmentShader)
        .replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, vMapUv, -1.0);')
        .replace(
          '#include <alphatest_fragment>',
          `float corte = mix(0.45, 0.32, smoothstep(0.004, 0.03, fwidth(vMapUv.y)));
        diffuseColor.a = clamp((diffuseColor.a - corte) / max(fwidth(diffuseColor.a), 0.05) + 0.5, 0.0, 1.0);
        #include <alphatest_fragment>`,
        );
    };
  }
  mat.customProgramCacheKey = () => `floresta-${celulas}-${inverter}-${NOVO ? 1 : 0}`;
  return mat;
}

function plantar(
  lugares: { x: number; z: number; altura: number; rumo: number; celula: number }[],
  largura: number,
  celulas: number,
  mapa: Promise<THREE.Texture | null> | THREE.Texture,
) {
  if (!lugares.length) return;
  // Duas placas cruzadas, com o pé no chão.
  const p = new THREE.PlaneGeometry(largura, 1).translate(0, 0.5, 0);
  const geo = mergeGeometries([p, p.clone().rotateY(Math.PI / 2)])!;
  const nn = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let k = 0; k < nn.count; k += 1) nn.setXYZ(k, 0.2, 0.95, 0.2);
  const celula = new Float32Array(lugares.length);
  const fase = new Float32Array(lugares.length);
  const mat = materialDaArvore(
    mapa instanceof THREE.Texture ? mapa : null,
    celulas,
    !(mapa instanceof THREE.Texture),
  );
  const arv = new THREE.InstancedMesh(geo, mat, lugares.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const eixo = new THREE.Vector3(0, 1, 0);
  const tom = new THREE.Color();
  lugares.forEach((l, k) => {
    m.compose(
      new THREE.Vector3(l.x, CHAO.H(l.x, l.z) - 0.3, l.z),
      q.setFromAxisAngle(eixo, l.rumo),
      new THREE.Vector3(l.altura, l.altura, l.altura),
    );
    arv.setMatrixAt(k, m);
    celula[k] = l.celula;
    fase[k] = acaso() * 6.28;
    // Cada árvore com um tom (umas mais escuras, outras mais secas).
    const v = 0.7 + acaso() * 0.45;
    tom.setRGB(v * (0.95 + acaso() * 0.1), v, v * (0.9 + acaso() * 0.1));
    if (NOVO) tom.multiply(new THREE.Color(0.72, 0.85, 0.5));
    if (hora === 'entardecer') tom.multiply(new THREE.Color(1.05, 0.95, 0.85));
    arv.setColorAt(k, tom);
  });
  geo.setAttribute('aCelula', new THREE.InstancedBufferAttribute(celula, 1));
  geo.setAttribute('aFase', new THREE.InstancedBufferAttribute(fase, 1));
  arv.castShadow = false;
  arv.receiveShadow = true;
  arv.userData.arvores = true;
  arv.computeBoundingSphere();
  if (!(mapa instanceof THREE.Texture)) {
    arv.visible = false;
    void mapa.then((t) => {
      if (!t) return;
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      mat.map = t;
      mat.needsUpdate = true;
      arv.visible = true;
    });
  }
  cena.add(arv);
}

const FILEIRAS = QUALIDADE.fileirasDeArvores;
if (FILEIRAS > 0 && !RUA && !AREIA) {
  const coniferas: Parameters<typeof plantar>[0] = [];
  const folhosas: Parameters<typeof plantar>[0] = [];
  const fileiras = FLORESTA || NOVO ? FILEIRAS : Math.ceil(FILEIRAS / 2);
  const cada = Math.max(1, Math.round(6 / PASSO));
  for (let i = 0; i < N; i += cada) {
    for (const l of [1, -1] as const) {
      const muro = Math.max(muroEm(l, i), meia(i) + 6);
      for (let f = 0; f < fileiras; f += 1) {
        const d = muro + 12 + f * 7 + acaso() * 5;
        const p = ponto(i, l * d);
        p.x += (acaso() - 0.5) * 4;
        p.z += (acaso() - 0.5) * 4;
        // Fora da floresta: bosques (manchas) com clareiras.
        if (!FLORESTA && manchas(p.x, p.z, 90) < (NOVO ? 0.36 : 0.55)) continue;
        const altura = FLORESTA ? 17 + acaso() * 10 : 11 + acaso() * 8;
        if (LIVRE(p.x, p.z) < MEIA + 10 + f * 2) continue;
        if (naAgua(p.x, p.z, 6) || !livreDeObra(p.x, p.z, 4)) continue;
        const conifera = FLORESTA ? acaso() < 0.75 : acaso() < 0.35;
        (conifera || !QUALIDADE.fotos ? coniferas : folhosas).push({
          x: p.x,
          z: p.z,
          altura: conifera ? altura : altura * 0.75,
          rumo: acaso() * Math.PI,
          celula: Math.floor(acaso() * 3),
        });
      }
    }
  }
  if (QUALIDADE.fotos) {
    plantar(coniferas, 0.5, 3, texturaDeFoto('coniferas', true, false));
    for (const f of folhosas) f.celula = 0;
    plantar(folhosas, 1, 1, texturaDeFoto('folhosa', true, false));
  } else {
    plantar(coniferas, 1 / 3, 3, pinheirosDesenhados());
  }
}
