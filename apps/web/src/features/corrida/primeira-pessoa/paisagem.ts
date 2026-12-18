// 1ª pessoa: Prédios, barcos, árvores e morros no horizonte.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CHUVA, ID, MEIA, hora } from './contexto';
import { cena, leve, sorte } from './cena';
import { NOITE } from './ceu';
import { paraTextura, ruido, tela } from './texturas';
import { AREIA, FLORESTA, LIVRE, MARCA, RUA, livreDeObra, mx, mz, ocupado } from './tracado3d';
import { aguas, naAgua, std } from './chao';
import { MSAA } from './muros';
import { QUALIDADE } from './qualidade';
import { MURO_MAIS_LONGE, QUANTAS, pontoPerto, sorteio } from './arquibancadas';

/** Os prédios e barcos que ficaram na cena (letreiros e cabines em ambientacao.ts). */
export const PREDIOS: THREE.Matrix4[] = [];
export const BARCOS: THREE.Matrix4[] = [];
// ---------- prédios (cidade, neon, marina...) ----------
{
  const total = Math.round(QUANTAS[MARCA]!.predios * (leve ? 0.4 : 1));
  const fachada = (() => {
    const [c, g] = tela(256);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 256, 256);
    for (let y = 8; y < 256; y += 16)
      for (let x = 6; x < 256; x += 12) {
        const v = 60 + sorteio() * 60;
        g.fillStyle = `rgb(${v},${v + 8},${v + 20})`;
        g.fillRect(x, y, 7, 9);
      }
    return paraTextura(c);
  })();
  const janelas = (() => {
    const [c, g] = tela(256);
    g.fillStyle = '#000';
    g.fillRect(0, 0, 256, 256);
    for (let y = 8; y < 256; y += 16)
      for (let x = 6; x < 256; x += 12) {
        if (sorteio() > 0.45) continue;
        g.fillStyle =
          MARCA === 'neon' && sorteio() < 0.3
            ? ['#ff2bd6', '#00e5ff', '#a64dff'][Math.floor(sorteio() * 3)]!
            : '#ffd678';
        g.fillRect(x, y, 7, 9);
      }
    return paraTextura(c);
  })();
  fachada.repeat.set(2, 3);
  janelas.repeat.set(2, 3);
  const mat = std({
    map: fachada,
    roughness: 0.6,
    metalness: 0.2,
    emissiveMap: NOITE || MARCA === 'neon' ? janelas : null,
    emissive: NOITE || MARCA === 'neon' ? '#ffffff' : '#000000',
    emissiveIntensity: NOITE ? 1.4 : 0.6,
    side: THREE.FrontSide,
  });
  const lista = PREDIOS;
  const cores: THREE.Color[] = [];
  let tentativas = 0;
  while (lista.length < total && tentativas < total * 12) {
    tentativas += 1;
    const p = pontoPerto(RUA ? 140 : 380);
    const largo = 14 + sorteio() * 26;
    const fundo = 14 + sorteio() * 26;
    const raio = Math.hypot(largo, fundo) / 2;
    // Na rua, os prédios ficam logo atrás do muro; fora dela, longe da pista.
    const minimo = RUA ? MEIA + 6 : MEIA + 45;
    if (
      MURO_MAIS_LONGE(p.x, p.z) < minimo + raio ||
      naAgua(p.x, p.z, raio) ||
      !livreDeObra(p.x, p.z, raio)
    )
      continue;
    const alto =
      (MARCA === 'neon' || ID === 'monaco' || ID === 'marina_bay' ? 25 : 10) +
      sorteio() * (MARCA === 'neon' ? 120 : 45);
    lista.push(
      new THREE.Matrix4().compose(
        p,
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sorteio() * Math.PI),
        new THREE.Vector3(largo, alto, fundo),
      ),
    );
    cores.push(
      new THREE.Color().setHSL(
        0.08 + sorteio() * 0.06,
        0.1 + sorteio() * 0.25,
        MARCA === 'marina' ? 0.75 : 0.55 + sorteio() * 0.3,
      ),
    );
    ocupado.push({ x: p.x, z: p.z, r: raio });
  }
  if (lista.length) {
    const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const pr = new THREE.InstancedMesh(geo, mat, lista.length);
    lista.forEach((m, k) => {
      pr.setMatrixAt(k, m);
      pr.setColorAt(k, cores[k]!);
    });
    pr.castShadow = !leve;
    pr.receiveShadow = true;
    pr.userData.predios = true;
    cena.add(pr);
  }
  // Barcos na água (mar e marina; o lago do parque não tem).
  if (MARCA !== 'parque' && aguas.length) {
    const barcos = BARCOS;
    for (const a of aguas)
      for (let k = 0; k < 14; k += 1) {
        const x = a.x + (sorteio() - 0.5) * a.rx * 1.4;
        const z = a.z + (sorteio() - 0.5) * a.rz * 1.1;
        if (!naAgua(x, z, -12) || LIVRE(x, z) < 30) continue;
        const s = 10 + sorteio() * 30;
        barcos.push(
          new THREE.Matrix4().compose(
            new THREE.Vector3(x, 0.8, z),
            new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sorteio() * 3),
            new THREE.Vector3(s, s * 0.12, s * 0.3),
          ),
        );
      }
    const iate = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.5, 12, 6),
      std({ color: '#eeeeee', roughness: 0.3 }),
      barcos.length,
    );
    barcos.forEach((m, k) => iate.setMatrixAt(k, m));
    cena.add(iate);
  }
}

/**
 * Árvore 3D: tronco e copa de bolas de folhas (luz e sombra de verdade). Mesma posição,
 * tamanho e tom da árvore leve que ela substitui.
 */
function arvores3d(lugares: THREE.Matrix4[], cores: THREE.Color[]) {
  let semente = 9091;
  const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  const tronco = new THREE.CylinderGeometry(0.035, 0.055, 0.5, 7).translate(0, 0.25, 0);
  const bolas: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 7; k += 1) {
    const a = (k / 7) * Math.PI * 2;
    const r = k === 0 ? 0 : 0.17 + acaso() * 0.07;
    const b = new THREE.IcosahedronGeometry(0.2 + acaso() * 0.08, 1);
    const p = b.attributes.position!;
    // Bolas amassadas (não ficam lisas como bolha).
    for (let v = 0; v < p.count; v += 1) {
      const f = 0.85 + Math.sin(p.getX(v) * 37 + p.getY(v) * 23 + k) * 0.12;
      p.setXYZ(v, p.getX(v) * f, p.getY(v) * f, p.getZ(v) * f);
    }
    b.translate(Math.cos(a) * r, 0.58 + (k === 0 ? 0.12 : acaso() * 0.16), Math.sin(a) * r);
    bolas.push(b.toNonIndexed());
  }
  const copa = mergeGeometries(bolas)!;
  copa.computeVertexNormals();
  const madeira = new THREE.InstancedMesh(
    tronco,
    std({ color: '#5a4330', roughness: 0.95, side: THREE.FrontSide }),
    lugares.length,
  );
  const folhas = new THREE.InstancedMesh(
    copa,
    std({ color: '#ffffff', roughness: 0.85, flatShading: true, side: THREE.FrontSide }),
    lugares.length,
  );
  lugares.forEach((m, k) => {
    madeira.setMatrixAt(k, m);
    folhas.setMatrixAt(k, m);
    // O mesmo tom da árvore leve, em verde de folha (a luz agora vem de verdade).
    const hsl = { h: 0, s: 0, l: 0 };
    cores[k]!.getHSL(hsl);
    folhas.setColorAt(k, new THREE.Color().setHSL(hsl.h + 0.06, 0.42, 0.12 + (hsl.l - 0.3) * 0.25));
  });
  for (const x of [madeira, folhas]) {
    x.castShadow = true;
    x.receiveShadow = true;
    x.computeBoundingSphere();
    cena.add(x);
  }
}
// ---------- árvores: nunca perto da pista, da água ou das obras ----------
{
  const [c, g] = tela(256);
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = '#4a3624';
  g.fillRect(120, 150, 16, 106);
  for (let k = 0; k < 900; k += 1) {
    const a = sorte() * Math.PI * 2;
    const r = Math.sqrt(sorte());
    const x = 128 + Math.cos(a) * r * 100;
    const y = 110 + Math.sin(a) * r * 95;
    const luz = 0.55 + (128 - y) / 380 + (x - 128) / 600 + sorte() * 0.25;
    g.fillStyle = `rgb(${30 * luz},${70 * luz},${28 * luz})`;
    g.beginPath();
    g.arc(x, y, 6 + sorte() * 10, 0, Math.PI * 2);
    g.fill();
  }
  const t = paraTextura(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  // Três placas cruzadas (de perto parece menos "papelão" que duas).
  const p1 = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const geo = mergeGeometries([
    p1,
    p1.clone().rotateY(Math.PI / 3),
    p1.clone().rotateY((2 * Math.PI) / 3),
  ])!;
  const nn = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let k = 0; k < nn.count; k += 1) nn.setXYZ(k, 0.25, 0.95, 0.15);
  const mat = new THREE.MeshBasicMaterial({
    map: t,
    alphaTest: 0.5,
    alphaToCoverage: MSAA,
    side: THREE.DoubleSide,
  });
  const lugares: THREE.Matrix4[] = [];
  const cores: THREE.Color[] = [];
  const total = Math.round(QUANTAS[MARCA]!.arvores * (leve ? 0.35 : 1));
  let tentativas = 0;
  while (lugares.length < total && tentativas < total * 10) {
    tentativas += 1;
    const p = pontoPerto(FLORESTA ? 260 : 420);
    const s = 9 + sorteio() * 11;
    // Fora do muro e do alambrado, com folga para a copa (metade da altura).
    const longe = LIVRE(p.x, p.z);
    if (
      longe < (FLORESTA ? MEIA + 22 : MEIA + 32) + s * 0.5 ||
      naAgua(p.x, p.z, s) ||
      !livreDeObra(p.x, p.z, s * 0.5)
    )
      continue;
    lugares.push(
      new THREE.Matrix4().compose(
        p,
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sorteio() * 3),
        new THREE.Vector3(s, s, s),
      ),
    );
    cores.push(
      new THREE.Color().setHSL(
        AREIA ? 0.22 : 0.2 + sorteio() * 0.1,
        0.3,
        (hora === 'entardecer' ? 0.42 : NOITE ? 0.3 : 0.62) + sorteio() * 0.18,
      ),
    );
  }
  // Do médio para cima, as árvores perto da pista (até 170 m) são de verdade, em 3D, com
  // sombra; as de longe continuam leves (placas cruzadas).
  const perto: number[] = [];
  const longe: number[] = [];
  const onde = new THREE.Vector3();
  lugares.forEach((m, k) => {
    onde.setFromMatrixPosition(m);
    (QUALIDADE.arvores3d && LIVRE(onde.x, onde.z) < 170 ? perto : longe).push(k);
  });
  const arv = new THREE.InstancedMesh(geo, mat, Math.max(1, longe.length));
  arv.count = longe.length;
  longe.forEach((k, n) => {
    arv.setMatrixAt(n, lugares[k]!);
    arv.setColorAt(n, cores[k]!);
  });
  if (perto.length)
    arvores3d(
      perto.map((k) => lugares[k]!),
      perto.map((k) => cores[k]!),
    );
  arv.userData.arvores = true;
  cena.add(arv);
}

// ---------- morros no horizonte (não na cidade de neon) ----------
if (MARCA !== 'neon') {
  const [c, g] = (() => {
    const cc = document.createElement('canvas');
    cc.width = 2048;
    cc.height = 256;
    return [cc, cc.getContext('2d')!] as const;
  })();
  const perfil = ruido(256, [
    [6, 0.5],
    [17, 0.3],
    [41, 0.2],
  ]);
  for (const [camada, cor, alt] of [
    [0, NOITE ? '#141a26' : AREIA ? '#b9a27f' : '#7d93a6', 0.9],
    [1, NOITE ? '#10141c' : AREIA ? '#a68c66' : '#6c8475', 0.55],
  ] as const) {
    g.fillStyle = cor;
    g.beginPath();
    g.moveTo(0, 256);
    for (let x = 0; x <= 2048; x += 4) {
      const v = perfil[(Math.floor(x / 8) % 256) + camada * 40 * 256]!;
      g.lineTo(x, 256 - v * 200 * alt * (AREIA ? 0.35 : 1) - 20);
    }
    g.lineTo(2048, 256);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = 3;
  const anel = new THREE.Mesh(
    new THREE.CylinderGeometry(3800, 3800, 420, 64, 1, true),
    new THREE.MeshBasicMaterial({
      map: t,
      transparent: true,
      side: THREE.BackSide,
      fog: false,
      color: hora === 'entardecer' ? '#e8b99a' : '#ffffff',
      opacity: CHUVA ? 0.35 : 0.85,
      depthWrite: false,
    }),
  );
  anel.position.set(mx, 170, mz);
  anel.renderOrder = -30;
  cena.add(anel);
}
