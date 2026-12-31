// 1ª pessoa: Muros, propaganda, guard-rail, alambrado, postes e pneus.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { ALTURA, N, NOVO, NX, NZ, PASSO, X, Z, em } from './contexto';
import { cena, leve } from './cena';
import { QUALIDADE } from './qualidade';
import { normalDe, paraTextura, tela } from './texturas';
import {
  BRITA,
  PIT_L,
  RUA,
  TEM_MURO,
  muroEm,
  FUNDO_DA_BAIA,
  cabeGaragem,
  naFrenteDosBoxes,
  ponto,
  pitDist,
  pitFora,
  pitSeparado,
} from './tracado3d';
import { std } from './chao';

// ---------- muros, alambrado, pneus ----------
export function fita(
  l: 1 | -1,
  y0: number,
  y1: number,
  material: THREE.Material,
  desloca = 0,
  uvPorMetro = 0.25,
  dist: (i: number) => number = (i) => muroEm(l, i),
  onde: (i: number) => boolean = (i) => em(TEM_MURO[l], i) === 1,
) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let v = 0;
  for (let i = 0; i <= N; i += 1) {
    const k = i % N;
    const d = l * (dist(k) + desloca);
    const p = [em(X, k) + NX(k) * d, em(Z, k) + NZ(k) * d];
    const h = em(ALTURA, k);
    pos.push(p[0]!, y0 + h, p[1]!, p[0]!, y1 + h, p[1]!);
    uv.push(l > 0 ? v : -v, 0, l > 0 ? v : -v, 1);
    v += PASSO * uvPorMetro;
    if (i > 0 && onde(k) && onde((k - 1 + N) % N)) {
      const b = (i - 1) * 2;
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.castShadow = m.receiveShadow = !leve;
  m.userData.muro = true;
  m.userData.porAmostra = true;
  cena.add(m);
  return m;
}
export const aco = std({ color: '#b8bcc2', metalness: 0.85, roughness: 0.35 });
/** Guard-rail de aço com perfil em W (duas ondas na altura da lâmina), galvanizado. */
const acoW = (() => {
  const n = 64;
  const alt = new Float32Array(n * n);
  for (let y = 0; y < n; y += 1)
    for (let x = 0; x < n; x += 1) alt[y * n + x] = 0.5 - 0.5 * Math.cos((y / n) * Math.PI * 4);
  const relevo = paraTextura(normalDe(alt, n, 5), false);
  return std({
    color: '#aeb3b8',
    metalness: 0.8,
    roughness: 0.42,
    normalMap: relevo,
    normalScale: new THREE.Vector2(1.4, 1.4),
  });
})();
export const alambrado = (() => {
  const [c, g] = tela(128);
  g.clearRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(70,72,76,1)';
  g.lineWidth = 2;
  for (let k = -128; k < 256; k += 16) {
    g.beginPath();
    g.moveTo(k, 0);
    g.lineTo(k + 128, 128);
    g.moveTo(k + 128, 0);
    g.lineTo(k, 128);
    g.stroke();
  }
  g.fillStyle = '#3a3d42';
  g.fillRect(0, 0, 128, 4);
  return paraTextura(c);
})();
export const placaPub = (() => {
  // Placas do muro: amarelo e preto do pneu oficial alternando com as do próprio jogo.
  // Do alto para cima, o dobro de pixels: as letras ficam nítidas de perto.
  const f = QUALIDADE.nivel === 'alto' || QUALIDADE.nivel === 'ultra' ? 2 : 1;
  const [c, g] = tela(512 * f);
  g.scale(f, f);
  const cores = [
    ['#f5d000', '#111111', 'PIRELLI'],
    ['#0b1d3a', '#f5c400', 'DRS'],
    ['#111111', '#f5d000', 'PIRELLI'],
    ['#e10600', '#ffffff', 'PIT POP'],
  ];
  if (NOVO) {
    // Muro de uma cor só, com um nome aqui e outro ali.
    cores.splice(
      0,
      4,
      [NOVO.muro, '#f2f2ee', 'PIRELLI'],
      [NOVO.muro, '#f2f2ee', ''],
      [NOVO.muro, '#f2f2ee', 'DRS'],
      [NOVO.muro, '#f2f2ee', ''],
    );
  }
  cores.forEach(([fundo, letra, texto], k) => {
    g.fillStyle = fundo!;
    g.fillRect(k * 128, 0, 128, 512);
    g.fillStyle = letra!;
    g.font = `italic 900 ${texto!.length > 4 ? 22 : 40}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.save();
    g.translate(k * 128 + 64, 256);
    g.scale(1, 4);
    g.fillText(texto!, 0, 14);
    g.restore();
  });
  return paraTextura(c);
})();
/** Lona presa no alambrado (faixas de patrocínio esticadas, com ilhoses). */
export const lonaPub = (() => {
  const f = QUALIDADE.nivel === 'alto' || QUALIDADE.nivel === 'ultra' ? 2 : 1;
  const [c, g] = tela(512 * f);
  g.scale(f, f);
  const blocos = [
    ['#f5d000', '#111111', 'PIRELLI'],
    ['#111111', '#f5d000', 'P ZERO'],
  ];
  if (NOVO)
    blocos.splice(0, 2, [NOVO.muro, '#f2f2ee', 'PIRELLI'], [NOVO.muro, '#f2f2ee', 'P ZERO']);
  blocos.forEach(([fundo, letra, texto], k) => {
    g.fillStyle = fundo!;
    g.fillRect(k * 256, 0, 256, 512);
    g.fillStyle = letra!;
    // 4 m por bloco e 0,9 m de altura: a letra é esticada 8× na vertical para não sair achatada.
    g.font = 'italic 900 44px system-ui, sans-serif';
    g.textAlign = 'center';
    g.save();
    g.translate(k * 256 + 128, 256);
    g.scale(1, 8);
    g.fillText(texto!, 0, 16);
    g.restore();
    g.fillStyle = '#00000055';
    for (let x = 12; x < 256; x += 40) {
      g.fillRect(k * 256 + x, 14, 5, 5);
      g.fillRect(k * 256 + x, 493, 5, 5);
    }
  });
  return paraTextura(c);
})();
/** Pontos no meio das baias rasas dos boxes: o muro do trecho vizinho passaria por dentro. */
const BAIAS = Array.from({ length: N }, (_, i) => i)
  .filter((i) => naFrenteDosBoxes(i) && !cabeGaragem(i))
  .map((i) => ponto(i, PIT_L * (pitFora(i) + FUNDO_DA_BAIA / 2)).setY(em(ALTURA, i)));
const GRADE = RUA ? 0.4 : 1.2;
/** A baia rasa que o muro deste lado atravessaria (undefined quase sempre). */
const baiaEm = (l: 1 | -1, i: number) => {
  if (!BAIAS.length) return undefined;
  const p = ponto(i, l * (muroEm(l, i) + GRADE));
  return BAIAS.find((b) => Math.hypot(b.x - p.x, b.z - p.z) <= FUNDO_DA_BAIA / 2 + 1);
};
/** Há muro e alambrado aqui (nos boxes apertados o fundo da baia faz o papel deles). */
export const comMuro = (l: 1 | -1, i: number) => {
  if (em(TEM_MURO[l], i) !== 1) return false;
  const baia = baiaEm(l, i);
  // Em Zandvoort o trecho vizinho passa por cima do prédio, e precisa do muro dele.
  return !baia || Math.abs(em(ALTURA, i) - baia.y) > 3;
};
/** Onde o muro é de concreto com propaganda: na reta dos boxes e nas curvas. O resto é guard-rail. */
const COM_PLACA = { 1: new Uint8Array(N).fill(1), [-1]: new Uint8Array(N).fill(1) } as Record<
  1 | -1,
  Uint8Array
>;
if (NOVO)
  for (const l of [1, -1] as const)
    for (let i = 0; i < N; i += 1) {
      let sim = Math.min(i, N - i) * PASSO < 420 || (l === PIT_L && pitDist(i) !== null);
      for (let d = -24; d <= 24 && !sim; d += 4) sim = em(BRITA[l], i + d) > 6;
      COM_PLACA[l][i] = sim ? 1 : 0;
    }
// Em Singapura as barreiras são de concreto na volta toda.
if (NOVO?.cidade?.estilo === 'torres') for (const l of [1, -1] as const) COM_PLACA[l].fill(1);
const comPlaca = (l: 1 | -1, i: number) => em(COM_PLACA[l], i) === 1;
export const MSAA = !leve;
for (const l of [1, -1] as const) {
  // Concreto com placas de propaganda (a face para a pista).
  const onde = (i: number) => comMuro(l, i);
  fita(
    l,
    0,
    1.0,
    std({ map: placaPub, roughness: 0.7 }),
    0.25,
    1 / 14,
    undefined,
    (i) => onde(i) && comPlaca(l, i),
  );
  if (NOVO && NOVO.cidade?.estilo !== 'torres')
    // Três lâminas de aço, uma em cima da outra, no lugar do concreto.
    for (const y of [0.28, 0.64, 1.0])
      fita(l, y, y + 0.31, acoW, 0.05, 0.25, undefined, (i) => onde(i) && !comPlaca(l, i));
  // Guard-rail duplo por cima (na rua o muro é só concreto + alambrado).
  if (!RUA && !NOVO) {
    fita(l, 1.0, 1.25, acoW, 0.05, 0.25, undefined, onde);
    fita(l, 1.32, 1.55, acoW, 0.05, 0.25, undefined, onde);
  }
  const al = alambrado.clone();
  al.needsUpdate = true;
  fita(
    l,
    0.9,
    4.2,
    std({
      map: al,
      alphaTest: 0.45,
      alphaToCoverage: MSAA,
      transparent: false,
      roughness: 0.6,
      metalness: 0.4,
    }),
    GRADE,
    1 / 1.2,
    undefined,
    onde,
  );
  // Trechos de lona no alambrado: 3 de cada 5 blocos de ~40 m, na altura dos olhos.
  const bloco = Math.max(1, Math.round(40 / PASSO));
  fita(
    l,
    1.7,
    2.6,
    std({ map: lonaPub, roughness: 0.85, side: THREE.DoubleSide }),
    GRADE - 0.03,
    1 / 8,
    undefined,
    (i) =>
      comMuro(l, i) &&
      (NOVO ? comPlaca(l, i) && Math.floor(i / bloco) % 6 === 0 : Math.floor(i / bloco) % 5 < 3),
  );
}
// O pit lane: a face de trás do muro dos boxes e o muro de fora, da ponta do muro dos boxes
// até as garagens (na rampa o muro de fora é o da pista mesmo).
{
  const branco = std({ color: '#d9d9d6', roughness: 0.8, side: THREE.DoubleSide });
  fita(PIT_L, 0, 1.1, branco, 0.6, 0.25, (i) => muroEm(PIT_L, i), pitSeparado);
  fita(
    PIT_L,
    0,
    1.1,
    branco,
    0,
    0.25,
    pitFora,
    (i) =>
      pitDist(i) !== null &&
      (pitSeparado(i) || pitSeparado(i + 1) || pitSeparado(i - 1)) &&
      !naFrenteDosBoxes(i),
  );
}
// Postes do alambrado e barreira de pneus nas áreas de escape.
{
  const postes: THREE.Matrix4[] = [];
  const pneus: THREE.Matrix4[] = [];
  for (const l of [1, -1] as const) {
    for (let i = 0; i < N; i += 2) {
      if (!em(TEM_MURO[l], i)) continue;
      const d = l * (muroEm(l, i) + GRADE);
      const livre = !baiaEm(l, i);
      if (livre)
        postes.push(
          new THREE.Matrix4().makeTranslation(em(X, i) + NX(i) * d, 2.2, em(Z, i) + NZ(i) * d),
        );
      if (!NOVO && !RUA && em(BRITA[l], i) > 6 && !leve && livre) {
        for (let h = 0; h < 3; h += 1) {
          const dd = l * (muroEm(l, i) - 0.5);
          pneus.push(
            new THREE.Matrix4().makeTranslation(
              em(X, i) + NX(i) * dd,
              0.14 + h * 0.27,
              em(Z, i) + NZ(i) * dd,
            ),
          );
        }
      }
    }
  }
  const poste = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.05, 0.05, 4.4, 6),
    aco,
    postes.length,
  );
  postes.forEach((m, k) => poste.setMatrixAt(k, m));
  cena.add(poste);
  if (pneus.length) {
    const pneu = new THREE.InstancedMesh(
      new THREE.TorusGeometry(0.28, 0.14, 6, 10).rotateX(Math.PI / 2),
      std({ color: '#1a1a1a', roughness: 0.9 }),
      pneus.length,
    );
    pneus.forEach((m, k) => pneu.setMatrixAt(k, m));
    pneu.castShadow = true;
    cena.add(pneu);
  }
}
// Visual novo: a barreira de pneus de verdade, em duas fileiras de pilhas amarradas.
if (NOVO && !leve) {
  const pilhas: THREE.Matrix4[] = [];
  const tons: THREE.Color[] = [];
  const LADO = 0.62;
  for (const l of [1, -1] as const)
    for (let i = 0; i < N; i += 1) {
      if (em(BRITA[l], i) <= 6 || !comMuro(l, i)) continue;
      for (let fila = 0; fila < 2; fila += 1) {
        const d = l * (muroEm(l, i) - 0.4 - fila * LADO);
        const d2 = l * (muroEm(l, i + 1) - 0.4 - fila * LADO);
        const a = new THREE.Vector3(em(X, i) + NX(i) * d, em(ALTURA, i), em(Z, i) + NZ(i) * d);
        const b = new THREE.Vector3(
          em(X, i + 1) + NX(i + 1) * d2,
          em(ALTURA, i + 1),
          em(Z, i + 1) + NZ(i + 1) * d2,
        );
        const n = Math.max(1, Math.round(a.distanceTo(b) / LADO));
        for (let k = 0; k < n; k += 1) {
          const p = a.clone().lerp(b, k / n);
          pilhas.push(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z));
          // Blocos brancos e vermelhos na fila da frente, como nas curvas de verdade.
          const bloco = Math.floor(i / 3) % 6;
          tons.push(
            new THREE.Color(
              fila && bloco === 0 ? '#c9c8c3' : fila && bloco === 3 ? '#a02824' : '#26262a',
            ),
          );
        }
      }
    }
  if (pilhas.length) {
    // Quatro pneus empilhados: um tubo leve, com o vão entre um pneu e outro na textura.
    const [c, g] = tela(64);
    for (let k = 0; k < 4; k += 1) {
      const grad = g.createLinearGradient(0, k * 16, 0, k * 16 + 16);
      for (const [onde, tom] of [
        [0, '#2a2a2a'],
        [0.25, '#e8e8e8'],
        [0.6, '#ffffff'],
        [1, '#2a2a2a'],
      ] as const)
        grad.addColorStop(onde, tom);
      g.fillStyle = grad;
      g.fillRect(0, k * 16, 64, 16);
    }
    const pilha = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.31, 0.31, 1.08, 8, 1).translate(0, 0.54, 0),
      std({ map: paraTextura(c), roughness: 0.9 }),
      pilhas.length,
    );
    pilhas.forEach((m, k) => {
      pilha.setMatrixAt(k, m);
      pilha.setColorAt(k, tons[k]!);
    });
    pilha.receiveShadow = true;
    pilha.userData.porAmostra = true;
    pilha.computeBoundingSphere();
    cena.add(pilha);
  }
}
