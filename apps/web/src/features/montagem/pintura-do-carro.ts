import type { Composto, Pintura, VariacaoDeAsa, VariacaoDeAssoalho } from '../garagem/cena';
import { carroDaEquipe } from '../garagem/modelos';
import { type EquipeDaGaragem, type Montagem, pecaDaMontagem } from './catalogo';

/** O que o palco 3D precisa para mostrar um carro montado. */
export function pinturaDe(
  equipe: EquipeDaGaragem,
  montagem: Montagem,
  tinta: string | null,
  volante: string | null,
): Pintura {
  return {
    modelo: carroDaEquipe(equipe.id),
    tinta,
    volante: volante ? carroDaEquipe(volante) : null,
    visual: {
      asaDianteira: pecaDaMontagem(montagem, 'asa-dianteira').visual as VariacaoDeAsa,
      asaTraseira: pecaDaMontagem(montagem, 'asa-traseira').visual as VariacaoDeAsa,
      assoalho: pecaDaMontagem(montagem, 'assoalho').visual as VariacaoDeAssoalho,
      pneus: pecaDaMontagem(montagem, 'pneus').visual as Composto,
    },
  };
}
