import type {
  AtributoDoPiloto,
  AutovendaDTO,
  CartasDoAmigoDTO,
  CarteiraDTO,
  PainelDiarioDTO,
  PedidoDeBauDTO,
  PedidoDeGiroDTO,
  PedidoDeTrocaDTO,
  PedidoDeVendaDTO,
  RespostaDiariaDTO,
  TrocasDTO,
  VisualDoPerfilDTO,
} from '@drs/contracts';
import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pedir, useUsuario } from '../conta/api';
import { CHAVE_DA_CARTEIRA, CHAVE_DO_DIARIO } from '../montagem/loja';

/** O painel do dia e o instante em que chegou, no relógio que ninguém muda (performance.now). */
export interface DiarioNaTela extends PainelDiarioDTO {
  chegouEm: number;
}

function naTela(diario: PainelDiarioDTO): DiarioNaTela {
  return { ...diario, chegouEm: performance.now() };
}

/** Baú grátis, check-in, contratos, baús e loja do dia de quem entrou. Sem conta, `null`. */
export function useDiario() {
  const conectado = Boolean(useUsuario().data);
  const diario = useQuery({
    queryKey: CHAVE_DO_DIARIO,
    queryFn: async () => naTela(await pedir<PainelDiarioDTO>('/diario')),
    enabled: conectado,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    retry: false,
  });

  return conectado ? (diario.data ?? null) : null;
}

/** O erro de uma ação e o cartão em que a pessoa tocou. */
export interface AvisoNoCartao {
  onde: string;
  texto: string;
}

/** Os pedidos da progressão diária, um nome para cada ação da tela. */
export type AcaoDiaria =
  | { acao: 'check-in' }
  | { acao: 'bau'; pedido: PedidoDeBauDTO }
  | { acao: 'giro'; pedido: PedidoDeGiroDTO }
  | { acao: 'oferta'; id: string }
  | { acao: 'receber'; id?: string }
  | { acao: 'evento' }
  | { acao: 'girar' }
  | { acao: 'token'; token: string | null; slot?: number }
  | { acao: 'atributo'; atributo: AtributoDoPiloto | null; quantos?: number }
  | { acao: 'vip' }
  | { acao: 'visual'; visual: VisualDoPerfilDTO };

function pedirAcao(acao: AcaoDiaria) {
  switch (acao.acao) {
    case 'check-in':
      return pedir<RespostaDiariaDTO>('/diario/check-in', {});
    case 'bau':
      return pedir<RespostaDiariaDTO>('/diario/bau', acao.pedido);
    case 'giro':
      return pedir<RespostaDiariaDTO>('/diario/giro', acao.pedido);
    case 'oferta':
      return pedir<RespostaDiariaDTO>('/diario/oferta', { id: acao.id });
    case 'receber':
      return pedir<RespostaDiariaDTO>('/diario/receber', { id: acao.id });
    case 'evento':
    case 'girar':
    case 'vip':
      return pedir<RespostaDiariaDTO>(`/diario/${acao.acao}`, {});
    case 'token':
      return pedir<RespostaDiariaDTO>('/diario/token', { token: acao.token, slot: acao.slot });
    case 'atributo':
      return pedir<RespostaDiariaDTO>('/diario/atributo', {
        atributo: acao.atributo,
        quantos: acao.quantos,
      });
    case 'visual':
      return pedir<RespostaDiariaDTO>('/diario/visual', acao.visual);
  }
}

function guardarResposta(queryClient: QueryClient, { carteira, diario }: RespostaDiariaDTO) {
  queryClient.setQueryData(CHAVE_DA_CARTEIRA, carteira);
  queryClient.setQueryData(CHAVE_DO_DIARIO, naTela(diario));
}

/** Resgatar, abrir, girar e comprar: a resposta já traz a carteira e o painel novos. */
export function useAcaoDiaria() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: pedirAcao,
    onSuccess: (resposta) => guardarResposta(queryClient, resposta),
    // O painel pode ter ficado velho (outra aba, a virada do dia): busca de novo.
    onError: () => void queryClient.invalidateQueries({ queryKey: CHAVE_DO_DIARIO }),
  });
}

/** Vender do inventário e (god mode) ganhar baús de teste. */
export function useOficina() {
  const queryClient = useQueryClient();
  const aoMudar = (carteira: CarteiraDTO) => queryClient.setQueryData(CHAVE_DA_CARTEIRA, carteira);

  const bausDeTeste = useMutation({
    mutationFn: () => pedir<CarteiraDTO>('/oficina/baus-de-teste', {}),
    onSuccess: (carteira) => {
      aoMudar(carteira);
      // Vêm também baús da corrida, que ficam no painel do dia.
      return queryClient.invalidateQueries({ queryKey: CHAVE_DO_DIARIO });
    },
  });

  const vender = useMutation({
    mutationFn: (pedido: PedidoDeVendaDTO) => pedir<CarteiraDTO>('/inventario/vender', pedido),
    onSuccess: aoMudar,
  });
  const autovenda = useMutation({
    mutationFn: (escolha: AutovendaDTO) => pedir<CarteiraDTO>('/inventario/autovenda', escolha),
    onSuccess: aoMudar,
  });

  return { bausDeTeste, vender, autovenda };
}

const CHAVE_DAS_TROCAS = ['conta', 'trocas'] as const;

/** Os convites de troca e o que dá para fazer com eles. */
export function useTrocas() {
  const queryClient = useQueryClient();
  const conectado = Boolean(useUsuario().data);
  const { data } = useQuery({
    queryKey: CHAVE_DAS_TROCAS,
    queryFn: () => pedir<TrocasDTO>('/trocas'),
    enabled: conectado,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const guardar = (trocas: TrocasDTO) => queryClient.setQueryData(CHAVE_DAS_TROCAS, trocas);

  const verAmigo = useMutation({
    mutationFn: (apelido: string) =>
      pedir<CartasDoAmigoDTO>(`/trocas/amigo/${encodeURIComponent(apelido)}`),
  });
  const convidar = useMutation({
    mutationFn: (pedido: PedidoDeTrocaDTO) => pedir<TrocasDTO>('/trocas', pedido),
    onSuccess: guardar,
  });
  const responder = useMutation({
    mutationFn: async ({ id, aceitar }: { id: string; aceitar: boolean }) => {
      if (!aceitar) return guardar(await pedir<TrocasDTO>(`/trocas/${id}/recusar`, {}));
      queryClient.setQueryData(
        CHAVE_DA_CARTEIRA,
        await pedir<CarteiraDTO>(`/trocas/${id}/aceitar`, {}),
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: CHAVE_DAS_TROCAS }),
  });

  return { trocas: conectado ? (data ?? null) : null, verAmigo, convidar, responder };
}
