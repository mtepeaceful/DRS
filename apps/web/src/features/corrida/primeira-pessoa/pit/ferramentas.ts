// Pit stop em 3D: pistolas, macacos e rodas soltas. Só a aparência: quem mexe neles é
// objetos.ts, e as mãos pegam nos pontos de pontos.ts (origem e eixos estão lá).
import * as THREE from 'three';
import type { NivelDaCorrida } from '../nivel-da-corrida';
import { CABO_DO_MACACO } from './pontos';
import type { ObjetoNoBox, RodaNoBox } from './tipos';

export interface Ferramenta {
  raiz: THREE.Object3D;
  /** O que se mexe dentro dela (soquete girando, alavanca). Sem criar nada: roda a cada quadro. */
  animar?: (o: ObjetoNoBox, u: number) => void;
}

export interface FerramentasDoBox {
  pistola: (canto: number) => Ferramenta;
  macaco: (qual: 'frente' | 'tras' | 'reserva') => Ferramenta;
  /** Uma roda solta: origem no meio, eixo em z, face de fora em +z. */
  roda: (r: RodaNoBox, qual: 'velha' | 'nova') => Ferramenta;
  /** As cores dos compostos desta parada. */
  pintar: (velha: string, nova: string) => void;
}

export function criarFerramentas(_nivel: NivelDaCorrida): FerramentasDoBox {
  const preto = new THREE.MeshStandardMaterial({ color: '#1b1c21', roughness: 0.6 });
  const metal = new THREE.MeshStandardMaterial({
    color: '#9a9ca3',
    roughness: 0.35,
    metalness: 0.8,
  });
  const borracha = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.9 });
  const tintas = {
    velha: new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.6 }),
    nova: new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.6 }),
  };
  const soquete = new THREE.CylinderGeometry(0.045, 0.045, 0.12, 10).rotateZ(Math.PI / 2);
  const corpo = new THREE.CapsuleGeometry(0.055, 0.2, 3, 10).rotateZ(Math.PI / 2);
  const punho = new THREE.CylinderGeometry(0.022, 0.025, 0.16, 8);
  const barra = new THREE.BoxGeometry(1.2, 0.05, 0.16);
  const haste = new THREE.CylinderGeometry(0.02, 0.02, 1, 8).translate(0, 0.5, 0);
  const cabo = new THREE.CylinderGeometry(0.018, 0.018, 0.5, 8).rotateX(Math.PI / 2);
  const copo = new THREE.CylinderGeometry(0.07, 0.05, 0.05, 12);
  const peca = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = 0) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    return o;
  };
  return {
    pistola() {
      const raiz = new THREE.Group();
      const ponta = peca(soquete, metal, -0.06, 0);
      raiz.add(ponta, peca(corpo, preto, -0.24, 0), peca(punho, preto, -0.3, -0.1));
      return { raiz, animar: (o, u) => void (ponta.rotation.x = o.acao * u * 60) };
    },
    macaco(qual) {
      const raiz = new THREE.Group();
      const alto = qual === 'tras' ? 0.25 : 0.11;
      const apoio = peca(copo, metal, 0, alto);
      const braco = new THREE.Group();
      braco.position.set(CABO_DO_MACACO.x + 0.1, 0.06, 0);
      const vara = peca(haste, metal, 0, 0);
      const punhos = peca(cabo, preto, 0, 1);
      braco.add(vara, punhos);
      raiz.add(peca(barra, preto, -0.5, 0.05), apoio, braco);
      return {
        raiz,
        animar(o) {
          // O cabo desce até onde as mãos estão (CABO_DO_MACACO) e o copo sobe com o carro.
          const y = CABO_DO_MACACO.alto + (CABO_DO_MACACO.baixo - CABO_DO_MACACO.alto) * o.acao;
          const longe = Math.hypot(0.1, y - 0.06);
          braco.rotation.z = Math.atan2(0.1, y - 0.06);
          vara.scale.y = longe;
          punhos.position.y = longe;
          apoio.position.y = alto + 0.06 * o.acao;
        },
      };
    },
    roda(r, qual) {
      const raiz = new THREE.Group();
      const meia = Math.max(0.12, r.face - Math.abs(r.z));
      const pneu = new THREE.CylinderGeometry(r.raio, r.raio, meia * 2, 28).rotateX(Math.PI / 2);
      const aro = new THREE.CylinderGeometry(r.raio * 0.62, r.raio * 0.62, meia * 2 + 0.01, 20);
      raiz.add(peca(pneu, borracha, 0, 0), peca(aro.rotateX(Math.PI / 2), preto, 0, 0));
      const faixa = new THREE.TorusGeometry(r.raio * 0.78, 0.016, 6, 32);
      raiz.add(peca(faixa, tintas[qual], 0, 0, meia), peca(faixa, tintas[qual], 0, 0, -meia));
      return { raiz };
    },
    pintar(velha, nova) {
      tintas.velha.color.set(velha);
      tintas.nova.color.set(nova);
    },
  };
}
