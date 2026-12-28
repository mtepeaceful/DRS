import { Box3, type Object3D, Vector3 } from 'three';
import { veiculoDoModelo } from '../veiculos-do-site';
import { sentarPiloto } from './corpo';
import { lugarDaCabeca } from './lugar';
import { capaceteNoCarro, type NoCarro, roupaNoCarro } from './quem-pilota';

/**
 * Põe o piloto numa cópia do carro, em metros do carro, com as mãos onde está o
 * volante. Entra depois da pintura: o macacão e o capacete não são carroceria.
 */
export function porPiloto(carro: Object3D, quem: NoCarro, simples = false) {
  const { categoria } = veiculoDoModelo(quem.modelo);
  const volante = carro.getObjectByName('volante');
  carro.updateMatrixWorld(true);
  const centro = volante && new Box3().setFromObject(volante).getCenter(new Vector3());
  const piloto = sentarPiloto({
    cabeca: lugarDaCabeca(quem.modelo),
    categoria,
    capacete: capaceteNoCarro(quem),
    roupa: roupaNoCarro(quem),
    volante: centro ? carro.worldToLocal(centro).toArray() : null,
    simples,
  });
  carro.add(piloto);
  return piloto;
}
