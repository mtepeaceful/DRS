import { COMPONENTES } from '@drs/contracts';
import { useIdioma } from '../../shared/i18n/idioma';
import { carroDaEquipe } from '../garagem/modelos';
import { useCarteira } from '../montagem/loja';
import { useMeusCarros } from '../montagem/meus-carros';
import { carroDaGaragem, comAPeca, type PecaNaTela, pecasDoComponente } from './carro-da-garagem';

/** O carro da pessoa, as peças de cada parte dele e como pôr uma no lugar. */
export function useGaragemDePecas() {
  const idioma = useIdioma();
  const carteira = useCarteira();
  const meus = useMeusCarros();
  const garagem = carroDaGaragem(meus);
  const componentes = COMPONENTES.map(({ id }) => ({
    id,
    pecas: pecasDoComponente(id, garagem, carteira, idioma),
  }));

  function pecaDaCarta({ categoria, peca }: { categoria: string; peca: string }) {
    for (const { pecas } of componentes) {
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

  return {
    carteira,
    meus,
    garagem,
    componentes,
    // As peças são sempre do carro da equipe.
    modelo: carroDaEquipe(garagem.lido.equipe.id),
    pecaDaCarta,
    porNoCarro,
  };
}
