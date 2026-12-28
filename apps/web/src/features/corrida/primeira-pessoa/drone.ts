import * as THREE from 'three';

/**
 * A câmera de drone: voa baixo em volta do carro (de trás para o lado, para a frente e de
 * volta por cima), segue o carro com atraso de mola e deita na curva, como um drone de corrida.
 */

/** O carro que ela filma. O rumo é o giro em y: + = esquerda. */
export interface CarroFilmado {
  x: number;
  y: number;
  z: number;
  rumo: number;
  kmh: number;
  /** Força de lado (g, + = curva para a esquerda) e na reta (g, freada < 0). */
  gLado: number;
  gReta: number;
}

/** O que limita o voo: devolve o ponto corrigido (muro) e a menor e a maior altura ali. */
export interface EspacoDoDrone {
  livre: (x: number, z: number) => { x: number; z: number; chao: number; teto: number };
  /** Outro carro embaixo da câmera: ela sobe. */
  carroPerto: (x: number, z: number) => boolean;
}

/** Azimute (0 = atrás, giro inteiro = 2π), altura e distância (m, para um F1). */
const VOLTA: readonly (readonly [number, number, number])[] = [
  [0.35, 1.5, 6.4],
  [1.35, 0.9, 5],
  [2.45, 1.05, 6.6],
  [3.5, 2.9, 6.4],
  [4.85, 1, 5.2],
];
/** Segundos de uma vista até a próxima. */
const POR_VISTA = 4.5;
/** Quanto ela deita (rad) por g de curva, e no máximo. */
const DEITA = { porG: 0.085, max: 0.34 };
const FOV = 60;

const molhar = (k: number) => k * k * (3 - 2 * k);
/** Onde o drone quer estar `t` segundos depois de decolar. */
export function vistaDoDrone(t: number) {
  const n = VOLTA.length;
  const passo = Math.max(0, t) / POR_VISTA;
  const i = Math.floor(passo);
  const [a0, h0, d0] = VOLTA[i % n] ?? [0, 1.5, 6];
  const [a1, h1, d1] = VOLTA[(i + 1) % n] ?? [0, 1.5, 6];
  const k = molhar(passo - i);
  const giro = (v: number) => Math.floor(v / n) * 2 * Math.PI;
  const de = a0 + giro(i);
  return {
    azimute: de + (a1 + giro(i + 1) - de) * k,
    altura: h0 + (h1 - h0) * k,
    distancia: d0 + (d1 - d0) * k,
  };
}

export function criarDrone(escala = 1) {
  const PARA_CIMA = new THREE.Vector3(0, 1, 0);
  const frente = new THREE.Vector3();
  const lado = new THREE.Vector3();
  const vista = {
    posicao: new THREE.Vector3(),
    olha: new THREE.Vector3(),
    cima: new THREE.Vector3(0, 1, 0),
    fov: FOV,
  };
  let t = 0;
  let novo = true;
  let rumo = 0;
  let giro = 0;
  let y = 0;
  let deita = 0;
  let atraso = 0;
  let sobe = 0;
  const muro = { x: 0, z: 0 };
  return {
    /** Decola de novo (trocou de carro, de câmera ou de trecho). `em`: em que ponto da volta. */
    decolar(em = 0) {
      novo = true;
      t = em * POR_VISTA;
    },
    voar(carro: CarroFilmado, espaco: EspacoDoDrone, dt: number, calmo = false) {
      let alvo = carro.rumo;
      if (novo) {
        rumo = alvo;
        giro = 0;
        y = carro.y;
        deita = atraso = sobe = muro.x = muro.z = 0;
      }
      while (alvo - rumo > Math.PI) alvo -= 2 * Math.PI;
      while (alvo - rumo < -Math.PI) alvo += 2 * Math.PI;
      const h = Math.min(dt, 0.05);
      const w = 7;
      giro += (w * w * (alvo - rumo) - 2 * w * giro) * h;
      rumo += giro * h;
      y += (carro.y - y) * Math.min(1, h * 9);
      // Movimento reduzido: fica atrás do carro, sem dar a volta nem deitar.
      if (!calmo) t += dt;
      const { azimute, altura, distancia } = vistaDoDrone(t);
      const deitaAlvo = calmo
        ? 0
        : Math.max(-DEITA.max, Math.min(DEITA.max, carro.gLado * DEITA.porG));
      deita += (deitaAlvo - deita) * Math.min(1, h * 3);
      // Acelerou forte, o drone fica para trás; freou, ele chega.
      const atrasoAlvo = calmo ? 0 : Math.max(-1.1, Math.min(0.7, -carro.gReta * 0.28));
      atraso += (atrasoAlvo - atraso) * Math.min(1, h * 2.5);

      frente.set(Math.cos(rumo), 0, -Math.sin(rumo));
      lado.set(-frente.z, 0, frente.x);
      const d = distancia * escala;
      const p = vista.posicao
        .set(carro.x, y, carro.z)
        .addScaledVector(frente, -d * Math.cos(azimute) + atraso)
        .addScaledVector(lado, d * Math.sin(azimute));
      const cabe = espaco.livre(p.x, p.z);
      const k = novo ? 1 : Math.min(1, h * 12);
      muro.x += (cabe.x - p.x - muro.x) * k;
      muro.z += (cabe.z - p.z - muro.z) * k;
      p.x += muro.x;
      p.z += muro.z;
      sobe += ((espaco.carroPerto(p.x, p.z) ? 1.9 : 0) - sobe) * (novo ? 1 : Math.min(1, h * 5));
      p.y = Math.min(cabe.teto, Math.max(cabe.chao + 0.45, y + altura * Math.sqrt(escala) + sobe));
      vista.olha.set(carro.x, y + 0.45 * escala, carro.z).addScaledVector(frente, 0.5 * escala);
      vista.cima.copy(PARA_CIMA).applyAxisAngle(frente, -deita);
      novo = false;
      return vista;
    },
  };
}
