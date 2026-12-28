import type { Group, Object3D } from 'three';
import { veiculoDoModelo } from '../veiculos-do-site';
import { type Bracos, criarBracos } from './bracos';
import { sentarPiloto } from './corpo';
import { lugarDaCabeca } from './lugar';
import { capaceteNoCarro, type NoCarro, roupaNoCarro } from './quem-pilota';
import { montarVolante, type Volante } from './volante';

/** O piloto no lugar, com o que se mexe nele. */
export interface Sentado {
  /** Do pescoço para baixo e a cabeça; os braços ficam em `bracos.malha`. */
  piloto: Group;
  cabeca: Group;
  volante: Volante;
  bracos: Bracos;
  /** O piloto inteiro aparece ou some, com os braços. */
  mostrar: (visivel: boolean) => void;
}

/** Os carros antigos sem volante no modelo ganham um redondo. */
const DE_ARO = /^mp4/;

/**
 * Põe o piloto numa cópia do carro, em metros do carro e com o kit montado, com
 * as mãos no volante. Entra depois da pintura: macacão e capacete não são
 * carroceria. A corrida mexe o volante, as mãos e a cabeça (maos.ts); na
 * garagem ele fica parado.
 */
export function porPiloto(
  carro: Object3D,
  quem: NoCarro,
  detalhe: 'leve' | 'completo' = 'completo',
): Sentado {
  const lugar = lugarDaCabeca(quem.modelo);
  const volante = montarVolante(carro, lugar, DE_ARO.test(quem.modelo));
  const roupa = roupaNoCarro(quem);
  const { grupo, cabeca, ombros, macacao, luva } = sentarPiloto({
    cabeca: lugar,
    categoria: veiculoDoModelo(quem.modelo).categoria,
    capacete: capaceteNoCarro(quem),
    roupa,
    volante: volante.pivo.position.toArray(),
    simples: detalhe === 'leve',
  });
  const bracos = criarBracos({
    volante,
    ombros,
    macacao,
    luva,
    enfeite: roupa.detalhe,
    detalhe,
  });
  bracos.malha.userData.compartilhado = true;
  carro.add(grupo, bracos.malha);
  return {
    piloto: grupo,
    cabeca,
    volante,
    bracos,
    mostrar: (visivel) => {
      grupo.visible = visivel;
      bracos.malha.visible = visivel;
    },
  };
}
