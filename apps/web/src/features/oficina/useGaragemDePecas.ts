import { CATEGORIAS_DAS_PECAS, type CartaDePecaDTO, rankDosPontos } from '@drs/contracts';
import { useIdioma } from '../../shared/i18n/idioma';
import { carroDaEquipe } from '../garagem/modelos';
import { useCarteira } from '../montagem/loja';
import { useMeusCarros } from '../montagem/meus-carros';
import {
  carroDaGaragem,
  comAPeca,
  comparar,
  mudancas,
  type PecaNaTela,
  pecasDaCategoria,
} from './carro-da-garagem';

/** O carro da pessoa, as peças de cada categoria e como pôr uma no lugar. */
export function useGaragemDePecas(escolhida: number | null = null) {
  const idioma = useIdioma();
  const carteira = useCarteira();
  const meus = useMeusCarros();
  const garagem = carroDaGaragem(meus, escolhida, rankDosPontos(carteira?.pontos ?? 0));
  const categorias = CATEGORIAS_DAS_PECAS.map((id) => ({
    id,
    pecas: pecasDaCategoria(id, garagem, carteira, idioma),
  }));

  function pecaDaCarta({ categoria, peca }: { categoria: string; peca: string }) {
    for (const { pecas } of categorias) {
      const item = pecas.find((uma) => uma.categoria === categoria && uma.peca.id === peca);
      if (item) return item;
    }
    return null;
  }

  /** Põe a peça no carro (ou tira: volta a de série). */
  function porNoCarro(item: PecaNaTela, por: boolean) {
    const comEla = comAPeca(garagem.carro, item.categoria, por ? item.peca.id : null);
    // No god mode a peça entra sem olhar o nível: o carro fica marcado.
    return meus.guardar(
      garagem.vaga,
      carteira?.godMode ? { ...comEla, godMode: true as const } : comEla,
    );
  }

  /** A peça que saiu do baú: já está no carro, dá para pôr ('pode') ou nem uma coisa nem outra. */
  function noCarro(carta: CartaDePecaDTO) {
    const item = pecaDaCarta(carta);
    if (!item) return null;
    if (item.noCarro) return 'sim';
    return item.motivo ? null : 'pode';
  }

  /** O `+X` que a peça dá no carro: o maior atributo, ou a nota (null: não melhora). */
  function ganhoDaCarta(carta: CartaDePecaDTO) {
    const item = pecaDaCarta(carta);
    if (!item || noCarro(carta) !== 'pode') return null;
    const { atuais, depois } = comparar(garagem, item, carteira?.inventario ?? null);
    const [ganho] = mudancas(atuais, depois);
    const nota = depois.nota - atuais.nota;
    if (nota < 0) return null;
    if (ganho && ganho.valor > 0) return ganho;
    return nota > 0 ? { id: 'nota' as const, valor: nota } : null;
  }

  function equipar(carta: CartaDePecaDTO) {
    const item = pecaDaCarta(carta);
    return item ? porNoCarro(item, true) : Promise.resolve();
  }

  return {
    carteira,
    meus,
    garagem,
    categorias,
    // As peças são sempre do carro da equipe.
    modelo: carroDaEquipe(garagem.lido.equipe.id),
    pecaDaCarta,
    noCarro,
    ganhoDaCarta,
    equipar,
    porNoCarro,
  };
}
