// Pit stop em 3D: pistolas, macacos e rodas soltas. Só a aparência: quem mexe neles é
// objetos.ts, e as mãos pegam nos pontos de pontos.ts (origem e eixos estão lá).
import * as THREE from 'three';
import type { NivelDaCorrida } from '../nivel-da-corrida';
import { rodaDeVerdade } from './carro-no-box';
import { criarMangueira } from './mangueira';
import { materialDasPecas, Pecas } from './pecas';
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

const PRETO = '#17181c';
const GRAFITE = '#33353c';
const METAL = '#a9acb3';

/** O corpo da pistola, sem o soquete: ponta em x = 0, punho em NA_PISTOLA[0]. */
function corpoDaPistola(cor: string) {
  const p = new Pecas();
  p.tubo([-0.1, 0, 0], [-0.15, 0, 0], 0.034, METAL, 12, 0.05);
  p.tubo([-0.15, 0, 0], [-0.29, 0, 0], 0.058, cor, 14);
  // Anéis do motor, a tampa de trás e o botão que inverte o giro.
  for (const x of [-0.165, -0.275]) p.tubo([x, 0, 0], [x - 0.012, 0, 0], 0.062, PRETO, 14);
  p.tubo([-0.29, 0, 0], [-0.35, 0, 0], 0.054, GRAFITE, 14, 0.036);
  p.tubo([-0.35, 0, 0], [-0.362, 0, 0], 0.018, METAL, 8);
  // Punho com o gatilho, e a alça de cima onde vai a outra mão.
  p.caixa([0.046, 0.15, 0.036], [-0.305, -0.108, 0], PRETO, -0.16);
  p.caixa([0.018, 0.04, 0.016], [-0.268, -0.075, 0], METAL, -0.16);
  p.caixa([0.06, 0.02, 0.044], [-0.316, -0.19, 0], GRAFITE, -0.16);
  p.caixa([0.09, 0.012, 0.03], [-0.21, 0.063, 0], PRETO);
  return p.juntar();
}

/** O soquete: os dentes deixam ver que ele gira. */
function soqueteDaPistola() {
  const p = new Pecas();
  p.tubo([0, 0, 0], [-0.075, 0, 0], 0.05, METAL, 14);
  p.tubo([-0.075, 0, 0], [-0.1, 0, 0], 0.05, GRAFITE, 14, 0.036);
  for (let k = 0; k < 4; k += 1) {
    const a = (k * Math.PI) / 2;
    p.caixa([0.05, 0.02, 0.02], [-0.032, Math.cos(a) * 0.05, Math.sin(a) * 0.05], PRETO);
  }
  return p.juntar();
}

/** O carrinho do macaco: trilhos, rodinhas e o eixo do cabo. Copo na origem, cabo para -x. */
function baseDoMacaco(cor: string) {
  const p = new Pecas();
  const fim = CABO_DO_MACACO.x + 0.06;
  for (const l of [1, -1]) {
    p.tubo([-0.16, 0.075, l * 0.13], [-0.62, 0.075, l * 0.13], 0.022, cor);
    p.tubo([-0.62, 0.075, l * 0.13], [fim, 0.075, l * 0.05], 0.022, cor);
    // Rodinhas de verdade: borracha, cubo claro.
    p.tubo([-0.34, 0.075, l * 0.155], [-0.34, 0.075, l * 0.2], 0.075, PRETO, 16);
    p.tubo([-0.34, 0.075, l * 0.15], [-0.34, 0.075, l * 0.206], 0.03, METAL, 10);
  }
  for (const x of [-0.16, -0.62]) p.tubo([x, 0.075, -0.13], [x, 0.075, 0.13], 0.018, GRAFITE);
  p.tubo([-0.34, 0.075, -0.16], [-0.34, 0.075, 0.16], 0.014, METAL);
  p.caixa([0.14, 0.07, 0.13], [CABO_DO_MACACO.x + 0.1, 0.075, 0], GRAFITE);
  return p.juntar();
}

export function criarFerramentas(nivel: NivelDaCorrida, cor = '#c22026'): FerramentasDoBox {
  const material = materialDasPecas({ roughness: 0.4, metalness: 0.35 });
  const borracha = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.75 });
  const tintas = {
    velha: new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.6 }),
    nova: new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.55 }),
  };
  const malha = (g: THREE.BufferGeometry) => {
    const o = new THREE.Mesh(g, material);
    o.castShadow = true;
    return o;
  };
  const corpo = corpoDaPistola(cor);
  const soquete = soqueteDaPistola();
  const base = baseDoMacaco(cor);
  const copo = new Pecas()
    .tubo([0, -0.03, 0], [0, 0.01, 0], 0.05, METAL, 14, 0.075)
    .tubo([0, 0.01, 0], [0, 0.022, 0], 0.075, PRETO, 14)
    .juntar();
  // O garfo que sobe com o copo: 1 m de comprido, esticado até ele.
  const garfo = new Pecas()
    .caixa([1, 0.034, 0.05], [0.5, 0, 0.06], GRAFITE)
    .caixa([1, 0.034, 0.05], [0.5, 0, -0.06], GRAFITE)
    .juntar();
  const vara = new Pecas().tubo([0, 0, 0], [0, 1, 0], 0.02, METAL, 10).juntar();
  const punhos = new Pecas()
    .tubo([0, 0, -0.29], [0, 0, 0.29], 0.017, METAL, 8)
    .tubo([0, 0, 0.12], [0, 0, 0.29], 0.024, PRETO, 10)
    .tubo([0, 0, -0.29], [0, 0, -0.12], 0.024, PRETO, 10)
    .juntar();
  let corDaVelha = '';
  /** Onde o garfo prende no carrinho. */
  const PRESO = { x: -0.5, y: 0.085 };

  return {
    pistola(canto) {
      const raiz = new THREE.Group();
      const ponta = malha(soquete);
      raiz.add(ponta, malha(corpo));
      const mangueira = nivel === 'leve' ? null : criarMangueira(canto, borracha);
      if (mangueira) raiz.add(mangueira.malha);
      return {
        raiz,
        animar(o, u) {
          ponta.rotation.x = o.acao * u * 60;
          mangueira?.animar(o);
        },
      };
    },
    macaco(qual) {
      const raiz = new THREE.Group();
      const alto = qual === 'tras' ? 0.25 : 0.11;
      const apoio = malha(copo);
      const braco = new THREE.Group();
      braco.position.set(CABO_DO_MACACO.x + 0.1, 0.06, 0);
      const haste = malha(vara);
      const cabo = malha(punhos);
      braco.add(haste, cabo);
      const levanta = malha(garfo);
      levanta.position.set(PRESO.x, PRESO.y, 0);
      raiz.add(malha(base), levanta, apoio, braco);
      return {
        raiz,
        animar(o) {
          // O cabo desce até onde as mãos estão (CABO_DO_MACACO) e o copo sobe com o carro.
          const y = CABO_DO_MACACO.alto + (CABO_DO_MACACO.baixo - CABO_DO_MACACO.alto) * o.acao;
          const longe = Math.hypot(0.1, y - 0.06);
          braco.rotation.z = Math.atan2(0.1, y - 0.06);
          haste.scale.y = longe;
          cabo.position.y = longe;
          apoio.position.y = alto + 0.06 * o.acao;
          const sobe = apoio.position.y - 0.03 - PRESO.y;
          levanta.rotation.z = Math.atan2(sobe, -PRESO.x);
          levanta.scale.x = Math.hypot(sobe, PRESO.x);
        },
      };
    },
    roda(r, qual) {
      const raiz = new THREE.Group();
      // A roda que sai é a do carro; a que entra, igual a ela com a faixa do composto novo.
      const verdadeira = rodaDeVerdade(r, qual, tintas[qual]);
      if (verdadeira) {
        raiz.add(verdadeira);
        return { raiz };
      }
      const meia = Math.max(0.12, r.face - Math.abs(r.z));
      const pneu = new THREE.CylinderGeometry(r.raio, r.raio, meia * 2, 28).rotateX(Math.PI / 2);
      const aro = new THREE.CylinderGeometry(r.raio * 0.62, r.raio * 0.62, meia * 2 + 0.01, 20);
      const faixa = new THREE.TorusGeometry(r.raio * 0.78, 0.016, 6, 32);
      const partes: [THREE.BufferGeometry, THREE.Material, number][] = [
        [pneu, borracha, 0],
        [aro.rotateX(Math.PI / 2), borracha, 0],
        [faixa, tintas[qual], meia],
        [faixa, tintas[qual], -meia],
      ];
      for (const [g, m, z] of partes) {
        const o = new THREE.Mesh(g, m);
        o.position.z = z;
        o.castShadow = true;
        raiz.add(o);
      }
      return { raiz };
    },
    pintar(velha, nova) {
      // Só na troca de composto: o desgaste da velha vem do carro (carro-no-box.ts).
      if (velha !== corDaVelha) tintas.velha.color.set((corDaVelha = velha));
      tintas.nova.color.set(nova);
    },
  };
}
