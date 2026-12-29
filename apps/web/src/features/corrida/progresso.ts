import type { ProgressoDTO } from '@drs/contracts';
import { useQuery } from '@tanstack/react-query';
import { pedir } from '../conta/api';

// Fora de api.ts porque o topo do site mostra o nível em todas as páginas, e
// api.ts traz junto as regras da corrida, que pesam na abertura.

export const CHAVE_DO_PROGRESSO = ['conta', 'progresso'] as const;

/** O nível, a sequência de dias e as missões do dia (só com conta). */
export function useProgresso(conectado: boolean) {
  return useQuery({
    queryKey: CHAVE_DO_PROGRESSO,
    queryFn: () => pedir<ProgressoDTO>('/progresso'),
    enabled: conectado,
    staleTime: 15_000,
    retry: false,
  });
}
