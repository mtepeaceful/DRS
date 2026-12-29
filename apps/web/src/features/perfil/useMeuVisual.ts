import { type InventarioDTO, visualDoPerfil, type VisualDoPerfilDTO } from '@drs/contracts';
import { useProgresso } from '../corrida/progresso';
import { useCarteira } from '../montagem/loja';

export interface MeuVisual {
  visual: VisualDoPerfilDTO;
  inventario: InventarioDTO;
  nivel: number;
  /** God mode: todos os títulos e bordas abertos. */
  tudo: boolean;
}

/** O título e a borda de quem abre o próprio perfil: mudam na hora da escolha (null nos outros). */
export function useMeuVisual(meu: boolean): MeuVisual | null {
  const carteira = useCarteira();
  const nivel = useProgresso(meu).data?.nivel;

  if (!meu || !carteira || nivel === undefined) return null;
  const { inventario } = carteira;
  return { visual: visualDoPerfil(inventario, nivel), inventario, nivel, tudo: carteira.godMode };
}
