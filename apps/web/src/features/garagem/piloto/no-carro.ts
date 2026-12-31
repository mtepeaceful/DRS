import type { Group, Object3D } from 'three';
import { veiculoDoModelo } from '../veiculos-do-site';
import { type Bracos, criarBracos } from './bracos';
import { sentarPiloto } from './corpo';
import { larguraDosOmbros, lugarDaCabeca } from './lugar';
import { capaceteNoCarro, type NoCarro } from './quem-pilota';
import { roupaNoCarro } from './roupa';
import { coresDoTraje } from './traje';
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

/** O apoio do pescoço veio em 2003: os carros do Senna são de antes. */
const SEM_APOIO = /^senna-/;
/** Os carros antigos sem volante no modelo ganham um redondo. */
const DE_ARO = /^mp4/;

/** O volante do carro, solto para girar (e um simples para o modelo que veio sem). */
export const porVolante = (carro: Object3D, modelo: string) =>
  montarVolante(carro, lugarDaCabeca(modelo), DE_ARO.test(modelo));

/**
 * Põe o piloto numa cópia do carro, em metros do carro e com o kit montado, com
 * as mãos no volante. Entra depois da pintura: macacão e capacete não são
 * carroceria. A corrida mexe o volante, as mãos e a cabeça (maos.ts).
 *
 * Só quem está pilotando aparece: na corrida, no replay e na aba Capacete de
 * Personalizar, onde ele fica parado. Na garagem e nas fotos o carro vai vazio.
 */
export function porPiloto(
  carro: Object3D,
  quem: NoCarro,
  detalhe: 'leve' | 'completo' = 'completo',
  volante: Volante = porVolante(carro, quem.modelo),
): Sentado {
  const lugar = lugarDaCabeca(quem.modelo);
  const roupa = roupaNoCarro(quem);
  const { id, categoria } = veiculoDoModelo(quem.modelo);
  const traje = coresDoTraje(quem.traje);
  const { grupo, cabeca, ombros, macacao, luva } = sentarPiloto({
    corDaLuva: traje.luva?.[0],
    corDoCinto: traje.cinto?.[0],
    cabeca: lugar,
    categoria,
    largura: larguraDosOmbros(quem.modelo),
    antigo: SEM_APOIO.test(id),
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
