import type { CarteiraDTO, PedidoDaLojaDTO, PedidoDeEvolucaoDTO } from '@drs/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pedir, useUsuario } from '../conta/api';

export const CHAVE_DA_CARTEIRA = ['conta', 'carteira'] as const;
/** O painel da progressão diária (features/oficina). */
export const CHAVE_DO_DIARIO = ['conta', 'diario'] as const;

/** Os créditos e as peças de quem entrou. Sem conta, `null`. */
export function useCarteira() {
  const conectado = Boolean(useUsuario().data);
  const carteira = useQuery({
    queryKey: CHAVE_DA_CARTEIRA,
    queryFn: () => pedir<CarteiraDTO>('/carteira'),
    enabled: conectado,
    staleTime: 30_000,
    retry: false,
  });

  return conectado ? (carteira.data ?? null) : null;
}

type Acao = 'comprar' | 'evoluir' | 'vender';

/** Comprar, evoluir ou vender uma peça, e liberar outra base. */
export function useLoja() {
  const queryClient = useQueryClient();
  const aoMudar = (carteira: CarteiraDTO) => queryClient.setQueryData(CHAVE_DA_CARTEIRA, carteira);
  const peca = useMutation({
    mutationFn: ({ acao, ...pedido }: (PedidoDaLojaDTO | PedidoDeEvolucaoDTO) & { acao: Acao }) =>
      pedir<CarteiraDTO>(`/loja/${acao}`, pedido),
    onSuccess: (carteira) => {
      aoMudar(carteira);
      // Melhorar uma peça conta num contrato do dia.
      void queryClient.invalidateQueries({ queryKey: CHAVE_DO_DIARIO });
    },
  });
  const base = useMutation({
    mutationFn: (equipe: string) => pedir<CarteiraDTO>('/loja/base', { equipe }),
    onSuccess: aoMudar,
  });

  return { peca, base };
}

export function formatarCreditos(creditos: number, locale: string) {
  return `${creditos.toLocaleString(locale)} CR`;
}
