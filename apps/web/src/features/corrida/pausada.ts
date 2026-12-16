import { circuitoDaCorrida } from '@drs/contracts';
import { useQuery } from '@tanstack/react-query';
import { type FonteDaCorrida, retomarNoServidor } from './ao-vivo/fonte';

/**
 * A corrida que ficou no meio (saiu, F5, fechou a aba). Só pergunta ao
 * servidor quando ligado, sem repetir sozinha: perguntar fecha no automático
 * uma classificação pela metade, então nunca durante uma corrida aberta.
 */
export function useCorridaPausada(ligado: boolean) {
  return useQuery({
    queryKey: ['corrida-pausada'],
    queryFn: retomarNoServidor,
    enabled: ligado,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    structuralSharing: false,
  });
}

/** Onde a corrida parou: a volta, a posição, a pista e o tipo. */
export function resumoDaPausada(fonte: FonteDaCorrida) {
  const { corrida } = fonte;
  const voce = corrida.voce ?? 0;
  const ultima = corrida.voltasDaCorrida.at(-1);
  const volta = Math.min(corrida.voltas, Math.max(0, corrida.voltasDaCorrida.length - 1));
  const posicao = (ultima?.ordem.indexOf(voce) ?? -1) + 1;
  return {
    volta,
    total: corrida.voltas,
    posicao,
    pista: circuitoDaCorrida(corrida.circuito)?.nome ?? corrida.circuito,
    tipo: fonte.tipo ?? null,
  };
}
