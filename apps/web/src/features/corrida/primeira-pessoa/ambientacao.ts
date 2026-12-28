// 1ª pessoa: a ambientação em volta da pista. Público em 3D que pula na largada e nas
// ultrapassagens, bandeiras balançando, telões com a classificação, paddock (motorhomes,
// torre de controle, gruas de TV), morros de verdade no fundo e o toque de cada cenário
// (letreiros piscando na cidade, cabine nos barcos).
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { lugarDoBox } from '../ao-vivo/pit-lane';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CHAO, CHUVA, MEIA, NOVO, hora } from './contexto';
import { cena } from './cena';
import { NOITE } from './ceu';
import { QUALIDADE } from './qualidade';
import { paraTextura, tela } from './texturas';
import {
  AREIA,
  MARCA,
  PIT_L,
  LANE,
  RUA,
  anguloDa,
  ateLado,
  livreDeObra,
  mx,
  mz,
  ocupado,
  amostraDoPit,
  pitDist,
  ponto,
} from './tracado3d';
import { std } from './chao';
import { ARQUIBANCADAS, CORES_DOS_BOXES } from './arquibancadas';
import { BARCOS, PREDIOS } from './paisagem';

let semente = 77031;
const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647;

// O relógio e a empolgação do público (0 parado, 1 pulando).
const tempo = { value: 0 };
const empolgacao = { value: 0 };
let alvoDaEmpolgacao = 0;
let ateQuando = 0;
/** O público pula por alguns segundos (largada, ultrapassagem do carro em foco). */
export function empolgar(segundos: number, forca = 1) {
  ateQuando = Math.max(ateQuando, tempo.value + segundos);
  alvoDaEmpolgacao = Math.max(alvoDaEmpolgacao, forca);
}
const piscando: THREE.MeshBasicMaterial[] = [];
export function animarAmbiente(decorrido: number, dt: number) {
  tempo.value = decorrido;
  if (decorrido > ateQuando) alvoDaEmpolgacao = 0.12;
  empolgacao.value += (alvoDaEmpolgacao - empolgacao.value) * Math.min(1, dt * 3);
  // Letreiros: cada um pisca no seu ritmo, com uma falha de vez em quando.
  piscando.forEach((m, k) => {
    const t = decorrido * (0.7 + (k % 5) * 0.23) + k;
    const falha = Math.sin(t * 13.1) > 0.93 ? 0.25 : 1;
    m.color.setScalar((Math.sin(t * 2.4) > -0.6 ? 1.6 : 0.35) * falha);
  });
}

/** Sobe e desce no ritmo de cada um (a fase vem do lugar da instância). */
function pular(material: THREE.Material, chave: string, onda = false) {
  material.onBeforeCompile = (s) => {
    s.uniforms.tempo = tempo;
    s.uniforms.empolgacao = empolgacao;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float tempo;\nuniform float empolgacao;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 lugarDoFa = vec3(instanceMatrix[3]);
        float fase = fract(sin(dot(lugarDoFa.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float pulo = max(0.0, sin(tempo * (8.0 + fase * 3.0) + fase * 6.283));
        transformed.y += empolgacao * pulo * pulo * 0.32 + sin(tempo * 1.3 + fase * 6.283) * 0.015;
        ${
          onda
            ? 'float solta = clamp(position.x / 0.9, 0.0, 1.0); transformed.z += sin(tempo * 7.0 + position.x * 5.0 + fase * 6.283) * 0.12 * solta; transformed.y += sin(tempo * 5.0 + position.x * 4.0) * 0.04 * solta;'
            : ''
        }`,
      );
  };
  material.customProgramCacheKey = () => chave;
}

// ---------- público em 3D nas arquibancadas ----------
if (QUALIDADE.publico3d && ARQUIBANCADAS.length) {
  const corpos: THREE.Matrix4[] = [];
  const camisas: THREE.Color[] = [];
  const peles: THREE.Color[] = [];
  const bandeiras: THREE.Matrix4[] = [];
  const coresDasBandeiras: THREE.Color[] = [];
  const local = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const giro = new THREE.Quaternion();
  const escala = new THREE.Vector3();
  const um = new THREE.Vector3(1, 1, 1);
  const PELES = ['#f1c9a5', '#e0ac85', '#c68b62', '#8d5a3b', '#5c3a24'];
  for (const m of ARQUIBANCADAS) {
    m.decompose(pos, giro, escala);
    for (let fila = 0; fila < 10; fila += 1)
      for (let k = 0; k < 22; k += 1) {
        if (acaso() < (NOVO ? 0.74 : 0.22) || (NOVO && k < 2)) continue; // lugares vagos (e a escada)
        local.set((k + 0.5) / 22 - 0.5 + (acaso() - 0.5) * 0.012, 0.5 + fila * 0.5, -fila / 10);
        local.applyMatrix4(m);
        const corpo = new THREE.Matrix4().compose(local.clone(), giro, um);
        corpos.push(corpo);
        // Camisas: muitas das cores das equipes, o resto variado.
        camisas.push(
          acaso() < (NOVO ? 0.15 : 0.55)
            ? new THREE.Color(CORES_DOS_BOXES[Math.floor(acaso() * CORES_DOS_BOXES.length)]!)
            : new THREE.Color().setHSL(
                acaso(),
                NOVO ? 0.05 + acaso() * 0.3 : 0.3 + acaso() * 0.5,
                NOVO ? 0.08 + acaso() * 0.4 : 0.3 + acaso() * 0.45,
              ),
        );
        peles.push(new THREE.Color(PELES[Math.floor(acaso() * PELES.length)]!));
        if (acaso() < 0.06) {
          bandeiras.push(corpo);
          coresDasBandeiras.push(
            new THREE.Color(CORES_DOS_BOXES[Math.floor(acaso() * CORES_DOS_BOXES.length)]!),
          );
        }
      }
  }
  const tronco = mergeGeometries([
    new THREE.BoxGeometry(0.44, 0.62, 0.26).translate(0, 0.62, 0),
    new THREE.BoxGeometry(0.4, 0.3, 0.24).translate(0, 0.16, 0),
  ])!;
  const cabeca = new THREE.SphereGeometry(0.12, 8, 6).translate(0, 1.07, 0.01);
  const mastro = new THREE.CylinderGeometry(0.012, 0.012, 1.6, 4).translate(0.24, 1.3, 0);
  const pano = new THREE.PlaneGeometry(0.9, 0.55, 8, 1).translate(0.69, 1.8, 0);
  const grupos: [THREE.BufferGeometry, THREE.Color[] | null, THREE.Matrix4[], boolean][] = [
    [tronco, camisas, corpos, false],
    [cabeca, peles, corpos, false],
    [mastro, null, bandeiras, false],
    [pano, coresDasBandeiras, bandeiras, true],
  ];
  grupos.forEach(([geo, cores, lista, onda], n) => {
    if (!lista.length) return;
    const material = std({
      color: cores ? '#ffffff' : '#2a2a2a',
      roughness: 0.85,
      side: onda ? THREE.DoubleSide : THREE.FrontSide,
    });
    pular(material, `publico-${n}`, onda);
    const malha = new THREE.InstancedMesh(geo, material, lista.length);
    lista.forEach((m, k) => {
      malha.setMatrixAt(k, m);
      if (cores) malha.setColorAt(k, cores[k]!);
    });
    malha.computeBoundingSphere();
    malha.receiveShadow = true;
    cena.add(malha);
  });
}

// ---------- telões com a classificação ----------
const telas: { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture }[] = [];
if (ARQUIBANCADAS.length) {
  const largada = ponto(0, 0);
  const pos = new THREE.Vector3();
  const escolhidos = new Set<THREE.Matrix4>();
  // Um na reta dos boxes (o módulo mais perto da largada) e outro no último grupo.
  escolhidos.add(
    ARQUIBANCADAS.reduce((a, b) =>
      pos.setFromMatrixPosition(a).distanceTo(largada) <
      new THREE.Vector3().setFromMatrixPosition(b).distanceTo(largada)
        ? a
        : b,
    ),
  );
  escolhidos.add(ARQUIBANCADAS[ARQUIBANCADAS.length - 1]!);
  const moldura = std({ color: '#15171c', roughness: 0.6, metalness: 0.4 });
  for (const m of escolhidos) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = QUALIDADE.anisotropia;
    telas.push({ ctx: c.getContext('2d')!, tex });
    const giro = new THREE.Quaternion();
    const escala = new THREE.Vector3();
    m.decompose(pos, giro, escala);
    const centro = new THREE.Vector3(0, 7.9, -0.35).applyMatrix4(m);
    const grupo = new THREE.Group();
    grupo.position.copy(centro);
    grupo.quaternion.copy(giro);
    const tela3d = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 6),
      new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: '#d8d8d8' }),
    );
    tela3d.position.z = 0.21;
    const caixa = new THREE.Mesh(new THREE.BoxGeometry(12.6, 6.6, 0.4), moldura);
    const pe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4, 0.5), moldura);
    pe.position.y = -4.8;
    grupo.add(caixa, tela3d, pe);
    cena.add(grupo);
  }
}
/** Atualiza os telões (a cada ~1 s): volta e os 6 primeiros. */
export function atualizarTeloes(titulo: string, linhas: { texto: string; cor: string }[]) {
  for (const { ctx: g, tex } of telas) {
    g.fillStyle = '#07080b';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#e10600';
    g.fillRect(0, 0, 512, 40);
    g.fillStyle = '#ffffff';
    g.font = 'bold 26px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText('DRS', 14, 29);
    g.textAlign = 'right';
    g.fillText(titulo, 498, 29);
    g.textAlign = 'left';
    g.font = 'bold 30px system-ui, sans-serif';
    linhas.slice(0, 6).forEach((l, k) => {
      const x = k < 3 ? 18 : 270;
      const y = 92 + (k % 3) * 62;
      g.fillStyle = l.cor;
      g.fillRect(x, y - 26, 8, 32);
      g.fillStyle = '#ffffff';
      g.fillText(`${k + 1}  ${l.texto}`, x + 18, y);
    });
    tex.needsUpdate = true;
  }
}

// ---------- paddock: motorhomes, torre de controle e gruas de TV ----------
if (!QUALIDADE.publico3d) {
  // leve: nada a mais
} else {
  const casas: THREE.Matrix4[] = [];
  const cores: THREE.Color[] = [];
  for (let k = 0; k < 11; k += 1) {
    const i = amostraDoPit(lugarDoBox(LANE, 0.04 + (k / 10) * 0.92));
    const d = (pitDist(i) ?? MEIA + 15) + 44;
    if (d + 8 > ateLado(PIT_L, i)) continue;
    const p = ponto(i, PIT_L * d);
    if (!livreDeObra(p.x, p.z, 8)) continue;
    casas.push(
      new THREE.Matrix4().compose(
        p.setY(CHAO.plano ? CHAO.media : CHAO.H(p.x, p.z)),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), anguloDa(i)),
        new THREE.Vector3(15, 7.5, 9),
      ),
    );
    cores.push(new THREE.Color(CORES_DOS_BOXES[k % CORES_DOS_BOXES.length]!));
    ocupado.push({ x: p.x, z: p.z, r: 9 });
  }
  if (casas.length) {
    const corpo = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      std({ color: '#ffffff', roughness: 0.4, metalness: 0.3 }),
      casas.length,
    );
    const vidro = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.01, 0.28, 1.01).translate(0, 0.62, 0),
      std({ color: '#1b2633', roughness: 0.08, metalness: 0.6 }),
      casas.length,
    );
    casas.forEach((m, k) => {
      corpo.setMatrixAt(k, m);
      corpo.setColorAt(k, cores[k]!);
      vidro.setMatrixAt(k, m);
    });
    for (const x of [corpo, vidro]) {
      x.castShadow = x.receiveShadow = true;
      x.userData.porAmostra = true;
      cena.add(x);
    }
  }
  // A torre de controle, atrás dos boxes.
  {
    const meioDosBoxes = amostraDoPit(lugarDoBox(LANE, 0.5));
    const d = (pitDist(meioDosBoxes) ?? MEIA + 15) + 36;
    const p = ponto(meioDosBoxes, PIT_L * d);
    if (d + 6 < ateLado(PIT_L, meioDosBoxes) && livreDeObra(p.x, p.z, 6)) {
      const torre = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(6, 22, 6).translate(0, 11, 0),
        std({ color: '#d9dbde', roughness: 0.5 }),
      );
      const topo = new THREE.Mesh(
        new THREE.BoxGeometry(9, 4, 9).translate(0, 24, 0),
        std({ color: '#1b2633', roughness: 0.06, metalness: 0.7 }),
      );
      const faixa = new THREE.Mesh(
        new THREE.BoxGeometry(9.2, 0.8, 9.2).translate(0, 26.4, 0),
        std({ color: '#e10600', roughness: 0.5 }),
      );
      torre.add(base, topo, faixa);
      torre.position.copy(p).setY(CHAO.plano ? CHAO.media : CHAO.H(p.x, p.z));
      torre.rotation.y = anguloDa(meioDosBoxes);
      torre.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
      });
      torre.userData.porAmostra = true;
      cena.add(torre);
      ocupado.push({ x: p.x, z: p.z, r: 7 });
    }
  }
  // Gruas de TV: no canto de alguns módulos de arquibancada, com o braço sobre a pista.
  const gruas: THREE.Matrix4[] = [];
  ARQUIBANCADAS.forEach((m, k) => {
    if (k % 7 !== 3) return;
    gruas.push(m.clone());
  });
  if (gruas.length) {
    const aco = std({ color: '#2b2e34', roughness: 0.5, metalness: 0.6 });
    // Em coordenadas do módulo (14,5 × 2,2 × 14): mastro na ponta e braço para a pista.
    const forma = mergeGeometries([
      new THREE.BoxGeometry(0.02, 7, 0.02).translate(0.52, 3.5, 0.05),
      new THREE.BoxGeometry(0.012, 0.12, 0.9).rotateX(-0.35).translate(0.52, 7.1, 0.35),
      new THREE.BoxGeometry(0.05, 0.4, 0.05).translate(0.52, 6.95, 0.78),
    ])!;
    const g = new THREE.InstancedMesh(forma, aco, gruas.length);
    gruas.forEach((m, k) => g.setMatrixAt(k, m));
    g.castShadow = true;
    cena.add(g);
  }
}

// ---------- morros de verdade no fundo (com a névoa azulada da distância) ----------
if (QUALIDADE.atmosfera && MARCA !== 'neon') {
  const R0 = 1500;
  const R1 = 3300;
  const geo = new THREE.RingGeometry(R0, R1, 192, 6).rotateX(-Math.PI / 2);
  // Perfil dos morros em volta (sorteio próprio: não mexe no resto da cena).
  const oitavas = [5, 13, 37].map((n) => Array.from({ length: n }, () => acaso()));
  const altura = (a: number) =>
    oitavas.reduce((soma, tabela, k) => {
      const x = a * tabela.length;
      const i = Math.floor(x);
      const t = x - i;
      const v =
        tabela[i % tabela.length]! * (1 - t * t * (3 - 2 * t)) +
        tabela[(i + 1) % tabela.length]! * t * t * (3 - 2 * t);
      return soma + v * [0.5, 0.3, 0.2][k]!;
    }, 0);
  const P = geo.attributes.position!;
  const cores = new Float32Array(P.count * 3);
  const perto = new THREE.Color(AREIA ? '#b99a6c' : RUA ? '#6f7f73' : '#55704a');
  const longe = new THREE.Color(AREIA ? '#c9b28c' : '#7d8f98');
  const c = new THREE.Color();
  const pico = AREIA ? 70 : MARCA === 'floresta' ? 260 : 190;
  for (let k = 0; k < P.count; k += 1) {
    const x = P.getX(k);
    const z = P.getZ(k);
    const r = Math.hypot(x, z);
    const a = (Math.atan2(z, x) / (Math.PI * 2) + 1) % 1;
    const v = altura(a);
    const sobe = THREE.MathUtils.smoothstep(r, R0, R0 + 700);
    P.setY(k, (v * v * pico + 8) * sobe - 6);
    c.copy(perto).lerp(longe, (r - R0) / (R1 - R0));
    cores.set([c.r, c.g, c.b], k * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  geo.computeVertexNormals();
  const morros = new THREE.Mesh(
    geo,
    std({
      vertexColors: true,
      roughness: 1,
      side: THREE.FrontSide,
      color: CHUVA ? '#9aa1a6' : '#ffffff',
    }),
  );
  morros.position.set(mx, CHAO.media - 0.5, mz);
  morros.renderOrder = -25;
  cena.add(morros);
}

// ---------- toque de cada cenário ----------
// Cidade e neon à noite: letreiros no alto dos prédios perto da pista, piscando (as
// marcas do próprio DRS, as mesmas das placas da pista).
if ((MARCA === 'neon' || (RUA && NOITE)) && QUALIDADE.publico3d && PREDIOS.length) {
  const nomes = ['DRS', 'PIT POP', 'BOX BOX', 'ASA ATIVA'];
  const cores = ['#ff2bd6', '#28e7ff', '#ffe14a', '#4dff7a', '#ff5a36'];
  const pos = new THREE.Vector3();
  const giro = new THREE.Quaternion();
  const tam = new THREE.Vector3();
  const centro = ponto(0, 0);
  const ordem = [...PREDIOS]
    .map((m) => [pos.setFromMatrixPosition(m).distanceToSquared(centro), m] as const)
    .sort((a, b) => a[0] - b[0])
    .slice(0, 40);
  ordem.forEach(([, m], k) => {
    if (k % 2) return;
    m.decompose(pos, giro, tam);
    const nome = nomes[k % nomes.length]!;
    const cor = cores[k % cores.length]!;
    const [cv, g] = tela(256);
    g.clearRect(0, 0, 256, 256);
    g.font = 'bold 64px system-ui, sans-serif';
    g.textAlign = 'center';
    g.shadowColor = cor;
    g.shadowBlur = 18;
    g.fillStyle = cor;
    g.fillText(nome, 128, 150);
    const t = paraTextura(cv);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    const mat = new THREE.MeshBasicMaterial({
      map: t,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    piscando.push(mat);
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(tam.x * 0.9, tam.x * 0.9), mat);
    placa.position.copy(pos).setY(pos.y + tam.y + tam.x * 0.3);
    placa.quaternion.copy(giro);
    cena.add(placa);
  });
}
// Marina e mar: cabine e mastro nos barcos (antes eram só cascos).
if (BARCOS.length && QUALIDADE.publico3d) {
  const forma = mergeGeometries([
    new THREE.BoxGeometry(0.4, 2.2, 0.55).translate(-0.05, 1.4, 0),
    new THREE.CylinderGeometry(0.008, 0.008, 9, 4).translate(0.1, 5, 0),
  ])!;
  const cabine = new THREE.InstancedMesh(
    forma,
    std({ color: '#f4f5f6', roughness: 0.35 }),
    BARCOS.length,
  );
  BARCOS.forEach((m, k) => cabine.setMatrixAt(k, m));
  cabine.castShadow = true;
  cena.add(cabine);
}
// Deserto (de dia): o ar tremendo no horizonte fica na lente (efeitos.ts).
export const MIRAGEM = AREIA && hora !== 'noite' && !CHUVA && QUALIDADE.atmosfera;
