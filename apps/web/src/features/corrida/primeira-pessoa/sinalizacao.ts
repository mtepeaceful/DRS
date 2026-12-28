// 1ª pessoa: Refletores, placas 3-2-1, pórtico e ponte de Suzuka.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ALTURA, CHAO, N, PASSO, PONTE, X, Z, circuito, em, meia, noTracado } from './contexto';
import { cena, leve } from './cena';
import { NOITE } from './ceu';
import { paraTextura, tela } from './texturas';
import { A2, DOIS, anguloDa, ateLado, de2, foraDa, muroEm, ponto } from './tracado3d';
import { std } from './chao';
import { aco } from './muros';

// ---------- refletores de noite (postes dos dois lados, como no 2D) ----------
/** Onde ficam os refletores (luz.ts acende os mais perto da câmera). */
export const POSTES_DE_LUZ: THREE.Vector3[] = [];
/** Zonas de freada forte (índices da pista): do começo da freada até o ponto de virar. */
export const FREADAS: { de: number; ate: number }[] = [];
if (NOITE) {
  const lista: THREE.Matrix4[] = [];
  const passo = Math.max(2, Math.round(N / (leve ? 80 : 110)));
  for (let i = 0; i < N; i += passo)
    for (const l of [1, -1] as const) {
      const d = Math.min(muroEm(l, i) + 2, ateLado(l, i) - 1);
      if (d < meia(i) + 2) continue;
      lista.push(new THREE.Matrix4().makeTranslation(ponto(i, l * d).x, 0, ponto(i, l * d).z));
      // A luz sai da cabeça do poste, um pouco para o lado da pista.
      POSTES_DE_LUZ.push(ponto(i, l * (d - 1.2)));
    }
  const poste = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.2, 0.3, 14, 6).translate(0, 7, 0),
    std({ color: '#3a3c42' }),
    lista.length,
  );
  const cabeca = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.4, 0.6, 1.2).translate(0, 14.2, 0),
    new THREE.MeshBasicMaterial({ color: '#fff3cf' }),
    lista.length,
  );
  // Brilho no asfalto embaixo de cada poste (luz falsa, barata).
  const [c, g] = tela(128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,236,190,0.16)');
  gr.addColorStop(1, 'rgba(255,236,190,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const poca = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: paraTextura(c),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    lista.length,
  );
  poca.renderOrder = -1;
  lista.forEach((m, k) => {
    poste.setMatrixAt(k, m);
    cabeca.setMatrixAt(k, m);
    const p = new THREE.Vector3().setFromMatrixPosition(m);
    poca.setMatrixAt(
      k,
      new THREE.Matrix4().compose(
        p.setY(0.04),
        new THREE.Quaternion(),
        new THREE.Vector3(26, 1, 26),
      ),
    );
  });
  cena.add(poste, cabeca, poca);
}

// ---------- placas 3-2-1 (mesma regra e mesmo lugar do 2D) e pórtico ----------
{
  const metros = (circuito.comprimento ?? 5) * 1000;
  const porMetro = A2 / metros;
  const faces = ['3', '2', '1'].map((t) => {
    const [c, g] = tela(128);
    g.fillStyle = '#f4f4f0';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#111';
    g.lineWidth = 8;
    g.strokeRect(4, 4, 120, 120);
    g.fillStyle = '#111';
    g.font = 'bold 92px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(t, 64, 98);
    return std({ map: paraTextura(c) });
  });
  for (const t of DOIS.trechos) {
    let maisRapida = 0;
    for (let j = 1; j <= 40; j += 1) maisRapida = Math.max(maisRapida, DOIS.vel(t.inicio - j));
    if (maisRapida < 0.85 || DOIS.vel(t.apice) > 0.45) continue;
    const l = foraDa(t.apice);
    const ate = ((de2(t.inicio) % N) + N) % N;
    FREADAS.push({ de: ((de2(t.inicio - Math.round(140 * porMetro)) % N) + N) % N, ate });
    [300, 200, 100].forEach((m, k) => {
      const i = ((de2(t.inicio - Math.round(m * porMetro)) % N) + N) % N;
      const d = Math.min(meia(i) + 2.6, muroEm(l, i) - 0.6);
      if (d < meia(i) + 1) return;
      // Face grande (±x) virada para quem vem: a placa fica de frente para o carro.
      const placa = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.3, 1.3), [
        faces[k]!,
        faces[k]!,
        aco,
        aco,
        aco,
        aco,
      ]);
      placa.position.copy(ponto(i, l * d)).setY(1.2);
      placa.rotation.y = anguloDa(i);
      placa.castShadow = true;
      placa.userData.placa = m;
      cena.add(placa);
    });
  }
  const portico = new THREE.Group();
  const metal = std({ color: '#1d2026', metalness: 0.6, roughness: 0.4 });
  const viga = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, meia(0) * 2 + 6), metal);
  viga.position.y = 7.5;
  const pe = new THREE.BoxGeometry(0.8, 7.5, 0.8).translate(0, 3.75, 0);
  for (const z of [meia(0) + 3, -meia(0) - 3]) {
    const p = new THREE.Mesh(pe, metal);
    p.position.z = z;
    portico.add(p);
  }
  portico.add(viga);
  for (let k = 0; k < 5; k += 1)
    for (const y of [7.2, 7.8]) {
      const luz = new THREE.Mesh(
        new THREE.CircleGeometry(0.2, 16),
        new THREE.MeshBasicMaterial({ color: '#2a0505' }),
      );
      luz.position.set(-0.61, y, (k - 2) * 0.75);
      luz.rotation.y = -Math.PI / 2;
      portico.add(luz);
    }
  portico.position.copy(noTracado(0, 0));
  portico.rotation.y = anguloDa(0);
  portico.traverse((o) => (o.castShadow = true));
  cena.add(portico);
}

// ---------- placas 150/100/50, chevrons nas curvas lentas e pórtico de patrocínio ----------
{
  const metros = (circuito.comprimento ?? 5) * 1000;
  const porMetro = A2 / metros;
  const placa = (texto: string, fundo: string, letra: string, listras = false) => {
    const [c, g] = tela(128);
    g.fillStyle = fundo;
    g.fillRect(0, 0, 128, 128);
    if (listras) {
      // Chevron: setas brancas no vermelho, apontando para dentro da curva.
      g.fillStyle = letra;
      for (const x of [14, 58]) {
        g.beginPath();
        g.moveTo(x, 14);
        g.lineTo(x + 34, 64);
        g.lineTo(x, 114);
        g.lineTo(x + 20, 114);
        g.lineTo(x + 54, 64);
        g.lineTo(x + 20, 14);
        g.fill();
      }
    } else {
      g.strokeStyle = letra;
      g.lineWidth = 6;
      g.strokeRect(5, 5, 118, 118);
      g.fillStyle = letra;
      g.font = 'bold 54px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(texto, 64, 84);
    }
    return std({ map: paraTextura(c), roughness: 0.6 });
  };
  const numeros = ['150', '100', '50'].map((t) => placa(t, '#f4f4f0', '#111'));
  const seta = placa('', '#d01c1c', '#f6f6f2', true);
  const tampa = std({ color: '#2b2e33', roughness: 0.7 });
  for (const t of DOIS.trechos) {
    let maisRapida = 0;
    for (let j = 1; j <= 40; j += 1) maisRapida = Math.max(maisRapida, DOIS.vel(t.inicio - j));
    if (maisRapida < 0.85 || DOIS.vel(t.apice) > 0.45) continue;
    const l = foraDa(t.apice);
    // Do lado de dentro (o 3-2-1 fica do lado de fora), menores e mais baixas.
    [150, 100, 50].forEach((m, k) => {
      const i = ((de2(t.inicio - Math.round(m * porMetro)) % N) + N) % N;
      const d = Math.min(meia(i) + 2.2, muroEm(-l as 1 | -1, i) - 0.6);
      if (d < meia(i) + 1) return;
      const caixa = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 0.8), [
        numeros[k]!,
        numeros[k]!,
        tampa,
        tampa,
        tampa,
        tampa,
      ]);
      // Altura do chão: o assentar.ts põe o relevo por baixo depois.
      caixa.position.copy(ponto(i, -l * d)).setY(0.75);
      caixa.rotation.y = anguloDa(i);
      caixa.castShadow = true;
      cena.add(caixa);
    });
    // Chevrons no muro de fora, do ponto de virar até depois do ápice.
    const apice = ((de2(t.apice) % N) + N) % N;
    const passo = Math.max(1, Math.round(5 / PASSO));
    for (let k = -3; k <= 2; k += 1) {
      const i = (((apice + k * passo) % N) + N) % N;
      const d = muroEm(l, i) - 0.15;
      if (d < meia(i) + 1.5 || d > meia(i) + 40) continue;
      const chevron = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.0, 1.4), [
        seta,
        seta,
        tampa,
        tampa,
        tampa,
        tampa,
      ]);
      chevron.position.copy(ponto(i, l * d)).setY(1.55);
      // De frente para a pista (virada 90° em relação às placas de freada).
      chevron.rotation.y = anguloDa(i) + Math.PI / 2;
      if (l < 0) chevron.scale.z = -1;
      cena.add(chevron);
    }
  }
  // Pórtico de patrocínio por cima da reta mais rápida (longe da largada).
  let melhor = -1;
  let maior = -1;
  for (let j = 0; j < A2; j += 1) {
    const i = ((de2(j) % N) + N) % N;
    if (Math.min(i, N - i) < N * 0.15) continue;
    const v = DOIS.vel(j);
    if (v > maior) {
      maior = v;
      melhor = i;
    }
  }
  if (melhor >= 0) {
    const [c, g] = tela(512);
    g.fillStyle = '#111111';
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#f5d000';
    g.font = 'italic 900 64px system-ui, sans-serif';
    g.textAlign = 'center';
    g.save();
    g.translate(256, 256);
    g.scale(1, 5);
    g.fillText('PIRELLI', -128, 22);
    g.fillStyle = '#ffffff';
    g.fillText('DRS', 128, 22);
    g.restore();
    const faixaDoPortico = std({ map: paraTextura(c), roughness: 0.6 });
    const metal = std({ color: '#2a2d33', metalness: 0.6, roughness: 0.45 });
    const vao = meia(melhor) * 2 + 8;
    const grupo = new THREE.Group();
    const viga = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, vao), [
      faixaDoPortico,
      faixaDoPortico,
      metal,
      metal,
      metal,
      metal,
    ]);
    viga.position.y = 8.2;
    grupo.add(viga);
    // Treliça: dois pés de tubo de cada lado.
    const tubo = new THREE.CylinderGeometry(0.12, 0.12, 8.9, 8).translate(0, 4.45, 0);
    for (const z of [vao / 2 - 0.3, -vao / 2 + 0.3])
      for (const x of [-0.35, 0.35]) {
        const pe = new THREE.Mesh(tubo, metal);
        pe.position.set(x, 0, z);
        grupo.add(pe);
      }
    grupo.position.copy(ponto(melhor, 0)).setY(0);
    grupo.rotation.y = anguloDa(melhor);
    grupo.traverse((o) => (o.castShadow = true));
    cena.add(grupo);
  }
}

// ---------- ponte de Suzuka: a reta de trás passa por cima ----------
if (PONTE) {
  const concreto = std({ color: '#9d9a93', roughness: 0.85 });
  const partes: THREE.BufferGeometry[] = [];
  const meio = Math.round(48 / PASSO);
  for (let j = -meio; j <= meio; j += 1) {
    const k = (((PONTE.cima + j) % N) + N) % N;
    const laje = new THREE.BoxGeometry(PASSO * 1.08, 1.3, meia(k) * 2 + 3.4);
    laje.rotateY(anguloDa(k)).translate(em(X, k), em(ALTURA, k) - 0.68, em(Z, k));
    partes.push(laje);
    for (const l of [1, -1]) {
      const p = ponto(k, l * (meia(k) + 1.5));
      partes.push(
        new THREE.BoxGeometry(PASSO * 1.08, 1.05, 0.3)
          .rotateY(anguloDa(k))
          .translate(p.x, em(ALTURA, k) + 0.5, p.z),
      );
    }
  }
  // Pilares dos dois lados da pista de baixo.
  for (const j of [-14, 14]) {
    const k = (((PONTE.cima + j) % N) + N) % N;
    for (const l of [1, -1]) {
      const p = ponto(k, l * (meia(k) + 4));
      const alto = em(ALTURA, k) - CHAO.H(p.x, p.z);
      partes.push(
        new THREE.BoxGeometry(1.4, alto, 1.4).translate(
          p.x,
          CHAO.H(p.x, p.z) + alto / 2 - 1.2,
          p.z,
        ),
      );
    }
  }
  const ponte = new THREE.Mesh(mergeGeometries(partes.map((g) => g.toNonIndexed())), concreto);
  ponte.castShadow = ponte.receiveShadow = true;
  ponte.renderOrder = -19; // antes do asfalto (que não grava profundidade e vai por cima)
  ponte.userData.porAmostra = true;
  cena.add(ponte);
}
