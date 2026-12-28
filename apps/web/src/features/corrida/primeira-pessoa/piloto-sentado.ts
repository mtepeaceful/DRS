import type { Ponto3, VehicleSpec } from '@drs/contracts';
import * as THREE from 'three';

/**
 * O piloto dos veículos cujo modelo 3D vem com o banco vazio (os carros
 * históricos e o kart): capacete liso, macacão e as mãos no volante. A ficha diz
 * onde fica a cabeça; as mãos vão para onde está o volante do modelo.
 */
const MACACAO = new THREE.MeshStandardMaterial({ color: '#23262d', roughness: 0.85 });
const LUVA = new THREE.MeshStandardMaterial({ color: '#111214', roughness: 0.8 });
const CASCO = new THREE.MeshStandardMaterial({ color: '#f1f2f4', roughness: 0.25 });
const VISEIRA = new THREE.MeshStandardMaterial({
  color: '#0b0d12',
  roughness: 0.08,
  metalness: 0.4,
});

const RAIO_DA_CABECA = 0.135;
const PARA_CIMA = new THREE.Vector3(0, 1, 0);

/** Um membro: do ponto `de` ao ponto `ate`, com as pontas redondas. */
function membro(de: THREE.Vector3, ate: THREE.Vector3, raio: number, material: THREE.Material) {
  const eixo = ate.clone().sub(de);
  const malha = new THREE.Mesh(new THREE.CapsuleGeometry(raio, eixo.length(), 4, 12), material);
  malha.position.copy(de).add(ate).multiplyScalar(0.5);
  malha.quaternion.setFromUnitVectors(PARA_CIMA, eixo.normalize());
  return malha;
}

function capacete() {
  const grupo = new THREE.Group();
  const casco = new THREE.Mesh(new THREE.SphereGeometry(RAIO_DA_CABECA, 32, 20), CASCO);
  casco.scale.set(1.08, 1, 0.92);
  // A viseira é uma faixa da mesma esfera, um dedo para fora, virada para +x.
  const viseira = new THREE.Mesh(
    new THREE.SphereGeometry(
      RAIO_DA_CABECA * 1.012,
      32,
      8,
      Math.PI * 0.62,
      Math.PI * 0.76,
      1.2,
      0.5,
    ),
    VISEIRA,
  );
  viseira.scale.copy(casco.scale);
  grupo.add(casco, viseira);
  return grupo;
}

/** O piloto no lugar, em metros do carro; null se o modelo já traz o dele. */
export function pilotoSentado(
  { piloto, categoria }: Pick<VehicleSpec, 'piloto' | 'categoria'>,
  volante: Ponto3 | null,
): THREE.Group | null {
  if (!piloto) return null;
  const grupo = new THREE.Group();
  grupo.name = 'piloto';
  const [x, y] = piloto.cabeca;
  const [vx, vy] = volante ?? [x + 0.45, y - 0.28];

  grupo.userData = { macacao: MACACAO, luva: LUVA };

  const cabeca = capacete();
  cabeca.name = 'cabeca';
  cabeca.position.set(x, y, 0);
  const peito = new THREE.Vector3(x - 0.03, y - 0.3, 0);
  const quadril = new THREE.Vector3(x + 0.16, Math.max(0.22, y - 0.62), 0);
  const tronco = membro(quadril, peito, 0.15, MACACAO);
  // Largo de ombros e fino de lado.
  tronco.scale.z = 1.3;
  // Parados, para onde ninguém move o volante; na corrida saem e entram os de maos.ts.
  const bracos = new THREE.Group();
  bracos.name = 'bracos';
  grupo.add(cabeca, tronco, bracos);

  for (const lado of [1, -1]) {
    const ombro = new THREE.Vector3(x, y - 0.22, 0.17 * lado);
    const ponta = new THREE.Object3D();
    ponta.name = lado > 0 ? 'ombroD' : 'ombroE';
    ponta.position.copy(ombro);
    grupo.add(ponta);
    const mao = new THREE.Vector3(vx - 0.02, vy + 0.02, 0.13 * lado);
    const cotovelo = ombro
      .clone()
      .lerp(mao, 0.5)
      .add(new THREE.Vector3(0, -0.09, 0.05 * lado));
    bracos.add(
      membro(ombro, cotovelo, 0.05, MACACAO),
      membro(cotovelo, mao, 0.04, MACACAO),
      membro(mao, mao.clone().add(new THREE.Vector3(0.03, 0.02, 0)), 0.042, LUVA),
    );
    if (categoria === 'KART') {
      // Sem carroceria em volta, as pernas aparecem.
      const coxa = new THREE.Vector3(quadril.x, quadril.y, 0.1 * lado);
      const joelho = new THREE.Vector3(vx + 0.02, vy - 0.2, 0.2 * lado);
      const pe = new THREE.Vector3(vx + 0.4, 0.13, 0.17 * lado);
      grupo.add(
        membro(coxa, joelho, 0.07, MACACAO),
        membro(joelho, pe, 0.05, MACACAO),
        membro(pe, pe.clone().add(new THREE.Vector3(0.05, 0.08, 0)), 0.04, LUVA),
      );
    }
  }
  return grupo;
}
