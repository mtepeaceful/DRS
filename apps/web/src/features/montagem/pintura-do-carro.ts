import type { Composto, Pintura, VariacaoDeAsa, VariacaoDeAssoalho } from '../garagem/cena';
import { carroDaEquipe, modeloDoCarro } from '../garagem/modelos';
import { type DecalquesDTO, ehSuaPintura } from '@drs/contracts';
import { veiculoDoModelo } from '../garagem/veiculos-do-site';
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
  /** O pneu escolhido para a largada: a faixa dele aparece no carro. */
  pneu?: Composto,
): Pintura {
  const modelo = modeloDoCarro({ equipe: equipe.id, veiculo: carro?.replace(/^carro:/, '') });
  // A cor do pneu é uma peça da montagem do F1. O kart não tem essa peça: sem um pneu
  // escolhido ele fica com a borracha lisa, e não com a faixa do médio.
  const daMontagem =
    veiculoDoModelo(modelo).categoria === 'F1'
      ? (pecaDaMontagem(montagem, 'pneus').visual as Composto)
      : null;
  return {
    modelo,
    kit: kit ?? null,
    capacete: capacete ?? null,
    tinta,
    volante: volante ? carroDaEquipe(volante) : null,
    ...(decalques ? { decalques } : {}),
    visual: {
      asaDianteira: pecaDaMontagem(montagem, 'asa-dianteira').visual as VariacaoDeAsa,
      asaTraseira: pecaDaMontagem(montagem, 'asa-traseira').visual as VariacaoDeAsa,
      assoalho: pecaDaMontagem(montagem, 'assoalho').visual as VariacaoDeAssoalho,
      pneus: pneu ?? daMontagem,
    },
  };
}

/** As pinturas do mesmo carro que dá para pôr ao lado da escolhida (null é a oficial). */
export function outrasPinturas(equipe: EquipeDaGaragem, tinta: string | null) {
  const todas: (string | null)[] = [null, ...tintasDaEquipe(equipe.id).map((item) => item.id)];
  return todas.filter((item) => item !== tinta);
}

/** O nome da pintura que vai no texto: a especial, o que a pessoa deu à dela ou null (oficial). */
export function nomeDaPintura(tinta: string | null, idioma: 'pt' | 'en', dado?: string | null) {
  if (ehSuaPintura(tinta)) {
    if (dado) return dado;
    return idioma === 'en' ? 'Your livery' : 'Sua pintura';
  }
  return tintaPorId(tinta)?.nome[idioma] ?? null;
}
