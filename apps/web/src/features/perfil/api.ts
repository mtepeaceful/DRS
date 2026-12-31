import {
  APELIDO,
  curtidaSchema,
  minhasCurtidasSchema,
  type PeriodoDoRanking,
  perfilPublicoSchema,
  vitrineSchema,
} from '@drs/contracts';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { buscar } from '../../shared/api/http';
import { pedir } from '../conta/api';

/** O apelido do endereço (/perfil/@mello), sem a arroba; null se não for um apelido possível. */
export function apelidoDoEndereco(parametro: string | undefined) {
  const apelido = (parametro ?? '').replace(/^@/, '');
  const valido =
    apelido.length >= APELIDO.minimo &&
    apelido.length <= APELIDO.maximo &&
    APELIDO.formato.test(apelido);

  return valido ? apelido : null;
}

export function perfilPublico(apelido: string) {
  return queryOptions({
    queryKey: ['perfis', apelido.toLowerCase()],
    queryFn: ({ signal }) =>
      buscar(`/perfis/${encodeURIComponent(apelido)}`, perfilPublicoSchema, { signal }),
    staleTime: 30_000,
  });
}

export function vitrine(equipe: string | null, ranking: PeriodoDoRanking | null = null) {
  const parametros = new URLSearchParams({
    ...(equipe ? { equipe } : {}),
    ...(ranking ? { ranking } : {}),
  }).toString();

  return queryOptions({
    queryKey: ['garagens', equipe ?? 'todas', ranking ?? 'recentes'],
    queryFn: ({ signal }) =>
      buscar(`/garagens${parametros ? `?${parametros}` : ''}`, vitrineSchema, { signal }),
    staleTime: 30_000,
  });
}

const CHAVE_DAS_CURTIDAS = ['conta', 'curtidas'];

/** As garagens que quem está conectado curtiu (apelidos em minúsculas). */
export function useMinhasCurtidas(conectado: boolean) {
  return useQuery({
    queryKey: CHAVE_DAS_CURTIDAS,
    queryFn: async () => minhasCurtidasSchema.parse(await pedir('/curtidas')).apelidos,
    enabled: conectado,
    retry: false,
  });
}

export function useCurtir() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (pedido: { apelido: string; curtir: boolean }) =>
      curtidaSchema.parse(await pedir('/curtidas', pedido)),
    // Os totais e os rankings mudaram: busca de novo.
    onSuccess: () =>
      Promise.all(
        [CHAVE_DAS_CURTIDAS, ['garagens'], ['perfis']].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
}
