import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { CHAVE_DO_DIARIO } from '../montagem/loja';
import type { DiarioNaTela } from './api';

/**
 * A hora do servidor, andando de segundo em segundo. O relógio do aparelho não
 * entra na conta: vale a hora que veio no painel mais o tempo que passou aqui.
 */
export function useAgora(diario: DiarioNaTela) {
  const [agora, setAgora] = useState(diario.agora);

  useEffect(() => {
    const andar = () => setAgora(diario.agora + performance.now() - diario.chegouEm);
    const primeiro = window.setTimeout(andar, 0);
    const relogio = window.setInterval(andar, 1000);
    return () => {
      window.clearTimeout(primeiro);
      window.clearInterval(relogio);
    };
  }, [diario]);

  return agora;
}

/** Quando o dia vira, busca o painel novo (check-in, contratos e loja mudam juntos). */
export function useVirarODia(diario: DiarioNaTela, agora: number) {
  const queryClient = useQueryClient();
  const virou = agora >= diario.viraEm;

  useEffect(() => {
    if (virou) void queryClient.invalidateQueries({ queryKey: CHAVE_DO_DIARIO });
  }, [virou, queryClient]);
}

/** Milissegundos como 03:42:10. */
export function contagem(falta: number) {
  const segundos = Math.max(0, Math.ceil(falta / 1000));
  return [Math.floor(segundos / 3600), Math.floor(segundos / 60) % 60, segundos % 60]
    .map((parte) => String(parte).padStart(2, '0'))
    .join(':');
}
