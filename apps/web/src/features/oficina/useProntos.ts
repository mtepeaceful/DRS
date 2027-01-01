import { oficinaDe, prontosParaPegar } from '@drs/contracts';
import { useCarteira } from '../montagem/loja';
import { useDiario } from './api';

/** Quantos prêmios esperam na tela dos baús: os do dia e os baús para abrir. */
export function useProntos() {
  const diario = useDiario();
  const carteira = useCarteira();
  if (!diario) return 0;
  return prontosParaPegar(diario) + oficinaDe(carteira?.inventario).baus.length;
}
