// Pit stop em 3D: o carro na parada. Mede as rodas, levanta cada eixo e esconde a roda que
// está fora. A posição e o rumo na pista são do motor da corrida: aqui só se SOMA à altura e à
// inclinação do quadro, e fora da parada a soma é zero.
//
// O pneu: a cor da faixa do carro vem do dado da volta, que só troca depois que ele sai do box.
// Durante a parada cada roda usa a faixa do que está nela: o composto velho até sair, o novo
// depois de encostar no cubo. Só muda a aparência; o dado continua o mesmo.
import * as THREE from 'three';
import { COR_DO_COMPOSTO, type CenaDoPitPop } from '../../ao-vivo/pitPop';
import type { Carro } from '../carros';
import { faixaDoCarro, pintarFaixaDoModelo } from '../efeitos-do-carro';
import type { GingaDoCarro } from './ginga-do-carro';
import { materialDasPecas, Pecas } from './pecas';
import { ALTURA_NO_MACACO, rodaNoCarro } from './tempo';
import { CANTOS, type QuadroDoPit, type RodaNoBox, type TempoDaRoda } from './tipos';

/** O que a parada sabe da aparência de cada roda (fora de RodaNoBox, que é só medida). */
interface Aparencia {
  carro: Carro;
  giro: THREE.Object3D;
  /** O eixo da roda na carroceria e a altura dele no modelo. */
  eixo: THREE.Object3D;
  alturaDoEixo: number;
  /** A faixa pintada nas malhas do pneu: a do carro e a do pneu novo. */
  malhas: { malha: THREE.Mesh; doCarro: THREE.Material; novo: THREE.Material }[];
  faixaNova: THREE.MeshStandardMaterial;
  /** O cubo com o freio, à mostra enquanto não há roda. */
  cubo: THREE.Object3D;
  /** O disco ainda quente da freada. */
  brasa: THREE.MeshBasicMaterial;
  /** As cópias soltas: param no mesmo ângulo da roda do carro. */
  soltas: { copia: THREE.Object3D; velha: THREE.MeshStandardMaterial | null }[];
}
const aparencias = new WeakMap<RodaNoBox, Aparencia>();
/** Os compostos da última cena casada com as rodas. */
const compostos = new WeakMap<readonly RodaNoBox[], CenaDoPitPop>();

/** As malhas de `raiz` com a faixa do carro, trocada por `faixa`. */
function trocarFaixa(raiz: THREE.Object3D, faixa: THREE.MeshStandardMaterial, doCarro: unknown) {
  pintarFaixaDoModelo(raiz, faixa);
  raiz.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material === doCarro) o.material = faixa;
  });
}

/** O que fica no carro sem a roda: tambor de carbono, disco, pinos e a ponta de eixo. */
function cuboDaRoda(r: RodaNoBox, material: THREE.Material) {
  const s = Math.sign(r.z) || 1;
  const p = new Pecas();
  p.tubo([0, 0, -0.17], [0, 0, 0.0], r.raio * 0.5, '#1c1d21', 24, r.raio * 0.47);
  p.tubo([0, 0, 0.0], [0, 0, 0.012], r.raio * 0.4, '#4a4b50', 24);
  p.tubo([0, 0, 0.0], [0, 0, 0.05], r.raio * 0.2, '#8d9097', 16, r.raio * 0.17);
  p.tubo([0, 0, 0.05], [0, 0, 0.13], 0.034, '#c3c6cc', 12, 0.026);
  for (let k = 0; k < 6; k += 1) {
    const a = (k * Math.PI) / 3;
    const x = Math.cos(a) * r.raio * 0.29;
    const y = Math.sin(a) * r.raio * 0.29;
    p.tubo([x, y, 0], [x, y, 0.05], 0.011, '#c3c6cc', 8);
  }
  const cubo = new THREE.Mesh(p.juntar(), material);
  cubo.rotation.y = s > 0 ? 0 : Math.PI;
  cubo.castShadow = cubo.receiveShadow = true;
  cubo.visible = false;
  return cubo;
}

function vestirRodas(carro: Carro, rodas: readonly RodaNoBox[]) {
  const material = materialDasPecas({ roughness: 0.45, metalness: 0.4 });
  const doCarro = faixaDoCarro(carro);
  for (const r of rodas) {
    const giro = carro.rodas[r.noCarro];
    const eixo = giro?.parent;
    if (!giro || !eixo) continue;
    const faixaNova = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45 });
    // Troca numa cópia e guarda o par: o carro só usa o material novo durante a parada.
    const copia = giro.clone(true);
    trocarFaixa(copia, faixaNova, doCarro);
    const novas: THREE.Mesh[] = [];
    copia.traverse((o) => o instanceof THREE.Mesh && novas.push(o));
    const malhas: Aparencia['malhas'] = [];
    let k = 0;
    giro.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const novo = novas[k++]?.material as THREE.Material | undefined;
      const atual = o.material as THREE.Material;
      if (novo && novo !== atual) malhas.push({ malha: o, doCarro: atual, novo });
    });
    const cubo = cuboDaRoda(r, material);
    cubo.position.set(r.x, r.y - carro.altura, r.z);
    carro.raiz.add(cubo);
    // Transparente e somado: frio ele não aparece, e o disco de metal continua embaixo.
    const brasa = new THREE.MeshBasicMaterial({
      color: 0,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    const quente = new THREE.Mesh(
      new THREE.RingGeometry(r.raio * 0.21, r.raio * 0.4, 28).translate(0, 0, 0.014),
      brasa,
    );
    cubo.add(quente);
    aparencias.set(r, {
      carro,
      giro,
      eixo,
      alturaDoEixo: eixo.position.y,
      malhas,
      faixaNova,
      cubo,
      brasa,
      soltas: [],
    });
  }
}

/**
 * Uma cópia da roda do carro para a mão da equipe: origem no meio, face de fora em +z, com a
 * faixa em `tinta`. null = roda que não veio de medirRodas (teste).
 */
export function rodaDeVerdade(
  r: RodaNoBox,
  qual: 'velha' | 'nova',
  tinta: THREE.MeshStandardMaterial,
): THREE.Object3D | null {
  const a = aparencias.get(r);
  if (!a) return null;
  const copia = a.giro.clone(true);
  copia.visible = true;
  copia.position.set(0, 0, 0);
  // O disco de freio, o borrão e o que mais os efeitos penduram ficam no carro.
  const efeitos: THREE.Object3D[] = [];
  copia.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial) efeitos.push(o);
  });
  for (const o of efeitos) o.removeFromParent();
  trocarFaixa(copia, tinta, faixaDoCarro(a.carro));
  a.soltas.push({ copia, velha: qual === 'velha' ? tinta : null });
  // No quadro da roda solta a face de fora é +z; no carro, a da esquerda é -z.
  const raiz = new THREE.Group();
  raiz.rotation.y = r.z > 0 ? 0 : Math.PI;
  raiz.add(copia);
  return raiz;
}

/** As 4 rodas do carro no quadro do box, na ordem de CANTOS. Chamar uma vez: lê a malha. */
export function medirRodas(carro: Carro): RodaNoBox[] {
  carro.raiz.updateMatrixWorld(true);
  const inversa = carro.raiz.matrixWorld.clone().invert();
  const para = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const medidas = carro.rodas.slice(0, 4).map((roda, noCarro) => {
    const p = carro.raiz.worldToLocal(roda.getWorldPosition(new THREE.Vector3()));
    let face = 0;
    roda.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const pontos = (o.geometry as THREE.BufferGeometry).getAttribute('position');
      para.multiplyMatrices(inversa, o.matrixWorld);
      for (let k = 0; k < pontos.count; k += 3)
        face = Math.max(face, Math.abs(v.fromBufferAttribute(pontos, k).applyMatrix4(para).z));
    });
    return {
      x: p.x,
      y: p.y + carro.altura,
      z: p.z,
      raio: carro.raioRoda,
      face: face || Math.abs(p.z) + 0.19,
      noCarro,
      daCena: noCarro,
    };
  });
  const rodas = CANTOS.map((canto) => {
    const frente = canto.startsWith('F');
    const lado = canto.endsWith('D') ? 1 : -1;
    const r = medidas.find((m) => m.x > 0 === frente && (Math.sign(m.z) || 1) === lado);
    if (!r) throw new Error(`O carro não tem a roda ${canto}.`);
    return { canto, ...r };
  });
  vestirRodas(carro, rodas);
  return rodas;
}

/** Casa cada roda do carro com a da cena do minigame (a ordem muda de modelo para modelo). */
export function casarComACena(rodas: readonly RodaNoBox[], cena: CenaDoPitPop) {
  compostos.set(rodas, cena);
  for (const r of rodas)
    for (let j = 0; j < 4; j += 1) {
      const c = cena.roda(j);
      if (c.frente === r.x > 0 && c.lado === Math.sign(r.z)) r.daCena = j;
    }
}

/** O tranco de cada roda no carro suspenso: sai puxando para fora, entra batendo no cubo. */
function tranco(u: number, quando: number) {
  const t = u - quando;
  return t <= 0 || t > 0.6 ? 0 : Math.sin(t * 46) * Math.exp(-t * 9) * (1 - t / 0.6);
}
/** Quanto o carro balança no macaco (rad). */
const BALANCO = { rola: 0.0032, arfa: 0.0012 };

/** Depois de o motor pôr o carro no lugar: a altura e a inclinação do macaco e as rodas. */
export function porNoMacaco(carro: Carro, q: QuadroDoPit, rodas: readonly RodaNoBox[]) {
  const frente = rodas[0]?.x ?? 1.85;
  const tras = rodas[2]?.x ?? -1.65;
  const inclina = (q.frente - q.tras) / (frente - tras);
  let rola = 0;
  let arfa = 0;
  const cena = compostos.get(rodas);
  rodas.forEach((r, i) => {
    const t = q.rodas[i];
    const roda = carro.rodas[r.noCarro];
    if (!t || !roda) return;
    roda.visible = rodaNoCarro(t, q.u);
    const lado = Math.sign(r.z);
    const bate = tranco(q.u, t.assentou) - 0.6 * tranco(q.u, t.solta);
    rola += lado * bate;
    arfa += Math.sign(r.x) * bate;
    vestirRoda(r, q, t, cena);
  });
  // Só no alto do macaco: no chão a soma é zero, e o carro anda como o motor mandou.
  const noAlto = Math.min(q.frente, q.tras) / ALTURA_NO_MACACO;
  carro.raiz.position.y += q.tras - tras * inclina;
  carro.raiz.rotation.z += inclina + arfa * BALANCO.arfa * noAlto;
  carro.raiz.rotation.x += rola * BALANCO.rola * noAlto;
}

function vestirRoda(
  r: RodaNoBox,
  q: QuadroDoPit,
  { solta, assentou }: TempoDaRoda,
  cena: CenaDoPitPop | undefined,
) {
  const a = aparencias.get(r);
  if (!a) return;
  a.cubo.visible = !a.giro.visible;
  // Esfria à vista: vermelho quando a roda sai, quase apagado numa parada longa.
  const calor = Math.exp(-Math.max(0, q.u) / 1.6);
  a.brasa.color.setRGB(1.5 * calor, 0.3 * calor * calor, 0.03 * calor * calor);
  const nova = q.u >= assentou && cena !== undefined;
  if (nova) a.faixaNova.color.set(COR_DO_COMPOSTO[cena.dados.novo]);
  for (const m of a.malhas) m.malha.material = nova ? m.novo : m.doCarro;
  // Com o carro parado as rodas soltas ficam no ângulo da roda do carro: trocar uma pela outra
  // não se vê. Depois que ele sai, elas ficam como estavam.
  if (q.verde) return;
  const faixa = faixaDoCarro(a.carro);
  for (const { copia, velha } of a.soltas) {
    copia.quaternion.copy(a.giro.quaternion);
    // A velha sai com o desgaste que tinha no carro.
    if (velha && faixa && q.u < solta) velha.color.copy(faixa.color);
  }
}

// ---------- a ginga ----------
/** O que a carroceria mexe por cima da pose do motor. Fica fora de `position` e `rotation`. */
const porCima = new WeakMap<THREE.Object3D, THREE.Matrix4>();
/** A matriz do carro passa a ser a pose do motor vezes a ginga. */
function prepararGinga(raiz: THREE.Object3D) {
  const feita = porCima.get(raiz);
  if (feita) return feita;
  const ginga = new THREE.Matrix4();
  porCima.set(raiz, ginga);
  raiz.updateMatrix = function comGinga(this: THREE.Object3D) {
    THREE.Object3D.prototype.updateMatrix.call(this);
    this.matrix.multiply(ginga);
  };
  return ginga;
}
const passo = new THREE.Matrix4();
const giroDaRoda = new THREE.Quaternion();
const NO_EIXO = new THREE.Vector3(0, 0, 1);

/** Depois de porNoMacaco: a carroceria mergulha, agacha e escapa; os pneus ficam no asfalto. */
export function gingarOCarro(
  carro: Carro,
  g: GingaDoCarro,
  q: QuadroDoPit,
  rodas: readonly RodaNoBox[],
) {
  const frente = rodas[0]?.x ?? 1.85;
  prepararGinga(carro.raiz)
    .makeTranslation(frente, g.sobe, 0)
    .multiply(passo.makeRotationY(g.guina))
    .multiply(passo.makeTranslation(-frente, 0, 0))
    .multiply(passo.makeRotationZ(g.arfa))
    .multiply(passo.makeRotationX(g.rola));
  // No macaco a roda pendura na carroceria; no chão ela fica e só a carroceria mexe.
  const noChao = 1 - Math.min(1, Math.max(q.frente, q.tras) / ALTURA_NO_MACACO);
  for (const r of rodas) {
    const a = aparencias.get(r);
    if (!a) continue;
    a.eixo.position.y = a.alturaDoEixo - noChao * (g.sobe + r.x * g.arfa - r.z * g.rola);
    if (r.x > 0) {
      a.eixo.rotation.y += g.esterco;
      // Travada: sempre no mesmo ângulo, enquanto o carro ainda anda.
      if (g.travada && a.giro.userData.redonda)
        a.giro.quaternion.copy(a.giro.userData.base as THREE.Quaternion);
    } else if (g.patinou && a.giro.userData.redonda)
      a.giro.quaternion.multiply(giroDaRoda.setFromAxisAngle(NO_EIXO, -g.patinou));
  }
  if (carro.volante) carro.volante.rotation.x -= g.esterco * 6;
}

/** A equipe foi embora: o carro volta a usar só o que é dele. */
export function soltarDoMacaco(carro: Carro, rodas: readonly RodaNoBox[]) {
  porCima.get(carro.raiz)?.identity();
  for (const r of rodas) {
    const a = aparencias.get(r);
    if (!a) continue;
    a.cubo.visible = false;
    a.eixo.position.y = a.alturaDoEixo;
    for (const m of a.malhas) m.malha.material = m.doCarro;
  }
}
