// 1ª pessoa: Boxes, sorteio do cenário e arquibancadas.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { lugarDoBox } from '../ao-vivo/pit-lane';
import { QUALIDADE } from './qualidade';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { equipePorId } from '../../montagem/catalogo';
import { coresDosCarros } from '../cores';
import { ALTURA, CHAO, ID, MEIA, N, NOVO, PASSO, dados, em } from './contexto';
import { DTO, EQUIPES } from './corrida3d';
import { corDoNome, formaDaGaragem, type MedidaDaGaragem, PORTA } from './pit/garagens';
import { cena, leve } from './cena';
import { NOITE } from './ceu';
import { paraTextura, tela } from './texturas';
import {
  A2,
  DOIS,
  FUNDO_DA_BAIA,
  LIVRE,
  PIT_L,
  LANE,
  RUA,
  TEM_MURO,
  anguloDa,
  ateLado,
  de2,
  foraDa,
  muroEm,
  ocupado,
  amostraDoPit,
  cabeGaragem,
  pitDist,
  pitFora,
  ponto,
} from './tracado3d';
import { naAgua, std } from './chao';
import { arquibancadaNova, type Modulo } from './arquibancada-nova';

// ---------- boxes (garagens) e muro dos boxes ----------
/** Cores de F1 para o público e os motorhomes (as garagens usam a cor de cada equipe). */
export const CORES_DOS_BOXES = [
  '#00d2be',
  '#e8002d',
  '#3671c6',
  '#ff8000',
  '#229971',
  '#ff87bc',
  '#64c4ff',
  '#b6babd',
  '#52e252',
  '#6692ff',
  '#c8c8c8',
];
{
  // Uma garagem por equipe, na vaga dela (box.ts: duas vagas de 22 para cada uma), aberta e com
  // a cor e o nome dela. Onde outro trecho da pista passa perto, a baia é rasa: a equipe
  // trabalha dentro dela em vez de atravessar o muro.
  const passo = (LANE.ultimoBox - LANE.primeiroBox) / 21;
  const cores = coresDosCarros(DTO.carros);
  const vagas = new Map<string, { medida: MedidaDaGaragem; lista: Vaga[] }>();
  interface Vaga {
    lugar: THREE.Matrix4;
    cor: THREE.Color;
    nome: string;
  }
  const base = new THREE.Vector3();
  const ex = new THREE.Vector3();
  const ez = new THREE.Vector3();
  const cima = new THREE.Vector3(0, 1, 0);
  /** O chão da garagem: sobe com o pit lane (x) e com o terreno atrás dele (z). */
  const porVaga = (equipe: number, de: number, ate: number, rasa: boolean) => {
    const fundo = rasa ? FUNDO_DA_BAIA : 12;
    const largura = (ate - de) * 0.985;
    const [a, b] = [amostraDoPit(de), amostraDoPit(ate)];
    const [pa, pb] = [ponto(a, PIT_L * pitFora(a)), ponto(b, PIT_L * pitFora(b))];
    base.addVectors(pa, pb).multiplyScalar(0.5);
    // +z para o pit lane, com x fechando o triedro (vale dos dois lados da pista).
    ex.subVectors(pb, pa)
      .normalize()
      .multiplyScalar(PIT_L > 0 ? 1 : -1);
    ez.crossVectors(ex, cima);
    const [ya, yb] = [em(ALTURA, a), em(ALTURA, b)];
    const y = (ya + yb) / 2;
    ex.y = ((yb - ya) / Math.max(1, pa.distanceTo(pb))) * (PIT_L > 0 ? 1 : -1);
    if (!CHAO.plano && !rasa) {
      let sobe = -Infinity;
      for (let d = 2; d <= fundo; d += 2)
        for (const x of [-0.4, 0, 0.4]) {
          const alto = CHAO.H(
            base.x + ex.x * largura * x - ez.x * d,
            base.z + ex.z * largura * x - ez.z * d,
          );
          sobe = Math.max(sobe, (alto - y - ex.y * largura * x) / d);
        }
      ez.y = -Math.min(0.12, sobe);
    }
    const portas = Math.round((ate - de) / passo);
    const chave = `${portas}${rasa}`;
    let grupo = vagas.get(chave);
    if (!grupo)
      vagas.set(
        chave,
        (grupo = {
          medida: { largura, fundo, altura: rasa ? 5.6 : 7, portas, cheia: !leve },
          lista: [],
        }),
      );
    const id = EQUIPES[equipe];
    const carro = DTO.carros.findIndex((c) => c.equipe === id);
    grupo.lista.push({
      lugar: new THREE.Matrix4().makeBasis(ex, cima, ez).setPosition(base.x, y, base.z),
      cor: new THREE.Color(cores[carro] ?? '#c8c8c8'),
      nome: id ? (equipePorId(id)?.nome ?? '') : '',
    });
  };
  const cabe: boolean[] = [];
  for (let k = 0; k < 22; k += 1) {
    const i = amostraDoPit(lugarDoBox(LANE, k / 21));
    cabe.push(cabeGaragem(i));
    if (!cabe[k]) continue;
    const p = ponto(i, PIT_L * ((pitDist(i) ?? MEIA + 15) + 6 + 10 + 6));
    ocupado.push({ x: p.x, z: p.z, r: 12 });
  }
  for (let t = 0; t < 11; t += 1) {
    const de = LANE.primeiroBox + (t * 2 - 0.5) * passo;
    // A curva do pit lane pede baias estreitas; a garagem funda junta as duas vagas.
    if (cabe[t * 2] && cabe[t * 2 + 1]) porVaga(t, de, de + passo * 2, false);
    else for (const k of [0, 1]) porVaga(t, de + passo * k, de + passo * (k + 1), !cabe[t * 2 + k]);
  }
  /** A luz de dentro da garagem não depende do sol: o material devolve um tanto da cor dele. */
  const aceso = (quanto: number) => {
    const m = std({
      vertexColors: true,
      roughness: 0.6,
      emissive: '#ffffff',
      emissiveIntensity: quanto,
    });
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance *= diffuseColor.rgb;',
      );
    };
    m.customProgramCacheKey = () => 'aceso-por-dentro';
    return m;
  };
  const material = {
    fora: std({ vertexColors: true, roughness: 0.7 }),
    dentro: aceso(NOITE ? 0.6 : 0.12),
    equipe: aceso(NOITE ? 0.6 : 0.14),
    luz: new THREE.MeshBasicMaterial({
      vertexColors: true,
      color: new THREE.Color().setScalar(NOITE ? 3 : 1.4),
    }),
  };
  const todas: { vaga: Vaga; largura: number; altura: number }[] = [];
  for (const { medida, lista } of vagas.values()) {
    const forma = formaDaGaragem(medida);
    for (const parte of ['fora', 'dentro', 'equipe', 'luz'] as const) {
      const g = new THREE.InstancedMesh(forma[parte], material[parte], lista.length);
      lista.forEach((vaga, k) => {
        g.setMatrixAt(k, vaga.lugar);
        if (parte === 'equipe') g.setColorAt(k, vaga.cor);
      });
      g.castShadow = parte === 'fora';
      g.receiveShadow = parte !== 'luz';
      // Já nasce na altura do pit lane: assentar.ts não mexe.
      g.userData.porAmostra = true;
      cena.add(g);
    }
    for (const vaga of lista) todas.push({ vaga, largura: medida.largura, altura: medida.altura });
  }
  // O nome de cada equipe na testeira: uma textura com todos, uma malha só.
  const linhas = [...new Set(todas.map((x) => x.vaga.nome))].filter(Boolean);
  if (linhas.length) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 128 * linhas.length;
    const g = c.getContext('2d')!;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    linhas.forEach((nome, k) => {
      g.font = '900 92px Archivo, Arial, sans-serif';
      const cor = todas.find((x) => x.vaga.nome === nome)!.vaga.cor;
      g.fillStyle = corDoNome(cor);
      g.fillText(nome.toUpperCase(), 512, 128 * k + 68, 1000);
    });
    const placas = todas
      .filter((x) => x.vaga.nome)
      .map(({ vaga, largura, altura }) => {
        const alto = Math.min(1.3, (altura - PORTA) * 0.55);
        const largo = Math.min(largura * 0.8, alto * 8);
        const placa = new THREE.PlaneGeometry(largo, largo / 8);
        const uv = placa.attributes.uv!;
        const linha = linhas.indexOf(vaga.nome);
        for (let k = 0; k < uv.count; k += 1)
          uv.setY(k, 1 - (linha + 1 - uv.getY(k)) / linhas.length);
        return placa.translate(0, PORTA + 0.35 + alto / 2, 0.075).applyMatrix4(vaga.lugar);
      });
    const textura = paraTextura(c);
    const letreiro = new THREE.Mesh(
      mergeGeometries(placas),
      new THREE.MeshStandardMaterial({
        map: textura,
        transparent: true,
        roughness: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    letreiro.receiveShadow = true;
    letreiro.userData.porAmostra = true;
    cena.add(letreiro);
  }
}

// ---------- árvores (quantas e onde, pela marca do 2D) ----------
export const QUANTAS: Record<string, { arvores: number; predios: number }> = {
  parque: { arvores: 2600, predios: 20 },
  floresta: { arvores: 4200, predios: 0 },
  campo: { arvores: 900, predios: 40 },
  cidade: { arvores: 260, predios: 700 },
  neon: { arvores: 40, predios: 800 },
  deserto: { arvores: 60, predios: 20 },
  dunas: { arvores: 320, predios: 15 },
  marina: { arvores: 260, predios: 240 },
};
export const sorteio = (() => {
  let s = 2166136261;
  for (const c of ID) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})();
/** Um ponto ao acaso perto da pista (até `longe` metros). */
export function pontoPerto(longe: number) {
  const i = Math.floor(sorteio() * N);
  const l = sorteio() < 0.5 ? 1 : -1;
  const d = MEIA + 6 + sorteio() * longe;
  const p = ponto(i, l * d);
  p.x += (sorteio() - 0.5) * 20;
  p.z += (sorteio() - 0.5) * 20;
  return p;
}
export const MURO_MAIS_LONGE = (x: number, z: number) => LIVRE(x, z);

/** Onde ficou cada módulo de arquibancada (14,5 × 11 × 14 m): o público 3D sobe nelas. */
export const ARQUIBANCADAS: THREE.Matrix4[] = [];
// ---------- arquibancadas: reta dos boxes (lado oposto) e por fora das curvas famosas, como no 2D ----------
{
  const degraus: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 10; k += 1)
    degraus.push(new THREE.BoxGeometry(1, 0.5, 1 / 10).translate(0, 0.25 + k * 0.5, -k / 10));
  const estrutura = mergeGeometries(degraus);
  const publico = (() => {
    const [c, g] = tela(256);
    g.fillStyle = '#3c3f46';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 12)
      for (let x = 0; x < 256; x += 5) {
        g.fillStyle = `hsl(${sorteio() * 360},${30 + sorteio() * 50}%,${30 + sorteio() * 45}%)`;
        g.fillRect(x, y + 2, 4, 6);
        g.fillStyle = '#d9b48f';
        g.fillRect(x + 1, y, 2, 2);
      }
    return paraTextura(c);
  })();
  const lugares = ARQUIBANCADAS;
  const novos: Modulo[] = [];
  const arquibancada = (centro: number, l: 1 | -1, amostras: number, principal = false) => {
    const grupo: { k: number; modulo: Modulo }[] = [];
    // Módulos de 14 m, de frente para a pista, atrás do muro.
    const passoMod = Math.max(1, Math.round(14 / PASSO));
    for (let k = -Math.floor(amostras / 2); k <= Math.floor(amostras / 2); k += passoMod) {
      const i = (((centro + k) % N) + N) % N;
      const base = muroEm(l, i) + (RUA ? 3 : 6);
      if (l === PIT_L && pitDist(i) !== null) continue;
      // Precisa caber: 14 m de fundo sem chegar perto de outro trecho.
      if (base + 15 > ateLado(l, i) || !em(TEM_MURO[l], i)) continue;
      const p = ponto(i, l * base);
      if (naAgua(p.x, p.z, 8)) continue;
      // A frente (z local +) olha para a pista: no lado esquerdo isso já é o -normal; no direito, gira meia volta.
      const q2 = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        anguloDa(i) + (l < 0 ? Math.PI : 0),
      );
      lugares.push(new THREE.Matrix4().compose(p, q2, new THREE.Vector3(14.5, 2.2, 14)));
      const fundo = ponto(i, l * (base + 7));
      ocupado.push({ x: fundo.x, z: fundo.z, r: 11 });
      if (!NOVO) continue;
      const lugar = lugares[lugares.length - 1]!;
      // A principal tem dois andares, onde o de cima cabe: ele começa sobre a metade do de baixo.
      const dois = principal && base + 28 < ateLado(l, i);
      grupo.push({ k, modulo: { lugar, coberto: !dois, elevado: false, pontas: [] } });
      if (!dois) continue;
      const alto = lugar.clone().setPosition(ponto(i, l * (base + 11)).setY(11));
      lugares.push(alto);
      ocupado.push({ ...ponto(i, l * (base + 18)), r: 11 });
      grupo.push({ k, modulo: { lugar: alto, coberto: true, elevado: true, pontas: [] } });
    }
    // Parede só na ponta do grupo (e onde um andar acaba).
    for (const { k, modulo } of grupo) {
      const tem = (outro: number) =>
        grupo.some((g) => g.k === outro && g.modulo.elevado === modulo.elevado);
      // Do lado esquerdo da pista o x do módulo anda com a corrida; do direito, ao contrário.
      const pontas = [
        ...(tem(k - passoMod) ? [] : [-0.5 * l]),
        ...(tem(k + passoMod) ? [] : [0.5 * l]),
      ];
      novos.push({ ...modulo, pontas });
    }
  };
  arquibancada(0, 1, de2(40), true);
  for (const [, fracao] of dados.curvas) {
    const alvo = Math.round(fracao * A2);
    // O mesmo ápice do 2D (cenario.ts): a fração já é a da curva, só acerta o fundo dela.
    let melhor = alvo;
    for (let passo = 0; passo < 10; passo += 1) {
      const antes = DOIS.vel(melhor - 1),
        depois = DOIS.vel(melhor + 1);
      if (antes >= DOIS.vel(melhor) && depois >= DOIS.vel(melhor)) break;
      melhor += depois < antes ? 1 : -1;
    }
    arquibancada(de2(melhor), foraDa(melhor), de2(16));
  }
  if (NOVO) arquibancadaNova(novos, NOVO.assentos, sorteio);
  const concreto = std({ color: '#8a8d92', roughness: 0.9 });
  const arq = new THREE.InstancedMesh(estrutura, concreto, lugares.length);
  const rampa = new THREE.PlaneGeometry(1, 1)
    .rotateX(-Math.PI / 2 + Math.atan2(5, 1))
    .translate(0, 2.6, -0.45);
  publico.repeat.set(8, 4);
  const pub = new THREE.InstancedMesh(rampa, std({ map: publico, roughness: 0.9 }), lugares.length);
  const teto = new THREE.InstancedMesh(
    mergeGeometries([
      new THREE.BoxGeometry(1.05, 0.06, 0.75).translate(0, 6.6, -0.5),
      new THREE.BoxGeometry(0.02, 6.6, 0.02).translate(-0.5, 3.3, -0.86),
      new THREE.BoxGeometry(0.02, 6.6, 0.02).translate(0.5, 3.3, -0.86),
      new THREE.BoxGeometry(1.0, 5.4, 0.02).translate(0, 2.7, -0.9),
    ])!,
    std({ color: '#d6d8db', roughness: 0.5, metalness: 0.3 }),
    lugares.length,
  );
  lugares.forEach((m, k) => {
    arq.setMatrixAt(k, m);
    pub.setMatrixAt(k, m.clone().multiply(new THREE.Matrix4().makeScale(1, 1.01, 1.1)));
    teto.setMatrixAt(k, m);
  });
  // Do médio para cima o público é de gente em 3D (ambientacao.ts): sai a foto da rampa.
  pub.visible = !QUALIDADE.publico3d;
  for (const x of [arq, pub, teto]) {
    x.castShadow = !leve;
    x.receiveShadow = true;
    x.userData.arquibancada = true;
    // No visual novo quem desenha é arquibancada-nova.ts.
    if (!NOVO) cena.add(x);
  }
}
