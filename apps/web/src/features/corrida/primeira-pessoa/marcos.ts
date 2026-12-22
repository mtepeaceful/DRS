// 1ª pessoa: Marcas de cada circuito (túnel, roda-gigante...) e marcos reais.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { type LadoDoMarco } from './circuitos3d';
import {
  ALTURA,
  CHAO,
  COMPRIMENTO,
  M,
  MEIA,
  N,
  NX,
  NZ,
  PASSO,
  REAL,
  TX,
  TZ,
  dados,
  em,
  hora,
  meia,
} from './contexto';
import { cena } from './cena';
import { NOITE } from './ceu';
import {
  PIT_L,
  anguloDa,
  ateLado,
  ladoQueSai,
  livreDeObra,
  muroEm,
  ocupado,
  ponto,
} from './tracado3d';
import { faixa, std } from './chao';
import { fita } from './muros';

// ---------- marcas de cada circuito (cenario.ts: extras) ----------
export const TUNEL: [number, number][] = [];
{
  for (const extra of dados.extras ?? []) {
    const i = Math.round(extra.fracao * N) % N;
    const l = (extra.lado ?? 'fora') === 'fora' ? ladoQueSai(i) : (-ladoQueSai(i) as 1 | -1);
    const p = ponto(i, l * (extra.distancia ?? 100) * M);
    if (extra.tipo === 'tunel') {
      const fim = Math.round((extra.ate ?? extra.fracao + 0.05) * N) % N;
      TUNEL.push([i, fim]);
      const dentro = (k: number) => (i <= fim ? k >= i && k <= fim : k >= i || k <= fim);
      const largo = (l2: 1 | -1) => (k: number) => Math.min(meia(k) + 3, ateLado(l2, k) - 0.5);
      const parede = std({ color: '#b9b4a8', roughness: 0.85 });
      for (const l2 of [1, -1] as const) fita(l2, 0, 6.5, parede, 0, 0.25, largo(l2), dentro);
      // Teto: uma faixa por cima, de muro a muro, com as lâmpadas no meio.
      const teto = std({ color: '#55524c', roughness: 0.9, side: THREE.DoubleSide });
      const mt = faixa(
        (k) => -largo(-1)(k),
        (k) => largo(1)(k),
        dentro,
        teto,
        6.5,
        6,
      );
      mt.material.depthWrite = true;
      mt.renderOrder = 0;
      mt.castShadow = true;
      const luz = new THREE.MeshBasicMaterial({ color: '#ffe2a8', side: THREE.DoubleSide });
      const lp = faixa(
        () => -0.3,
        () => 0.3,
        (k) => dentro(k) && k % 4 < 2,
        luz,
        6.45,
        6,
      );
      lp.material.depthWrite = true;
      lp.renderOrder = 0;
    } else if (extra.tipo === 'roda-gigante') {
      const r = 30 * M * 0.9;
      const g = new THREE.Group();
      const branco = std({
        color: NOITE ? '#9fe3ff' : '#e6e6ea',
        metalness: 0.6,
        roughness: 0.4,
        emissive: NOITE ? '#3fa9d8' : '#000000',
      });
      g.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.6, 8, 96), branco));
      for (let k = 0; k < 16; k += 1) {
        const raio = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, r * 2, 5), branco);
        raio.rotation.z = (k / 16) * Math.PI;
        g.add(raio);
        const a = (k / 16) * Math.PI * 2;
        const gond = new THREE.Mesh(
          new THREE.BoxGeometry(2.5, 2.5, 2.5),
          std({ color: '#e10600' }),
        );
        gond.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
        g.add(gond);
      }
      g.position.set(p.x, r + 4, p.z);
      g.rotation.y = anguloDa(i);
      cena.add(g);
      ocupado.push({ x: p.x, z: p.z, r: 20 });
    } else if (extra.tipo === 'torre') {
      const torre = new THREE.Mesh(
        new THREE.CylinderGeometry(5, 7, 60, 16).translate(0, 30, 0),
        std({ color: '#8a8d96', roughness: 0.6 }),
      );
      const topo = new THREE.Mesh(
        new THREE.CylinderGeometry(11, 9, 8, 16).translate(0, 64, 0),
        std({ color: '#c9ccd2', emissive: NOITE ? '#ffd36b' : '#000000', emissiveIntensity: 0.8 }),
      );
      torre.position.copy(p);
      topo.position.copy(p);
      cena.add(torre, topo);
      ocupado.push({ x: p.x, z: p.z, r: 14 });
    } else if (extra.tipo === 'estadio') {
      const anel = new THREE.Mesh(
        new THREE.CylinderGeometry(58 * M * 0.8, 62 * M * 0.8, 22, 48, 1, true).translate(0, 11, 0),
        std({ color: '#5a5c66', roughness: 0.8 }),
      );
      anel.scale.z = 40 / 58;
      anel.position.copy(p);
      anel.rotation.y = -0.4;
      cena.add(anel);
      ocupado.push({ x: p.x, z: p.z, r: 58 * M * 0.8 });
    } else if (extra.tipo === 'esfera') {
      // A Sphere de Las Vegas: 112 m de altura, tela de LED.
      const r = 56;
      const esfera = new THREE.Mesh(
        new THREE.SphereGeometry(r, 48, 32),
        new THREE.MeshStandardMaterial({
          color: '#111',
          emissive: '#ffd400',
          emissiveIntensity: 1.2,
          roughness: 0.5,
        }),
      );
      esfera.position.set(p.x, r - 6, p.z);
      esfera.userData.esfera = true;
      cena.add(esfera);
      ocupado.push({ x: p.x, z: p.z, r: r + 10 });
    } else if (extra.tipo === 'predio-sobre-a-pista') {
      const vidro = std({
        color: hora === 'entardecer' ? '#5a78aa' : '#cfd3da',
        roughness: 0.15,
        metalness: 0.6,
        emissive: hora === 'entardecer' ? '#2b6aa8' : '#000000',
        emissiveIntensity: 0.6,
      });
      const g = new THREE.Group();
      if ((extra.distancia ?? 0) === 0) {
        // Hotel de Yas Marina: dois prédios ligados por uma ponte por cima da pista.
        for (const l2 of [1, -1] as const) {
          const d = Math.min(meia(i) + 25, muroEm(l2, i) + 14);
          const b = new THREE.Mesh(new THREE.BoxGeometry(60, 30, 22).translate(0, 15, 0), vidro);
          b.position.copy(ponto(i, l2 * d));
          b.rotation.y = anguloDa(i);
          g.add(b);
          ocupado.push({ x: b.position.x, z: b.position.z, r: 32 });
        }
        const ponte = new THREE.Mesh(
          new THREE.BoxGeometry(30, 4, MEIA * 2 + 40).translate(0, 22, 0),
          vidro,
        );
        ponte.position.copy(ponto(i, 0));
        ponte.rotation.y = anguloDa(i);
        g.add(ponte);
      } else {
        const b = new THREE.Mesh(
          new THREE.BoxGeometry(100 * M * 0.6, 16, 40).translate(0, 8, 0),
          vidro,
        );
        b.position.copy(p);
        b.rotation.y = anguloDa(i);
        g.add(b);
        ocupado.push({ x: p.x, z: p.z, r: 35 });
      }
      g.traverse((o) => (o.castShadow = o.receiveShadow = true));
      cena.add(g);
    }
  }
}
export const noTunel = (s: number) => {
  const k = Math.floor((((s % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO) / PASSO);
  return TUNEL.some(([a, b]) => (a <= b ? k >= a && k <= b : k >= a || k <= b));
};

// ---------- marcos reais do circuito (circuitos3d.ts) ----------
{
  const amostra = (fracao: number) => (((Math.round(fracao * N) % N) + N) % N) as number;
  const ladoDo = (lado: LadoDoMarco, i: number): 1 | -1 => {
    if (lado === 'esquerda') return 1;
    if (lado === 'direita') return -1;
    return lado === 'fora' ? ladoQueSai(i) : (-ladoQueSai(i) as 1 | -1);
  };
  /** Faixa com um texto grande (placas, passarelas, pódio). */
  const textoEmFaixa = (texto: string, fundo: string, cor = '#ffffff') => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 192;
    const g = c.getContext('2d')!;
    g.fillStyle = fundo;
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = cor;
    g.font = '900 120px Archivo, Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(texto, c.width / 2, c.height / 2 + 6, c.width - 60);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const chaoEm = (x: number, z: number) => CHAO.H(x, z);
  const metal = std({ color: '#2a2d33', metalness: 0.6, roughness: 0.45 });
  const concreto = std({ color: '#a9a59c', roughness: 0.9 });

  for (const marco of REAL?.marcos ?? []) {
    if (marco.tipo === 'placa') {
      const i = amostra(marco.fracao);
      const l = ladoDo(marco.lado, i);
      const d = Math.min(muroEm(l, i) + (marco.distancia ?? 14), ateLado(l, i) - 3);
      if (d < meia(i) + 3) continue;
      const p = ponto(i, l * d);
      const largura = Math.max(12, marco.texto.length * 1.7);
      const g = new THREE.Group();
      const quadro = new THREE.Mesh(
        new THREE.PlaneGeometry(largura, 3.2),
        new THREE.MeshStandardMaterial({
          map: textoEmFaixa(marco.texto, '#101114'),
          roughness: 0.6,
          side: THREE.DoubleSide,
        }),
      );
      quadro.position.y = 5.4;
      g.add(quadro);
      for (const x of [-largura / 2 + 1, largura / 2 - 1]) {
        const pe = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7, 0.35).translate(0, 3.5, 0), metal);
        pe.position.x = x;
        pe.position.z = -0.1;
        g.add(pe);
      }
      // De frente para quem vem: entre a pista e o sentido contrário da volta.
      const nx = -l * NX(i) * 0.55 - em(TX, i) * 0.85;
      const nz = -l * NZ(i) * 0.55 - em(TZ, i) * 0.85;
      g.rotation.y = Math.atan2(nx, nz);
      g.position.set(p.x, chaoEm(p.x, p.z), p.z);
      g.traverse((o) => (o.castShadow = true));
      g.userData.porAmostra = true;
      cena.add(g);
      ocupado.push({ x: p.x, z: p.z, r: largura / 2 + 2 });
    } else if (marco.tipo === 'passarela') {
      const i = amostra(marco.fracao);
      const largo = Math.min(meia(i) + 6, ateLado(1, i) - 1, ateLado(-1, i) - 1);
      const g = new THREE.Group();
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3, 1.4, largo * 2 + 4), metal);
      deck.position.y = 7.6;
      g.add(deck);
      for (const z of [largo + 1, -largo - 1]) {
        const torre = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 9, 2.4).translate(0, 4.5, 0),
          metal,
        );
        torre.position.z = z;
        g.add(torre);
      }
      const faixaDaPassarela = new THREE.MeshStandardMaterial({
        map: textoEmFaixa(marco.texto, marco.cor),
        roughness: 0.7,
      });
      for (const lado of [1, -1]) {
        const banner = new THREE.Mesh(
          new THREE.PlaneGeometry(largo * 2, 2.2).rotateY((lado * Math.PI) / 2),
          faixaDaPassarela,
        );
        banner.position.set(lado * 1.52, 7.6, 0);
        g.add(banner);
      }
      const p = ponto(i, 0);
      g.position.set(p.x, em(ALTURA, i), p.z);
      g.rotation.y = anguloDa(i);
      g.traverse((o) => (o.castShadow = true));
      g.userData.porAmostra = true;
      cena.add(g);
    } else if (marco.tipo === 'piscina') {
      const i = amostra(marco.fracao);
      const l = ladoDo(marco.lado, i);
      const d = Math.min(muroEm(l, i) + marco.distancia, ateLado(l, i) - 14);
      if (d < meia(i) + 12) continue;
      const p = ponto(i, l * d);
      const g = new THREE.Group();
      const borda = new THREE.Mesh(
        new THREE.BoxGeometry(54, 0.5, 26).translate(0, 0.25, 0),
        std({ color: '#eceae4', roughness: 0.6 }),
      );
      const agua = new THREE.Mesh(
        new THREE.PlaneGeometry(50, 22).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({
          color: '#1ea7d8',
          roughness: 0.08,
          metalness: 0.1,
          emissive: '#0b5f86',
          emissiveIntensity: 0.25,
        }),
      );
      agua.position.y = 0.52;
      g.add(borda, agua);
      // Raias da piscina olímpica.
      for (let k = -3; k <= 3; k += 1) {
        const raia = new THREE.Mesh(
          new THREE.PlaneGeometry(48, 0.25).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: '#f5f5f0' }),
        );
        raia.position.set(0, 0.55, k * 2.8);
        g.add(raia);
      }
      g.position.set(p.x, chaoEm(p.x, p.z), p.z);
      g.rotation.y = anguloDa(i);
      g.userData.porAmostra = true;
      cena.add(g);
      ocupado.push({ x: p.x, z: p.z, r: 30 });
    } else if (marco.tipo === 'iates') {
      const casco = new THREE.BoxGeometry(16, 2.2, 4.4).translate(0, 1.1, 0);
      const cabine = new THREE.BoxGeometry(7, 2.2, 3.4).translate(-1.5, 3.3, 0);
      const branco = std({ color: '#f4f3ef', roughness: 0.35 });
      const vidro = std({ color: '#1a2430', roughness: 0.1, metalness: 0.5 });
      const a = amostra(marco.de);
      const b = amostra(marco.ate);
      const passo = Math.max(1, Math.round(26 / PASSO));
      for (let k = a; k !== b; k = (k + passo) % N) {
        if ((b - k + N) % N < passo) break;
        const l = ladoDo(marco.lado, k);
        const d = Math.min(muroEm(l, k) + marco.distancia + (k % 3) * 6, ateLado(l, k) - 6);
        if (d < meia(k) + 10) continue;
        const p = ponto(k, l * d);
        if (!livreDeObra(p.x, p.z, 8)) continue;
        const barco = new THREE.Group();
        barco.add(new THREE.Mesh(casco, branco), new THREE.Mesh(cabine, vidro));
        barco.position.set(p.x, 0.2, p.z);
        barco.rotation.y = anguloDa(k) + (k % 2 ? 0.08 : -0.08);
        barco.traverse((o) => (o.castShadow = true));
        cena.add(barco);
        ocupado.push({ x: p.x, z: p.z, r: 9 });
      }
    } else if (marco.tipo === 'podio-sobre-a-pista') {
      // Monza: o pódio fica pendurado por cima da reta, saindo do prédio dos boxes.
      const i = amostra(marco.fracao);
      const g = new THREE.Group();
      const lado = PIT_L;
      const largura = meia(i) * 2 + 10;
      const plataforma = new THREE.Mesh(
        new THREE.BoxGeometry(12, 2, largura * 0.7).translate(0, 12, 0),
        std({ color: '#d8dadf', roughness: 0.4, metalness: 0.2 }),
      );
      plataforma.position.z = lado * (largura * 0.5 - largura * 0.35);
      g.add(plataforma);
      const frente = new THREE.Mesh(
        new THREE.PlaneGeometry(largura * 0.7, 2).rotateY(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ map: textoEmFaixa('MONZA', '#c8102e'), roughness: 0.6 }),
      );
      frente.position.set(-6.02, 12, plataforma.position.z);
      g.add(frente);
      const pilar = new THREE.Mesh(new THREE.BoxGeometry(10, 14, 6).translate(0, 7, 0), concreto);
      pilar.position.z = lado * (largura * 0.5 + 3);
      g.add(pilar);
      const p = ponto(i, 0);
      g.position.set(p.x, em(ALTURA, i), p.z);
      g.rotation.y = anguloDa(i);
      g.traverse((o) => (o.castShadow = true));
      g.userData.porAmostra = true;
      cena.add(g);
    } else if (marco.tipo === 'oval-antigo') {
      // A curva inclinada do oval antigo: concreto que sobe para fora, ao lado da pista atual.
      const a = amostra(marco.de);
      const b = amostra(marco.ate);
      const pos: number[] = [];
      const idx: number[] = [];
      let n = 0;
      for (let k = a; k !== b; k = (k + 1) % N) {
        const l = ladoDo(marco.lado, k);
        const d0 = Math.min(muroEm(l, k) + marco.distancia, ateLado(l, k) - 22);
        if (d0 < meia(k) + 8) continue;
        const p0 = ponto(k, l * d0);
        const p1 = ponto(k, l * (d0 + 16));
        const h0 = chaoEm(p0.x, p0.z);
        pos.push(p0.x, h0 + 0.3, p0.z, p1.x, h0 + 9, p1.z);
        if (n > 0) {
          const base = (n - 1) * 2;
          idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
        n += 1;
      }
      if (n > 1) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        const oval = new THREE.Mesh(
          geo,
          std({ color: '#8f8b83', roughness: 0.95, side: THREE.DoubleSide }),
        );
        oval.receiveShadow = true;
        oval.userData.porAmostra = true;
        cena.add(oval);
      }
    }
  }
}
