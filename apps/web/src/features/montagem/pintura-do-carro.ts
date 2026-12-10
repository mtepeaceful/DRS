import type { Composto, Pintura, VariacaoDeAsa, VariacaoDeAssoalho } from '../garagem/cena';
import { carroDaEquipe } from '../garagem/modelos';
import { tintasDaEquipe } from '../garagem/tintas';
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

/** As pinturas do mesmo carro que dá para pôr ao lado da escolhida (null é a oficial). */
export function outrasPinturas(equipe: EquipeDaGaragem, tinta: string | null) {
  const todas: (string | null)[] = [null, ...tintasDaEquipe(equipe.id).map((item) => item.id)];
  return todas.filter((item) => item !== tinta);
}
