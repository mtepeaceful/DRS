// 1ª pessoa: o volante e o piloto que o segura. O motor diz o que o carro está fazendo; aqui sai
// só o que se vê: quanto o volante gira, as mãos com ele, a borboleta e a cabeça.
import type { Categoria } from '@drs/contracts';
import * as THREE from 'three';
import { type Bracos, criarBracos, GIRO_MAXIMO } from '../../garagem/piloto/bracos';
import type { Volante } from '../../garagem/piloto/volante';

/** Quantas vezes o volante gira mais que a roda da frente. */
const RELACAO: Partial<Record<Categoria, number>> = { KART: 3.2 };
const RELACAO_DO_CARRO = 8.5;
/** Daqui para longe o cockpit tem poucos pixels: os braços nem são desenhados (m). */
const LONGE = 55;
/** Quanto dura o puxão na borboleta (s). */
const PUXAO = 0.16;

export interface MaosDoPiloto {
  bracos: Bracos;
  cabeca: THREE.Object3D | undefined;
  /** Cada piloto corrige no seu tempo (rad). */
  fase: number;
  relogio: number;
  marcha: number | undefined;
  /** Quanto falta do puxão em cada borboleta (s): a esquerda reduz, a direita sobe. */
  puxao: [number, number];
}
interface CarroComVolante {
  raiz: THREE.Object3D;
  volante?: THREE.Object3D | undefined;
  maos?: MaosDoPiloto | undefined;
  esterco: number;
  contra?: number;
}
export interface Embalo {
  dt: number;
  kmh: number;
  /** Força de lado (g), positiva na curva para a esquerda. */
  gLat: number;
  /** Força para a frente (g): freada < 0. */
  gLong: number;
  /** O quanto a zebra ou a grama sacode o carro. */
  zebra: number;
  /** Quem pediu menos movimento vê só o volante acompanhar a curva. */
  calmo: boolean;
}

const { clamp } = THREE.MathUtils;
let pilotos = 0;

/** Troca os braços parados do piloto pelos que seguram o volante. */
export function porAsMaos(
  raiz: THREE.Object3D,
  piloto: THREE.Object3D,
  volante: Volante,
  detalhe: 'leve' | 'completo',
): MaosDoPiloto | null {
  const { macacao, luva } = piloto.userData as {
    macacao?: THREE.Material;
    luva?: THREE.Material;
  };
  const [esquerdo, direito] = ['ombroE', 'ombroD'].map((nome) => piloto.getObjectByName(nome));
  if (!macacao || !luva || !esquerdo || !direito) return null;
  piloto.getObjectByName('bracos')?.removeFromParent();
  raiz.updateMatrixWorld(true);
  const ombro = (no: THREE.Object3D) => raiz.worldToLocal(no.getWorldPosition(new THREE.Vector3()));
  const bracos = criarBracos({
    volante,
    ombros: [ombro(esquerdo), ombro(direito)],
    macacao,
    luva,
    detalhe,
  });
  raiz.add(bracos.malha);
  pilotos += 1;
  return {
    bracos,
    cabeca: piloto.getObjectByName('cabeca'),
    fase: pilotos * 2.4,
    relogio: 0,
    marcha: undefined,
    puxao: [0, 0],
  };
}

/** Quanto as rodas da frente viram contra a traseira que escapou `giro` radianos. */
export const contraEsterco = (giro: number) =>
  -0.3 * Math.sin(clamp(giro * 1.6, -Math.PI, Math.PI));

/**
 * O ângulo do volante (rad, positivo = para a esquerda) para um esterço da roda. Perto do fim
 * ele endurece aos poucos, sem batente seco e sem passar de onde as mãos alcançam.
 */
export function anguloDoVolante(esterco: number, categoria: Categoria = 'F1') {
  const angulo = esterco * (RELACAO[categoria] ?? RELACAO_DO_CARRO);
  return GIRO_MAXIMO * Math.tanh(angulo / GIRO_MAXIMO);
}

/** As correções pequenas e sem parar de quem está no limite do pneu: mais na curva que na reta. */
export function correcao(relogio: number, { kmh, gLat, zebra }: Embalo) {
  const andando = Math.min(1, kmh / 90);
  const forca = 0.006 + 0.03 * Math.min(1, Math.abs(gLat) / 3.5);
  const mao = 0.62 * Math.sin(relogio * 6.1) + 0.38 * Math.sin(relogio * 14.3 + 1.7);
  const tranco = 0.035 * Math.min(1, Math.abs(zebra)) * Math.sin(relogio * 47);
  return andando * (forca * mao + tranco);
}

export function girarVolante(c: CarroComVolante, embalo: Embalo) {
  const { maos, volante } = c;
  if (!volante) return;
  let angulo = anguloDoVolante(
    c.esterco + (c.contra ?? 0),
    volante.userData.categoria as Categoria | undefined,
  );
  if (maos) {
    maos.relogio += Math.min(embalo.dt, 0.05);
    if (!embalo.calmo) angulo += correcao(maos.relogio + maos.fase, embalo);
    if (maos.cabeca) olhar(maos.cabeca, c.esterco, embalo);
  }
  volante.rotation.x = -clamp(angulo, -GIRO_MAXIMO, GIRO_MAXIMO);
}

/** O capacete deita e olha para dentro da curva e cai para a frente na freada, como a câmera dele. */
function olhar(cabeca: THREE.Object3D, esterco: number, { dt, gLat, gLong, calmo }: Embalo) {
  const k = Math.min(1, dt * 5);
  const ir = (agora: number, alvo: number) => agora + ((calmo ? 0 : alvo) - agora) * k;
  const { rotation } = cabeca;
  rotation.order = 'YZX';
  rotation.y = ir(rotation.y, clamp(esterco * 1.1, -0.3, 0.3));
  rotation.x = ir(rotation.x, clamp(gLat * -0.035, -0.14, 0.14));
  rotation.z = ir(rotation.z, clamp(gLong * 0.02, -0.09, 0.05));
}

/** Depois que tudo mexeu no volante: as mãos vão para onde ele ficou. */
export function moverMaos(c: CarroComVolante, camera: THREE.Vector3, dt: number, marcha?: number) {
  const { maos, volante } = c;
  if (!maos || !volante) return;
  const { bracos, puxao } = maos;
  if (marcha !== undefined && maos.marcha !== undefined && marcha !== maos.marcha)
    puxao[marcha > maos.marcha ? 1 : 0] = PUXAO;
  maos.marcha = marcha;
  puxao[0] = Math.max(0, puxao[0] - dt);
  puxao[1] = Math.max(0, puxao[1] - dt);
  const { malha } = bracos;
  malha.visible = c.raiz.visible && c.raiz.position.distanceToSquared(camera) < LONGE * LONGE;
  if (!malha.visible) return;
  bracos.mover([Math.sin((puxao[0] / PUXAO) * Math.PI), Math.sin((puxao[1] / PUXAO) * Math.PI)]);
}
