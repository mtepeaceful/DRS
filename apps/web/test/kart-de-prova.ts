import * as THREE from 'three';
import type { Importacao } from '../src/features/garagem/veiculos-do-site';

/**
 * Um kart feito em código do jeito que um arquivo do Sketchfab costuma chegar:
 * em centímetros, com a frente para +z, fora do chão, nomes quaisquer, L e R
 * trocados e o pivô das rodas longe do eixo. Só existe nos testes.
 */
export function kartDeProva() {
  const cena = new THREE.Group();
  cena.name = 'Sketchfab_model';
  const material = (name: string, color: string) => {
    const novo = new THREE.MeshStandardMaterial({ color });
    novo.name = name;
    return novo;
  };
  const pintura = material('Karosserie_Rot', '#c01010');
  const segunda = material('Material.004', '#ffffff');
  const plastico = material('black_plastic', '#111111');
  const borracha = material('Gummi', '#0c0c0c');

  const ALTURA = 37;
  const caixa = ([x, y, z]: readonly number[], [w, h, d]: readonly number[], m: THREE.Material) => {
    const malha = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, 4, 2, 4), m);
    malha.position.set(x ?? 0, (y ?? 0) + ALTURA, z ?? 0);
    cena.add(malha);
  };
  caixa([0, 7, 5], [60, 4, 150], plastico);
  // Bico, laterais, painel do número e para-choque de trás.
  caixa([0, 14, 90], [118, 16, 26], pintura);
  for (const lado of [-1, 1]) caixa([lado * 58, 16, 2], [16, 18, 66], pintura);
  caixa([0, 38, 40], [28, 26, 5], segunda);
  caixa([0, 17, -88], [122, 14, 10], plastico);
  caixa([0, 30, -30], [36, 45, 10], plastico);

  const roda = (nome: string, x: number, z: number, raio: number, largura: number) => {
    // O pivô fica no meio do kart: girar o nó do arquivo faria a roda voar.
    const no = new THREE.Group();
    no.name = nome;
    const pneu = new THREE.Mesh(
      new THREE.CylinderGeometry(raio, raio, largura, 40).rotateZ(Math.PI / 2),
      borracha,
    );
    pneu.position.set(x, raio + ALTURA, z);
    const aro = new THREE.Mesh(
      new THREE.CylinderGeometry(raio * 0.5, raio * 0.5, largura * 1.02, 20).rotateZ(Math.PI / 2),
      plastico,
    );
    aro.position.copy(pneu.position);
    no.add(pneu, aro);
    cena.add(no);
  };
  roda('wheel_front_L', -55.5, 55, 13.5, 13);
  roda('wheel_front_R', 55.5, 55, 13.5, 13);
  roda('wheel_back_L', -59.5, -50, 14.2, 21);
  roda('wheel_back_R', 59.5, -50, 14.2, 21);
  return cena;
}

export const RECEITA_DO_KART: Importacao = {
  frente: '+z',
  rodas: ['wheel_front_L', 'wheel_front_R', 'wheel_back_L', 'wheel_back_R'],
  materiais: {
    Karosserie_Rot: 'MAT_BODY_PRIMARY',
    Material: 'MAT_BODY_SECONDARY',
    black_plastic: 'MAT_TRIM',
    Gummi: 'MAT_TIRE',
  },
};
