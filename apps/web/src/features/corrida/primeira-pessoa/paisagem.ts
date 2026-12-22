// 1ª pessoa: Prédios, barcos, árvores e morros no horizonte.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CHUVA, ID, MEIA, hora } from './contexto';
import { cena, leve, sorte } from './cena';
import { HORIZONTE, NOITE } from './ceu';
import { AMBIENTE } from './ambiente';
import { CLIMA } from './clima';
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
// Três tipos de fachada (vidro, concreto e tijolo), com andares de 3,5 m e janelas em
// tamanho real: a textura repete pelo tamanho do prédio (não estica), o telhado é liso e
// tem caixas de ar-condicionado. Cada tipo vira uma malha só (uma chamada de desenho).
type TipoDePredio = 'vidro' | 'concreto' | 'tijolo';
/** Um bloco da fachada = 12 m de largura × 14 m de altura (4 andares, 3 vãos). */
const BLOCO_L = 12;
const BLOCO_A = 14;
function fachadaDe(tipo: TipoDePredio) {
  const T = 512;
  const [c, g] = tela(T);
  const [cj, gj] = tela(T);
  gj.fillStyle = '#000';
  gj.fillRect(0, 0, T, T);
  const andar = T / 4;
  const vao = T / 3;
  if (tipo === 'vidro') {
    g.fillStyle = '#5d7389';
    g.fillRect(0, 0, T, T);
    for (let a = 0; a < 4; a += 1)
      for (let v = 0; v < 6; v += 1) {
        const x = (v * T) / 6;
        const y = a * andar;
        const luz = 0.75 + sorteio() * 0.35;
        const grad = g.createLinearGradient(x, y, x + T / 6, y + andar);
        grad.addColorStop(0, `rgb(${120 * luz},${150 * luz},${175 * luz})`);
        grad.addColorStop(1, `rgb(${70 * luz},${92 * luz},${115 * luz})`);
        g.fillStyle = grad;
        g.fillRect(x + 3, y + 10, T / 6 - 6, andar - 14);
        if (sorteio() < 0.4) {
          gj.fillStyle = '#ffe2a8';
          gj.fillRect(x + 3, y + 10, T / 6 - 6, andar - 14);
        }
      }
    // Faixa de laje entre andares.
    g.fillStyle = '#3c4652';
    for (let a = 0; a < 4; a += 1) g.fillRect(0, a * andar, T, 9);
  } else {
    const parede = tipo === 'tijolo' ? '#9a5a43' : '#c9c4ba';
    g.fillStyle = parede;
    g.fillRect(0, 0, T, T);
    if (tipo === 'tijolo') {
      for (let y = 0; y < T; y += 6)
        for (let x = (y / 6) % 2 ? -8 : 0; x < T; x += 16) {
          const v = 0.85 + sorteio() * 0.25;
          g.fillStyle = `rgb(${150 * v},${86 * v},${62 * v})`;
          g.fillRect(x + 1, y + 1, 14, 4);
        }
    } else {
      // Manchas de concreto e a junta de cada andar.
      for (let k = 0; k < 400; k += 1) {
        g.fillStyle = `rgba(0,0,0,${sorteio() * 0.05})`;
        g.fillRect(sorteio() * T, sorteio() * T, 20 + sorteio() * 60, 4 + sorteio() * 30);
      }
      g.fillStyle = '#00000022';
      for (let a = 0; a < 4; a += 1) g.fillRect(0, a * andar + andar - 6, T, 3);
    }
    for (let a = 0; a < 4; a += 1)
      for (let v = 0; v < 3; v += 1)
        for (let j = 0; j < 2; j += 1) {
          const x = v * vao + 18 + j * (vao / 2 - 6);
          const y = a * andar + 30;
          const w = vao / 2 - 30;
          const h = andar - 56;
          g.fillStyle = tipo === 'tijolo' ? '#e8e2d6' : '#8f8a80';
          g.fillRect(x - 4, y - 4, w + 8, h + 8);
          const v2 = 0.6 + sorteio() * 0.4;
          g.fillStyle = `rgb(${46 * v2},${58 * v2},${70 * v2})`;
          g.fillRect(x, y, w, h);
          g.fillStyle = '#ffffff22';
          g.fillRect(x, y, w, h * 0.35);
          g.fillStyle = tipo === 'tijolo' ? '#e8e2d6' : '#8f8a80';
          g.fillRect(x + w / 2 - 2, y, 4, h);
          if (sorteio() < 0.45) {
            gj.fillStyle =
              MARCA === 'neon' && sorteio() < 0.3
                ? ['#ff2bd6', '#00e5ff', '#a64dff'][Math.floor(sorteio() * 3)]!
                : '#ffd678';
            gj.fillRect(x, y, w, h);
          }
        }
  }
  // Canto de cima à esquerda: a cor lisa do telhado (o UV do teto aponta só para ele).
  g.fillStyle = '#6d6b67';
  g.fillRect(0, 0, 8, 8);
  gj.fillStyle = '#000';
  gj.fillRect(0, 0, 8, 8);
  return { mapa: paraTextura(c), janelas: paraTextura(cj) };
}
{
  const total = Math.round(QUANTAS[MARCA]!.predios * (leve ? 0.4 : 1));
  const porTipo: Record<TipoDePredio, THREE.BufferGeometry[]> = {
    vidro: [],
    concreto: [],
    tijolo: [],
  };
  const lista = PREDIOS;
  let tentativas = 0;
  const tetoUV = 4 / 512;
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
    // Andares inteiros (3,5 m), para a janela não ser cortada no alto.
    const altoReal = Math.max(7, Math.round(alto / 3.5) * 3.5);
    const giro = sorteio() * Math.PI;
    const m = new THREE.Matrix4().compose(
      p,
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), giro),
      new THREE.Vector3(largo, altoReal, fundo),
    );
    lista.push(m);
    ocupado.push({ x: p.x, z: p.z, r: raio });
    const r = sorteio();
    const tipo: TipoDePredio =
      altoReal > 45 || MARCA === 'neon'
        ? r < 0.7
          ? 'vidro'
          : 'concreto'
        : r < 0.25
          ? 'vidro'
          : r < 0.65
            ? 'concreto'
            : 'tijolo';
    const caixa = new THREE.BoxGeometry(largo, altoReal, fundo).translate(0, altoReal / 2, 0);
    const uv = caixa.getAttribute('uv') as THREE.BufferAttribute;
    // Faces da BoxGeometry: +x, -x, +y, -y, +z, -z (4 vértices cada).
    for (let f = 0; f < 6; f += 1) {
      const lado = f < 2 ? fundo : largo;
      for (let v = f * 4; v < f * 4 + 4; v += 1) {
        if (f === 2 || f === 3) uv.setXY(v, tetoUV, 1 - tetoUV);
        else uv.setXY(v, uv.getX(v) * (lado / BLOCO_L), uv.getY(v) * (altoReal / BLOCO_A));
      }
    }
    const tom = new THREE.Color().setHSL(
      0.08 + sorteio() * 0.06,
      0.05 + sorteio() * 0.12,
      MARCA === 'marina' ? 0.95 : 0.82 + sorteio() * 0.18,
    );
    const partes = [caixa.toNonIndexed()];
    // Caixas no telhado (ar-condicionado, casa de máquinas).
    if (!leve)
      for (let k = 0; k < 2 + Math.floor(sorteio() * 3); k += 1) {
        const w = 2 + sorteio() * 4;
        const h = 1.2 + sorteio() * 2.4;
        const b = new THREE.BoxGeometry(w, h, w * (0.6 + sorteio()))
          .translate(
            (sorteio() - 0.5) * (largo - w - 2),
            altoReal + h / 2,
            (sorteio() - 0.5) * (fundo - w - 2),
          )
          .toNonIndexed();
        const ub = b.getAttribute('uv') as THREE.BufferAttribute;
        for (let v = 0; v < ub.count; v += 1) ub.setXY(v, tetoUV, 1 - tetoUV);
        partes.push(b);
      }
    for (const g of partes) {
      g.applyMatrix4(
        new THREE.Matrix4().compose(
          p,
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), giro),
          new THREE.Vector3(1, 1, 1),
        ),
      );
      const n = g.getAttribute('position').count;
      const cores = new Float32Array(n * 3);
      for (let v = 0; v < n; v += 1) cores.set([tom.r, tom.g, tom.b], v * 3);
      g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
      porTipo[tipo].push(g);
    }
  }
  for (const tipo of ['vidro', 'concreto', 'tijolo'] as const) {
    const geos = porTipo[tipo];
    if (!geos.length) continue;
    const { mapa, janelas } = fachadaDe(tipo);
    const acende = NOITE || MARCA === 'neon';
    const mat = std({
      map: mapa,
      vertexColors: true,
      roughness: tipo === 'vidro' ? 0.25 : 0.85,
      metalness: tipo === 'vidro' ? 0.55 : 0.05,
      envMapIntensity: tipo === 'vidro' ? 1.2 : 0.3,
      emissiveMap: acende ? janelas : null,
      emissive: acende ? '#ffffff' : '#000000',
      emissiveIntensity: NOITE ? 1 : 0.6,
      side: THREE.FrontSide,
    });
    const pr = new THREE.Mesh(mergeGeometries(geos)!, mat);
    pr.castShadow = !leve;
    pr.receiveShadow = true;
    pr.userData.predios = true;
    cena.add(pr);
  }
}
{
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

/** Textura de um galho cheio de folhas (com transparência), usada nas copas de perto. */
function galhoDeFolhas(conifera: boolean) {
  const [c, g] = tela(256);
  g.clearRect(0, 0, 256, 256);
  g.strokeStyle = '#3b2c1e';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(128, 250);
  g.quadraticCurveTo(120, 140, 128, 20);
  g.stroke();
  const n = conifera ? 520 : 340;
  for (let k = 0; k < n; k += 1) {
    const t = sorte();
    const y = 240 - t * 220;
    const abre = conifera ? (1 - t) * 110 + 10 : Math.sin(t * Math.PI) * 105 + 10;
    const x = 128 + (sorte() - 0.5) * 2 * abre;
    const luz = 0.6 + (1 - y / 256) * 0.35 + sorte() * 0.3;
    g.fillStyle = conifera
      ? `rgb(${22 * luz},${48 * luz},${30 * luz})`
      : `rgb(${46 * luz},${84 * luz},${30 * luz})`;
    g.save();
    g.translate(x, y);
    g.rotate((x - 128) / 80 + (sorte() - 0.5));
    g.beginPath();
    if (conifera) g.rect(-1.5, -7, 3, 14);
    else g.ellipse(0, 0, 4 + sorte() * 3, 8 + sorte() * 4, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const t = paraTextura(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/**
 * Árvore 3D de perto: tronco, galhos e a copa feita de dezenas de galhos de folhas (placas
 * com transparência viradas para todos os lados), como nas árvores de jogo de corrida. Luz
 * e sombra de verdade (a sombra respeita os buracos entre as folhas). Mesma posição,
 * tamanho e tom da árvore leve que ela substitui; na floresta, metade são pinheiros.
 */
function arvores3d(lugares: THREE.Matrix4[], cores: THREE.Color[]) {
  let semente = 9091;
  const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  const fazer = (conifera: boolean, quais: number[]) => {
    if (!quais.length) return;
    const madeiras = [
      new THREE.CylinderGeometry(0.018, 0.04, conifera ? 0.95 : 0.6, 7)
        .translate(0, conifera ? 0.475 : 0.3, 0)
        .toNonIndexed(),
    ];
    const placas: THREE.BufferGeometry[] = [];
    const total = conifera ? 34 : 46;
    for (let k = 0; k < total; k += 1) {
      const t = k / total;
      let centro: THREE.Vector3;
      let tam: number;
      if (conifera) {
        // Pinheiro: camadas em cone, mais largas embaixo.
        const y = 0.22 + t * 0.74;
        const r = (1 - t) * 0.26;
        const a = acaso() * Math.PI * 2;
        centro = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
        tam = 0.16 + (1 - t) * 0.22;
      } else {
        // Folhosa: copa irregular (elipsoide amassado) a partir de 40% da altura.
        const a = acaso() * Math.PI * 2;
        const e = Math.acos(1 - 2 * acaso());
        const r = 0.18 + acaso() * 0.12;
        centro = new THREE.Vector3(
          Math.sin(e) * Math.cos(a) * r * 1.15,
          0.66 + Math.cos(e) * r * 0.9,
          Math.sin(e) * Math.sin(a) * r * 1.15,
        );
        tam = 0.22 + acaso() * 0.12;
      }
      const p = new THREE.PlaneGeometry(tam, tam);
      // Virada para fora do centro da copa, com giro e inclinação ao acaso.
      const fora = centro.clone().setY(0).normalize();
      const alvo = centro.clone().add(fora.lengthSq() ? fora : new THREE.Vector3(1, 0, 0));
      alvo.y += (acaso() - 0.3) * 0.4;
      const m = new THREE.Matrix4().lookAt(centro, alvo, new THREE.Vector3(0, 1, 0));
      p.applyMatrix4(new THREE.Matrix4().makeRotationZ(acaso() * Math.PI * 2));
      p.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI));
      p.applyMatrix4(m);
      p.translate(centro.x, centro.y, centro.z);
      // Normal que sai do centro da copa: a luz fica redonda como uma copa, não plana.
      const nor = p.getAttribute('normal') as THREE.BufferAttribute;
      const pos = p.getAttribute('position') as THREE.BufferAttribute;
      const meio = new THREE.Vector3(0, conifera ? 0.55 : 0.66, 0);
      for (let v = 0; v < nor.count; v += 1) {
        const n = new THREE.Vector3(pos.getX(v), pos.getY(v), pos.getZ(v)).sub(meio).normalize();
        nor.setXYZ(v, n.x, n.y * 0.8 + 0.2, n.z);
      }
      placas.push(p);
    }
    if (!conifera)
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2 + acaso();
        const galho = new THREE.CylinderGeometry(0.008, 0.016, 0.3, 5)
          .translate(0, 0.15, 0)
          .applyMatrix4(new THREE.Matrix4().makeRotationZ(0.9))
          .applyMatrix4(new THREE.Matrix4().makeRotationY(a))
          .translate(0, 0.45 + acaso() * 0.1, 0);
        madeiras.push(galho.toNonIndexed());
      }
    const copa = mergeGeometries(placas)!;
    const madeira = new THREE.InstancedMesh(
      mergeGeometries(madeiras)!,
      std({ color: '#4d3a2a', roughness: 0.95, side: THREE.FrontSide }),
      quais.length,
    );
    const folhas = new THREE.InstancedMesh(
      copa,
      std({
        map: galhoDeFolhas(conifera),
        alphaTest: 0.5,
        alphaToCoverage: MSAA,
        roughness: 0.8,
        side: THREE.DoubleSide,
      }),
      quais.length,
    );
    quais.forEach((k, n) => {
      const base = lugares[k]!;
      madeira.setMatrixAt(n, base);
      folhas.setMatrixAt(n, base);
      const hsl = { h: 0, s: 0, l: 0 };
      cores[k]!.getHSL(hsl);
      folhas.setColorAt(n, new THREE.Color().setHSL(hsl.h + 0.04, 0.3, 0.55 + (hsl.l - 0.6) * 0.6));
    });
    for (const x of [madeira, folhas]) {
      x.castShadow = true;
      x.receiveShadow = true;
      x.computeBoundingSphere();
      cena.add(x);
    }
  };
  const pinheiros: number[] = [];
  const folhosas: number[] = [];
  lugares.forEach((_, k) => (FLORESTA && acaso() < 0.55 ? pinheiros : folhosas).push(k));
  fazer(true, pinheiros);
  fazer(false, folhosas);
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
  // Recebe a luz da cena: com o céu fechado ou no fim da tarde, escurece junto com o resto.
  const mat = new THREE.MeshLambertMaterial({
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
      longe < (FLORESTA ? MEIA + 14 : MEIA + 20) + s * 0.5 ||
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
  const serra = new THREE.MeshBasicMaterial({
    map: t,
    transparent: true,
    side: THREE.BackSide,
    fog: false,
    color: hora === 'entardecer' ? '#e8b99a' : '#ffffff',
    opacity: CHUVA ? 0.35 : 0.85,
    depthWrite: false,
  });
  if (QUALIDADE.fotos) {
    // Com céu de foto, a serra é o próprio ar do horizonte, um pouco mais escuro: some no
    // céu como longe de verdade, e fecha junto quando a tempestade chega.
    const base = new THREE.Color(NOITE ? '#141a26' : AREIA ? '#b9a27f' : '#7d93a6');
    const ganho = new THREE.Color(1 / base.r, 1 / base.g, 1 / base.b).multiplyScalar(0.72);
    serra.color.copy(HORIZONTE).multiply(ganho);
    if (CLIMA.podeMudar && !CHUVA) {
      const ar = cena.fog as THREE.FogExp2;
      AMBIENTE.registrar({
        nome: 'serra',
        animar() {
          serra.color.copy(ar.color).multiply(ganho);
          serra.opacity = 0.85 - 0.5 * CLIMA.nublado;
        },
      });
    }
  }
  const anel = new THREE.Mesh(new THREE.CylinderGeometry(3800, 3800, 420, 64, 1, true), serra);
  anel.position.set(mx, 170, mz);
  anel.renderOrder = -30;
  cena.add(anel);
}
