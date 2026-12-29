import type { Composto, Pintura, VariacaoDeAsa, VariacaoDeAssoalho } from '../garagem/cena';
import { carroDaEquipe, modeloDoCarro } from '../garagem/modelos';
import { type DecalquesDTO, ehSuaPintura } from '@drs/contracts';
import { tintaPorId, tintasDaEquipe } from '../garagem/tintas';
import { type EquipeDaGaragem, type Montagem, pecaDaMontagem } from './catalogo';

/** O que o palco 3D precisa para mostrar um carro montado. */
export function pinturaDe(
  equipe: EquipeDaGaragem,
  montagem: Montagem,
  tinta: string | null,
  volante: string | null,
  decalques: DecalquesDTO | null = null,
  /** O carro da coleção (`carro:…`), quando não é o F1 de 2026 da equipe. */
  carro?: string | null,
  /** As peças trocadas desse carro (texto de kitParaTexto). */
  kit?: string | null,
  /** O capacete do piloto (sem ele: o do oficial do carro); só Personalizar mostra. */
  capacete?: string | null,
): Pintura {
  return {
    modelo: modeloDoCarro({ equipe: equipe.id, veiculo: carro?.replace(/^carro:/, '') }),
    kit: kit ?? null,
    capacete: capacete ?? null,
    tinta,
    volante: volante ? carroDaEquipe(volante) : null,
    ...(decalques ? { decalques } : {}),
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

/** O nome da pintura que vai no texto: a especial, "Sua pintura" ou null (oficial). */
export function nomeDaPintura(tinta: string | null, idioma: 'pt' | 'en') {
  if (ehSuaPintura(tinta)) {
    return idioma === 'en' ? 'Your livery' : 'Sua pintura';
  }
  return tintaPorId(tinta)?.nome[idioma] ?? null;
}
