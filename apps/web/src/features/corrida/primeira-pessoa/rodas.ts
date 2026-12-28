// 1ª pessoa: a roda do carro. Quem faz o quê, de fora para dentro:
//   pivô  = o lugar do cubo e o esterço (só rotation.y)
//   giro  = o rolamento, em volta do eixo da própria roda (só por quaternion)
//   malha = pneu, aro e disco
// Os dutos de freio, que nos modelos vêm no mesmo nó da roda, ficam presos no pivô:
// esterçam com ela, mas não rolam.
import * as THREE from 'three';
import { padraoDo } from '../../garagem/papeis';

/** O material do pneu nos modelos. */
export const PNEU = /sidewall|tire|tyre|tread/i;
const SETORES = 32;
const VOLTAS_DO_AJUSTE = 12;
const Z = new THREE.Vector3(0, 0, 1);

export interface Eixo {
  /** Um ponto do eixo, no meio do modelo da roda (z = 0). */
  centro: THREE.Vector3;
  /** Para onde o eixo aponta: inclinado do lado do carro pela cambagem. */
  direcao: THREE.Vector3;
}
interface Medida extends Eixo {
  raio: number;
  /** O ponto mais baixo do pneu, a partir do pivô (m). */
  baixo: number;
  /** Do centro até as duas faces do pneu, no eixo (m). */
  faces: readonly [number, number];
  /** O que rola e o que fica parado de cada malha, na ordem de `traverse`. */
  partes: readonly { rola: THREE.BufferGeometry | null; parada: THREE.BufferGeometry | null }[];
}
interface Malha {
  pontos: THREE.Vector3[];
  /** Os vértices de cada triângulo. */
  faces: ArrayLike<number>;
}

function lerMalha(o: THREE.Mesh, para: THREE.Matrix4): Malha {
  const g = o.geometry as THREE.BufferGeometry;
  const p = g.getAttribute('position');
  const pontos = Array.from({ length: p.count }, (_, i) =>
    new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(para),
  );
  return { pontos, faces: g.index?.array ?? pontos.map((_, i) => i) };
}

/** Pontos espalhados pelos triângulos: a malha leve tem poucos vértices, e irregulares. */
function amostrar({ pontos, faces }: Malha, triangulos?: readonly number[]) {
  const saida: THREE.Vector3[] = [];
  const quantos = triangulos?.length ?? faces.length / 3;
  for (let k = 0; k < quantos; k += 1) {
    const t = (triangulos?.[k] ?? k) * 3;
    const a = pontos[faces[t] ?? 0];
    const b = pontos[faces[t + 1] ?? 0];
    const c = pontos[faces[t + 2] ?? 0];
    if (!a || !b || !c) continue;
    saida.push(a, b, c);
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ] as const)
      saida.push(new THREE.Vector3().lerpVectors(u, v, 0.5));
  }
  return saida;
}

const setorDe = (x: number, y: number) =>
  Math.floor((Math.atan2(y, x) / (Math.PI * 2) + 1) * SETORES) % SETORES;

/** Quanto a medida pende para um lado, por setor da volta (cosseno e seno). Zero = redondo. */
function pender(porSetor: readonly number[]) {
  let x = 0;
  let y = 0;
  porSetor.forEach((valor, i) => {
    const t = ((i + 0.5) / SETORES) * Math.PI * 2;
    x += (valor * Math.cos(t) * 2) / SETORES;
    y += (valor * Math.sin(t) * 2) / SETORES;
  });
  return { x, y };
}
const media = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;

/**
 * O eixo de verdade do pneu. Olhando de frente, em cada setor da volta, a borda mais longe
 * diz se o centro está fora do lugar, e as duas faces dizem se o disco está inclinado.
 * Corrige os dois e olha de novo, até o pneu ficar redondo e reto em volta do eixo.
 */
export function eixoDoPneu(pontos: readonly THREE.Vector3[]): Eixo {
  const centro = new THREE.Box3()
    .setFromPoints(pontos as THREE.Vector3[])
    .getCenter(new THREE.Vector3());
  const direcao = Z.clone();
  const deitar = new THREE.Quaternion();
  const p = new THREE.Vector3();
  for (let volta = 0; volta < VOLTAS_DO_AJUSTE; volta += 1) {
    deitar.setFromUnitVectors(direcao, Z);
    const borda = new Array<number>(SETORES).fill(0);
    const fora = new Array<number>(SETORES).fill(-Infinity);
    const dentro = new Array<number>(SETORES).fill(Infinity);
    const raioFora = new Array<number>(SETORES).fill(0);
    const raioDentro = new Array<number>(SETORES).fill(0);
    for (const ponto of pontos) {
      p.copy(ponto).sub(centro).applyQuaternion(deitar);
      const r = Math.hypot(p.x, p.y);
      const k = setorDe(p.x, p.y);
      borda[k] = Math.max(borda[k] ?? 0, r);
      if (p.z > (fora[k] ?? 0)) {
        fora[k] = p.z;
        raioFora[k] = r;
      }
      if (p.z < (dentro[k] ?? 0)) {
        dentro[k] = p.z;
        raioDentro[k] = r;
      }
    }
    // Setor vazio: não é um pneu inteiro. Melhor o eixo do modelo que um inventado.
    if (borda.some((r) => r === 0)) return { centro: new THREE.Vector3(), direcao: Z.clone() };
    const fuga = pender(borda);
    const a = pender(fora);
    const b = pender(dentro);
    const raio = (media(raioFora) + media(raioDentro)) / 2;
    const levantar = deitar.clone().invert();
    p.set(fuga.x, fuga.y, (media(fora) + media(dentro)) / 2);
    centro.add(p.applyQuaternion(levantar));
    direcao
      .set(-(a.x + b.x) / 2 / raio, -(a.y + b.y) / 2 / raio, 1)
      .normalize()
      .applyQuaternion(levantar);
  }
  // O mesmo eixo, no ponto dele que fica no meio do modelo.
  centro.addScaledVector(direcao, -centro.z / direcao.z);
  return { centro, direcao };
}

/** Separa os triângulos em pedaços soltos (vértices no mesmo lugar contam como um só). */
function pedacos({ pontos, faces }: Malha) {
  const pai: number[] = [];
  const raizDe = (i: number): number => {
    let r = i;
    while ((pai[r] ?? r) !== r) r = pai[r] ?? r;
    pai[i] = r;
    return r;
  };
  const lugares = new Map<string, number>();
  const id = pontos.map((v) => {
    const chave = `${Math.round(v.x * 2000)},${Math.round(v.y * 2000)},${Math.round(v.z * 2000)}`;
    let n = lugares.get(chave);
    if (n === undefined) {
      n = pai.length;
      pai.push(n);
      lugares.set(chave, n);
    }
    return n;
  });
  const de = (i: number) => raizDe(id[faces[i] ?? 0] ?? 0);
  for (let i = 0; i < faces.length; i += 3) {
    pai[de(i + 1)] = de(i);
    pai[de(i + 2)] = de(i);
  }
  const grupos = new Map<number, number[]>();
  for (let i = 0; i < faces.length; i += 3) {
    const r = de(i);
    const g = grupos.get(r);
    if (g) g.push(i / 3);
    else grupos.set(r, [i / 3]);
  }
  return [...grupos.values()];
}

/**
 * Um pedaço que não rola: não dá a volta no eixo e fica para dentro do carro (dutos e
 * parafusos do freio) ou passa do raio do pneu.
 */
function ficaParado(
  pontos: readonly THREE.Vector3[],
  { centro, direcao }: Eixo,
  raio: number,
  lado: number,
) {
  const deitar = new THREE.Quaternion().setFromUnitVectors(direcao, Z);
  const borda = new Array<number>(SETORES / 2).fill(0);
  const p = new THREE.Vector3();
  let z = 0;
  for (const ponto of pontos) {
    p.copy(ponto).sub(centro).applyQuaternion(deitar);
    const k = setorDe(p.x, p.y) >> 1;
    borda[k] = Math.max(borda[k] ?? 0, Math.hypot(p.x, p.y));
    z += p.z / pontos.length;
  }
  const maior = Math.max(...borda);
  if (Math.min(...borda) > maior * 0.6) return false;
  // A folga acompanha o tamanho da roda: 10 cm num F1, menos num kart.
  return z * lado < -0.1 * Math.min(1, raio / 0.33) || maior > raio * 1.03;
}

/** A mesma malha só com alguns triângulos (os vértices são os mesmos, sem cópia). */
function recorte(g: THREE.BufferGeometry, faces: ArrayLike<number>, triangulos: readonly number[]) {
  const nova = new THREE.BufferGeometry();
  for (const [nome, atributo] of Object.entries(g.attributes)) nova.setAttribute(nome, atributo);
  nova.setIndex(triangulos.flatMap((t) => [0, 1, 2].map((k) => faces[t * 3 + k] ?? 0)));
  return nova;
}

/**
 * Uma medida por roda de cada modelo: os carros do mesmo modelo dividem as malhas. No kart o
 * pneu é o mesmo e o miolo muda com o kit, então quem decide são todas as malhas da roda.
 */
const medidas = new WeakMap<THREE.BufferGeometry, Map<string, Medida>>();

function medir(pivo: THREE.Object3D, malhas: readonly THREE.Mesh[], lado: number): Medida {
  const inversa = pivo.matrixWorld.clone().invert();
  const lidas = malhas.map((o) =>
    lerMalha(o, new THREE.Matrix4().multiplyMatrices(inversa, o.matrixWorld)),
  );
  const ehPneu = malhas.map((o) =>
    (Array.isArray(o.material) ? o.material : [o.material]).some(
      (m) => PNEU.test(m.name) || padraoDo(m) === 'MAT_TIRE',
    ),
  );
  const achou = ehPneu.includes(true);
  const pneu = lidas.flatMap((m, i) => (ehPneu[i] || !achou ? amostrar(m) : []));
  const eixo = eixoDoPneu(pneu);
  const deitar = new THREE.Quaternion().setFromUnitVectors(eixo.direcao, Z);
  let raio = 0;
  let baixo = Infinity;
  let de = Infinity;
  let ate = -Infinity;
  for (const ponto of pneu) {
    const p = ponto.clone().sub(eixo.centro).applyQuaternion(deitar);
    raio = Math.max(raio, Math.hypot(p.x, p.y));
    baixo = Math.min(baixo, ponto.y);
    de = Math.min(de, p.z);
    ate = Math.max(ate, p.z);
  }
  const partes = lidas.map((m, i) => {
    const g = malhas[i]?.geometry as THREE.BufferGeometry;
    if (ehPneu[i]) return { rola: g, parada: null };
    const soltos = pedacos(m).map((t) => ({
      t,
      parado: ficaParado(amostrar(m, t), eixo, raio, lado),
    }));
    const rolam = soltos.filter((x) => !x.parado).flatMap((x) => x.t);
    const parados = soltos.filter((x) => x.parado).flatMap((x) => x.t);
    if (parados.length === 0) return { rola: g, parada: null };
    if (rolam.length === 0) return { rola: null, parada: g };
    return { rola: recorte(g, m.faces, rolam), parada: recorte(g, m.faces, parados) };
  });
  return { ...eixo, raio, baixo, faces: [de, ate], partes };
}

export interface RodaMontada {
  pivo: THREE.Group;
  giro: THREE.Group;
  /** Raio do pneu e o ponto mais baixo dele, no carro (m). */
  raio: number;
  baixo: number;
}

/** Tira a roda do nó do modelo e monta pivô → giro → malha, com o que não rola no pivô. */
export function montarRoda(raiz: THREE.Object3D, peca: THREE.Object3D): RodaMontada {
  const pivo = new THREE.Group();
  pivo.position.set(...(peca.userData.eixo as [number, number, number]));
  raiz.add(pivo);
  raiz.updateMatrixWorld(true);
  const malhas: THREE.Mesh[] = [];
  peca.traverse((o) => {
    if (o instanceof THREE.Mesh) malhas.push(o);
  });
  const primeira = malhas[0]?.geometry as THREE.BufferGeometry | undefined;
  const daRoda = (primeira && medidas.get(primeira)) ?? new Map<string, Medida>();
  const chave = malhas.map(({ geometry }) => geometry.uuid).join();
  const medida = daRoda.get(chave) ?? medir(pivo, malhas, Math.sign(pivo.position.z) || 1);
  daRoda.set(chave, medida);
  if (primeira) medidas.set(primeira, daRoda);

  pivo.position.add(medida.centro);
  const giro = new THREE.Group();
  giro.quaternion.setFromUnitVectors(Z, medida.direcao);
  giro.userData.base = giro.quaternion.clone();
  giro.userData.faces = medida.faces;
  pivo.add(giro);
  pivo.updateMatrixWorld(true);
  malhas.forEach((malha, i) => {
    const parte = medida.partes[i];
    if (!parte?.parada) return;
    const parada = parte.rola ? malha.clone(false) : malha;
    parada.geometry = parte.parada;
    if (parte.rola) {
      malha.geometry = parte.rola;
      malha.parent?.add(parada);
      parada.updateMatrixWorld(true);
    }
    pivo.attach(parada);
  });
  giro.attach(peca);

  return {
    pivo,
    giro,
    raio: medida.raio,
    baixo: (peca.userData.eixo as [number, number, number])[1] + medida.baixo,
  };
}

const passo = new THREE.Quaternion();
/**
 * Põe a roda no ângulo de rolamento `angulo` (rad). Sempre a partir da base, nunca somando
 * ao quadro anterior: o eixo não entorta com o tempo.
 */
export function rolar(giro: THREE.Object3D, angulo: number) {
  giro.quaternion
    .copy(giro.userData.base as THREE.Quaternion)
    .multiply(passo.setFromAxisAngle(Z, angulo));
}
