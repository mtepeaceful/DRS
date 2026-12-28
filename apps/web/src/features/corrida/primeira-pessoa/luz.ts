// 1ª pessoa: a luz do sol com sombra longe na frente da câmera, os refletores de verdade
// à noite e o reflexo ao vivo (pista e carros, não só o céu).
import * as THREE from 'three';
import { CHAO } from './contexto';
import { cena, renderer } from './cena';
import { ATMOSFERA, LUZ_BASE, NOITE, ceuLuz, luzDir, sol } from './ceu';
import { camera } from './cameras';
import { QUALIDADE } from './qualidade';
import { POSTES_DE_LUZ } from './sinalizacao';
import { AMBIENTE } from './ambiente';

// ---------- sombra: nítida perto e longe na frente da câmera ----------
// Uma luz só, com o quadro da sombra puxado para a frente de onde a câmera olha (o que
// fica atrás não aparece) e preso à grade dos pixels da sombra (a borda não treme).
// O raio cresce com o nível: 22 m no leve, até 140 m no ultra.
const RAIO = QUALIDADE.alcanceDaSombra;
sol.shadow.mapSize.set(QUALIDADE.mapaDaSombra, QUALIDADE.mapaDaSombra);
sol.shadow.camera.left = sol.shadow.camera.bottom = -RAIO;
sol.shadow.camera.right = sol.shadow.camera.top = RAIO;
sol.shadow.camera.far = 300 + RAIO * 2;
// O viés é medido na profundidade da luz: com ela mais funda, o número cai junto.
sol.shadow.bias = (-0.0003 * 300) / sol.shadow.camera.far;
sol.shadow.camera.updateProjectionMatrix();
const LONGE = RAIO > 30;
const eixoDaLuz = new THREE.Matrix4().lookAt(
  new THREE.Vector3(),
  luzDir,
  new THREE.Vector3(0, 1, 0),
);
const eixoInverso = eixoDaLuz.clone().invert();
const texel = (RAIO * 2) / QUALIDADE.mapaDaSombra;
const centro = new THREE.Vector3();
const frente = new THREE.Vector3();

/** O sol: intensidade (túnel), sombra ligada ou não (PC lento) e seguir a câmera. */
export const SOL = {
  base: sol.intensity,
  intensidade(v: number) {
    sol.intensity = v;
  },
  semSombra() {
    sol.castShadow = false;
  },
  seguir(alvo: THREE.Vector3) {
    centro.copy(alvo);
    if (LONGE) {
      // Puxa o quadro da sombra para a frente da câmera (60% do raio).
      camera.getWorldDirection(frente);
      frente.y = 0;
      if (frente.lengthSq() > 1e-6) centro.addScaledVector(frente.normalize(), RAIO * 0.6);
    }
    // Preso à grade: no espaço da luz, arredonda para o tamanho de um pixel da sombra.
    centro.applyMatrix4(eixoInverso);
    centro.x = Math.round(centro.x / texel) * texel;
    centro.y = Math.round(centro.y / texel) * texel;
    centro.applyMatrix4(eixoDaLuz);
    sol.position.copy(centro).addScaledVector(luzDir, 150 + RAIO);
    sol.target.position.copy(centro);
  },
};

// ---------- túnel e olho: a luz do quadro ----------
const EXPOSICAO = renderer.toneMappingExposure;
let tunel = 0;
let olho = 1;
/** Túnel: o céu e os reflexos somem, sobra a luz das lâmpadas. `ganho` é a do modo foto. */
export function animarLuz(dt: number, noTunel: boolean, ganho: number) {
  tunel += ((noTunel ? 1 : 0) - tunel) * Math.min(1, dt * 5);
  ceuLuz.intensity = LUZ_BASE.ceu * ATMOSFERA.ceu * (1 - tunel * 0.75) + tunel * 0.25;
  SOL.intensidade(SOL.base * ATMOSFERA.sol * (1 - tunel));
  cena.environmentIntensity = ATMOSFERA.env * (1 - tunel * 0.8);
  // O olho se acostuma: no túnel a imagem clareia devagar; na saída fica estourada um
  // instante e volta (como numa câmera onboard).
  olho += (1 + tunel * 0.9 - olho) * Math.min(1, dt * (tunel > 0.5 ? 1.2 : 0.9));
  renderer.toneMappingExposure = EXPOSICAO * ATMOSFERA.exposicao * olho * ganho;
}

// ---------- noite: refletores que acendem a pista e os carros de verdade ----------
// Centenas de postes ficam com o brilho pintado no chão; os mais perto da câmera
// ganham uma luz de verdade (o número de luzes não muda: nada recompila).
const luzes: THREE.PointLight[] = [];
if (NOITE && QUALIDADE.luzesDeNoite > 0 && POSTES_DE_LUZ.length) {
  for (let k = 0; k < QUALIDADE.luzesDeNoite; k += 1) {
    const l = new THREE.PointLight('#fff1d2', 0, 75, 2);
    luzes.push(l);
    cena.add(l);
  }
  for (const p of POSTES_DE_LUZ) p.y = CHAO.H(p.x, p.z) + 13.6;
}
/**
 * A luz do box durante a sua parada (as réguas do pórtico). Usa a vaga do poste mais longe: o
 * número de luzes não muda, então nenhum material recompila. `acesa` de 0 a 1.
 */
export const LUZ_DO_BOX = { onde: new THREE.Vector3(), acesa: 0 };
const FORCA_DO_BOX = 90;
let quadrosDasLuzes = 0;
const distancias = new Float64Array(luzes.length);
const maisPerto: THREE.Vector3[] = [];
export function acenderRefletores(perto: THREE.Vector3) {
  if (!luzes.length) return;
  const doBox = luzes[luzes.length - 1];
  if (doBox && LUZ_DO_BOX.acesa > 0) {
    doBox.position.copy(LUZ_DO_BOX.onde);
    doBox.intensity = FORCA_DO_BOX * LUZ_DO_BOX.acesa;
  }
  if (quadrosDasLuzes++ % 8) return;
  // Os mais perto, em ordem: são centenas de postes e no máximo 8 luzes.
  distancias.fill(Infinity);
  for (const p of POSTES_DE_LUZ) {
    const d = p.distanceToSquared(perto);
    let k = luzes.length - 1;
    if (d >= (distancias[k] ?? 0)) continue;
    for (; k > 0 && d < (distancias[k - 1] ?? 0); k -= 1) {
      distancias[k] = distancias[k - 1] ?? Infinity;
      maisPerto[k] = maisPerto[k - 1] ?? p;
    }
    distancias[k] = d;
    maisPerto[k] = p;
  }
  for (let k = 0; k < luzes.length; k += 1) {
    const l = luzes[k];
    const alvo = maisPerto[k];
    if (!l || (l === doBox && LUZ_DO_BOX.acesa > 0)) continue;
    if (!alvo || distancias[k] === Infinity) {
      l.intensity = 0;
      continue;
    }
    l.position.copy(alvo);
    // Some devagar na borda do grupo: a troca de poste não pisca.
    l.intensity = 380 * Math.min(1, (luzes.length - k) / 2);
  }
}

// ---------- reflexo ao vivo: o carro reflete a pista, os muros e os outros carros ----------
const reflexo =
  QUALIDADE.reflexoAoVivo > 0
    ? (() => {
        const tamanho = QUALIDADE.nivel === 'ultra' ? 256 : 128;
        const alvo = new THREE.WebGLCubeRenderTarget(tamanho, { type: THREE.HalfFloatType });
        const cubo = new THREE.CubeCamera(0.5, 1500, alvo);
        const gerador = new THREE.PMREMGenerator(renderer);
        const saida = gerador.fromCubemap(alvo.texture);
        for (const r of [alvo, gerador, saida]) AMBIENTE.guardar(r);
        return { alvo, cubo, gerador, saida, quadro: 0 };
      })()
    : null;
const nuncaNoReflexo: THREE.Object3D[] = [];
/** Coisas que não aparecem no reflexo (o próprio carro em foco, por exemplo). */
export function foraDoReflexo(...o: THREE.Object3D[]) {
  nuncaNoReflexo.push(...o);
}
export function refazerReflexo(foco: THREE.Object3D) {
  if (!reflexo || reflexo.quadro++ % QUALIDADE.reflexoAoVivo) return;
  reflexo.cubo.position.copy(foco.position).setY(foco.position.y + 2.2);
  const visivel = foco.visible;
  foco.visible = false;
  const antes = nuncaNoReflexo.map((o) => o.visible);
  for (const o of nuncaNoReflexo) o.visible = false;
  // A sombra já está pronta para este quadro: o cubo não refaz as cascatas 6 vezes.
  const sombraAuto = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  reflexo.cubo.update(renderer, cena);
  renderer.shadowMap.autoUpdate = sombraAuto;
  foco.visible = visivel;
  nuncaNoReflexo.forEach((o, k) => (o.visible = antes[k] ?? true));
  reflexo.gerador.fromCubemap(reflexo.alvo.texture, reflexo.saida);
  if (cena.environment !== reflexo.saida.texture) cena.environment = reflexo.saida.texture;
}
